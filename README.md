# Soundistilled store

The online store and admin portal for **Soundistilled** (professional sound equipment, Lagos).
The original static site is kept unchanged in [`legacy-site/`](legacy-site/).

Built with Next.js (App Router, TypeScript), Prisma and SQLite for local development.
The database schema is written to move to Postgres without changes to the app code.

## What's here so far

- **Admin portal** at `/admin` (sign-in required)
  - Products: list with search and filters (category, brand, status, source, out of stock),
    add/edit form, several photos per product with drag-and-drop or button reordering,
    photo descriptions (alt text), prices by location, delete.
  - Categories: nested tree (seeded from the client's brief), add, rename, move, delete.
  - Brands and series (product ranges, optionally under a brand).
  - Locations: Nigerian states seeded, add delivery zones, turn on/off.
  - Settings: the shop-facing labels for official and non-official stock.
- **Storefront**: only a placeholder home page for now (`/`). See [PROGRESS.md](PROGRESS.md).

## Run it locally

Needs Node.js 20 or newer.

```bash
npm install                 # also generates the Prisma client
cp .env.example .env        # then edit .env (see below)
npx prisma migrate dev      # creates prisma/dev.db and the tables, then runs the seed
npm run dev                 # http://localhost:3000, admin at http://localhost:3000/admin
```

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

It adds test records, so run it against a local database, not the live one.

## How things are organised

```
prisma/schema.prisma        Database tables
prisma/seed.ts              Seed: categories, Nigerian states, first admin
src/lib/catalog-seed-data.ts  The starting category tree from the brief
src/lib/storage/            Where uploaded photos are kept (local disk driver now)
src/lib/settings.ts         Admin-editable settings and their defaults
src/app/admin/              Admin portal (login + pages under (portal)/)
src/app/uploads/            Serves uploaded photos
src/proxy.ts                Sends signed-out visitors of /admin to the login page
legacy-site/                The original static site, untouched
```

### Data model

- **Product**: name, slug (web address), SKU, description, product type (free text), brand,
  series, price, old price, stock, status (`DRAFT`/`PUBLISHED`), featured, source
  (`OFFICIAL`/`NON_OFFICIAL`), many categories, ordered photos.
- **Category**: nested through `parentId` (e.g. Speakers › Active › Touring).
- **Brand**, **Series** (a series can belong to a brand, or have none for non-official stock).
- **Region** + **ProductRegionPrice**: a product can have its own price per location;
  with no row the normal price applies.
- **Setting**: key/value settings (source labels).
- **AdminUser**: admin accounts with hashed passwords.

Money is stored as whole kobo (`Int`) to avoid rounding errors. The store currency is
`STORE_CURRENCY` (default `NGN`).

### Photos

Photos are checked by their file contents (JPG, PNG, WebP, GIF, AVIF, up to 10 MB) and saved
through a small storage interface (`src/lib/storage/types.ts`). The local driver writes to
`UPLOAD_DIR` (default `storage/uploads/`) and they are served at `/uploads/...`.
They are not put in `public/` because Next.js only serves `public/` files that existed when
the site was built. To use S3, Cloudinary or Supabase later, add a driver with the same
`save` / `delete` / `urlFor` methods and select it with `STORAGE_DRIVER`.

On a server, keep `UPLOAD_DIR` on a persistent disk and back it up with the database.

### Moving to Postgres

1. Set `provider = "postgresql"` in `prisma/schema.prisma` and point `DATABASE_URL` at Postgres.
2. Delete `prisma/migrations/` (they are SQLite SQL) and run `npx prisma migrate dev --name init`
   to create a Postgres baseline, then `npm run db:seed`.

No application code changes are needed.
