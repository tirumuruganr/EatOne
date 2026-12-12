import { db, requireAdmin, supabaseConfigured, toOrder, onlyDigits } from "./_lib.js";

// POST /api/invoice  (admin)
// Body: { orderId, utr? }   utr = optional 12-digit UPI reference read from the customer's screenshot
// Admin has checked the UTR in the bank/UPI app. This marks the order paid and gives it the
// next invoice number (EO-INV-xxxxx) in one database step, then returns the full order
// so the admin page can make the PDF straight away.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!supabaseConfigured()) {
    return res.status(500).json({ error: "Supabase environment variables are not configured." });
  }
  if (!(await requireAdmin(req, res))) return;

  try {
    const orderId = String(req.body?.orderId || "").trim();
    if (!orderId) return res.status(400).json({ error: "Order ID is required." });

    // Optional: record the UTR from the screenshot, so the same payment can't be approved for two orders.
    const utr = onlyDigits(req.body?.utr);
    if (utr) {
      if (!/^\d{12}$/.test(utr)) return res.status(400).json({ error: "The UTR has 12 digits." });
      try {
        await db(`orders?order_id=eq.${encodeURIComponent(orderId)}&payment_status=neq.paid`, {
          method: "PATCH",
          body: JSON.stringify({ utr }),
        });
      } catch (error) {
        if (error.status === 409 || /duplicate key|23505/.test(error.body || "")) {
          return res.status(409).json({ error: `UTR ${utr} was already used for another order. Check the screenshot.` });
        }
        throw error;
      }
    }

    // Atomic DB function: locks the row, creates the invoice number once, marks paid.
    // Calling it again for the same order returns the same invoice number.
    const result = await db("rpc/mark_order_paid_and_invoice", {
      method: "POST",
      body: JSON.stringify({ p_order_id: orderId }),
    });
    const invoiceId = result?.invoice_id || result?.[0]?.invoice_id || result;

    const rows = await db(`orders?order_id=eq.${encodeURIComponent(orderId)}&select=*`);
    const order = toOrder(rows?.[0]);
    return res.status(200).json({ ...order, invoiceId: order?.invoiceId || invoiceId, paymentStatus: "paid" });
  } catch (error) {
    console.error(error);
    if (/Order not found/.test(error.body || "")) return res.status(404).json({ error: "Order not found." });
    return res.status(500).json({ error: "Invoice generation failed." });
  }
}
