import { Flash } from "@/components/Flash";
import { requireAdmin, RIGHTS } from "@/lib/auth";
import { changeMyPassword, updateMyName } from "../users/actions";

export const metadata = { title: "My account" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const me = await requireAdmin();
  const held = RIGHTS.filter(({ key }) => me[key]);
  return (
    <>
      <div className="page-head">
        <h1>My account</h1>
      </div>
      <p className="muted">
        Signed in as {me.email}.{" "}
        {me.isOwner
          ? "This is the store owner's account: it has every permission, and no other user can see, change, disable or remove it."
          : held.length
            ? `Extra permissions: ${held.map((r) => r.label.toLowerCase()).join(", ")}.`
            : "No extra permissions for managing other users."}
      </p>
      <Flash params={params} />

      <section className="card">
        <h2>Name</h2>
        <form action={updateMyName}>
          <div className="field">
            <label htmlFor="my-name">Name</label>
            <input id="my-name" name="name" type="text" defaultValue={me.name ?? ""} autoComplete="name" />
          </div>
          <button type="submit" className="btn btn-small">
            Save name
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Change my password</h2>
        <form action={changeMyPassword}>
          <div className="field">
            <label htmlFor="cur">Current password</label>
            <input id="cur" name="current" type="password" required autoComplete="current-password" />
          </div>
          <div className="field">
            <label htmlFor="pw">
              New password <span className="hint">At least 10 characters</span>
            </label>
            <input id="pw" name="password" type="password" required minLength={10} autoComplete="new-password" />
          </div>
          <div className="field">
            <label htmlFor="pw2">Type it again</label>
            <input id="pw2" name="confirm" type="password" required minLength={10} autoComplete="new-password" />
          </div>
          <button type="submit" className="btn btn-primary">
            Save password
          </button>
        </form>
      </section>
    </>
  );
}
