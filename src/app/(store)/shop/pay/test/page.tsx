import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Icon } from "@/components/Icon";
import { loadCart } from "@/lib/cart";
import { cartDiscount, discountsOn } from "@/lib/discounts";
import { formatMoney } from "@/lib/money";
import { paymentTestMode, PROVIDER_NAMES } from "@/lib/payments";
import { getSettings } from "@/lib/settings";
import { getShopperRegion } from "@/lib/storefront";

export const metadata = { title: "Card payment (test mode)", robots: { index: false } };

/**
 * CARD-PAYMENTS-SWITCH: only exists while card payments are on (src/lib/card-payments.ts); 404 otherwise.
 * Test-mode card payment step (day 8). Shows what a shopper sees between "Place order" and the order page when
 * Paystack or Flutterwave is chosen. It saves nothing, moves no stock and takes no money, and it only exists
 * while paymentTestMode() is on (preview builds and local runs with no payment keys). It collects no card details:
 * with real keys the shopper types those on Paystack's or Flutterwave's own secure page, not on this site.
 */
export default async function TestPaymentPage({ searchParams }: { searchParams: Promise<{ method?: string; result?: string }> }) {
  if (!paymentTestMode()) notFound();
  const sp = await searchParams;
  const method = sp.method === "FLUTTERWAVE" ? "FLUTTERWAVE" : "PAYSTACK";
  const provider = PROVIDER_NAMES[method];
  const region = await getShopperRegion();
  const [cart, settings] = await Promise.all([loadCart(region?.id ?? null), getSettings()]);
  if (cart.lines.length === 0 && !sp.result) redirect("/shop/cart");
  const discount = await cartDiscount(cart.eligibleSubtotal, settings.currency, discountsOn(settings));
  const total = cart.subtotal - (discount?.amount ?? 0) + (region?.deliveryFee ?? 0);
  const money = (n: number) => formatMoney(n, settings.currency);
  const base = `/shop/pay/test?method=${method}`;

  if (sp.result === "paid" || sp.result === "failed") {
    const paid = sp.result === "paid";
    return (
      <div className="pay-test">
        <p className="pay-test-banner" role="note">
          <Icon name="lock" />
          Test mode: nothing was saved and no money was taken.
        </p>
        <section className={`card pay-result ${paid ? "is-paid" : "is-failed"}`} aria-labelledby="result-h">
          <span className="pay-result-icon" aria-hidden="true">
            <Icon name={paid ? "check" : "card"} />
          </span>
          <h1 id="result-h">{paid ? "Payment received. Thank you!" : "The payment didn't go through"}</h1>
          {paid ? (
            <p>
              With live keys, the shopper lands on their order page here, with the order marked paid. They and the shop each get an
              email, and the shop sees the order in Admin › Orders.
            </p>
          ) : (
            <p>With live keys, the shopper comes back to their order page, which says the payment failed and offers to try again. Their items stay reserved.</p>
          )}
          <div className="pay-actions">
            {paid ? (
              <Link href="/shop" className="btn btn-primary">
                <Icon name="cart" />
                Keep shopping
              </Link>
            ) : (
              <Link href={base} className="btn btn-primary">
                <Icon name="card" />
                Try again
              </Link>
            )}
            <Link href="/shop/checkout" className="btn">
              Back to checkout
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="pay-test">
      <p className="pay-test-banner" role="note">
        <Icon name="lock" />
        Test mode: this page stands in for {provider}&apos;s secure payment page. No order is saved and no money is taken.
      </p>
      <section className="card pay-sheet" aria-labelledby="pay-h">
        <p className="pay-provider">Paying with {provider}</p>
        <h1 id="pay-h">
          Pay <span className="pay-amount">{money(total)}</span>
        </h1>
        <p className="muted">
          To Soundistilled Ventures · {cart.count} {cart.count === 1 ? "item" : "items"}
          {region?.deliveryFee == null ? " · delivery to be confirmed" : ""}
        </p>
        <h2>How the shopper can pay on {provider}</h2>
        <ul className="pay-ways">
          <li>
            <Icon name="card" />
            Card (Verve, Visa or Mastercard)
          </li>
          <li>
            <Icon name="bank" />
            Bank transfer to a one-time account
          </li>
          <li>
            <Icon name="phone" />
            USSD code from their bank
          </li>
        </ul>
        <p className="muted">Card numbers are typed on {provider}&apos;s own page, never on this site.</p>
        <h2>Try what happens next</h2>
        <div className="pay-actions">
          <Link href={`${base}&result=paid`} className="btn btn-primary">
            <Icon name="check" />
            See a successful payment
          </Link>
          <Link href={`${base}&result=failed`} className="btn">
            See a failed payment
          </Link>
        </div>
        <p>
          <Link href="/shop/checkout">Back to checkout</Link>
        </p>
      </section>
    </div>
  );
}
