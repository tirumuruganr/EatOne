import { db, supabaseConfigured, onlyDigits } from "./_lib.js";

// POST /api/track  (customer)
// Body: { orderId, phone }
// Returns the order's progress and courier tracking. The phone number must match the order,
// and only what the customer needs is returned (no address, no UTR).
// POST (not GET) so the phone number never appears in a URL.
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  if (!supabaseConfigured()) {
    return res.status(500).json({ error: "Supabase environment variables are not configured." });
  }

  try {
    const orderId = String(req.body?.orderId || "").trim().toUpperCase();
    const phone = onlyDigits(req.body?.phone).slice(-10);
    if (!/^EO-ORD-\d{5,}$/.test(orderId) || phone.length !== 10) {
      return res.status(400).json({ error: "Enter your Order ID (like EO-ORD-00012) and the phone number you ordered with." });
    }

    const rows = await db(`orders?order_id=eq.${encodeURIComponent(orderId)}&select=*`);
    const order = rows?.[0];
    if (!order || onlyDigits(order.customer?.phone).slice(-10) !== phone) {
      return res.status(404).json({ error: "We couldn't find that order for this phone number." });
    }

    return res.status(200).json({
      orderId: order.order_id,
      name: String(order.customer?.name || "").split(" ")[0],
      items: (order.items || []).map((i) => ({ description: i.description, quantity: i.quantity })),
      total: order.total,
      paymentStatus: order.payment_status,
      invoiceId: order.invoice_id,
      orderedAt: order.created_at,
      paidAt: order.paid_at,
      courier: order.courier,
      trackingId: order.tracking_id,
      shippedAt: order.shipped_at,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Could not load your order. Please try again." });
  }
}
