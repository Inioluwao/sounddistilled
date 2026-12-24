import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPolicies, isPolicySlug, POLICIES } from "@/lib/policies";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = POLICIES.find((x) => x.slug === slug);
  return { title: p?.title ?? "Page not found" };
}

/** A shop policy page written in Admin › Policy pages. Plain text: "## " lines are headings, "- " lines are list items, blank lines split paragraphs. */
export default async function PolicyPage({ params }: Props) {
  const { slug } = await params;
  if (!isPolicySlug(slug)) notFound();
  const text = (await getPolicies())[slug].trim();
  if (!text) notFound();
  const title = POLICIES.find((p) => p.slug === slug)!.title;
  const blocks = text.split(/\n{2,}/);
  return (
    <article className="policy-page">
      <div className="store-page-head">
        <h1>{title}</h1>
      </div>
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        const out: React.ReactNode[] = [];
        let para: string[] = [];
        let items: string[] = [];
        const flush = () => {
          if (para.length) out.push(<p key={`${i}-${out.length}`}>{para.join(" ")}</p>);
          para = [];
          if (items.length)
            out.push(
              <ul key={`${i}-${out.length}`}>
                {items.map((it, k) => (
                  <li key={k}>{it}</li>
                ))}
              </ul>,
            );
          items = [];
        };
        for (const line of lines) {
          const t = line.trim();
          if (line.startsWith("## ")) {
            flush();
            out.push(<h2 key={`${i}-${out.length}`}>{line.slice(3).trim()}</h2>);
          } else if (t.startsWith("- ")) {
            if (para.length) {
              const keep = items;
              items = [];
              flush();
              items = keep;
            }
            items.push(t.slice(2).trim());
          } else if (t) {
            if (items.length) flush();
            para.push(t);
          }
        }
        flush();
        return out;
      })}
    </article>
  );
}
