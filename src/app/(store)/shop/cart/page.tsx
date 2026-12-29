import { SubmitButton } from "@/components/SubmitButton";
import { Icon } from "@/components/Icon";
import Link from "next/link";
import { loadCart } from "@/lib/cart";
import { formatMoney } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { getShopperRegion } from "@/lib/storefront";
import { cartDiscount, discountsOn } from "@/lib/discounts";
import { applyDiscount, removeDiscount, removeFromCart, updateCart } from "../../actions";

export const metadata = { title: "Your cart" };

export default async function CartPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const region = await getShopperRegion();
  const [cart, settings] = await Promise.all([loadCart(region?.id ?? null), getSettings()]);
  const money = (n: number) => formatMoney(n, settings.currency);
  const discount = await cartDiscount(cart.eligibleSubtotal, settings.currency, discountsOn(settings));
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
      {params.added === "again" && (
        <div className="notice notice-success" role="status">
          {cart.lines.length > 0 ? "The items you can still buy are in your cart. Check the quantities and prices." : "None of those items can be bought right now."}
        </div>
      )}
      {params.code === "invalid" && (
        <div className="notice notice-error" role="alert">
          That discount code can&apos;t be used. Check the spelling, or it may have expired.
        </div>
      )}
      {params.code === "applied" && discount && !discount.problem && (
        <div className="notice notice-success" role="status">
          Discount code {discount.code} applied: {discount.label}.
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
            {/* Enter in a quantity box presses the form's first submit button. Without this one, that was "Remove". */}
            <SubmitButton className="visually-hidden" tabIndex={-1} aria-hidden="true" busyText="Updating your cart">
              Update quantities
            </SubmitButton>
            <ul>
              {cart.lines.map((l) => (
                <li key={l.key} className="cart-line">
                  <div className="cart-line-image">{l.image ? <img src={l.image} alt="" loading="lazy" /> : null}</div>
                  <div className="cart-line-info">
                    <Link href={`/shop/product/${l.slug}`}>{l.name}</Link>
                    <span className="muted">{money(l.unitPrice)} each</span>
                    {l.quantity > l.stock && (
                      <span className="field-error">{l.stock > 0 ? `Only ${l.stock} left` : "Out of stock"}</span>
                    )}
                  </div>
                  <div className="cart-line-qty">
                    <label htmlFor={`qty-${l.key}`} className="visually-hidden">
                      Quantity of {l.name}
                    </label>
                    <input id={`qty-${l.key}`} name={`qty-${l.key}`} type="number" min={0} max={99} defaultValue={l.quantity} />
                  </div>
                  <strong className="cart-line-total">{money(l.lineTotal)}</strong>
                  <SubmitButton formAction={removeFromCart.bind(null, l.key)} className="btn-small" busyText="Removing the item">
                    Remove<span className="visually-hidden"> {l.name}</span>
                  </SubmitButton>
                </li>
              ))}
            </ul>
            <SubmitButton className="btn" busyText="Updating your cart">
              Update quantities
            </SubmitButton>
          </form>
          <aside className="cart-summary" aria-labelledby="summary-heading">
            <h2 id="summary-heading">Summary</h2>
            <dl>
              <dt>Items</dt>
              <dd>{cart.count}</dd>
              <dt>Subtotal</dt>
              <dd>{money(cart.subtotal)}</dd>
              {discount && discount.amount > 0 && (
                <>
                  <dt>Discount ({discount.code})</dt>
                  <dd>−{money(discount.amount)}</dd>
                </>
              )}
              <dt>Delivery</dt>
              <dd>
                {region?.deliveryFee != null
                  ? region.deliveryFee === 0
                    ? `Free to ${region.name}`
                    : `${money(region.deliveryFee)} to ${region.name}`
                  : "We'll confirm the delivery cost with you"}
              </dd>
            </dl>
            {!discountsOn(settings) ? null : discount ? (
              <form action={removeDiscount} className="discount-form">
                <p className={discount.problem ? "field-error" : "muted"}>
                  Code {discount.code}: {discount.problem ?? discount.label}
                </p>
                {cart.eligibleSubtotal < cart.subtotal && <p className="muted">Some items in your cart aren&apos;t included in discount codes.</p>}
                <SubmitButton className="btn-small" busyText="Removing the code">
                  Remove code
                </SubmitButton>
              </form>
            ) : (
              <form action={applyDiscount} className="discount-form">
                <label htmlFor="discount-code">Discount code</label>
                <div className="actions">
                  <input id="discount-code" name="code" autoComplete="off" autoCapitalize="characters" />
                  <SubmitButton className="btn-small" busyText="Checking the code">
                    Apply
                  </SubmitButton>
                </div>
              </form>
            )}
            {region ? <p className="muted">Prices for {region.name}.</p> : <p className="muted">You choose your delivery location at checkout, and prices update for it there.</p>}
            <Link href="/shop/checkout" className="btn btn-primary btn-block">
              <Icon name="lock" />
              Go to checkout
            </Link>
            <p className="muted cart-quote">
              Buying for a venue or in bulk? <Link href="/contact?quote=cart">Ask for a quote</Link> instead.
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
