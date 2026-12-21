import Link from "next/link";
import { loadCart } from "@/lib/cart";
import { formatMoney } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { getShopperRegion } from "@/lib/storefront";
import { removeFromCart, updateCart } from "../../actions";

export const metadata = { title: "Your cart" };

export default async function CartPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const region = await getShopperRegion();
  const [cart, settings] = await Promise.all([loadCart(region?.id ?? null), getSettings()]);
  const money = (n: number) => formatMoney(n, settings.currency);
  return (
    <>
      <div className="store-page-head">
        <h1>Your cart</h1>
      </div>
      {params.added === "1" && cart.lines.length > 0 && (
        <div className="notice notice-success" role="status">
          Added to your cart.
        </div>
      )}
      {cart.lines.length === 0 ? (
        <div className="empty">
          <p>Your cart is empty.</p>
          <Link href="/shop" className="btn btn-primary">
            Browse the shop
          </Link>
        </div>
      ) : (
        <div className="cart">
          <form action={updateCart} className="cart-lines">
            <ul>
              {cart.lines.map((l) => (
                <li key={l.productId} className="cart-line">
                  <div className="cart-line-image">{l.image ? <img src={l.image} alt="" /> : null}</div>
                  <div className="cart-line-info">
                    <Link href={`/shop/product/${l.slug}`}>{l.name}</Link>
                    <span className="muted">{money(l.unitPrice)} each</span>
                    {l.quantity > l.stock && (
                      <span className="field-error">{l.stock > 0 ? `Only ${l.stock} left` : "Out of stock"}</span>
                    )}
                  </div>
                  <div className="cart-line-qty">
                    <label htmlFor={`qty-${l.productId}`} className="visually-hidden">
                      Quantity of {l.name}
                    </label>
                    <input id={`qty-${l.productId}`} name={`qty-${l.productId}`} type="number" min={0} max={99} defaultValue={l.quantity} />
                  </div>
                  <strong className="cart-line-total">{money(l.lineTotal)}</strong>
                  <button type="submit" formAction={removeFromCart.bind(null, l.productId)} className="btn-small">
                    Remove<span className="visually-hidden"> {l.name}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="submit" className="btn">
              Update quantities
            </button>
          </form>
          <aside className="cart-summary" aria-labelledby="summary-heading">
            <h2 id="summary-heading">Summary</h2>
            <dl>
              <dt>Items</dt>
              <dd>{cart.count}</dd>
              <dt>Subtotal</dt>
              <dd>{money(cart.subtotal)}</dd>
              <dt>Delivery</dt>
              <dd>
                {region?.deliveryFee != null
                  ? region.deliveryFee === 0
                    ? `Free to ${region.name}`
                    : `${money(region.deliveryFee)} to ${region.name}`
                  : "We'll confirm the delivery cost with you"}
              </dd>
            </dl>
            {region ? <p className="muted">Prices for {region.name}.</p> : <p className="muted">Pick your location at the top for local prices.</p>}
            <Link href="/shop/checkout" className="btn btn-primary btn-block">
              Go to checkout
            </Link>
          </aside>
        </div>
      )}
    </>
  );
}
