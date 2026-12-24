import { readFileSync } from "node:fs";
import path from "node:path";
import { requireProductAccess } from "@/lib/auth";

export const metadata = { title: "Help" };

/** GitHub-style heading ids, so the guide's own contents links work here too. */
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, "")
    .trim()
    .replace(/ /g, "-");

/** **bold**, `code` and [links](href) inside a line. */
function inline(text: string, key: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    if (m[1] !== undefined) out.push(<strong key={k}>{inline(m[1], k)}</strong>);
    else if (m[2] !== undefined) out.push(<code key={k}>{m[2]}</code>);
    else {
      const href = m[4];
      // Only links inside the guide (#...) stay links; repo paths make no sense here.
      out.push(href.startsWith("#") ? <a key={k} href={href}>{m[3]}</a> : m[3]);
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

type Block =
  | { kind: "h"; level: number; text: string }
  | { kind: "p"; text: string }
  | { kind: "img"; alt: string; src: string }
  | { kind: "list"; ordered: boolean; items: { text: string; sub: string[] }[] };

function parse(md: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: Extract<Block, { kind: "list" }> | null = null;
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join(" ") });
    para = [];
    list = null;
  };
  for (const raw of md.split("\n")) {
    const line = raw.replace(/\s+$/, "");
    const t = line.trim();
    let m: RegExpMatchArray | null;
    if (!t) {
      flush();
    } else if ((m = t.match(/^(#{1,3}) (.*)$/))) {
      flush();
      blocks.push({ kind: "h", level: m[1].length, text: m[2] });
    } else if ((m = t.match(/^!\[([^\]]*)\]\(([^)]+)\)$/))) {
      flush();
      blocks.push({ kind: "img", alt: m[1], src: m[2].replace(/^(\.\.\/)?public\//, "/") });
    } else if ((m = line.match(/^(\s*)(- |\d+\. )(.*)$/))) {
      const nested = m[1].length >= 2 && list && list.items.length;
      if (nested) list!.items[list!.items.length - 1].sub.push(m[3]);
      else {
        const ordered = m[2] !== "- ";
        if (!list || list.ordered !== ordered) {
          if (para.length) blocks.push({ kind: "p", text: para.join(" ") });
          para = [];
          list = { kind: "list", ordered, items: [] };
          blocks.push(list);
        }
        list.items.push({ text: m[3], sub: [] });
      }
    } else if (list && /^\s+/.test(line)) {
      // Continuation of a list item (or of its last sub-item).
      const item = list.items[list.items.length - 1];
      if (item.sub.length) item.sub[item.sub.length - 1] += ` ${t}`;
      else item.text += ` ${t}`;
    } else {
      list = null;
      para.push(t);
    }
  }
  flush();
  return blocks;
}

/** The client's admin guide (docs/ADMIN-GUIDE.md) with its annotated screenshots, inside the portal. */
export default async function HelpPage() {
  await requireProductAccess();
  let md = "";
  try {
    md = readFileSync(path.join(process.cwd(), "docs", "ADMIN-GUIDE.md"), "utf8");
  } catch {
    return <p>The guide couldn&apos;t be loaded.</p>;
  }
  const blocks = parse(md);
  return (
    <article className="help-guide">
      {blocks.map((b, i) => {
        const k = String(i);
        if (b.kind === "h") {
          if (b.level === 1)
            return (
              <div className="page-head" key={k}>
                <h1>{b.text}</h1>
              </div>
            );
          const H = b.level === 2 ? "h2" : "h3";
          return (
            <H key={k} id={slug(b.text)}>
              {b.text}
            </H>
          );
        }
        if (b.kind === "img")
          return (
            <figure key={k}>
              <img src={b.src} alt={b.alt} loading="lazy" />
            </figure>
          );
        if (b.kind === "p") return <p key={k}>{inline(b.text, k)}</p>;
        const L = b.ordered ? "ol" : "ul";
        return (
          <L key={k}>
            {b.items.map((it, j) => (
              <li key={j}>
                {inline(it.text, `${k}-${j}`)}
                {it.sub.length > 0 && (
                  <ul>
                    {it.sub.map((s, n) => (
                      <li key={n}>{inline(s, `${k}-${j}-${n}`)}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </L>
        );
      })}
    </article>
  );
}
