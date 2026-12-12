import { db, supabaseConfigured } from "./_lib.js";

// GET /api/keepalive
// Run automatically by Vercel every day (see "crons" in vercel.json) so the free Supabase
// database always has some activity and is not paused after 7 quiet days.
// It only reads one order id and returns {"ok":true}; it changes nothing.
// If a CRON_SECRET environment variable is set in Vercel, only Vercel's scheduler can call it.
export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ ok: false });
  }
  if (!supabaseConfigured()) {
    return res.status(500).json({ ok: false, error: "Supabase environment variables are not configured." });
  }
  try {
    await db("orders?select=id&limit=1");
    return res.status(200).json({ ok: true, checkedAt: new Date().toISOString() });
  } catch (error) {
    console.error("Keep-alive failed:", error.message);
    return res.status(502).json({ ok: false, error: "Supabase did not answer. It may be paused: restore it in the Supabase dashboard." });
  }
}
