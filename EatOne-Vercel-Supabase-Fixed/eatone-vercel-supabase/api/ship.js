import { findCourier, cleanTrackingId, isValidTrackingId } from "../src/shared/couriers.js";
import { db, requireAdmin, supabaseConfigured, toOrder } from "./_lib.js";

// POST /api/ship  (admin)
// Body: { orderId, courier, trackingId }
// Saves which courier the parcel went with and its tracking number. Only for paid orders.
// Can be called again to correct a typo.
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
    const courier = findCourier(req.body?.courier);
    const trackingId = cleanTrackingId(req.body?.trackingId);
    if (!orderId) return res.status(400).json({ error: "Order ID is required." });
    if (!courier) return res.status(400).json({ error: "Choose a courier." });
    if (!isValidTrackingId(trackingId)) {
      return res.status(400).json({ error: "Enter the tracking number (6–40 letters/digits)." });
    }

    const rows = await db(`orders?order_id=eq.${encodeURIComponent(orderId)}&select=*`);
    const order = rows?.[0];
    if (!order) return res.status(404).json({ error: "Order not found." });
    if (order.payment_status !== "paid") {
      return res.status(409).json({ error: "Approve the payment first, then add tracking." });
    }

    const updated = await db(`orders?order_id=eq.${encodeURIComponent(orderId)}&select=*`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        courier: courier.key,
        tracking_id: trackingId,
        shipped_at: order.shipped_at || new Date().toISOString(),
      }),
    });
    return res.status(200).json(toOrder(updated?.[0]));
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Could not save tracking." });
  }
}
