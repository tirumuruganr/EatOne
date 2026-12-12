# EAT ONE — Vercel + Supabase

This version stores orders permanently in Supabase instead of `data.json`.

## 1. Create Supabase project
Create a project in Supabase.

## 2. Create database
Open Supabase -> SQL Editor.
Copy and run all SQL from:

`supabase-schema.sql`

This creates:
- Sequential Order IDs: `EO-ORD-00001`, `EO-ORD-00002`, ...
- Sequential Invoice IDs: `EO-INV-00001`, `EO-INV-00002`, ...
- Permanent order storage.
- Payment status and invoice association.

## 2b. Existing database? Run the UTR upgrade
If your `orders` table already exists, also run `supabase-migration-utr.sql` once in the SQL Editor.
It adds the UTR columns and is safe to run again. Run it BEFORE deploying this version.

## 3. Deploy to Vercel
Import this project into Vercel.

In Vercel Project Settings -> Environment Variables add:

`SUPABASE_URL`
`SUPABASE_SERVICE_ROLE_KEY`
`GOOGLE_CLIENT_ID` and `ADMIN_EMAILS`  (Google sign-in for /admin; see HANDOVER.md section 2)
`ADMIN_PASSWORD`  (only until Google sign-in is set up)

Use the values from your Supabase project. Add them for Production and Preview.

IMPORTANT: The Service Role Key and Admin Password are used only inside `/api` serverless functions.
Never put them in a `VITE_...` environment variable and never expose them in frontend code.

Redeploy after adding environment variables.

## Workflow
1. Customer fills the box and taps "Place order & pay".
2. `/api/orders` works out prices and shipping on the server and saves the order in Supabase
   with the next sequential `EO-ORD-xxxxx`.
3. Customer pays the shown amount by UPI (button on phones, QR code on computers).
4. Customer enters the 12-digit UTR; `/api/payment` saves it (phone must match the order,
   one UTR can't be used twice). Status becomes `utr_submitted`.
5. Admin opens `/admin`, signs in with Google, sees the payments to check, finds the UTR + amount in the bank app.
6. Admin taps "Approve payment & make invoice": `/api/invoice` marks it paid and creates the next
   sequential `EO-INV-xxxxx`; the invoice PDF (order ID, invoice number, products, shipping, total)
   downloads immediately.
7. Admin taps "Send invoice on WhatsApp" and attaches the PDF.

Prices live in `src/shared/catalog.js` (used by both the website and the API).

## Local development
Vercel serverless `/api` functions are best tested with Vercel CLI (`vercel dev`).
Alternatively deploy a Preview Deployment to Vercel and test there.
