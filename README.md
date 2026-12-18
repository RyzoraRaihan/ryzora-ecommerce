# RYZORA E-commerce — Next.js + Supabase

A responsive storefront and admin workspace scaffold for RYZORA.

## Connected Supabase project
- Project ref: `snirtqayojlyqrtwlpbf`
- URL: `https://snirtqayojlyqrtwlpbf.supabase.co`
- Region: Mumbai (`ap-south-1`)
- Database is separate from STOCKORA.

## Setup
1. Install Node.js 20.9+.
2. Copy `.env.example` to `.env.local`.
3. Add the RYZORA publishable key from Supabase Dashboard → Project Settings → API Keys.
4. Run:
   ```bash
   npm install
   npm run dev
   ```
5. Open http://localhost:3000.

## Features in this starter
- RYZORA storefront landing page and product listing
- Product details page
- Supabase email/password signup and login
- Admin route protected by `user_roles.role = 'admin'`
- Admin dashboard, product create/edit/delete, product image upload, order status management
- Checkout calls the deployed `checkout` Edge Function (COD only)
- Uses the existing `product-images` public Storage bucket

## First admin
Sign up with `raihan.khajatelecom@gmail.com`. The database signup trigger assigns the `admin` role to that exact email on signup. If the account already existed before the trigger change, an admin must assign the role through a trusted Supabase admin process.

## Security notes
- Only the publishable key belongs in `.env.local` / browser configuration.
- Never put Supabase secret/service-role keys in `NEXT_PUBLIC_*`, source files, or the browser.
- Admin authorization is checked on the server and again by database RLS.
- Customer checkout runs through the Edge Function; browser code does not write orders directly.

## Current scope / remaining production work
- COD only; bKash/Nagad/card gateway integration is not configured.
- Category CRUD UI is not yet included; the existing Storage bucket supports admin-only image uploads.
- Delivery fee is currently zero in checkout RPC; configure a delivery-fee rule before launch.
- Add order tracking, password reset, email templates, SEO metadata, analytics, privacy/return policies and production domain configuration.
- Run `npm install`, `npm run build`, then test sign-up, admin access, product CRUD and COD checkout before publishing.

## Supabase types
Run `supabase gen types typescript --project-id snirtqayojlyqrtwlpbf > lib/database.types.ts` when Supabase CLI is installed and authenticated.
