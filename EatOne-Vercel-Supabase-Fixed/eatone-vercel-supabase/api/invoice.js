import { db, requireAdmin, supabaseConfigured, toOrder } from "./_lib.js";

// POST /api/invoice  (admin)
// Body: { orderId }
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
  if (!requireAdmin(req, res)) return;

  try {
    const orderId = String(req.body?.orderId || "").trim();
    if (!orderId) return res.status(400).json({ error: "Order ID is required." });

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
