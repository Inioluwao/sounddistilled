import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { ownerId, requireAdmin, RIGHTS } from "@/lib/auth";
import { db } from "@/lib/db";
import { changePassword, createUser, deleteUser, renameUser, setDisabled, setRights } from "./actions";

export const metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const me = await requireAdmin();
  const owner = await ownerId();
  const canManage = me.canAddUsers || me.canChangePasswords || me.canRemoveUsers;
  // Your own account is on My account, and the owner's account is never listed.
  const users = await db.adminUser.findMany({
    where: { id: { notIn: [me.id, ...(owner ? [owner] : [])] } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
      disabled: true,
      canAddUsers: true,
      canChangePasswords: true,
      canRemoveUsers: true,
    },
  });
  const myRights = RIGHTS.filter(({ key }) => me[key]);

  return (
    <>
      <div className="page-head">
        <h1>Users</h1>
      </div>
      <p className="muted">
        People who can sign in to this admin portal. There is no public sign-up: accounts are only added here. Your own name and
        password are on <Link href="/admin/account">My account</Link>.
      </p>
      <Flash params={params} />

      {!canManage && (
        <section className="card">
          <p>Your account can use the shop admin but can&apos;t manage other users. The store owner can give you that permission.</p>
        </section>
      )}

      {me.canAddUsers && (
        <section className="card">
          <h2>Add a user</h2>
          <form action={createUser}>
            <div className="field-row">
              <div className="field">
                <label htmlFor="new-email">Email</label>
                <input id="new-email" name="email" type="email" required autoComplete="off" />
              </div>
              <div className="field">
                <label htmlFor="new-name">
                  Name <span className="hint">Optional</span>
                </label>
                <input id="new-name" name="name" type="text" autoComplete="off" />
              </div>
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="new-password">
                  Password <span className="hint">At least 10 characters</span>
                </label>
                <input id="new-password" name="password" type="password" required minLength={10} autoComplete="new-password" />
              </div>
              <div className="field">
                <label htmlFor="new-confirm">Type the password again</label>
                <input id="new-confirm" name="confirm" type="password" required minLength={10} autoComplete="new-password" />
              </div>
            </div>
            <fieldset className="field">
              <legend>
                Extra permissions <span className="hint">Optional. Every user can manage products, orders and settings.</span>
              </legend>
              {myRights.map(({ key, label }) => (
                <label key={key} className="choice">
                  <input type="checkbox" name={key} /> {label}
                </label>
              ))}
            </fieldset>
            <button type="submit" className="btn btn-primary">
              Add user
            </button>
          </form>
        </section>
      )}

      {canManage && (
        <section className="card">
          <h2>Other users</h2>
          {users.length === 0 ? (
            <p className="muted">No other users yet.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">User</th>
                    <th scope="col">Permissions</th>
                    <th scope="col">Added</th>
                    <th scope="col">
                      <span className="visually-hidden">Manage</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const held = RIGHTS.filter(({ key }) => u[key]);
                    // Someone holding a right you don't have is out of your reach (the owner has every right).
                    const reachable = me.isOwner || held.every(({ key }) => me[key]);
                    return (
                      <tr key={u.id}>
                        <td>
                          <strong>{u.name ?? u.email}</strong> {u.disabled && <span className="badge badge-draft">Disabled</span>}
                          {u.name && <div className="muted">{u.email}</div>}
                        </td>
                        <td>{held.length ? held.map((r) => r.label).join(", ") : <span className="muted">None</span>}</td>
                        <td>{u.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}</td>
                        <td>
                          {!reachable ? (
                            <span className="muted">Has permissions you don&apos;t</span>
                          ) : (
                            <details className="inline-edit">
                              <summary>
                                Manage <span className="visually-hidden">{u.email}</span>
                              </summary>
                              {me.canChangePasswords && (
                                <>
                                  <form action={renameUser.bind(null, u.id)}>
                                    <div className="field">
                                      <label htmlFor={`name-${u.id}`}>Name</label>
                                      <input id={`name-${u.id}`} name="name" type="text" defaultValue={u.name ?? ""} />
                                    </div>
                                    <button type="submit" className="btn btn-small">
                                      Save name
                                    </button>
                                  </form>
                                  <form action={changePassword.bind(null, u.id)}>
                                    <h3>Set a new password</h3>
                                    <div className="field">
                                      <label htmlFor={`pw-${u.id}`}>
                                        New password <span className="hint">At least 10 characters</span>
                                      </label>
                                      <input id={`pw-${u.id}`} name="password" type="password" required minLength={10} autoComplete="new-password" />
                                    </div>
                                    <div className="field">
                                      <label htmlFor={`pw2-${u.id}`}>Type it again</label>
                                      <input id={`pw2-${u.id}`} name="confirm" type="password" required minLength={10} autoComplete="new-password" />
                                    </div>
                                    <button type="submit" className="btn btn-primary btn-small">
                                      Save password
                                    </button>
                                  </form>
                                </>
                              )}
                              {me.isOwner && (
                                <form action={setRights.bind(null, u.id)}>
                                  <fieldset className="field">
                                    <legend>Permissions</legend>
                                    {RIGHTS.map(({ key, label }) => (
                                      <label key={key} className="choice">
                                        <input type="checkbox" name={key} defaultChecked={u[key]} /> {label}
                                      </label>
                                    ))}
                                  </fieldset>
                                  <button type="submit" className="btn btn-small">
                                    Save permissions
                                  </button>
                                </form>
                              )}
                              <div className="actions">
                                {me.isOwner && (
                                  <form action={setDisabled.bind(null, u.id, !u.disabled)}>
                                    <button type="submit" className="btn btn-small">
                                      {u.disabled ? "Turn account back on" : "Disable account"}
                                    </button>
                                  </form>
                                )}
                                {me.canRemoveUsers && (
                                  <form>
                                    <ConfirmButton
                                      className="btn btn-danger btn-small"
                                      formAction={deleteUser.bind(null, u.id)}
                                      message={`Remove ${u.email}? They will no longer be able to sign in.`}
                                    >
                                      Remove user
                                    </ConfirmButton>
                                  </form>
                                )}
                              </div>
                            </details>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </>
  );
}
