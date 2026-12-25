import Link from "next/link";
import { redirect } from "next/navigation";
import { loadCart } from "@/lib/cart";
import { formatMoney } from "@/lib/money";
import { availableMethods, PAYMENT_METHODS } from "@/lib/payments";
import { getSettings } from "@/lib/settings";
import { activeRegions, getShopperRegion } from "@/lib/storefront";
import { RegionPicker } from "@/components/store/RegionPicker";
import { Suspense } from "react";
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
  const methods = availableMethods(settings).map((m) => ({ value: m, label: PAYMENT_METHODS[m] }));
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
        {/* Nix 2026-12-23: the location is chosen here, not in the header. It comes first because
            changing it reloads the page with that location's prices and delivery fee. */}
        <section className="card checkout-location" aria-labelledby="location-heading">
          <h2 id="location-heading">Delivery location</h2>
          <p className="muted">Choose where we deliver first. Prices and the delivery fee update for that location.</p>
          <Suspense>
            <RegionPicker
              regions={regions.map((r) => ({ code: r.code, name: r.name }))}
              current={region?.code ?? null}
              label="State or area"
              emptyLabel="Choose your location"
              className="region-picker region-picker-checkout"
            />
          </Suspense>
          {region && <p>Showing prices for <strong>{region.name}</strong>.</p>}
        </section>
        <CheckoutForm
          methods={methods}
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
