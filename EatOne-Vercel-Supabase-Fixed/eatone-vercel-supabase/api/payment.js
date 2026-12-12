import { db, supabaseConfigured, toOrder, onlyDigits } from "./_lib.js";

// POST /api/payment  (customer)
// Body: { orderId, phone, utr }
// After paying by UPI, the customer submits the 12-digit UTR / UPI reference number.
// The order moves to "utr_submitted" and waits for the admin to check the bank app and approve.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!supabaseConfigured()) {
    return res.status(500).json({ error: "Supabase environment variables are not configured." });
  }

  try {
    const orderId = String(req.body?.orderId || "").trim();
    const phone = onlyDigits(req.body?.phone).slice(-10);
    const utr = onlyDigits(req.body?.utr);

    if (!/^EO-ORD-\d{5,}$/.test(orderId)) return res.status(400).json({ error: "Invalid Order ID." });
    if (!/^\d{12}$/.test(utr)) {
      return res.status(400).json({ error: "The UTR / UPI reference number has 12 digits. Please check it in your UPI app." });
    }

    const rows = await db(`orders?order_id=eq.${encodeURIComponent(orderId)}&select=*`);
    const order = rows?.[0];
    // Same message for "no such order" and "phone doesn't match", so order IDs can't be probed.
    if (!order || onlyDigits(order.customer?.phone).slice(-10) !== phone) {
      return res.status(404).json({ error: "We couldn't find that order for this phone number." });
    }
    if (order.payment_status === "paid") {
      return res.status(409).json({ error: `This order is already paid. Invoice ${order.invoice_id}.` });
    }

    let updated;
    try {
      updated = await db(`orders?order_id=eq.${encodeURIComponent(orderId)}&payment_status=neq.paid&select=*`, {
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ utr, utr_submitted_at: new Date().toISOString(), payment_status: "utr_submitted" }),
      });
    } catch (error) {
      // Unique constraint on utr: the same UTR can't pay for two orders.
      if (error.status === 409 || /duplicate key|23505/.test(error.body || "")) {
        return res.status(409).json({ error: "This UTR has already been used for another order. Please check the number." });
      }
      throw error;
    }

    const saved = toOrder(updated?.[0]);
    if (!saved) return res.status(409).json({ error: "This order is already paid." });
    return res.status(200).json({ orderId: saved.orderId, paymentStatus: saved.paymentStatus });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Could not save the payment reference. Please try again." });
  }
}
