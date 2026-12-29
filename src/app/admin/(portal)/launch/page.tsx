import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { launchChecks } from "@/lib/launch-checks";
import { Flash } from "@/components/Flash";
import { previewShowsNewHome, storedNewHome } from "@/lib/site-switch";
import { setFrontPage } from "./actions";

export const metadata = { title: "Launch checklist" };

/** Owner only: what still has to be set up before the store goes live. */
export default async function LaunchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const me = await requireAdmin();
  if (!me.isOwner) redirect("/admin?error=owner-only");
  const [checks, stored] = await Promise.all([launchChecks(), storedNewHome()]);
  const envForced = process.env.USE_NEW_HOME_PAGE === "true";
  const newHome = envForced || stored;
  const required = checks.filter((c) => !c.optional);
  const left = required.filter((c) => !c.ok).length;
  return (
    <>
      <div className="page-head">
        <h1>Launch checklist</h1>
      </div>
      <p className={left ? "notice notice-info" : "notice notice-success"} role="status">
        {left === 0 ? "Everything needed to open the shop is in place." : `${left} of ${required.length} required steps still to do.`}
      </p>
      <p className="muted">Only you can see this page. Changes made in Vercel show here after the next deploy.</p>
      <Flash params={params} />
      <section className="card" aria-labelledby="front-page-h">
        <h2 id="front-page-h">Front page</h2>
        <p>
          {newHome ? (
            <>The live front page is the <strong>new store home page</strong>.</>
          ) : (
            <>
              The live front page is still the <strong>old site</strong>. You can preview the new one at <Link href="/home">/home</Link>.
            </>
          )}
        </p>
        {previewShowsNewHome() && (
          <p className="notice notice-info">
            This is a preview build, so its front page always shows the new home page. The switch below sets the live site&apos;s front page.
          </p>
        )}
        {envForced ? (
          <p className="muted">USE_NEW_HOME_PAGE is set to true in Vercel, so the new page stays on until that variable is removed.</p>
        ) : (
          <form action={setFrontPage}>
            <input type="hidden" name="on" value={newHome ? "no" : "yes"} />
            <SubmitButton className={newHome ? "btn" : "btn btn-primary"}>
              {newHome ? "Go back to the old front page" : "Make the new store the front page"}
            </SubmitButton>
          </form>
        )}
      </section>
      <ul className="launch-list">
        {checks.map((c) => (
          <li key={c.id} className={`card launch-item ${c.ok ? "is-done" : "is-todo"}`}>
            <h2>
              <span className={`badge ${c.ok ? "badge-published" : "badge-draft"}`}>{c.ok ? "Done" : c.optional ? "Optional" : "To do"}</span>{" "}
              {c.title}
            </h2>
            <p>{c.status}</p>
            {!c.ok && (
              <p className="muted">
                {c.fix} {c.href && <Link href={c.href}>Open</Link>}
              </p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
