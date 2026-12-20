import Link from "next/link";
import { redirect } from "next/navigation";
import { loadCart } from "@/lib/cart";
import { formatMoney } from "@/lib/money";
import { availableMethods, PAYMENT_METHODS } from "@/lib/payments";
import { getSettings } from "@/lib/settings";
import { getShopperRegion } from "@/lib/storefront";
import { CheckoutForm } from "./CheckoutForm";

export const metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const region = await getShopperRegion();
  const [cart, settings] = await Promise.all([loadCart(region?.id ?? null), getSettings()]);
  if (cart.lines.length === 0) redirect("/shop/cart");
  const money = (n: number) => formatMoney(n, settings.currency);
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
      </div>
      <div className="cart">
        <CheckoutForm methods={methods} />
        <aside className="cart-summary" aria-labelledby="summary-heading">
          <h2 id="summary-heading">Your order</h2>
          <ul className="summary-lines">
            {cart.lines.map((l) => (
              <li key={l.productId}>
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
            <dt>Delivery</dt>
            <dd>To be confirmed</dd>
          </dl>
          <p className="muted">{region ? `Prices for ${region.name}.` : "Prices for all of Nigeria. Pick your location at the top for local prices."}</p>
        </aside>
      </div>
    </>
  );
}
