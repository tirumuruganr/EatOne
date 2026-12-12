// Shared helpers for the /api functions.
// Files starting with "_" are not exposed as routes by Vercel.
import { timingSafeEqual, createHash } from "node:crypto";

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export function supabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
}

// Call Supabase's REST API with the service-role key (server only, never sent to the browser).
export async function db(path, options = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await response.text();
  if (!response.ok) {
    const error = new Error(text || `Supabase error ${response.status}`);
    error.status = response.status;
    error.body = text;
    throw error;
  }
  return text ? JSON.parse(text) : null;
}

// Admin check: the /admin page sends the password in the "x-admin-key" header.
// Returns true if allowed; otherwise sends the error response and returns false.
// A wrong password waits 1.5 seconds before answering, to slow down guessing.
export async function requireAdmin(req, res) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    res.status(500).json({ error: "ADMIN_PASSWORD is not set in Vercel environment variables." });
    return false;
  }
  const given = String(req.headers["x-admin-key"] || "");
  // Compare hashes so the check takes the same time whatever was typed.
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  if (!given || !timingSafeEqual(a, b)) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    res.status(401).json({ error: "Wrong admin password." });
    return false;
  }
  return true;
}

// Shape a database row for the website / admin page.
export function toOrder(row) {
  if (!row) return null;
  return {
    ...row,
    orderId: row.order_id,
    itemsTotal: row.items_total,
    shippingAmount: row.shipping_amount,
    paymentStatus: row.payment_status,
    invoiceId: row.invoice_id,
    utrSubmittedAt: row.utr_submitted_at,
    trackingId: row.tracking_id,
    shippedAt: row.shipped_at,
    paidAt: row.paid_at,
    createdAt: row.created_at,
  };
}

export function onlyDigits(value) {
  return String(value || "").replace(/\D/g, "");
}
