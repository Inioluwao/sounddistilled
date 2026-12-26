import Link from "next/link";
import { redirect } from "next/navigation";
import { loadCart } from "@/lib/cart";
import { formatMoney } from "@/lib/money";
import { availableMethods, PAYMENT_METHODS, paymentTestMode } from "@/lib/payments";
import { getSettings } from "@/lib/settings";
import { activeRegions, getShopperRegion } from "@/lib/storefront";
import { getCurrentCustomer } from "@/lib/customer";
import { cartDiscount, discountsOn } from "@/lib/discounts";
import { filledPolicies } from "@/lib/policies";
import { CheckoutForm } from "./CheckoutForm";

export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const [region, regions] = await Promise.all([getShopperRegion(), activeRegions()]);
  const [cart, settings, customer, policies] = await Promise.all([loadCart(region?.id ?? null), getSettings(), getCurrentCustomer(), filledPolicies()]);
  if (cart.lines.length === 0) redirect("/shop/cart");
  const money = (n: number) => formatMoney(n, settings.currency);
  const discount = await cartDiscount(cart.eligibleSubtotal, settings.currency, discountsOn(settings));
  const off = discount?.amount ?? 0;
  const testMode = paymentTestMode();
  const methods = availableMethods(settings).map((m) => ({
    value: m,
    label: PAYMENT_METHODS[m],
    icon: m === "BANK_TRANSFER" ? ("bank" as const) : ("card" as const),
    note: testMode && m !== "BANK_TRANSFER" ? "Test mode: no money is taken" : undefined,
  }));
  return (
    <>
      <nav aria-label="Breadcrumb" className="store-breadcrumbs">
        <ol>
          <li>
            <Link href="/shop/cart">Cart</Link>
          </li>
          <li aria-current="page">Checkout</li>
        </ol>
      </nav>
      <div className="store-page-head">
        <h1>Checkout</h1>
        {customer ? (
          <p>Signed in as {customer.email}. This order will show in your account.</p>
        ) : (
          <p>
            Checking out as a guest. <Link href="/account/sign-in?next=/shop/checkout">Sign in</Link> or{" "}
            <Link href="/account/register?next=/shop/checkout">create an account</Link> to keep your orders in one place.
          </p>
        )}
      </div>
      <div className="cart">
        <div className="checkout-main">
        <CheckoutForm
          regions={regions.map((r) => ({ code: r.code, name: r.name }))}
          currentRegion={region?.code ?? null}
          deliveryNote={
            region
              ? region.deliveryFee != null
                ? region.deliveryFee === 0
                  ? `Prices for ${region.name}. Delivery there is free.`
                  : `Prices for ${region.name}. Delivery there: ${money(region.deliveryFee)}.`
                : `Prices for ${region.name}. We'll confirm the delivery cost with you.`
              : "Choose your location to see local prices and the delivery fee."
          }
          methods={methods}
          testMode={testMode}
          policyLinks={policies.map((p) => ({ slug: p.slug, title: p.title }))}
          initial={customer ? { customerName: customer.name, email: customer.email, phone: customer.phone ?? "", address: customer.address ?? "", city: customer.city ?? "" } : undefined}
        />
        </div>
        <aside className="cart-summary" aria-labelledby="summary-heading">
          <h2 id="summary-heading">Your order</h2>
          <ul className="summary-lines">
            {cart.lines.map((l) => (
              <li key={l.key}>
                <span>
                  {l.name} × {l.quantity}
                </span>
                <span>{money(l.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl>
            <dt>Subtotal</dt>
            <dd>{money(cart.subtotal)}</dd>
            {off > 0 && (
              <>
                <dt>Discount ({discount!.code})</dt>
                <dd>−{money(off)}</dd>
              </>
            )}
            <dt>Delivery</dt>
            <dd>{region?.deliveryFee != null ? (region.deliveryFee === 0 ? "Free" : money(region.deliveryFee)) : "To be confirmed"}</dd>
            {(region?.deliveryFee != null || off > 0) && (
              <>
                <dt>Total{region?.deliveryFee == null ? " before delivery" : ""}</dt>
                <dd>
                  <strong>{money(cart.subtotal - off + (region?.deliveryFee ?? 0))}</strong>
                </dd>
              </>
            )}
          </dl>
          {discount?.problem && <p className="field-error">Discount code {discount.code}: {discount.problem}</p>}
          <p className="muted">{region ? `Prices for ${region.name}.` : "Prices for all of Nigeria. Choose your delivery location for local prices and the delivery fee."}</p>
        </aside>
      </div>
    </>
  );
}
