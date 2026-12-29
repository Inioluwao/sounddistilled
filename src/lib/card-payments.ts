/**
 * CARD-PAYMENTS-SWITCH
 * ====================
 * Paystack and Flutterwave are built but hidden (Nix 2026-12-29: "remove the payment/flutter wave features from site
 * visibility. add a note so you can easily find it"). While this is off, nothing on the shop or in the admin mentions
 * card payments, checkout offers bank transfer only, and the server refuses a card payment order.
 *
 * To find everything: search the project for CARD-PAYMENTS-SWITCH.
 *
 * TO TURN CARD PAYMENTS ON
 *  1. In Vercel > Settings > Environment Variables add CARD_PAYMENTS=on and the client's keys:
 *       PAYSTACK_SECRET_KEY                                   (Paystack)
 *       FLUTTERWAVE_SECRET_KEY and FLUTTERWAVE_WEBHOOK_HASH   (Flutterwave)
 *     One provider is enough: each shows at checkout only when its own key is set.
 *     To see the screens first, set CARD_PAYMENTS=on for Preview only and add no keys: both show in test mode,
 *     where no order is saved and no money moves.
 *  2. Give the providers the webhook addresses (also in .env.example):
 *       https://<domain>/api/payments/paystack-webhook
 *       https://<domain>/api/payments/flutterwave-webhook
 *  3. Redeploy. Make one small real payment with each provider, check the order turns Paid, then refund it.
 *  4. Put the card lines back in the client's guide, docs/ADMIN-GUIDE.md (the exact words are in docs/DEVELOPER.md,
 *     "Card payments: hidden for now").
 *  5. If the client has already saved the policy pages, load the new drafts of Returns, Terms and Privacy again (the
 *     drafts mention card payments only while this is on), or add those lines by hand.
 *
 * EVERY FILE INVOLVED
 *  - src/lib/card-payments.ts                         this switch
 *  - src/lib/payments.ts                              methods offered, labels, test mode, talking to both providers
 *  - src/app/(store)/actions.ts                       placeOrder: refuses a method that isn't offered; test mode redirect
 *  - src/app/(store)/shop/checkout/page.tsx           which payment choices checkout shows
 *  - src/app/(store)/shop/checkout/CheckoutForm.tsx   payment tiles and the test mode note
 *  - src/app/(store)/shop/pay/test/page.tsx           stand-in payment page for test mode (404 while off)
 *  - src/app/(store)/shop/order/[id]/page.tsx         "Pay now" on an unpaid card order
 *  - src/app/api/payments/start/route.ts              sends the shopper to the provider (refused while off)
 *  - src/app/api/payments/callback/route.ts           the shopper's return from the provider
 *  - src/app/api/payments/paystack-webhook/route.ts   and flutterwave-webhook/route.ts. The return page and the webhooks
 *      do not look at this switch on purpose: money already paid is still recorded if it is turned off later. Without
 *      keys they accept nothing.
 *  - src/app/admin/(portal)/orders/new/               payment choices when the shop enters an order (page.tsx, actions.ts)
 *  - src/app/admin/(portal)/orders/, src/app/api/admin/orders-csv/route.ts, src/lib/email.ts   payment names (methodLabel)
 *  - src/app/admin/(portal)/policies/page.tsx, src/lib/policies.ts   wording and drafts
 *  - src/lib/launch-checks.ts                         Launch checklist items
 *  - scripts/card-payments-test.mjs                   checks both states
 *  - docs/ADMIN-GUIDE.md, docs/DEVELOPER.md, .env.example, README.md
 */
export function cardPaymentsOn() {
  return process.env.CARD_PAYMENTS === "on";
}
