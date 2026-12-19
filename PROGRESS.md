# Progress log

Daily log for turning the Soundistilled site into a full online store.
Each session reads this first and adds a dated entry. **Final draft target: 2026-12-29.**

Branch: `claude/ecommerce-store-rjrhu6` (main is untouched and still has the static site).

---

## 2026-12-19 (day 1): admin portal and database

### Done
- Checked the repo: `main` only has the static site (`index.html`, `Contact.html`, `style.css`,
  `imgs/`, `favicon_io/`). Nix confirmed this is the starting point. Moved it unchanged into
  `legacy-site/` so the new app can live at the repo root.
- New app: Next.js 16 (App Router, TypeScript), Prisma 6, SQLite locally, Postgres-ready schema.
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
- **Hosting and domain:** where will it run, and on which domain? This decides the database
  (managed Postgres) and photo storage (e.g. Cloudinary or S3).
- **Payments:** Paystack, Flutterwave, or both? Also pay on delivery or bank transfer?
- **Locations for pricing:** are states the right level, or a few delivery zones
  (e.g. Lagos Mainland, Lagos Island, rest of Nigeria)? Do prices differ, or only delivery fees?
- **Currency:** naira only, or also USD for some buyers?
- **Product type:** what should "type" mean (e.g. "Line array speaker"), or is a free-text field fine?
- **Category tree:** does the Speakers layout above match how the client thinks about it?
- **Rentals:** should event rental items be bookable online with dates, or enquiry only?
