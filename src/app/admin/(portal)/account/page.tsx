import { SubmitButton } from "@/components/SubmitButton";
import { Flash } from "@/components/Flash";
import { requireProductAccess } from "@/lib/auth";
import { siteIsOff } from "@/lib/site-switch";
import { setSiteSwitch } from "./actions";
import { changeMyPassword, updateMyName } from "../users/actions";

export const metadata = { title: "My account" };

export default async function AccountPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const me = await requireProductAccess();
  const off = me.isOwner ? await siteIsOff() : false;
  return (
    <>
      <div className="page-head">
        <h1>My account</h1>
      </div>
      <p className="muted">
        Signed in as {me.email}.{" "}
        {me.isOwner
          ? "This is the store owner's account: it has every permission, and no other user can see, change, disable or remove it."
          : me.isStaff
            ? "Your role is Staff: you can work on products, photos, stock, options, categories, brands and series."
            : "Your role is Admin: you can use everything in the portal."}
      </p>
      <Flash params={params} />

      {me.isOwner && (
        <section className="card" aria-labelledby="site-switch-h">
          <h2 id="site-switch-h">Public site</h2>
          {off ? (
            <p>
              <strong>The site is off.</strong> Every shop page shows &ldquo;404 Not found&rdquo;, and only you can sign in to this
              portal. Other users are signed out until you turn it back on.
            </p>
          ) : (
            <p>
              The site is on. Turning it off makes every shop page show &ldquo;404 Not found&rdquo; and signs every other user out of
              this portal. Only you can see this switch, and only you can turn the site back on. Orders and products are kept.
            </p>
          )}
          <form action={setSiteSwitch}>
            <input type="hidden" name="off" value={off ? "no" : "yes"} />
            {!off && (
              <div className="field">
                <label htmlFor="confirm-off">
                  Type <strong>TURN OFF</strong> to confirm
                </label>
                <input id="confirm-off" name="confirm" type="text" required autoComplete="off" pattern="TURN OFF" />
              </div>
            )}
            <SubmitButton className={off ? "btn btn-primary" : "btn btn-danger"}>
              {off ? "Turn the site back on" : "Turn the site off"}
            </SubmitButton>
          </form>
        </section>
      )}

      <section className="card">
        <h2>Name</h2>
        <form action={updateMyName}>
          <div className="field">
            <label htmlFor="my-name">Name</label>
            <input id="my-name" name="name" type="text" defaultValue={me.name ?? ""} autoComplete="name" />
          </div>
          <SubmitButton className="btn btn-small">
            Save name
          </SubmitButton>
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
          <SubmitButton className="btn btn-primary">
            Save password
          </SubmitButton>
        </form>
      </section>
    </>
  );
}
