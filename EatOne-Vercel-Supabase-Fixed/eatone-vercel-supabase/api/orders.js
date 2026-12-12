import { priceOrder } from "../src/shared/catalog.js";
import { db, requireAdmin, supabaseConfigured, toOrder, onlyDigits } from "./_lib.js";

// POST /api/orders                      (customer) save a new order, get the next EO-ORD number
// GET  /api/orders?orderId=EO-ORD-00001 (admin)    look up one order
// GET  /api/orders?status=utr_submitted (admin)    list orders by payment status
export default async function handler(req, res) {
  if (!supabaseConfigured()) {
    return res.status(500).json({ error: "Supabase environment variables are not configured." });
  }

  try {
    if (req.method === "POST") {
      const { customer, cart } = req.body || {};

      const name = String(customer?.name || "").trim();
      const phone = onlyDigits(customer?.phone);
      const line = String(customer?.line || "").trim();
      const pincode = onlyDigits(customer?.pincode);
      if (!/^[A-Za-z][A-Za-z .'-]{0,79}$/.test(name)) return res.status(400).json({ error: "Enter a valid name." });
      if (!/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ error: "Enter a valid 10-digit mobile number." });
      if (line.length < 5 || line.length > 300) return res.status(400).json({ error: "Enter your full delivery address." });

      // Prices, shipping and total are calculated here from the price list, not taken from the browser.
      let priced;
      try {
        priced = priceOrder({ cart, pincode });
      } catch (error) {
        return res.status(400).json({ error: error.message });
      }

      const rows = await db("orders?select=*", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          customer: { name, phone, line, pincode },
          items: priced.items,
          items_total: priced.itemsTotal,
          shipping_amount: priced.shippingAmount,
          total: priced.total,
          payment_status: "pending",
        }),
      });

      const order = toOrder(rows?.[0]);
      return res.status(201).json({ orderId: order.orderId, order });
    }

    if (req.method === "GET") {
      if (!(await requireAdmin(req, res))) return;

      const orderId = String(req.query.orderId || "").trim();
      if (orderId) {
        const rows = await db(`orders?order_id=eq.${encodeURIComponent(orderId)}&select=*`);
        if (!rows?.[0]) return res.status(404).json({ error: "Order not found." });
        return res.status(200).json(toOrder(rows[0]));
      }

      const status = String(req.query.status || "").trim();
      if (!["pending", "utr_submitted", "paid"].includes(status)) {
        return res.status(400).json({ error: "Give an orderId or a status (pending, utr_submitted, paid)." });
      }
      const order = status === "utr_submitted" ? "utr_submitted_at.asc" : "created_at.desc";
      const rows = await db(`orders?payment_status=eq.${status}&select=*&order=${order}&limit=100`);
      return res.status(200).json({ orders: (rows || []).map(toOrder) });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Order operation failed." });
  }
}
