import { adminAuthMode } from "./_lib.js";

// GET /api/admin-config
// Tells the admin page which login to show. The Google client ID is public by design
// (Google shows it in the sign-in pop-up); it is not a secret.
export default function handler(req, res) {
  const mode = adminAuthMode();
  res.status(200).json({
    mode,
    googleClientId: mode === "google" ? process.env.GOOGLE_CLIENT_ID : null,
  });
}
