# aa-garment

AA Garments is a mobile storefront built with Vite, React, Tailwind and Supabase.

## Development

Use Node 24. Run `npm ci`, copy `.env.example` to `.env.local` and set the public Supabase project URL and publishable key. Never commit passwords, secret keys or service credentials. Run `npm run dev`. For an offline sample catalogue run `npm run offline` and open Preview.html beside the public directory.

For a fresh Supabase project only, disable public and anonymous signups, run the numbered scripts in supabase/migrations in order, create the owner in Auth, substitute the confirmed UID in supabase/setup/register-admin.sql in SQL Editor and run supabase/tests/verify.sql. Do not reinstall on an initialized database.

## Render Static Site

Use branch main, root directory empty, build command `npm ci && npm run build`, publish directory `dist`. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Render. VITE_SITE_URL is optional when RENDER_EXTERNAL_URL is set. Add a rewrite from `/*` to `/index.html`. After verifying a custom domain in Render, set VITE_SITE_URL to its HTTPS origin and rebuild. Rebuild after catalogue changes to update the sitemap.

## Launch checks

Refresh the shop, tracking and protected admin routes directly. Check anonymous access and owner sign-in. Confirm delivery charges, payment destinations, support details and product availability before accepting orders. Test checkout, private proof access, tracking and sign-out with controlled data. Courier booking is pending integration.
