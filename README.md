# Soundistilled store

Guides: [developer guide](docs/DEVELOPER.md) (how the code works) and [admin guide](docs/ADMIN-GUIDE.md)
(for the client, with annotated screenshots).

The online store and admin portal for **Soundistilled** (professional sound equipment, Lagos).
The original static site is kept unchanged in [`public/legacy-site/`](public/legacy-site/) and is
still served at its old addresses (`/`, `/Contact.html`, `/imgs/...`) until the new storefront replaces it.

Built with Next.js (App Router, TypeScript) and Prisma on Postgres, hosted on Vercel with
Neon Postgres for the database and Vercel Blob for product photos.

## What's here so far

- **Admin portal** at `/admin` (sign-in required)
  - Products: list with search and filters (category, brand, status, source, out of stock),
    add/edit form, several photos per product with drag-and-drop or button reordering,
    photo descriptions (alt text), prices by location, specifications (one `Label: value` per line,
    shown as a table), **options** (colours, lengths and so on: each with its own stock and
    optional price and SKU; the product's stock is their total), delete.
  - Categories: nested tree (seeded from the client's brief), add, rename, move, delete.
  - Brands and series (product ranges, optionally under a brand).
  - Locations: Nigerian states seeded, add delivery zones, turn on/off.
  - Orders: list with search and filters, order page to change status, mark paid,
    add a delivery fee and keep team notes. Cancelling puts items back in stock.
  - Users and roles: the `ADMIN_EMAIL` account is the **owner**. It is hidden from everyone
    else's Users list and nobody else can change, disable or remove it. Every other user is an
    **Admin** (everything in the portal, including adding users) or **Staff** (products, photos,
    stock, options, categories, brands and series only). Only the owner can disable or turn back
    on an account. Everyone changes their own name and password under My account. No public
    sign-up. A new `ADMIN_PASSWORD` in Vercel replaces the owner's password on the next deploy.
  - **Turn the site off** (owner only, My account): every public page answers 404 and only the
    owner can sign in, until it's turned back on (takes effect within about 15 seconds).
  - Activity (owner only): who added, changed or removed products, orders, discounts, settings and users.
  - Products can be published, moved to draft or deleted in bulk, and copied as a new draft.
  - Orders can also be **entered by the shop** (Orders › Enter an order) for phone, WhatsApp and
    walk-in sales: items come out of stock, any payment way including "paid in person".
  - Reviews: shoppers' reviews wait here for approval (reviews are off until switched on in Settings).
  - Policy pages: delivery, returns, terms and privacy, written here and shown in the shop footer
    and checkout once saved. Each has a full draft written for Soundistilled ("Load the full draft") for the client to check, especially the numbers of days and the warranty.
  - Launch checklist (owner only): what's still needed before going live, never showing secret values,
    and the switch that makes the new store home page the front page (no redeploy).
  - Dashboard: paid sales for today, 7 and 30 days, best sellers, low stock, orders not paid
    after 3 days (they hold stock), reviews to approve.
  - Settings: shop-facing labels for official and non-official stock, currency
    (naira or US dollar), bank details for bank transfer.
- **Storefront** at `/shop` (`/` still shows the original site until launch):
  search and filters, category pages, product pages with photos, specifications, option picker
  and (when on) reviews, delivery location chosen at checkout (prices follow each location's own price; an option's own
  price wins), menu and filters in side panels on phones, cart ("Ask for a quote" turns the cart into a quote request), checkout, order page
  (progress steps, Buy these again), Share on WhatsApp, social links in the footer (Settings).
- **Payments**: bank transfer (shows the shop's bank details), Paystack and
  Flutterwave (each appears at checkout once its key is set; payments are checked
  with the provider before an order counts as paid, plus webhooks).
  See `.env.example`. See [PROGRESS.md](PROGRESS.md).

## Vercel setup

The repo has a `vercel.json` that tells Vercel this is a Next.js app and to run
`npm run vercel-build` (generate Prisma client → apply migrations → seed → build).
`scripts/with-db-env.ts` maps whichever database variables Vercel set to the names Prisma uses.
The seed only adds the starting categories and locations to empty tables, and only creates
the admin if that email doesn't exist, so it is safe on every deploy.

In the Vercel dashboard, in the project linked to this repo:

1. **Database:** Storage tab → Create Database → **Neon** (Serverless Postgres) → create it →
   connect it to this project for **Production, Preview and Development**.
   The app accepts any of these names, with or without a prefix such as `STORAGE_`:
   `DATABASE_URL` / `POSTGRES_PRISMA_URL` / `POSTGRES_URL` (app), and
   `DATABASE_URL_UNPOOLED` / `POSTGRES_URL_NON_POOLING` (migrations; falls back to the first).
   If none is set, the build stops with a message saying to connect a database.
2. **Photos:** Storage tab → Create → **Blob** → name it (e.g. `soundistilled-photos`) →
   choose **Public** access → connect it to this project for all environments.
   Newer stores add `BLOB_STORE_ID` (+ `BLOB_WEBHOOK_PUBLIC_KEY`) and sign in with Vercel's
   built-in OIDC token; older ones add `BLOB_READ_WRITE_TOKEN`. Both work.
3. **Settings → Environment Variables**, for Production and Preview:
   - `SESSION_SECRET`: a random string of at least 32 characters
     (e.g. `openssl rand -hex 32`, or any password generator set to 64 characters).
   - `ADMIN_EMAIL`: the store owner's email. This account has every permission and can't be
     changed by other users, so use the owner's own address (Nix's).
   - `ADMIN_PASSWORD`: their first password (at least 10 characters).
   - `STORE_CURRENCY` (optional, default `NGN`).
4. **Redeploy** so the new variables apply: Deployments → the latest deployment of the
   branch → ⋯ → Redeploy. Then open its preview link and go to `/admin`.

Photos are uploaded from the browser straight to Vercel Blob, so Vercel's 4.5 MB request
limit doesn't apply (each photo can be up to 10 MB).

## Run it locally

Needs Node.js 20 or newer and a Postgres database. The quickest local Postgres is Docker:

```bash
docker run -d --name sd-postgres -e POSTGRES_USER=sd -e POSTGRES_PASSWORD=sd \
  -e POSTGRES_DB=soundistilled -p 5432:5432 postgres:16
```

Then:

```bash
npm install                 # also generates the Prisma client
cp .env.example .env        # then edit .env (see below)
npx prisma migrate dev      # creates the tables
npm run db:seed             # categories, locations, first admin
npm run dev                 # admin at http://localhost:3000/admin
```

With `BLOB_READ_WRITE_TOKEN` empty, photos are saved on disk in `UPLOAD_DIR`.
(`vercel env pull .env` copies the real Vercel values instead, but then you are working on
the live database and photo store.)

In `.env`:

- `SESSION_SECRET`: a long random string. Make one with
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- `ADMIN_EMAIL` / `ADMIN_PASSWORD`: the first admin account, created by the seed.
  The password is stored hashed (bcrypt). Change it after first sign-in by running
  `npm run admin:create -- you@example.com "a new long password"`.

Useful commands:

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build && npm start` | Production build and server |
| `npm run vercel-build` | What Vercel runs: migrations, seed, build |
| `npm run db:migrate` | Apply schema changes in development (creates a migration) |
| `npm run db:deploy` | Apply existing migrations on a server |
| `npm run db:seed` | Seed categories, locations and the admin account (safe to run again) |
| `npm run db:reset` | Wipe the local database and re-seed |
| `npm run db:studio` | Browse the database in the browser |
| `npm run admin:create -- email "password" ["Name"]` | Add an admin or reset a password |
| `npm run lint` | Type-check |

### Smoke test

With the server running, this signs in and creates a brand, series and product with photos,
reorders the photos and sets a location price:

```bash
BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/smoke-test.mjs
```

It adds test records, so run it against a local database, not the live one. The other
scripts work the same way: `roles-test.mjs` (owner, permissions, disabling, My account,
Activity), `account-test.mjs`, `discount-test.mjs`, `import-test.mjs`, `launch-test.mjs`,
`policies-test.mjs`, `reviews-test.mjs`, and `variants-test.mjs` / `manual-order-test.mjs` / `day7-test.mjs` / `day8-test.mjs` (these
also need `DATABASE_URL` and `psql`). `discount-test.mjs` needs discount codes on (Settings > Advanced).
`scripts/browser/day7-browser.mjs`, `day8-browser.mjs` and `day9-browser.mjs` drive headless Chrome with axe-core (see its first lines). Some need a published product
with slug `test-speaker` and bank details in Settings: see the top of each script.

## How things are organised

```
prisma/schema.prisma        Database tables
prisma/seed.ts              Seed: categories, Nigerian states, first admin (safe to rerun)
src/lib/catalog-seed-data.ts  The starting category tree from the brief
src/lib/storage/            Photo storage: Vercel Blob when configured, else local disk
src/lib/settings.ts         Admin-editable settings and their defaults
src/app/admin/              Admin portal (login + pages under (portal)/)
src/app/uploads/            Serves photos saved on local disk
src/app/api/admin/blob-upload/  Issues upload tokens for direct-to-Blob photo uploads
src/proxy.ts                Sends signed-out visitors of /admin to the login page
public/legacy-site/         The original static site, untouched (rewrites in next.config.ts)
vercel.json                 Vercel framework and build command
```

### Data model

- **Product**: name, slug (web address), SKU, description, product type (free text), brand,
  series, price, old price, stock, status (`DRAFT`/`PUBLISHED`), featured, source
  (`OFFICIAL`/`NON_OFFICIAL`), specifications (text), many categories, ordered photos.
- **ProductVariant**: a product's options (name, SKU, own price or empty, stock). Order lines keep
  the option's id (`OrderItem.variantId`) so cancelling puts its stock back.
- **Review**: shopper reviews (`PENDING` until approved).
- **Category**: nested through `parentId` (e.g. Speakers › Active › Touring).
- **Brand**, **Series** (a series can belong to a brand, or have none for non-official stock).
- **Region** + **ProductRegionPrice**: a product can have its own price per location;
  with no row the normal price applies.
- **Setting**: key/value settings (source labels, currency, bank details, announcement, reviews
  on/off; policy page texts under `policy:<slug>`).
- **AdminUser**: admin accounts with hashed passwords.

Money is stored as whole kobo (`Int`) to avoid rounding errors. The store currency is
`STORE_CURRENCY` (default `NGN`).

### Photos

Photos are JPG, PNG, WebP, GIF or AVIF, up to 10 MB each, saved through a small storage
interface (`src/lib/storage/types.ts`):

- **Vercel Blob** (used when `BLOB_READ_WRITE_TOKEN` or `BLOB_STORE_ID` is set): the browser
  asks `/api/admin/blob-upload` for permission to upload one photo (admins only, product photo
  paths only): a client token with a read-write token, or a presigned URL with a store id + OIDC.
  It uploads the file straight to Blob, then the `attachUploadedImages` server action links it
  to the product after checking the URL and path.
- **Local disk** (otherwise): photos are posted to the server, checked by their file contents,
  saved in `UPLOAD_DIR` and served at `/uploads/...`. They are not put in `public/` because
  Next.js only serves `public/` files that existed when the site was built.
