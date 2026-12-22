import Link from "next/link";

type Params = Record<string, string | string[] | undefined>;

export const ADMIN_PAGE_SIZE = 50;

/** Page number from ?page=, at least 1. */
export function pageFrom(params: Params) {
  const n = Number.parseInt(typeof params.page === "string" ? params.page : "1", 10);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

/** "Showing 51–100 of 340" with Previous / Next links that keep the current filters. */
export function AdminPager({ basePath, params, page, total, noun }: { basePath: string; params: Params; page: number; total: number; noun: string }) {
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (typeof v === "string" && v && k !== "page" && k !== "msg" && k !== "error") q.set(k, v);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const from = total === 0 ? 0 : (page - 1) * ADMIN_PAGE_SIZE + 1;
  const to = Math.min(total, page * ADMIN_PAGE_SIZE);
  return (
    <nav className="pager" aria-label={`${noun} pages`}>
      <p className="muted" aria-live="polite">
        {total === 0 ? `No ${noun}` : pages === 1 ? `${total} ${total === 1 ? noun.replace(/s$/, "") : noun}` : `Showing ${from}–${to} of ${total} ${noun}`}
      </p>
      {pages > 1 && (
        <div className="actions">
          {page > 1 ? (
            <Link className="btn btn-small" href={href(page - 1)} rel="prev">
              Previous
            </Link>
          ) : null}
          <span className="muted">
            Page {Math.min(page, pages)} of {pages}
          </span>
          {page < pages ? (
            <Link className="btn btn-small" href={href(page + 1)} rel="next">
              Next
            </Link>
          ) : null}
        </div>
      )}
    </nav>
  );
}
