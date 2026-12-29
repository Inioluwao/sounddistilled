import { Icon } from "@/components/Icon";
import Link from "next/link";
import { StoreFrame } from "@/components/store/StoreFrame";
import { BusyIndicator } from "@/components/BusyIndicator";
import { Drawer } from "@/components/store/Drawer";
import { CONTACT } from "@/lib/site-content";
import { loadCart } from "@/lib/cart";
import { getShopperRegion } from "@/lib/storefront";
import { getCurrentCustomer } from "@/lib/customer";
import { getSettings, SOCIAL_LINKS } from "@/lib/settings";
import { filledPolicies } from "@/lib/policies";

export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const region = await getShopperRegion();
  const [cart, customer, settings, policies] = await Promise.all([loadCart(region?.id ?? null), getCurrentCustomer(), getSettings(), filledPolicies()]);
  const links = (
    <ul>
      <li>
        <Link href="/">Home</Link>
      </li>
      <li>
        <Link href="/shop">Shop</Link>
      </li>
      <li>
        <Link href="/services">Services</Link>
      </li>
      <li>
        <Link href="/contact">Contact</Link>
      </li>
    </ul>
  );
  const account = (
    <>
      <Link href={customer ? "/account" : "/account/sign-in"} className="store-cart-link">
        <Icon name="user" />
        {customer ? "Your account" : "Sign in"}
      </Link>
      <Link href="/shop/cart" className="store-cart-link">
        <Icon name="cart" />
        Cart{cart.count > 0 && <span className="cart-count"> ({cart.count})</span>}
      </Link>
    </>
  );
  return (
    <StoreFrame>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <BusyIndicator />
      <header className="store-header">
        {settings.announcement && <p className="store-announcement">{settings.announcement}</p>}
        <div className="store-header-inner">
          <Link href="/" className="store-brand">
            <img src="/logo-small.jpeg" alt="" width={44} height={44} />
            <span>Soundistilled</span>
          </Link>
          {/* The order here is the order on screen, and so the Tab order (Nix 2026-12-29: the search box took focus before
              the links in front of it). Wide screens: brand, links, search, account and cart. Phones: brand, Menu, search;
              the links are in the Menu panel. globals.css shows one set of links or the other, never both. */}
          <nav aria-label="Main" className="store-nav wide-only">
            {links}
          </nav>
          {/* Nix 2026-12-23: on phones, the menu links, account and cart sit in a side panel opened by the menu button. */}
          <Drawer
            title="Menu"
            buttonLabel={
              <>
                <span className="hamburger" aria-hidden="true" />
                Menu{cart.count > 0 && <span aria-hidden="true"> ({cart.count})</span>}
              </>
            }
            badge={cart.count > 0 ? `${cart.count} ${cart.count === 1 ? "item" : "items"} in cart` : undefined}
            buttonClassName="store-menu-button"
            className="store-menu"
          >
            <nav aria-label="Main menu" className="store-nav">
              {links}
            </nav>
            <div className="store-menu-links">{account}</div>
          </Drawer>
          <form action="/shop" method="get" role="search" className="store-search">
            <label htmlFor="store-q" className="visually-hidden">
              Search products
            </label>
            <input id="store-q" name="q" type="search" placeholder="Search products" />
            <button type="submit">
              <Icon name="search" />
              <span className="search-label">Search</span>
            </button>
          </form>
          <div className="store-menu-links wide-only">{account}</div>
        </div>
      </header>
      <main id="main" className="store-main">
        {children}
      </main>
      <footer className="store-footer">
        <div className="store-footer-inner">
          <div>
            <strong>Soundistilled Ventures</strong>
            <p>Professional sound equipment, acoustic design and event sound.</p>
          </div>
          <div>
            <p>{CONTACT.address}</p>
            <p>
              <a href={`tel:${CONTACT.phone.replace(/\s/g, "")}`}>{CONTACT.phone}</a>
            </p>
            <p>
              <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>
            </p>
          </div>
          <nav aria-label="Customer help">
            <p>
              <Link href="/shop/track">Track your order</Link>
            </p>
            <p>
              <Link href="/shop/brands">Shop by brand</Link>
            </p>
            <p>
              <Link href="/account">Your account</Link>
            </p>
            <p>
              <Link href="/contact">Contact us</Link>
            </p>
            {SOCIAL_LINKS.filter((s) => settings[s.key]).map((s) => (
              <p key={s.key}>
                <a href={settings[s.key]} rel="noopener">
                  {s.label}
                </a>
              </p>
            ))}
            {policies.map((p) => (
              <p key={p.slug}>
                <Link href={`/policies/${p.slug}`}>{p.title}</Link>
              </p>
            ))}
          </nav>
        </div>
      </footer>
    </StoreFrame>
  );
}
