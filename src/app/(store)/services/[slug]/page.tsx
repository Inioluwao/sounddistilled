import Link from "next/link";
import { notFound } from "next/navigation";
import { CONTACT, SERVICES } from "@/lib/site-content";
import { EnquiryForm } from "../EnquiryForm";

type Props = { params: Promise<{ slug: string }> };


export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const s = SERVICES.find((x) => x.slug === slug);
  if (!s) notFound();
  return { title: s.name, description: s.summary };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const service = SERVICES.find((s) => s.slug === slug);
  if (!service) notFound();
  return (
    <>
      <nav aria-label="Breadcrumb" className="store-breadcrumbs">
        <ol>
          <li>
            <Link href="/services">Services</Link>
          </li>
          <li aria-current="page">{service.name}</li>
        </ol>
      </nav>
      <div className="product-detail">
        <div>
          <img src={service.image} alt="" className="service-hero" />
          <h1>{service.name}</h1>
          {service.body.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {service.shopLink && (
            <p>
              <Link href="/shop" className="btn btn-primary">
                Browse the shop
              </Link>
            </p>
          )}
          <p className="muted">
            Prefer to talk? Call <a href={`tel:${CONTACT.phone.replace(/\s/g, "")}`}>{CONTACT.phone}</a>.
          </p>
        </div>
        <EnquiryForm service={service.slug} eventDetails={service.eventDetails} />
      </div>
    </>
  );
}
