# Progress log

Daily log for turning the Soundistilled site into a full online store.
Each session reads this first and adds a dated entry. **Final draft target: 2026-12-29.**

Branch: `claude/ecommerce-store-rjrhu6` (main is untouched and still has the static site).

---

## 2026-12-20 (day 2): users, shop, cart, checkout, orders, services

### Done
- **Users page** (Admin › Users): add people with email + password, rename, change or set
  passwords, remove (not yourself, not the last user). No public sign-up. Changing a
  password signs out older sessions (`AdminUser.passwordChangedAt`).
- **ADMIN_PASSWORD sync**: the seed applies `ADMIN_PASSWORD` again whenever its value
  changes in Vercel (remembers a hash of the last applied value in `Setting`
  `_envAdminPasswordHash`), but keeps a password changed in the portal until then.
  The earlier password-fix.patch wasn't reachable from this session, so this was written fresh.
- **Storefront** (`/shop`): search, brand, stock type, in-stock and sort filters, pages;
  category pages include sub-categories; product pages with gallery, facts, related items,
  WhatsApp/email enquiry. Location picker in the header (cookie `sd_region`); prices use the
  location's own price when set. Only published products show. Non-official items carry the label.
- **Currency** setting (naira or US dollar) in Admin › Settings; admin prices follow it.
- **Cart and checkout**: cart in a cookie (ids + quantities only), checkout form, stock taken
  in a transaction, customer order page behind a secret link (`/shop/order/<id>?t=...`).
