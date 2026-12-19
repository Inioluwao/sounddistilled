import Link from "next/link";
import { CONTACT, SERVICES } from "@/lib/site-content";

// Placeholder storefront home. The full storefront is the next stage of the build.
export default function HomePage() {
  return (
    <div className="store">
      <header className="store-header">
        <img src="/logo.jpeg" alt="Soundistilled" className="store-logo" />
        <nav aria-label="Main">
          <Link href="/admin">Admin</Link>
        </nav>
      </header>
      <main className="store-hero">
        <h1>Welcome to Soundistilled</h1>
        <p className="store-tagline">We help give your audience the best listening experience</p>
        <p>Our online store is on its way.</p>
        <h2>Our services</h2>
        <ul className="store-services">
          {SERVICES.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p>
          {CONTACT.address} · {CONTACT.phone} · {CONTACT.email}
        </p>
      </main>
    </div>
  );
}
