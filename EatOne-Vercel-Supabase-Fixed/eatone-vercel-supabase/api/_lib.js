// Shared helpers for the /api functions.
// Files starting with "_" are not exposed as routes by Vercel.
import { timingSafeEqual, createHash } from "node:crypto";

const SUPABASE_URL = process.env.SUPABASE_URL;
// Either the new secret key (sb_secret_...) or the legacy service_role key (eyJ...). Server only.
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

export function supabaseConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
}

// Call Supabase's REST API with the service-role key (server only, never sent to the browser).
export async function db(path, options = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      // Old-style service_role keys are JWTs (start with "eyJ") and also go in Authorization.
      // New-style secret keys (sb_secret_...) are NOT JWTs and must only be sent as "apikey".
      ...(SUPABASE_SERVICE_ROLE_KEY.startsWith("eyJ") ? { Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` } : {}),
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

/* ------------------------------------------------------------------
   Admin check, used by every admin API.

   GOOGLE MODE (secure, recommended): set both in Vercel
     GOOGLE_CLIENT_ID = the OAuth client ID from Google Cloud (ends in .apps.googleusercontent.com)
     ADMIN_EMAILS     = comma-separated Gmail addresses allowed in, e.g. "owner@gmail.com, helper@gmail.com"
   The admin page signs in with Google and sends Google's signed ID token on every request.
   Here we verify Google's signature, that the token was issued for OUR client ID, that it is
   not expired, that the email is verified and that it is in ADMIN_EMAILS.
   In Google mode the password is NOT accepted.

   PASSWORD MODE (only until Google is set up): ADMIN_PASSWORD in Vercel, sent as "x-admin-key".
------------------------------------------------------------------- */
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
let googleKeys = null; // cached Google public keys

export function adminAuthMode() {
  if (process.env.GOOGLE_CLIENT_ID && process.env.ADMIN_EMAILS) return "google";
  if (process.env.ADMIN_PASSWORD) return "password";
  return "none";
}

export function allowedAdminEmails() {
  return String(process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

// Returns the admin's email if the Google ID token is valid and allowed, otherwise throws.
export async function verifyGoogleAdmin(idToken) {
  const { jwtVerify, createRemoteJWKSet } = await import("jose");
  if (!googleKeys) {
    googleKeys = createRemoteJWKSet(new URL(process.env.GOOGLE_JWKS_URL || "https://www.googleapis.com/oauth2/v3/certs"));
  }
  const { payload } = await jwtVerify(idToken, googleKeys, {
    issuer: GOOGLE_ISSUERS,
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  const email = String(payload.email || "").toLowerCase();
  if (!payload.email_verified) throw new Error("Google email not verified");
  if (!allowedAdminEmails().includes(email)) throw new Error("Not an admin email");
  return email;
}

const slowDown = () => new Promise((resolve) => setTimeout(resolve, 1500));

// Returns true if allowed; otherwise sends the error response and returns false.
export async function requireAdmin(req, res) {
  const mode = adminAuthMode();

  if (mode === "google") {
    const header = String(req.headers.authorization || "");
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    try {
      if (!token) throw new Error("No token");
      req.adminEmail = await verifyGoogleAdmin(token);
      return true;
    } catch (error) {
      await slowDown();
      const notAllowed = /Not an admin email/.test(error.message);
      res.status(notAllowed ? 403 : 401).json({
        error: notAllowed ? "This Google account is not allowed to use the admin page." : "Please sign in with Google again.",
      });
      return false;
    }
  }

  if (mode === "password") {
    const expected = process.env.ADMIN_PASSWORD;
    const given = String(req.headers["x-admin-key"] || "");
    // Compare hashes so the check takes the same time whatever was typed.
    const a = createHash("sha256").update(given).digest();
    const b = createHash("sha256").update(expected).digest();
    if (!given || !timingSafeEqual(a, b)) {
      await slowDown();
      res.status(401).json({ error: "Wrong admin password." });
      return false;
    }
    return true;
  }

  res.status(500).json({ error: "Admin login is not set up. Add GOOGLE_CLIENT_ID and ADMIN_EMAILS in Vercel." });
  return false;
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