- **Payments**: bank transfer (shop's bank details from Settings), Paystack and Flutterwave
  (start, verify with the provider on return, signed webhooks at
  `/api/payments/paystack-webhook` and `/api/payments/flutterwave-webhook`). Each method shows
  only once set up (see `.env.example`). Delivery fee is "to be confirmed" (location pricing TBD);
  the admin can add it on the order.
- **Admin Orders**: list, search (SD-1001, name, email, phone), filters; order page to set status,
  payment, delivery fee, team notes. Cancelling restocks.
- **Services** (`/services`, `/services/<slug>`): six services with placeholder copy from the old
  site; enquiry form (event date + venue for rentals and live sound; rentals are enquiry only).
  **Admin Enquiries** page. Dashboard shows new orders, unpaid orders and new enquiries.
- **New home page** at `/home` (hero, featured products, categories, services). `/` still serves
  the original site; at launch, drop the `/` and `/index.html` rewrites in `next.config.ts`.
- Verified locally on Postgres: build; admin smoke test; scripted tests for users/passwords,
  location prices, cart, checkout (bad input refused, order placed, cart emptied, stock down,
  secret link needed), Paystack path with a fake key (falls back cleanly), unsigned webhooks
  refused, admin order update (delivery fee, cancel restocks), enquiry form.
  Not tested against real Paystack/Flutterwave (no keys, by design).

### Push problem
This scheduled session could not push: the git proxy said the repo isn't in this routine's
sources. The day's commits were saved as patch files instead (see the 8 AM message). The next
session with repo access should apply them (`git am`) on top of `7118307`.

### Next
- Customer accounts (order history), order emails (needs an email service: ask Nix).
- Swap `/` to the new home page at launch; link the old pages to the shop meanwhile.
- Mobile check of every page, accessibility pass, SEO (sitemap, product metadata).
- Delivery fees once location pricing is decided; Flutterwave/Paystack live test with real keys.

### Open questions for Nix
- Add the repo to the daily routine's sources so it can push.
- Bank details for bank transfer (the client enters them in Settings).
- Email service for order emails (e.g. Resend), or skip emails for the draft?

---

## 2026-12-19 (day 1, part 3): Vercel variable fixes

Nix connected a public Blob store; Vercel added only `BLOB_STORE_ID` and
`BLOB_WEBHOOK_PUBLIC_KEY` (no `BLOB_READ_WRITE_TOKEN`), and no database variables appeared.

### Done
- Blob works with either setup. `@vercel/blob` 3 signs in with Vercel's OIDC token plus
  `BLOB_STORE_ID` for server calls; browser uploads use presigned URLs
  (`handleUploadPresigned` / `uploadPresigned`) in that case, and client tokens when a
  read-write token exists. `src/lib/storage/index.ts` → `uploadMode()`.
- Database names: `src/lib/database-url.ts` accepts `DATABASE_URL`, `POSTGRES_PRISMA_URL`,
  `POSTGRES_URL` (+ `DATABASE_URL_UNPOOLED`, `POSTGRES_URL_NON_POOLING`), with or without a
  prefix. The build wraps Prisma commands in `scripts/with-db-env.ts` and fails with a clear
  "connect a database" message if none is set.
- Verified: build; deploy build with prefixed `STORAGE_DATABASE_URL*`; migrations with only
  `POSTGRES_PRISMA_URL`; app running in store-id mode (photo field hidden on create, upload
  route refuses signed-out requests and bad paths, reaches Blob sign-in); local smoke test.
  Real OIDC sign-in can only be tested on Vercel.

### Waiting on Nix
- Connect a Neon database to the project (none is connected yet), add `SESSION_SECRET`,
  `ADMIN_EMAIL`, `ADMIN_PASSWORD`, redeploy the branch preview, check `/admin`, then merge.

---

## 2026-12-19 (day 1, part 2): ready for Vercel

Nix wants the store on their existing Vercel project for this repo (it serves `main`, the
static site, today) and chose to set it up for Vercel.

### Done
- Database is now **Postgres** everywhere (Neon on Vercel). `DATABASE_URL` (pooled) for the app,
  `DATABASE_URL_UNPOOLED` (direct) for migrations: the names the Neon integration sets.
  SQLite migrations replaced by one Postgres `init` migration. Product search is case-insensitive.
- **Vercel Blob** photo storage, chosen automatically when `BLOB_READ_WRITE_TOKEN` is set.
  Photos upload from the browser straight to Blob (avoids Vercel's 4.5 MB request limit);
  the token route only serves signed-in admins and product photo paths, and the server
  checks each returned URL before linking it. Local disk is still the fallback for development.
  On Vercel, photos are added on the product page after the first save.
- `vercel.json`: framework Next.js, build command `npm run vercel-build`
  (`prisma generate && prisma migrate deploy && prisma db seed && next build`).
- Seed is safe on every deploy: starting categories/locations only go into empty tables, and
  the admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD` is only created if missing.
- Old static site moved to `public/legacy-site/` and served at its old addresses by rewrites
  (`/`, `/index.html`, `/Contact.html`, `/style.css`, `/imgs/*`, `/favicon_io/*`). The home page
  is byte-for-byte the old one, so merging won't change what visitors see. The placeholder
  storefront page was removed.
- README has a "Vercel setup" section with the exact steps and variable names.
- Verified: build clean; smoke test passes against Postgres; old pages return 200; Blob mode
  checked with a stand-in token (signed-out token requests refused, bad paths refused,
  foreign URLs not linked, upload token issued for a valid path); `npm run vercel-build` run
  twice on an empty database (first applies migration + seeds, second changes nothing).

### Waiting on Nix (then merge to main)
Do the 4 steps in README "Vercel setup" (Neon database, public Blob store, `SESSION_SECRET` +
`ADMIN_EMAIL` + `ADMIN_PASSWORD`, redeploy the branch preview), check `/admin` on the preview
link, then say so. Merging is held until then so the live site doesn't get a failed build.
Not tested here against real Neon/Blob (no access from this environment).

### Added to Next
- An in-app "change my password" page, so the first password set in Vercel can be replaced.

---

## 2026-12-19 (day 1): admin portal and database

### Done
- Checked the repo: `main` only has the static site (`index.html`, `Contact.html`, `style.css`,
  `imgs/`, `favicon_io/`). Nix confirmed this is the starting point. Moved it unchanged into
  `legacy-site/` so the new app can live at the repo root (later moved to `public/legacy-site/`).
- New app: Next.js 16 (App Router, TypeScript), Prisma 6, SQLite locally (switched to Postgres in part 2).
- Database tables: products, categories (nested), product↔category links, product photos
  (ordered), brands, series, regions and per-region prices, settings, admin users.
- Seeded 69 categories from the brief and the 36 Nigerian states + FCT as pricing locations.
- Admin login: email + password, bcrypt-hashed in the database, signed session cookie
  (7 days), basic lockout after 5 wrong tries for 15 minutes.
- Admin pages: dashboard, products (list, search, filters, add, edit, delete), photo manager
  (multi-upload, drag-and-drop or Earlier/Later buttons, "make main photo", alt text, remove),
  prices by location on each product, categories (add, rename, move, delete), brands, series,
  locations, settings.
- "Black market" line: per Nix, this means products not from official stores. Added a product
  **source** (`OFFICIAL` / `NON_OFFICIAL`); brand is optional. The shop label is
  **"Non-official stock"** (editable in Settings); the admin shows
  **"Non-official stock (black market)"**, as Nix asked.
- Kept the old look for later: logo copied to `public/logo.jpeg`; navy `#00162a`, dark violet
  `#9400d3`, maroon `#531520` are in `src/app/globals.css` and `src/lib/site-content.ts`.
  Services and contact details from the brief are in `src/lib/site-content.ts`.
- Accessibility: labelled fields, error messages tied to fields, skip link, visible focus,
  keyboard-usable photo reordering (buttons, not only drag), live announcements.
- Verified: `npm run build` is clean, migrations and seed run, and `scripts/smoke-test.mjs`
  passes (sign in, wrong password refused, brand, series, product with 2 photos, photos served,
  reorder, Lagos price, list/search/filter).

### Decisions
- Photos are stored in `storage/uploads/` and served by `/uploads/...` instead of
  `public/uploads`, because Next.js doesn't serve files added to `public/` after a build.
- Admin credentials live in the database (seeded from `.env`) so more staff accounts and
  password changes don't need a redeploy.
- Category interpretation: under Speakers, Active and Passive each hold the use cases
  (Live Sound Packages, Installation, Touring, Club, Portable, Wedges); the other speaker types
  sit directly under Speakers. Mixers: Digital/Analogue › Powered/Unpowered. Microphones:
  Wired/Wireless › Dynamic/Condenser. All editable in the admin.
- Amplifier classes seeded as A, AB, B, C, D, E, F, G, H.

### Next
1. Storefront: home page in the old site's style, category pages, product page with photo
   gallery, search, brand/series pages, "Non-official stock" badge.
2. Cart and checkout (needs the payment provider decision below).
3. Location-based pricing on the storefront (pick location, show the right price).
4. Orders in the admin; services pages (acoustic design, live sound, training, rentals,
   consultancy) with an enquiry form.
5. Hosting and deployment (needs the decisions below).

### Open questions for Nix
- **Domain:** hosting is Vercel (Nix's existing project). Which domain should the store use?
- **Payments:** Paystack, Flutterwave, or both? Also pay on delivery or bank transfer?
- **Locations for pricing:** are states the right level, or a few delivery zones
  (e.g. Lagos Mainland, Lagos Island, rest of Nigeria)? Do prices differ, or only delivery fees?
- **Currency:** naira only, or also USD for some buyers?
- **Product type:** what should "type" mean (e.g. "Line array speaker"), or is a free-text field fine?
- **Category tree:** does the Speakers layout above match how the client thinks about it?
- **Rentals:** should event rental items be bookable online with dates, or enquiry only?
