const API_BASE = "/api";

async function readJson(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data?.error || `Request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return data;
}

/* ---------------- Customer ---------------- */

// Only product IDs, sizes and quantities are sent; the server works out prices and the total.
export async function createOrder({ customer, cart }) {
  const res = await fetch(`${API_BASE}/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      customer,
      cart: cart.map((c) => ({ productId: c.productId, tierLabel: c.tierLabel, qty: c.qty })),
    }),
  });
  return readJson(res);
}

export async function submitUtr({ orderId, phone, utr }) {
  const res = await fetch(`${API_BASE}/payment`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId, phone, utr }),
  });
  return readJson(res);
}

/* ---------------- Admin (needs the admin password) ---------------- */

// adminKey is either "google:<Google ID token>" (Google sign-in) or the admin password.
function adminHeaders(adminKey, extra = {}) {
  if (String(adminKey).startsWith("google:")) {
    return { Authorization: `Bearer ${adminKey.slice(7)}`, ...extra };
  }
  return { "x-admin-key": adminKey, ...extra };
}

export async function getAdminConfig() {
  const res = await fetch(`${API_BASE}/admin-config`);
  return readJson(res);
}

export async function getOrder(orderId, adminKey) {
  const id = encodeURIComponent(orderId.trim());
  const res = await fetch(`${API_BASE}/orders?orderId=${id}`, { headers: adminHeaders(adminKey) });
  if (res.status === 404) return null;
  return readJson(res);
}

export async function listOrders(status, adminKey) {
  const res = await fetch(`${API_BASE}/orders?status=${encodeURIComponent(status)}`, { headers: adminHeaders(adminKey) });
  return (await readJson(res)).orders || [];
}

export async function confirmPayment(orderId, adminKey, utr = "") {
  const res = await fetch(`${API_BASE}/invoice`, {
    method: "POST",
    headers: adminHeaders(adminKey, { "Content-Type": "application/json" }),
    body: JSON.stringify({ orderId, utr }),
  });
  return readJson(res);
}

export async function saveTracking({ orderId, courier, trackingId }, adminKey) {
  const res = await fetch(`${API_BASE}/ship`, {
    method: "POST",
    headers: adminHeaders(adminKey, { "Content-Type": "application/json" }),
    body: JSON.stringify({ orderId, courier, trackingId }),
  });
  return readJson(res);
}

/* ---------------- Customer tracking ---------------- */

export async function trackOrder({ orderId, phone }) {
  const res = await fetch(`${API_BASE}/track`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId, phone }),
  });
  return readJson(res);
}
