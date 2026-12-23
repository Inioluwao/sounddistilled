import Link from "next/link";
import { Suspense } from "react";
import { RegionPicker } from "@/components/store/RegionPicker";
import { CONTACT } from "@/lib/site-content";
import { loadCart } from "@/lib/cart";
import { activeRegions, getShopperRegion } from "@/lib/storefront";
import { getCurrentCustomer } from "@/lib/customer";
import { getSettings, SOCIAL_LINKS } from "@/lib/settings";
import { filledPolicies } from "@/lib/policies";

export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [regions, region] = await Promise.all([activeRegions(), getShopperRegion()]);
  const [cart, customer, settings, policies] = await Promise.all([loadCart(region?.id ?? null), getCurrentCustomer(), getSettings(), filledPolicies()]);
  return (
    <div className="store">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="store-header">
        {settings.announcement && <p className="store-announcement">{settings.announcement}</p>}
        <div className="store-header-inner">
          <Link href="/" className="store-brand">
            <img src="/logo.jpeg" alt="" />
            <span>Soundistilled</span>
          </Link>
          <nav aria-label="Main" className="store-nav">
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
          </nav>
          <form action="/shop" method="get" role="search" className="store-search">
            <label htmlFor="store-q" className="visually-hidden">
              Search products
            </label>
            <input id="store-q" name="q" type="search" placeholder="Search products" />
            <button type="submit">Search</button>
          </form>
          <Link href={customer ? "/account" : "/account/sign-in"} className="store-cart-link">
            {customer ? "Your account" : "Sign in"}
          </Link>
          <Link href="/shop/cart" className="store-cart-link">
            Cart{cart.count > 0 && <span className="cart-count"> ({cart.count})</span>}
          </Link>
          <Suspense>
            <RegionPicker regions={regions.map((r) => ({ code: r.code, name: r.name }))} current={region?.code ?? null} />
          </Suspense>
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
    </div>
  );
}
