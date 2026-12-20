import Link from "next/link";
import { SERVICES } from "@/lib/site-content";

export const metadata = { title: "Services" };

export default function ServicesPage() {
  return (
    <>
      <div className="store-page-head">
        <h1>Our services</h1>
        <p>From the first idea to the last song of the night.</p>
      </div>
      <ul className="service-grid">
        {SERVICES.map((s) => (
          <li key={s.slug} className="service-card">
            <Link href={`/services/${s.slug}`}>
              <img src={s.image} alt="" loading="lazy" />
              <span className="service-card-body">
                <span className="service-card-name">{s.name}</span>
                <span className="muted">{s.summary}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
