# Developer guide

How the Soundistilled store's code is put together, for Nix. Updated at the end of each build day
(last update: 2026-12-29, final draft). The day-by-day story is in [PROGRESS.md](../PROGRESS.md); setup
steps for Vercel are in the [README](../README.md#vercel-setup).

## The big picture

One Next.js 16 app (App Router, TypeScript, React server components) does three jobs:

| Part | Address | Who uses it |
| --- | --- | --- |
| Shop | `/shop`, `/services`, `/contact`, `/account`, `/policies/...`, `/home` | Customers |
| Admin portal | `/admin` | The owner, admins and staff |
| Old static site | files in `public/legacy-site/`; hidden, `/index.html` and `/Contact.html` lead to `/` and `/contact` | Nobody, unless the owner puts it back |

Data lives in **Postgres** (Neon on Vercel) and is read and written with **Prisma**. Product photos
go to **Vercel Blob** (or to `storage/uploads/` on your own computer). Emails go out through
**Resend**, card payments through **Paystack** and **Flutterwave**. Each outside service is
switched on only by its environment variable, so the app runs without any of them.

There is no separate API server: pages read the database directly on the server, and forms call
**server actions** (functions marked `"use server"`) that write to it. Almost every page works
without JavaScript in the browser; the few interactive bits are small client components.

## Folders

```
prisma/
  schema.prisma          the database tables (models), with comments
  migrations/            one folder per change to the tables, applied in date order
  seed.ts                starting categories, Nigerian states, the owner account (safe to re-run)
public/
  legacy-site/           the original static site, kept so the owner can go back to it
  logo.jpeg
scripts/                 test scripts (run against a running app) and helpers
src/
  proxy.ts               runs before every request: site switch, admin sign-in, staff limits
  app/
    (store)/             the shop: layout (header, menu, footer) and its pages
      actions.ts         cart, checkout (placeOrder), location, discount codes, buy again
      shop/              catalogue, category, product, cart, checkout, order, track pages
      services/          services pages and the enquiry form
      account/           customer sign-in, register, password reset, order history
      policies/[slug]/   delivery, returns, terms and privacy pages
    admin/
      login/             admin sign-in page and its action
      (portal)/          everything behind sign-in; layout.tsx draws the sidebar
        products/ orders/ users/ settings/ ...   one folder per admin section,
                         each with page.tsx (what you see) and actions.ts (what the forms do)
    api/
      admin/             CSV downloads and the photo upload token for Blob
      payments/          start a card payment, the return from Paystack or Flutterwave, webhooks
    sitemap.ts robots.ts uploads/[...path]/   sitemap, robots.txt, local photo serving
  components/            shared pieces: Flash messages, pagers, store/ (product card, drawer, catalog)
  lib/                   the shared logic (below)
```

## The `src/lib` files that matter most

| File | What it does |
| --- | --- |
| `db.ts` | The one Prisma client. Import `db` from here. |
| `auth.ts` | Admin sign-in: `getCurrentAdmin()`, `requireAdmin()` (admins and owner), `requireProductAccess()` (staff too), roles, who the owner is. |
| `auth-paths.ts` | The list of admin addresses staff may open. |
| `site-switch.ts` | The owner's "turn the site off" switch (`siteOff` setting). |
| `session.ts` | Signs and checks sign-in cookies with `SESSION_SECRET` (admins and customers use separate cookies). |
| `customer.ts` | Customer accounts: current customer, sign-in session. |
| `settings.ts` | Shop settings stored in the `Setting` table, with defaults (labels, currency, bank details, reviews on or off, social links). |
| `storefront.ts` | Shop queries: published products, the shopper's location (cookie `sd_region`), prices for a location, sorting. |
| `cart.ts` | The cart, kept in the `sd_cart` cookie as product, option and quantity; prices are always looked up fresh. |
| `bank-details.ts` | **`BANK_DETAILS_EDITOR_EMAIL`**: the only account that may change the bank details, and the check for it. |
| `card-payments.ts` | **`CARD-PAYMENTS-SWITCH`**: the one switch that hides Paystack and Flutterwave, with every file involved and the steps to turn them on. |
| `payments.ts` | Payment ways, starting and checking Paystack/Flutterwave payments, marking orders paid. |
| `email.ts` | All emails, sent through Resend's API. Off until `RESEND_API_KEY` is set. |
| `discounts.ts` | Discount codes and their limits. Codes work only while `discountsEnabled` is on (Settings > Advanced, off by default) and only on products with `discountable` ticked (`cart.eligibleSubtotal`). |
| `low-stock.ts` | Low-stock alerts: level per option, else product, else `lowStockDefault` setting (0 = off). `checkLowStock()` runs after anything changes stock and emails the shop once per drop (`lowStockAlertedAt`, cleared on restock; nothing is marked while emails are off). `lowStockList()` feeds the dashboard. |
| `suggestions.ts` | "Works well with" on product pages. See the section below. |
| `variants.ts`, `specs.ts` | Product options and specifications. |
| `policies.ts` | Policy pages and their full drafts. |
| `launch-checks.ts` | What the owner's Launch checklist checks. |
| `rate-limit.ts` | Brakes on password guessing and form spam, kept in the database (`RateHit`). |
| `activity.ts` | Writes the owner's Activity log (`AdminLog`). |
| `storage/` | Photo storage: `blob.ts` on Vercel, `local.ts` on your computer, picked in `index.ts`. |
| `money.ts` | Money is stored as whole **kobo/cents** (integers) and formatted here. |

## The data model (prisma/schema.prisma)

- **Product** has a name, slug, price (kobo), stock, status (`DRAFT` or `PUBLISHED`), source
  (`OFFICIAL` or `NON_OFFICIAL`, the client's "black market" line), optional brand and series,
  specifications, and links to:
  - **ProductImage** (ordered photos with alt text), **ProductCategory** (many categories),
  - **ProductVariant** (options such as colours, each with its own stock and optional price),
  - **ProductRegionPrice** (a different price for a location), **Review**.
- **Category** is a tree (each has an optional parent). **Brand** and **Series** (a series can
  belong to a brand).
- **Region** is a location (the 36 states and FCT are seeded) with an optional delivery fee.
- **Order** and **OrderItem**: prices, names and options are copied in when the order is placed,
  so later changes don't alter old orders. An order has a secret token for its customer link.
  `enteredById` / `enteredByName` record the portal account that entered a phone or walk-in sale
  (empty for online orders); staff see only orders whose `enteredById` is theirs (day 9).
- **Customer** (shop accounts), **Enquiry** (service and contact forms), **DiscountCode**.
- **AdminUser**: email, password hash, `role` (`ADMIN` or `STAFF`), `disabled`. The owner is
  whoever has the `ADMIN_EMAIL` address; that isn't stored as a role, so it can't be changed in
  the portal. (The `canAddUsers`-style columns are from day 4 and are no longer used.)
- **Setting** (key and value: shop settings, policy texts, the site switch), **RateHit**, **AdminLog**.
- **ProductEvent**: anonymous shopping history for suggestions (random visitor id from the `sd_vid`
  cookie, product, `VIEW`/`CART`/`ORDER`, time). No personal data; rows older than 180 days are cleared.

## Who can do what in the admin

| | Staff | Admin | Owner (`ADMIN_EMAIL`) |
| --- | --- | --- | --- |
| Products, photos, stock, options, specs, import/export | yes | yes | yes |
| Categories, brands, series | yes | yes | yes |
| Enter an order (phone, WhatsApp, walk-in); see the sales they entered | yes | yes | yes |
| All orders, change an order, orders download, customers, enquiries, reviews, discounts, locations, policy pages, settings | no | yes | yes |
| Add users, set passwords, change roles, remove users | no | yes | yes |
| Disable accounts, Activity log, Launch checklist, turn the site off | no | no | yes |

It is checked in three places, so forgetting one doesn't open a hole: `src/proxy.ts` sends staff
away from other addresses; each admin page calls `requireAdmin()` or `requireProductAccess()`;
and **every server action** calls one of them first. **When you add an admin page or action,
call `requireAdmin()` unless it is product work**, and add its address to `auth-paths.ts` if staff
should reach it. `scripts/roles-test.mjs` checks all of this.

**Bank details have one editor** (Nix 2026-12-29): the Admin account with the email `BANK_DETAILS_EDITOR_EMAIL` in
`src/lib/bank-details.ts`. `saveSettings` refuses anyone else's change to them, the owner's included, and leaves them alone in
other saves. Only the owner can add, rename, remove, or set the password or role of that account, so another admin can't
take it over. The owner still could, by setting its password in Users and signing in with it (the Activity log records the
password change), and so could anyone with access to Vercel or the database. If no usable account has that email, Settings says
so and tells the owner what to do. `scripts/bank-details-test.mjs` checks all of this.

While the site is off, the proxy answers 404 for every page except the admin, payment webhooks
and the admin's own files, and only the owner can sign in.

## How a purchase flows

1. Product page → **Add to cart** (`addToCart` in `(store)/actions.ts`) writes the cart cookie.
2. Checkout page (`CheckoutForm.tsx`), one form in two steps. **Delivery**: details and address; choosing a
   **State or area** (`setRegion`) sets the `sd_region` cookie and reloads with that location's prices
   and delivery fee, keeping what was typed. **Payment**: check the address, choose how to pay, Place order.
   Enter in step 1 moves on to step 2 (the form's `onSubmit` stops it placing the order early). Without
   JavaScript both steps show at once.
3. `placeOrder` re-reads prices and stock from the database, takes stock in one transaction,
   creates the Order with status `PENDING` (shown as "New"), and sends the emails.
4. Bank transfer: the order page shows the shop's bank details; an admin marks it paid.
   Card (**hidden for now**, see the next section): `/api/payments/start` sends the shopper to Paystack or Flutterwave; they come back to
   `/api/payments/callback`, and the provider also calls the webhook. Both **check the payment
   with the provider** before `markPaid`, so a faked return can't mark an order paid.
   **Test mode** (`paymentTestMode()` in `payments.ts`): with `CARD_PAYMENTS=on`, no Paystack or Flutterwave keys and not on the live
   site (`VERCEL_ENV` isn't `production`), both card options show at checkout marked as a test. Choosing one runs
   every check, then `placeOrder` sends the shopper to `/shop/pay/test` instead of saving an order: no order, no
   stock change, no money, and no card fields. `PAYMENT_TEST_MODE=off` turns it off. Real keys turn it off too.
5. Admin › Orders moves it through Being prepared, Sent out, Delivered (or Cancelled, which puts the
   stock and any discount use back).

## Card payments: hidden for now (search for CARD-PAYMENTS-SWITCH)

Paystack and Flutterwave are finished but switched off (Nix 2026-12-29). The switch is the environment variable
`CARD_PAYMENTS`; anything but `on` is off. The note at the top of `src/lib/card-payments.ts` has the steps and lists every
file. While it is off: checkout offers bank transfer only, nothing in the shop or the admin names either provider, the
server refuses a card order, and `/shop/pay/test` is a 404. `scripts/card-payments-test.mjs` checks both states.

With the switch off and **no bank details saved** there is no way to pay, so checkout shows "Online ordering isn't open
yet" with a link to send the cart as a quote request. Saving the bank details in Settings opens it (only
`BANK_DETAILS_EDITOR_EMAIL` can).

When you turn it on, put these two lines back in `docs/ADMIN-GUIDE.md`:

- "Working on an order", step 2, at the end: "Card payments through Paystack or Flutterwave are marked paid for you."
- "Policy pages", after "once they are saved.": "Payment companies usually ask to see them before turning on card payments."

## Loading signs and buttons

- `BusyIndicator` (in both layouts) puts a bar at the top as soon as a link or a filter/search form is used, and after a third of
  a second a label that screen readers hear once ("Loading page"). It clears when the new page shows.
- **Use `SubmitButton`, not a plain `<button>`, in every form that runs a server action.** It shows a spinner, says what is
  happening (`busyText`) through the same label, and ignores a second press while the first is running.
- Anything else can call `busy(id, "text")` and `busy(id, null)` from `src/lib/busy.ts`.
- With reduced motion on, the bar and spinners stay still.

## Shop header and page band

The header's source order is the order on screen: logo, links, search, account and cart. Wide screens show the links in
the header (`.wide-only`); at 820 px and less the same links are in the Menu panel instead, and search is on its own row
after the buttons. Don't reorder it with CSS `order` or `tabindex`: Tab would stop matching the eye.
`.shop-band` is the violet area behind the title and category links on the shop, category and brand pages.
`StarPicker` is the review rating: five real radio buttons drawn as stars.

## "Works well with" suggestions (src/lib/suggestions.ts)

Nix's design (2026-12-25). Four slots on each product page; sold-out and draft products are skipped.

1. **Slot 1: this shopper's own history.** `ProductEvent` rows for their `sd_vid`, weighted
   bought 5, cart 3, viewed 1, newer counts more.
2. **Slot 2: everyone's history.** Products that other shoppers who touched this product also
   touched; then the most popular products in the same top category.
3. **Slots 3-4: categories, random.** Subcategories of the product's categories, sibling
   categories under the same parent, and the hidden "goes with" rules in `CATEGORY_PAIRS`
   (keywords matched against category names, so a new category called "Guitar cables" pairs
   with guitars by itself). The client doesn't see these rules; change them in that file.
4. An empty slot is filled from the other side.

Views come from `TrackView` (a small POST to `/api/events` after the page loads); cart adds and
orders are logged in the server actions.

## Home page (src/app/(store)/home/page.tsx)

Sections: hero (only the client's title, the tagline, **Shop now** and the 3D speaker), "Plan, Supply, Run" linking the
six services, the "Who are you setting up for?" chooser (`SetupChooser.tsx`, ARIA tabs: arrows, Home, End; audiences and
their services/category slugs in `AUDIENCES`, a renamed category is just skipped), featured products, categories,
services and a contact band with the location.
`/` shows it (through `proxy.ts`) unless the owner went back to the old site on the Launch checklist: the `frontPage`
setting, `new` or `old`, nothing saved means new (`site-switch.ts`). The older `newHomePage` setting and
`USE_NEW_HOME_PAGE` variable no longer do anything. Vercel preview builds always show the new page
(`previewShowsNewHome()`), because preview and live share one database.

The hero's 3D speaker is `HeroScene.tsx` (three.js, pinned 0.187.0, loaded with a dynamic import after the page is
up). With reduced motion, forced colours, data saver or no WebGL it never loads and the CSS level meter stays. The round
button on it pauses and plays the animation: it shows only an icon, with the name ("Pause animation" / "Play animation")
in visually hidden text and a tooltip. The choice is kept in `localStorage` (`sd-hero-paused`), and visitors who
ask for reduced motion get a still picture and no button.
Icons: `src/components/Icon.tsx`, drawn for this shop, always `aria-hidden`; the button's text, visible or
visually hidden, is what screen readers say.

## Shop look: dark style and textures

`src/components/store/StoreFrame.tsx` wraps every shop page in `.store-themed` (dark colours
set as CSS variables at the end of `globals.css`) plus one texture class per page: foam (shop and
categories), grille (product pages), waves (cart), metal (checkout and order pages), desk (everything
else). Nix chose to keep one per page; `FORCED` in that file would use a single one everywhere.
The textures are CSS gradients only, no images.

## Running it on your computer

```
npm install
cp .env.example .env         # then fill in DATABASE_URL and SESSION_SECRET at least
npx prisma migrate deploy    # create the tables
npx prisma db seed           # categories, states and the owner account
npm run dev                  # http://localhost:3000, admin at /admin
```

Tests run against a running app, for example after `npm run build && npm start`
(`day7-test.mjs` covers discounts on/off, low stock and suggestions; `scripts/browser/day7-browser.mjs`
drives headless Chrome with axe-core for the phone menu, Share, two-step checkout and contrast):

```
BASE_URL=http://localhost:3000 ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=yourpassword node scripts/roles-test.mjs
```

The other scripts in `scripts/` work the same way (`smoke-test`, `policies-test`, `variants-test`
and so on); the first lines of each say what it needs. Always use a local test database: some place
orders, and preview and live share the real one. To run several at once, give each its own copy of the
database and its own server, since a few of them switch the site off or change settings.

## Deploying

Vercel builds every push. `vercel.json` runs `npm run vercel-build`: generate the Prisma client,
apply new migrations, run the seed (it only adds what's missing), then build. The working branch
`claude/ecommerce-store-rjrhu6` gets a preview address; `main` is the live site. **Preview and
live share one database**, so a migration on the branch reaches live data at once: keep
migrations additive (new tables or columns with defaults), never renames or drops.

## Adding things: recipes

- **A new database field:** edit `prisma/schema.prisma`, run
  `npx prisma migrate dev --name what_it_is`, commit the new migration folder.
- **A new admin section:** make `src/app/admin/(portal)/<name>/page.tsx` and `actions.ts`,
  call `requireAdmin()` at the top of both, add the link in `AdminNav.tsx`, and a message for
  any `?msg=` or `?error=` you use in `src/lib/flash.ts`.
- **A new shop setting:** add it with a default to `SETTING_DEFAULTS` in `src/lib/settings.ts`
  and a field on `admin/(portal)/settings/page.tsx`.
- **The client's guide:** edit `docs/ADMIN-GUIDE.md`; the portal's Help page (`/admin/help`) shows it,
  with pictures from `public/admin-guide/`. To remake the pictures, run `npx tsx scripts/demo-data.ts`
  on a local database, then `scripts/guide/screenshots.mjs` (see its first lines).
- **A new email:** add a function to `src/lib/email.ts` and call it inside `after()` so a slow
  or failed email never breaks the page.

## Conventions

- Money is always integers in kobo/cents. Never use floats for money.
- Enter in a text box presses the form's **first** submit button, even a hidden one. If that would delete or
  remove something, put a hidden button for the safe action first, as the cart page does.
- Keep pages accessible: every field has a label, errors are tied to their field, focus is
  visible, and anything that opens (like the side panels) traps focus and closes with Esc. The
  side panels use `components/store/Drawer.tsx`; reuse it.
- Don't use a **bound** server action with `useActionState` (it hung without JavaScript on
  day 5); pass ids as hidden fields instead.
- Old static files use Windows line endings: apply patches with `git am --keep-cr`.
