# aa-garment

AA Garments is a mobile storefront built with Vite, React, Tailwind and Supabase.

## Managing products

Open `Start Admin.cmd` on the configured Windows computer, or visit `/admin` on the store and sign in with the authorised owner account. On a phone, tap the menu below the logo.

1. Open **Products** and search by name, size or colour. Choose **Quick edit** to change prices, stock or visibility. Clear the sale price to end a sale.
2. Choose **Edit** for a full product or **Add product** to start a new one. Select a category or create one on the same page. Saving a category adds it immediately.
3. In **Sizes & colours**, select standard sizes or choose **Bra sizes** and select bands and cups separately. Select colours or type a new one and tap **Add**. Open **Available combinations** to switch off individual options such as 34B in pink.
4. Open **Photos** and tap **+** beside a colour to add its JPG, PNG or WebP photo. For existing images, choose **Photo colour** under the photo. Each colour can have one linked photo. **General photo** keeps extra views in the gallery. **Set cover** chooses the first shop photo. Replacing or moving an image keeps its colour. Uploaded product photos are public, even on hidden listings. Removing a photo from the listing leaves the original file in storage.
5. Check **Shop preview** and **Visibility**. Keep **Show in shop** off to save a hidden product. Switch off **In stock** to show a visible product as sold out. Tap **Save product**. The connected storefront displays samples while there are no visible products. Publishing the first product replaces all the samples.

For practice, run `npm run offline` and open `Admin Preview.html` beside `Preview.html` and `public/`. Only the practice catalogue is editable there. Saves use that browser's local storage and never publish to the connected shop. Use **View store** to see the result.

## Development

Product images are stored in the existing `products.images` array. A colour-specific entry adds an encoded `#aa-colour=` fragment to its storage path. The shared helpers in `src/lib/productPhotos.js` remove the fragment before requesting the file. Untagged paths remain general photos. No database migration is needed.

Use Node 24. Run `npm ci`, copy `.env.example` to `.env.local` and set the public Supabase project URL and publishable key. Never commit passwords, secret keys or service credentials. Run `npm run dev`. For an offline sample catalogue run `npm run offline` and open Preview.html beside the public directory.

For a fresh Supabase project only, disable public and anonymous signups, run the numbered scripts in supabase/migrations in order, create the owner in Auth, substitute the confirmed UID in supabase/setup/register-admin.sql in SQL Editor and run supabase/tests/verify.sql. Do not reinstall on an initialized database.

## Render Static Site

Use branch main, root directory empty, build command `npm ci && npm run build`, publish directory `dist`. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Render. VITE_SITE_URL is optional when RENDER_EXTERNAL_URL is set. Add a rewrite from `/*` to `/index.html`. After verifying a custom domain in Render, set VITE_SITE_URL to its HTTPS origin and rebuild. Rebuild after catalogue changes to update the sitemap.

## Launch checks

Refresh the shop, tracking and protected admin routes directly. Check anonymous access and owner sign-in. Confirm delivery charges, payment destinations, support details and product availability before accepting orders. Test checkout, private proof access, tracking and sign-out with controlled data. Courier booking is pending integration.
