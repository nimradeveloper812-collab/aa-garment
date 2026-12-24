# aa-garment

AA Garments is a mobile storefront built with Vite, React, Tailwind and Supabase.

## Managing products

Open `Start Admin.cmd` on the configured Windows computer, or visit `/admin` on the store and sign in with the authorised owner account. On a phone, tap the menu below the logo.

1. Open **Products** and search by name, size or colour. Choose **Quick edit** to change prices, stock or visibility. Clear the sale price to end a sale.
2. Choose **Edit** for a full product or **Add product** to start a new one. Select a category or create one on the same page. Saving a category adds it immediately.
3. In **Sizes & colours**, select standard sizes or choose **Bra sizes** and select bands and cups separately. Select colours or type a new one and tap **Add**. Use **Available combinations** to remove options the shop never sells. Keep temporary sellouts selected.
4. Open **Photos** and tap **+** beside a colour to add its JPG, PNG or WebP photo. For existing images, choose **Photo colour** under the photo. Each colour can have one linked photo. **General photo** keeps extra views in the gallery. **Set cover** chooses the first shop photo. Replacing or moving an image keeps its colour. Uploaded product photos are public, even on hidden listings. Removing a photo from the listing leaves the original file in storage.
5. In **Stock & visibility** or **Quick edit**, turn on **Track stock by size and colour**. Each option starts at zero. Enter units for each size under its colour. For example, you can have 3 in Black 34B and 0 in Pink 34B. Use **Set all** for a common starting quantity or select one colour and use **Set shown sizes**. Adjust any exceptions before saving. With tracking off, use **In stock** to manage the whole product manually.
6. Check **Shop preview**. Keep **Show in shop** off to save a hidden product. Tap **Save product**. The connected storefront displays samples while there are no visible products. Publishing the first product replaces all the samples.

For practice, run `npm run offline` and open `Admin Preview.html` beside `Preview.html` and `public/`. Only the practice catalogue is editable there. Saves use that browser's local storage and never publish to the connected shop. Use **View store** to see the result. Test orders in the offline preview deduct quantities from that practice catalogue.

## How stock works

- Zero units displays **Sold out** on that option. When every option is empty, the whole product shows **Sold out**. Save a positive count to restock it.
- Adding to cart reserves nothing. A successful order deducts the ordered units immediately, including orders awaiting payment verification. A cancelled order restores them once for options still tracked. Reopening the order checks and deducts stock again. Payment rejection alone does not cancel an order. Inspect returned goods before adding them back manually.
- Renamed or newly added options start at zero. Removed options lose their counts when saved. Turning tracking off and saving clears all counts for the product and ends automatic restoration of earlier orders. If another order or edit changed the stock while you were editing, reload before entering your changes again.

For an existing Supabase project with migrations 001 through 004 already applied, run only [005_variant_stock.sql](supabase/migrations/005_variant_stock.sql) once before enabling tracking in the connected admin. Existing products keep their manual availability until you enter counts. The public catalogue includes quantities for visible products. Only the owner can set them. Checkout locks and updates products within the order transaction.

## Low stock alerts

1. Open **Products → Quick edit** or **Stock & visibility** in the full editor. Turn on **Track stock by size and colour**.
2. Set **Low stock alert** for this product and save. The default is 3. With that setting, any individual size, cup and colour with 1–3 pieces left triggers an alert, even if other colours have plenty. Enter 0 to disable alerts for that product. Sold-out options remain separate.
3. The admin bell counts options and puts the lowest quantity first. Choose an alert to edit that exact quantity. **Products → Low stock** filters the product list. Restocking above the limit clears an alert and allows a new notification if the option runs low again.
4. The signed-in admin listens for order changes and checks the catalogue every minute and when the window regains focus. Current alerts appear on the overview and Products page on the next visit. On supported browsers, open the bell and enable **Browser notifications** to see new alerts while the connected admin tab is open in the background. Closing the tab stops delivery. The offline practice version uses in-panel notifications only.

To save custom limits on a connected shop with migration 005 already installed, run [006_low_stock_alerts.sql](supabase/migrations/006_low_stock_alerts.sql) once. The default of 3 also works with 005 alone. Apply 005 first if the shop is still on 004.

## Development

Product images are stored in the existing `products.images` array. A colour-specific entry adds an encoded `#aa-colour=` fragment to its storage path. The shared helpers in `src/lib/productPhotos.js` remove the fragment before requesting the file. Untagged paths remain general photos. Photo assignments use the original database schema.

Use Node 24. Run `npm ci`, copy `.env.example` to `.env.local` and set the public Supabase project URL and publishable key. Never commit passwords, secret keys or service credentials. Run `npm run dev`. For an offline sample catalogue run `npm run offline` and open Preview.html beside the public directory.

For a fresh Supabase project only, disable public and anonymous signups, run the numbered scripts in supabase/migrations in order, create the owner in Auth, substitute the confirmed UID in supabase/setup/register-admin.sql in SQL Editor and run supabase/tests/verify.sql. Do not reinstall on an initialized database.

## Render Static Site

Use branch main, root directory empty, build command `npm ci && npm run build`, publish directory `dist`. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Render. VITE_SITE_URL is optional when RENDER_EXTERNAL_URL is set. Add a rewrite from `/*` to `/index.html`. After verifying a custom domain in Render, set VITE_SITE_URL to its HTTPS origin and rebuild. Rebuild after catalogue changes to update the sitemap.

## Launch checks

Refresh the shop, tracking and protected admin routes directly. Check anonymous access and owner sign-in. Confirm delivery charges, payment destinations, support details and product availability before accepting orders. Test checkout, private proof access, tracking and sign-out with controlled data. Courier booking is pending integration.
