# Progress log

Daily log for turning the Soundistilled site into a full online store.
Each session reads this first and adds a dated entry. **Final draft target: 2026-12-29.**

Branch: `claude/ecommerce-store-rjrhu6`. **Live** (`main`): `93cc249`, days 1 to 10, pushed 2026-12-29 02:39 Lagos on Nix's word
("push to live site"). The new home page is the live
front page since 2026-12-29 (Nix 02:54 Lagos). To go back to the old front page: Admin > Launch checklist, "Go back to the old front page".

---

## 2026-12-29 (day 10): icon-only pause button, browse-to-order test, guides, final draft

**Status: finished, reviewed by Nix and on the live site.** Left over: two guide pictures are slightly old (below). The Dec 28 run
stopped on the usage limit before saving anything, so its work is in here.

### Done
- **Speaker button is icon only** (Nix 2026-12-27: "Make the pause/play just the button icon without text"): a 48 px round
  button. "Pause animation" / "Play animation" stays for screen readers and as a tooltip.
- **Enter key at checkout, fixed**: pressing Enter (or Go on a phone keyboard) in step 1 pressed the out-of-sight
  Place order button, so a filled-in form could order by bank transfer without ever showing the payment step. It now checks
  the details and moves on to step 2.
- **Enter key in the cart, fixed**: pressing Enter in a quantity box removed the first item. It now updates the quantities.
- **Checkout without JavaScript, fixed**: since the two-step checkout (day 7) the payment step stayed hidden. Both steps show now.
- **Checkout, choosing a state**: prices reload, and keyboard focus used to jump to the top of the page. It now stays where the
  shopper was, and anything typed while the new prices load is kept.
- **"Skip to content" link**: was pale pink on white, now dark text.
- **Admin pages about 65 KB lighter each** (small logo file); staff message mentions entering sales.
- **No more pill shapes in two home page spots** (Nix 2026-12-29 02:04 Lagos: "update these piill shape elements, use a
  different shape/style"): the service links in the Plan, Supply and Run cards are plain rows with a thin line between
  them and an arrow, lined up along the bottom of the cards; "Who are you setting up for?" is four square-edged tiles
  with the icon above the name (two by two on phones, so nothing scrolls sideways). The chosen tile has a bright bar
  along its foot and a tick. Links, keyboard use and what screen readers hear are unchanged.
- **Same style for category links and checkout steps** (Nix 02:08 Lagos: "yes restyle"): the category links on the shop and
  category pages are square-edged tiles with an arrow, two per row on phones; the checkout steps are two square-edged blocks, the
  current one filled with a bright bar, a finished one with a tick (screen readers hear "done").
- **Guides**: the client's guide explains the Entered by column and the other menu pages (customers, reviews, categories,
  locations and delivery fees, discounts); the developer guide matches the final home page, checkout and tests.

### Nix's review, 02:27 Lagos (all five done)
- **Shop header on its own band** ("let the highlighted area have a separate colored background"): title, text and category
  links on the shop, category and brand pages sit on violet, edge to edge (`.shop-band`). The header now lines up with it.
- **Tab order** ("the search bar receives focus before the navaigation links"): the header's source order now matches the
  screen on wide and narrow layouts; no `order` or `tabindex` tricks.
- **Loading signs** ("add a loading indicator where necessary, with announcements"): `BusyIndicator` (links, search, filters) and
  `SubmitButton` (every form that saves or sends, shop and admin). Announced once, politely; no double sends; still with reduced
  motion.
- **Review stars** ("dynamically updating stars for the reviews. style the radio options"): `StarPicker`, real radio buttons
  drawn as stars, with the choice in words beside them. All shop radio buttons, checkout included, have one style.
