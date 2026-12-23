# RYZORA E-commerce

RYZORA's storefront and admin workspace built with Next.js and Supabase.

## Connected services

- GitHub: https://github.com/RyzoraRaihan/ryzora-ecommerce
- Vercel project: https://vercel.com/ryzoraraihan/ryzora-ecommerce
- Production site: https://ryzora-ecommerce.vercel.app
- Supabase project: `RYZORA-Ecommerce` (`snirtqayojlyqrtwlpbf`, Mumbai / `ap-south-1`)
- The RYZORA database is separate from STOCKORA.

## Features

- Premium dark storefront with Flash Sale and category filtering
- Product detail pages, cart quantity controls and Cash on Delivery checkout
- Supabase email/password signup, login, sign-out and password reset
- Admin dashboard, product create/edit/delete, category management and order status updates
- Product image upload to the public `product-images` Storage bucket
- Server-side admin checks and database Row Level Security
- Checkout Edge Function validates the signed-in user and delegates order creation to a database RPC that recalculates prices and checks stock
- SEO metadata, robots.txt and a dynamic product sitemap

## First admin account

Create an account through `/auth/signup` using the configured owner email. The database trigger assigns the `admin` role to `raihan.khajatelecom@gmail.com` when that account is created. The account has not yet been registered in this Supabase project, so the first signup is still required.

## Local setup

1. Install Node.js 20.9 or newer.
2. Copy `.env.example` to `.env.local`.
3. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `NEXT_PUBLIC_SITE_URL`.
4. Run `npm install`, then `npm run dev`.
5. Run `npm run build` before production release.

Only the publishable key belongs in browser configuration. Never expose a Supabase secret/service-role key in `NEXT_PUBLIC_*` variables or client code.

## Transactional email

The checkout Edge Function sends a customer order confirmation and full itemized invoice when both Supabase Edge Function secrets are configured:

- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL` (must be a sender address on a domain verified in Resend)

Add these under Supabase Dashboard → Edge Functions → Secrets. Vercel environment variables are not automatically shared with Supabase Edge Functions. The `onboarding@resend.dev` sender is for Resend testing and is not a production sender for arbitrary customer addresses.

## Before public launch

- Checkout currently supports Cash on Delivery only; bKash, Nagad and card gateway integrations are not connected.
- Delivery fee is currently BDT 0 in the checkout database function and must be configured before charging delivery.
- Configure the Supabase Auth redirect URL allowlist for the production domain and password-reset callback.
- Add final customer support, privacy, shipping, return/refund and terms pages.
- The official RYZORA logo is stored at `public/ryzora-logo.png` and is used in the header, footer and site icon.
- Test signup, admin access, product/category management, image upload, cart and COD checkout with a real test account before launch.
