# AA Garments payments and hosting

The site uses one Cloudflare Worker with Static Assets. It serves the shop and handles the same-origin `/api/*` requests. Supabase holds the shop data, passwords through Auth, order updates through Realtime and private receipts through Storage. No persistent disk or separate Node server is required.

## 1. Prepare Supabase

Use a separate Supabase project for testing. Back up the production database and Storage files before an upgrade. For an existing store, pause checkout by clearing the delivery fee in Settings. Plan the database and Worker release together. Migration 007 replaces the checkout and tracking functions used by older versions.

- **Existing project** — Check which scripts have already run. Apply only missing scripts from [supabase/migrations](supabase/migrations) once each in numeric order. A shop on 004 needs [005](supabase/migrations/005_variant_stock.sql), [006](supabase/migrations/006_low_stock_alerts.sql) and [007](supabase/migrations/007_manual_payments.sql). A shop on 006 needs only 007. Keep the existing owner account.
- **New project** — Run 001 through 007 in SQL Editor. Create and confirm the owner under Authentication → Users. Replace the UID placeholder in [register-admin.sql](supabase/setup/register-admin.sql) in SQL Editor and run it once. Keep the owner's password out of SQL, code and chat.
- **Both** — Disable public signups and anonymous sign-ins. Keep Supabase Auth rate limits enabled. Use a strong, unique owner password. Check that the `orders` table is included in `supabase_realtime`. Run [verify.sql](supabase/tests/verify.sql) as postgres and require the success message. The permission test rolls back.

Migration 007 adds payment switches, sender details, the receiving account at purchase time, rejection reasons, a history of transaction IDs and an audit trail. It maps previous COD, awaiting verification and verified payments to COD Pending, Under Verification and Paid. Historical rejected payments and existing images are preserved. The private `payment-screenshots` bucket accepts new JPG and PNG files up to 3 MB. Only the Worker accepts customer uploads. The signed-in admin reads proofs using Storage policies.

The database calculates product prices, discounts, delivery, stock and totals again when placing the order. If the reviewed amount or destination changes, the order fails and stock stays unchanged. A customer who has already transferred money should contact the shop before paying again.

## 2. Configure the two environments

Use Node 24 and `npm ci`. For local testing, copy [.env.example](.env.example) to `.env.local` if the file does not exist. Fill it using the test project. Keep this file private. The local app writes to whichever Supabase project these settings point to.

| Name | Where to set it | Value |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Vite build and Worker runtime | Supabase project URL, without a trailing slash |
| `VITE_SUPABASE_ANON_KEY` | Vite build and Worker runtime | Publishable key or legacy anon key for that project |
| `VITE_SITE_URL` | Vite build | Store HTTPS origin for the sitemap. May be blank during local tests |
| `SUPABASE_SECRET_KEY` | Worker secret and local server only | Supabase backend secret key (`sb_secret_…`) or legacy service role JWT |

The two Supabase public values must match in the build and runtime. Only public values belong in variables starting with `VITE_`. Never put the server key in the browser bundle, the repository, the dashboard's public build variables or a message. Rotate any secret that has been shared. Supabase Auth handles password hashing.

## 3. Run locally

- `npm run dev` starts Vite with the same Worker handler on loopback. `npm run cloudflare:dev` builds the shop and starts Wrangler locally. Use localhost for sign-in. The Worker uses secure, HttpOnly, SameSite cookies and checks admin membership. The owner panel uses a short-lived access token in memory for Supabase queries and Realtime. Row-level permissions and payment procedures check the owner on the server.
- `npm test` runs all migrations in isolated PostgreSQL via PGlite, with Supabase roles and Storage tables simulated, then runs Worker checks with mocked network responses. No production account or payment is involved.
- `npm run build`, `npm run offline`, then `npm run test:browser` test the built login, mock connected flows and practice catalogue. Configure the public Supabase build values first. The scripts use installed Edge by default. In PowerShell use `$env:TEST_BROWSER='chrome'` for installed Chrome.
- `npm run cloudflare:check` after a build checks the Worker bundle and bindings without publishing. `npm run preview` is a static preview only. The offline HTML files use sample transactions and a practice catalogue. Never use them to accept funds.

## 4. Deploy when approved

1. Choose a **Worker** with Static Assets in Cloudflare. [wrangler.jsonc](wrangler.jsonc) binds `dist` to `ASSETS`, routes admin and API requests through [worker.js](worker.js) first and configures the four rate limits. Keep the shop and API on one HTTPS origin. Exclude `/admin*` and `/api/*` from any custom cache rules.
2. For a CLI release, run `npx wrangler login` and `npx wrangler whoami` to check the account. Confirm that the Worker name `aa-garments` is available or already belongs to this shop. From the project root, set the three runtime values using the prompts below. On a new Worker, Wrangler may ask to create it. Supply the secret only at the private prompt.

   ```sh
   npx wrangler secret put VITE_SUPABASE_URL
   npx wrangler secret put VITE_SUPABASE_ANON_KEY
   npx wrangler secret put SUPABASE_SECRET_KEY
   ```

3. Set the public build values locally for the intended project. Run `npm run build`, `npm run cloudflare:check`, then `npm run cloudflare:deploy` to publish. For future Git-based Worker builds, set the three public variables separately in Cloudflare Build settings, use `npm run build` and deploy with `npx wrangler deploy`. Keep the server secret only in the Worker's runtime settings.
4. Check the generated HTTPS URL. Connect the custom domain when ready and set `VITE_SITE_URL` to its actual origin. Rebuild after domain or catalogue changes to refresh the sitemap. Review any previous host's automatic deploys and traffic routing before switching the production domain.

## 5. Test the connected shop before opening

Use the test project with a visible product and stock. Until the first visible product is published, the shop shows the sample catalogue. Test with controlled orders, dummy screenshots and test account details. Recheck the actual account titles, numbers, IBAN, prices, WhatsApp and delivery fee with the owner before enabling production checkout. Existing complete transfer accounts start enabled after migration. Switch off any that have not been confirmed.

| Check | Expected outcome |
| --- | --- |
| Access | A new private window visiting `/admin/payments` goes to `/admin/login`. A non-owner cannot read orders, audit records or proof files. Check sign-out too. |
| COD | An order starts New and COD Pending. Delivery alone leaves it pending. Confirm cash collection once to mark Paid. |
| Transfer | For each enabled method, verify the account and exact PKR amount. Enter sender name, Pakistani mobile and transaction ID. Test with and without a proof. Check that the admin list updates without refreshing. |
| Duplicate | Reusing the same ID on the same method fails even with different letter case. A different method can use that ID. |
| Reject and correct | Reject with a reason. At `/track`, enter the order number and phone. Confirm the reason appears, then submit a new ID. The original stays reserved and the order returns to Under Verification without another stock deduction. |
| Approve | Verify the deposit outside the website before confirming. Review the activity history, amount on the dashboard and filtered CSV. No transfer becomes Paid automatically. |
| Cancel or refund | Cancellation restores tracked stock once. Rejection alone keeps the order open. Record a completed refund separately. The website does not transfer money or book a courier. |

The admin overview uses Pakistan time. Verified payments sum orders currently marked Paid. Pending verification and COD to collect exclude cancelled and previously returned orders. Realtime is backed by a one-minute refresh. The Worker throttles login, checkout, tracking/correction and price quotes by IP. The database also limits one phone to five new orders per hour. Monitor Cloudflare and Supabase usage, database performance and private Storage growth before large campaigns. Local checks are not a load test.