- **Paystack and Flutterwave hidden** ("remove the payment/flutter wave features from site visibility. add a note so you can
  easily find it"): search for **`CARD-PAYMENTS-SWITCH`** (`src/lib/card-payments.ts`). Bank transfer stays.
- **Checkout with no way to pay** (no bank details saved): says online ordering isn't open yet and offers the quote request.

### New front page (Nix 02:54 Lagos: "no just swtich it now")
- The new home page is the front page by default. Going back needs no code: Admin > Launch checklist. The choice is saved as
  a new setting, `frontPage`; the old one, `newHomePage`, and `USE_NEW_HOME_PAGE` are ignored, so an old "no" can't hide it.
- `/index.html` and `/Contact.html` lead to `/` and `/contact` while the new page is on.

### Test product and bank details (Nix 03:03 Lagos: "ok set to draft for me; ensure only the soundistilled emal can edit account details")
- The product "test" (2,000 naira) is set to Draft by a one-time data step (`20261229030000_test_product_to_draft`). Not
  deleted; it can be published again.
- Only soundistilledventures@gmail.com can change the bank details ("account details" read as these). Checked on the server;
  the owner and other admins see them read-only. Only the owner can add or manage that account. See `src/lib/bank-details.ts`.

### Tested (production build, fresh local database)
- All 15 scripts in `scripts/` pass, one database copy and one server each, including the new `bank-details-test.mjs`, `card-payments-test.mjs` (switch off and on) and `checkout-test.mjs`
  (browse, cart, wrong email, bank transfer order, private order link).
- Enter key: the real checkout and cart pages run in jsdom (empty form, filled form, step 2, cart).
- axe-core (its rules that need no layout), one main heading, heading order, titles and duplicate ids on 42 shop and
  admin pages: no problems. Contrast needs a real browser, so it isn't in this; day 9 passed it.
- Page weight, compressed: about 180 KB of scripts, 10 KB of styles and 5 to 10 KB of page on every shop page; the home and
  services photos (480 KB) load only as they're scrolled to. Local server answers in under 30 ms.

- In a real browser on the branch preview, at 500 and 1366 px: home, shop, product, cart and checkout up to the payment step.
  Tab key and focus outlines, Enter in the cart and in checkout step 1, choosing a state. No order placed there: preview and
  live share one database.

- Live site after the push: old front page, shop, product, add to cart, cart, checkout (no order placed), admin sign-in page.

### Not done
- Widths under 500 px, a real phone, the 3D speaker (the test browser has no 3D graphics, so it showed the level meter) and
  timed loading speed: not possible from this session's browser. `scripts/browser/` wasn't run today.
- Two guide pictures are slightly old: `08-orders.png` (no Entered by column) and `12-users.png` (old Staff wording). The
  words under them are right. Retake with `scripts/guide/screenshots.mjs`.

### Next
- **Bank details** in Admin > Settings, signed in as soundistilledventures@gmail.com: until they are saved, live checkout says
  "Online ordering isn't open yet". If that account doesn't exist yet, the owner adds it as an Admin in Users.
- Look at the restyled payment choices once bank details are in: only checked in code, the shared database has none.
- Small rounded product and admin labels ("Out of stock" and the like) are kept as they are.

### Open questions for Nix
- Domain; how prices differ by location (TBD); what product "type" means.
- Card payments wait: search for `CARD-PAYMENTS-SWITCH`.

---

## 2026-12-27 (day 9): spacious home page, Pause button, staff sales, filters on desktop, contrast, lighter pages

### Done
- **Hero cut down** (Nix 2026-12-26 15:12 Lagos: "The hero region is cluttered", "i dont want the location in that
  region", then "Yes, just those"): only the title, the tagline, **Shop now** and the 3D speaker. The location moved to
  the contact section at the bottom ("Lagos, Nigeria" with a pin); the line about what the business does moved under
  "One team, from the first plan to the last song"; the hero search box went (the header search is on every page);
  WhatsApp stays in the contact section.
- **Pause / Play for the speaker animation** (Nix: "add a way to pause the speaker animation"): a button on the speaker,
  "Pause animation" / "Play animation", works by mouse, keyboard and screen reader, stops the 3D speaker and its rings
  and the CSS level meter, and the browser remembers the choice. Visitors who ask for less motion get the still
  version with no button. On data saver the page keeps the light level meter instead of downloading three.js.
- **More room everywhere** (Nix: "i want the site to be more spacious overall"): bigger gaps between home sections,
  cards and lines of text; more space under page titles, between category chips and products, in cards, product page
  parts (facts, quantity, description, specs, reviews, Works well with) and the footer. Phone and desktop.
- **Contrast by eye** (Nix: "some components need better contrast wit the background", "not neccesary about wcag"):
  lighter panels and card backgrounds, stronger borders, brighter quiet buttons, category chips and service pills,
  "No photo yet" boxes and the chooser; checked from screenshots of every shop page. axe still passes.
- **Filters on desktop** (Nix: "no need for filter dialog on desktop"): the Filters (and Menu) button showed on
  desktop because a day 8 icon rule overrode the hide rule. Fixed: on desktop the filters always sit beside the
  products with no button; phones keep the Filters button and side panel.
- **Staff can enter sales** (Nix 2026-12-26 11:40 Lagos: "Yes staff can edit products and add sales manually"): staff
  get **Orders** in their menu, can **Enter an order** (phone, WhatsApp, walk-in, paid in person), and see only the sales
  they entered ("Sales I entered"), read only: an admin changes status, payment or delivery fee. No orders download,
  customers, settings, users or discounts. Every order records who entered it (`enteredById`, `enteredByName`;
  migration `day9_order_entered_by`, additive) and admins see an **Entered by** column. Both guides updated.
- **Lighter pages for mobile data**: two service photos were 4000+ px wide; store copies at 1200 px in
  `public/store-imgs/` (the old site's files are untouched). Services page 2.0 MB to 0.64 MB; every other page about
  70 KB lighter with a small header logo (`public/logo-small.jpeg`).
- Tests: `scripts/roles-test.mjs` now checks staff sales (56 checks). New `scripts/browser/day9-browser.mjs` (31 checks:
  hero contents, Pause/Play with the 3D scene and the meter, remembered after reload, reduced motion, filters on desktop
  and phone, axe, no sideways scroll). Every test script and the day 7, 8 and 9 browser checks pass on a fresh database
  with a production build.
- Started Dec 28's checks early: new `scripts/browser/keyboard-order.mjs` buys by keyboard alone on desktop and phone
  (skip link, Shop now, Add to cart, cart, both checkout steps, bank transfer, Place order), checking that focus is
  visible at every stop. Passes.

### Next (Dec 28)
- Full browse-to-order run on phone and desktop, keyboard and screen reader checks, speed checks, fixes.
- Nix's look at today's preview and any changes.

### Open questions for Nix
- Domain; location pricing details (TBD); Paystack/Flutterwave keys, bank details, real products and photos for launch.

---

## 2026-12-26 (day 8): home page redesign, card payment test mode, icons, reviews on

### Done
- **Home page redesigned** (Nix 2026-12-26: "you are allowed to completely redesign the homepage"). Phone first:
  hero with the client's own tagline ("Give your audience the best listening experience"), Shop and WhatsApp buttons,
  a search box and a moving level meter (still for visitors who ask for less motion); **Plan, Supply, Run** linking the
  six services; **Who are you setting up for?** chooser (Church, Event or concert, Hall/school/office, Studio or band)
  pointing each to the services and shop categories that fit (keyboard tabs: arrows, Home, End); featured equipment;
  category tiles with icons; service photo tiles; a contact band (WhatsApp, call, email, enquiry form). Only the
  client's real services and contact details: no made-up numbers, clients or reviews. Hero and chooser run edge to edge
  on wide screens.
- **Client's home page notes** (Nix 2026-12-26 06:07): title **"Welcome to Soundistilled Ventures"** with the old
  site's tagline under it; services renamed to the client's list (Sound equipment sales and supply, Architectural
  acoustic design and execution, Live sound reinforcement, Equipment training and maintenance, Sound equipment rentals
  for events, Consultancy services); the names also show on the services pages.
- **three.js hero** (Nix: "apparently three.js is used in websites so i'd like that"): a 3D speaker cabinet with a
  pulsing woofer sending violet sound-wave rings, turning gently with the pointer. three.js 0.187.0 loads only after
  the page is up and only with WebGL and motion allowed; otherwise the CSS level meter shows. Hidden from screen readers,
  paused off screen or in a hidden tab, lighter on phones (`src/components/store/HeroScene.tsx`).
- **Preview builds always show the new home page** at `/` (VERCEL_ENV=preview). The live front page still follows
  the Launch checklist switch, which now says it sets the live site.
- **Card payment test mode** (Nix: "Add the UI for online ordering so I can see how it looks"): on previews and
  locally, while there are no Paystack/Flutterwave keys, both show at checkout as payment tiles marked "Test mode: no
  money is taken". Place order runs every check, then opens a stand-in payment page (amount, ways to pay on the
  provider, "See a successful payment" / "See a failed payment"). No order is saved, no stock moves, no card fields.
  Never on the live site; real keys turn it off.
- **Icons next to button text**: search, cart, account/sign in, menu, filters, add to cart, share, WhatsApp, email,
  continue to payment, go to checkout, place order, send message, find my order, contact page links. Drawn for the
  shop (`src/components/Icon.tsx`), hidden from screen readers.
- **Reviews on** (Nix: "Reviews is alright"): default yes, and migration `day8_reviews_on` turns a saved "no" into
  "yes" (data only). Reviews still wait for approval. "Write a review" now folds away on the product page.
- Textures slightly easier to see (Nix: "not textured but they're ok as is"); long maker names wrap on cards.
- Tests: new `scripts/day8-test.mjs` (19 checks) and `scripts/browser/day8-browser.mjs` (axe on phone and desktop
  home, checkout payment step, test payment pages; 3D scene starts with no script errors; chooser by keyboard; no
  sideways scroll). All earlier tests and the day 7 browser checks still pass on a fresh database. (day7-test's
  "own history" check can fail on a database that already holds earlier test runs' history: test data, not a bug.)

### Next
- Nix's look at the new home page; changes he asks for.
- More UI polish on shop, product and cart pages; then setup planner and venue sound check (approved for after sales).

### Open questions for Nix
- Staff also edit categories, brands and series: keep?
- Domain; location pricing details (TBD).

---

## 2026-12-25 (day 7): Nix's day 6 feedback, Works well with, low stock alerts, dark textured pages

### Done
- **Product page** (Nix's feedback): one **Share** button (phones open their own share sheet; computers get a menu:
  WhatsApp, Facebook, X, Email, Copy link; Esc closes it). "Ask about this on WhatsApp" and "Email us" moved under a
  **Find out more** accordion.
- **Phone menu focus**: the side panels now also mark everything outside them `inert`, wrap Tab and Shift+Tab inside the
  panel, pull focus back if it escapes, and set `aria-modal`. Checked in headless Chrome: 25 Tabs and 10 Shift+Tabs stay
  inside, nothing left inert after closing, focus returns to Menu. Still worth a check with VoiceOver/TalkBack on a real phone.
- **Shop look**: every shop page now uses the home page's dark style with a sound-equipment texture, a different one per
  page so Nix can pick: **foam** (shop, categories, brands), **grille** (product pages), **waves** (cart), **metal**
  (checkout, order, tracking), **desk** (home, services, contact, account, policies). CSS only, no images. Set `FORCED`
  in `src/components/store/StoreFrame.tsx` once one is chosen. axe: no issues (contrast included) on phone and desktop.
- **Checkout in two steps**: 1. Delivery (your details, then the delivery address with **State or area** inside it, with
  the delivery fee note under it), 2. Payment (summary of where it goes with "Change delivery details", payment choice,
  Place order). What was typed survives the page reload a location change causes. Focus moves to each step's heading.
- **Settings** in **Basic** (currency, announcement, social pages, bank details) and **Advanced** (labels, reviews,
  discount codes, low stock alerts).
- **Discount codes switch** (Settings > Advanced, **off by default** since the client never asked): off hides the code
  box in the cart, ignores a saved code at checkout, hides Discounts from the admin menu (its page explains how to turn
  it on; codes are kept). **Per product**: product form > More settings > "Discount codes apply to this product";
  codes then only count the ticked products (cart says when some items aren't included).
- **Low stock alerts** (approved idea 5): level per option, else per product (More settings), else the shop's level
  (Settings > Advanced, default 3, 0 = off). One email to the shop inbox when an item falls to its level, not again
  until restocked above it; runs after shop orders, phone orders, cancellations and product/option saves. Dashboard
  "Running low" uses each item's level and lists options too. While emails are off nothing is marked, so the first email
  goes out once Resend is on.
- **Works well with** (approved idea 4, replaces "You may also like"): slot 1 this shopper's own history, slot 2
  everyone's history (shoppers who looked at this also looked at / bought), slots 3-4 random picks from subcategories,
  sibling categories and hidden "goes with" rules matched by category-name keywords (percussion with strings, guitar
  with strings/cables, mics with mixers...). Empty slots filled from the other side; sold-out and drafts skipped.
  Anonymous visitor id cookie `sd_vid`; `ProductEvent` keeps product, action and time only, cleared after 180 days.
  Privacy draft mentions it. Details in docs/DEVELOPER.md.
- Migration `day7_discounts_lowstock_suggestions` (additive: 5 columns with defaults or empty, 1 new table).
- Tests: new `scripts/day7-test.mjs` (21 checks) and `scripts/browser/day7-browser.mjs` (headless Chrome + axe);
  smoke, roles, policies, variants, manual-order, launch, reviews, account, discount, import all still pass.
  `discount-test` now needs discount codes on.

### Next
- Nix picks a texture (or a mix) after looking at the preview; then set it everywhere.
- Ideas 1 and 2 (setup planner, venue sound check) and rentals/events, after the sales part (Nix 2026-12-25).
- Refresh the admin guide screenshots for Settings and the product form's More settings.

### Open questions for Nix
- Which texture: foam, grille, waves, metal or desk (or keep a mix)?
- Staff also edit categories, brands and series: keep? Reviews: switch on?

---

## 2026-12-24 (day 6): roles, site switch, phone menus, policies written, guides

### Done
- **Roles** (Nix 2026-12-23: "Staff members: only product related tasks permissions / Admin: everything /
  My account: everything, including disable site with 404"). New `role` column (`ADMIN` default, `STAFF`).
  Staff reach Products (incl. photos, options, import/export), Categories, Brands, Series and My account only:
  checked in `src/proxy.ts`, on every page and in every server action (`requireAdmin()` now refuses staff;
  product work uses `requireProductAccess()`). Staff can't download orders or enquiries. Admins hold every
  user right (add, set passwords, change roles, remove); only the owner disables accounts. Users page picks a
  role instead of the day 4 ticks (those columns stay, unused). **Existing users become Admin.**
- **Turn the site off** (owner only, My account, type TURN OFF to confirm): every public page answers 404
  (payment webhooks keep working), other users are signed out and can't sign in until it's back on. Shown on
  the Launch checklist. Takes effect within about 15 seconds (cached per server).
- **Phones** (Nix's feedback on the day 5 preview): Menu button opens a side panel with Home, Shop, Services,
  Contact, account and cart; Filters button opens shop search and filters in a side panel (count of active
  filters on the button); the location picker left the header: customers choose it first at checkout, and
  prices and the delivery fee update there. Side panels use `<dialog>` (focus stays inside, Esc and Close,
  focus returns, labelled). Wide screens look as before. The admin portal got the same Menu panel on phones.
- **Old home page**: "Learn more" is now "Shop Now" (to /shop, a real link instead of a link inside a
  button, same for Order Now); phone and email are tap-to-call and mail links.
- **Policy pages**: full drafts written for Soundistilled (delivery, returns and warranty, terms of sale,
  privacy under the Nigeria Data Protection Act 2023). Admin › Policy pages › "Load the full draft", check,
  save. Policy pages now show `- ` lines as lists. **The client must check the days and the warranty.**
- **Guides**: `docs/DEVELOPER.md` (for Nix: architecture, folders, data model, roles, purchase flow, running,
  deploying, recipes) and `docs/ADMIN-GUIDE.md` (for the client: 15 annotated screenshots in
  `docs/admin-guide/`, taken from a local run as an Admin user). `scripts/demo-data.ts` (localhost only) and
  `scripts/guide/screenshots.mjs` remake them. The guide also shows inside the portal: **Help** in the menu
  (`/admin/help`, everyone including staff), pictures in `public/admin-guide/`.
- Fixes found with a real browser this time (headless Chrome + axe-core): phone, website and date fields had
  no styling (tiny boxes), "Signed in as" link was violet on navy, product edit page wrongly said photos come
  on the next page. axe: no issues on shop pages (phone and desktop, menu open) and admin pages.
- **Front page switch** (owner, Launch checklist): "Make the new store the front page" swaps `/` from the old
  site to the new home page with no redeploy (and back). `USE_NEW_HOME_PAGE=true` still forces it on.
- Tests: new `roles-test.mjs` (replaces `users-test.mjs`); smoke, roles, policies, variants, manual-order,
  launch, reviews, account, discount and import all pass locally on Postgres 16.

### Next
- Nix checks the newest preview on the phone (menus, filters, checkout location).
- Client reads the policy drafts and the admin guide; then the launch steps (domain, payment keys, Resend,
  front page switch, merge to main).

### Open questions for Nix
- Staff can also edit categories, brands and series (product setup). Keep that, or products only?
- Reviews: switch on for the client?

---

## 2026-12-23 (day 5): options, phone orders, policies, reviews, launch checklist

### Done
- **Product options (variants)**: Options table on each product (name, SKU, own price or empty, stock, order).
  Shoppers pick an option on the product page (sold-out ones greyed out); cards and pages show "From" the
  lowest price; each option is its own cart line; checkout takes stock from the option and the product's
  stock stays the options' total; cancelling puts it back; order lines keep the option. Copy product copies
  options. Spreadsheet import ignores stock for products with options. Products without options work as before.
- **Enter an order** (Orders › Enter an order) for phone, WhatsApp and walk-in sales: up to 8 items (any
  product or option, drafts included, optional price for this order), location, delivery fee, paid or not,
  new payment way "Paid in person (cash, POS or transfer to the shop)" that checkout never offers. Takes
  stock; refuses more than is in stock. Email is optional for these orders (emails skip a blank address).
- **Policy pages** (Admin › Policy pages): delivery, returns, terms, privacy. Shown in the footer, under the
  Place order button ("Before you order, see our ...", no tick box) and in the sitemap only once written.
  "Load a starting draft" fills generic text with `[[blanks]]`; saving is refused until every blank is filled.
- **Launch checklist** (owner only, `/admin/launch`): products published and complete, a way to pay, card
  webhooks, Blob photos, SESSION_SECRET, real ADMIN_EMAIL, emails, domain, delivery fees, policy pages,
  new home page switch. Shows only set / not set, never values.
- **Customer reviews**, off until ticked in Settings: star rating + text on product pages, shown only after
  approval in Admin › Reviews (approve, hide, delete); 5 per visitor per day; bot trap; rating in search data.
- **Product specifications**: `Label: value` lines in the product form and a `specs` spreadsheet column
  (separate with ` ; `), shown as a table and in search-engine data. Shop search also matches specs and
  option names/SKUs; admin product search matches option names/SKUs.
- **Cart "Ask for a quote"**: opens the contact form with the cart's items listed.
- **Dashboard**: orders not paid after 3 days (they hold stock until cancelled), reviews to approve.
  Enquiries spreadsheet download. Shop's new-order email lists items now sold out or running low.
- **Search-engine data**: the business (Store) on home and contact, breadcrumbs on product pages.
- **Customer order page**: progress steps (Received, Being prepared, On its way, Delivered) and "Buy these
  again" (puts items that can still be bought back in the cart; needs the order's secret link).
- **Product page**: "Share on WhatsApp", photo opens full size, Add to cart stays in reach on phones.
- **Social pages** (Settings): Instagram, Facebook, TikTok addresses (https only) shown in the shop footer.
- **Colour contrast** (computed from the stylesheet, no browser here): form field borders were 2.5:1, now
  3.7:1; focus ring on the navy header, sidebar, footer and hero is now light (violet was 2.8:1 on navy).
  Text colours all pass 4.5:1. Lazy-loading for gallery thumbnails, cart and admin photos.
- Migrations: `product_specs`, `product_variants`, `reviews` (checked on an empty database too).
- Verified locally on Postgres 16: build; all test scripts pass (smoke, users, account, discount, import, and
  new launch, policies, variants, manual-order, reviews); axe-core on the new and changed pages: no issues.

### Notes
- A form using `useActionState` with a **bound** server action hung when posted without JavaScript on the
  product page; the review form passes the product id as a field instead. Avoid bound actions with
  `useActionState`.
- The preview link asks for a Vercel sign-in (deployment protection), so this session couldn't look at it.
  The routine session still can't push (repo not in its sources): work saved as a patch.

### Next
- Phone check on the newest preview (Nix), then fix anything found.
- Launch checklist items that need Nix/the client (domain, payment keys, Resend, policy texts, home switch).

### Open questions for Nix
- Should reviews be switched on for the client?
- Do staff need limits on what they can do (e.g. orders only, no products), beyond the user permissions?

---

## 2026-12-22 (day 4): user permissions, admin polish, shop extras

### Done
- **Owner and permissions** (Nix 2026-12-21: "I can create new users and give them admin access (optionally
  allow them to add more users, modify passwords, remove users)", "My own account is not listed among the
  users and cannot be updated", "Only I can disable"). The `ADMIN_EMAIL` account is the owner: never listed
  for other users, and no other user can change, disable or remove it (checked on the server, not just
  hidden). Owner ticks three optional permissions per user: add users, set other users' passwords and
  names, remove users. Nobody can grant a permission they don't hold, or touch someone holding one they
  lack. Only the owner can disable / turn on accounts; a disabled account is signed out at once and its
  sign-in is refused. New **My account** page (`/admin/account`) for everyone's own name and password.
  Existing non-owner users start with no extra permissions; the owner ticks what they need.
- **Activity** page (owner only): who added/edited/deleted products, changed orders, discounts, settings,
  imports and users, with links. Filter by user, 50 per page.
- **Limits kept in the database** (`RateHit` table): admin sign-in, customer register/sign-in/reset, order
  look-up and enquiry form brakes now hold across Vercel instances (was in memory).
- Cancelling an order now gives back its discount code's use (un-cancelling takes it again).
- **Admin lists** (products, orders, customers, enquiries) have pages of 50 with Previous/Next; they used
  to stop silently at 200.
- **Products in bulk**: tick products to publish, move to draft or delete. **Copy a product** as a new draft
  (details, categories, location prices; not photos or SKU).
- **Photos made smaller in the browser** before upload (max 2000px, WebP) so pages load faster on mobile data.
- **Dashboard**: paid sales today / last 7 / last 30 days (Lagos days) and the 30-day best sellers.
- **Shop announcement** line (Admin › Settings), shown at the top of every shop page when filled in.
- **"Ask us when it's back"** on sold-out products opens the contact form with the product named.
- Friendly not-found and error pages in the shop and admin.
- Accessibility pass with axe-core on 30 shop and admin pages (no issues left; colour contrast not
  checked because no real browser could run here).
- Verified locally on Postgres 16: build; `smoke-test`, new `users-test` (36 checks), `account-test`,
  `discount-test` (now also checks the cancel give-back), `import-test`; rate limits, bulk actions,
  copy, paging, activity and dashboard checked with scripts. All migrations apply to an empty database.

### Known limits
- A missing product/category/service address shows the not-found page, but the first HTML Next.js sends
  for it lacks `lang` until it loads (a Next.js quirk with dynamic pages).
- Photo shrinking and the select-all box are untested in a real browser.

### Next
- Mobile and colour-contrast check in a real browser (Nix's phone on the preview is the quickest way).
- Launch checklist: domain, `SITE_URL`, payment keys, Resend key, `USE_NEW_HOME_PAGE=true`, merge to main.

---

## 2026-12-21 (day 3): emails, tracking, customer accounts, discounts, spreadsheets

### Done
- **Order emails with Resend** (Nix 2026-12-20: "Set up for Resend"). `src/lib/email.ts` calls Resend's API
  directly (no new package). Off until `RESEND_API_KEY` is set; `EMAIL_FROM` and `SHOP_NOTIFY_EMAIL` optional
  (see `.env.example`). Sends: order confirmation to the customer and a new-order note to the shop; payment
  received (once, from whichever of webhook or return confirms it first); shipped / delivered / cancelled and
  bank transfer marked paid (admin ticks "Email the customer", shown only when emails are on); new enquiry to
  the shop plus a receipt to the customer; password reset links. Sent after the response (`after()`), and a
  failed email never breaks an order.
- **Track your order** (`/shop/track`): order number + email opens the order page; 10 look-ups per hour per visitor.
- **SEO**: `sitemap.xml` (shop, services, categories, published products), `robots.txt` (keeps admin, API,
  cart, checkout, order and track pages out), product JSON-LD and Open Graph tags. `SITE_URL` sets the
  address once the domain is live; until then Vercel's production address is used.
- **Customer accounts** (`/account`): register, sign in, sign out, order history, saved name/phone/address
  (fills in checkout), password change (signs out other devices), password reset by email (only when emails are
  on; otherwise "contact us"). Guests can still check out. Orders link to an account only when placed while
  signed in, so nobody sees orders just by registering someone's email. Customer sessions use their own cookie
  and a JWT audience, and admin sessions now refuse any token with an audience. Admin › Customers lists accounts.
- **Delivery fee per location** (optional): Admin › Locations has a fee box per location. Empty = "to be
  confirmed" (as before); an amount is added at checkout; 0 = free. Orders record whether the fee is confirmed.
  Location pricing itself is still TBD per Nix; this just makes either answer easy.
- **Discount codes**: Admin › Discounts (percentage or amount off, smallest cart, start/end dates, use limit,
  on/off). Customers enter a code in the cart; it's checked again at checkout and counted inside the order
  transaction so a one-use code can't be used twice. Shown on order page, emails, admin and the orders CSV.
- **Spreadsheets**: Products › Download as spreadsheet / Import from spreadsheet (CSV, template provided,
  check step before saving, match by SKU to update, creates missing brands/series, per-row errors, only
  columns in the file are changed). Orders › Download all orders (CSV). Cells starting with = + - @ are
  prefixed with ' so Excel can't run them.
- **Smaller things**: printable order receipt (Print or save as PDF), dashboard "Running low" list, order page
  says account or guest, phone layout fixes (header, 16px inputs, 44px links), reduced-motion support,
  original site's "Get Products"/"Order Now" now go to /shop (and a broken Main.html link fixed),
  `USE_NEW_HOME_PAGE=true` switches "/" to the new home page at launch without a code change.
- **Contact page** (`/contact`) in the new design with a message form (saved as a "General message" enquiry);
  the store header's Contact link now goes there. **Shop by brand** page (`/shop/brands`), including the
  non-official stock group. Footer links: track order, brands, account, contact.
- Verified locally on Postgres 16: build, `scripts/smoke-test.mjs`, new `scripts/account-test.mjs`,
  `scripts/import-test.mjs`, `scripts/discount-test.mjs`, plus scripted checks for tracking (rate limit),
  delivery fee totals, JSON-LD escaping, sitemap/robots, emails attempted with a fake key (fail quietly).
  All migrations also applied cleanly to an empty database.

### Push problem (again)
This scheduled session still can't push (the repo isn't in the routine's sources). Today's commits are saved
as a patch artifact (see channel memory); apply with `git am` on top of `74d80e3`.

### Known limits
- Sign-in and look-up brakes are kept in memory, so on Vercel they reset when a server instance restarts.
- Cancelling an order doesn't give back a discount code's use.

### Next
- Mobile check in a real browser (no browser could run in today's session); accessibility pass.
- When Nix is ready: merge day 2 + 3 to main, add `RESEND_API_KEY`, bank details, Paystack/Flutterwave keys.
- Delivery fees and location pricing once decided; domain + `SITE_URL`.

### Open questions for Nix
- Add the repo to the daily scheduled task's sources so it can push.
- Merge day 2 and day 3 to main (live site) now, or wait? Answered Dec 21: wait until Nix has reviewed.
- Which email address should get new-order and enquiry emails (`SHOP_NOTIFY_EMAIL`)? Answered Dec 21: the site's official contact email (already the default in `src/lib/email.ts` when `SHOP_NOTIFY_EMAIL` is unset).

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
