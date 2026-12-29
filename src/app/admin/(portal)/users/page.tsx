import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { ownerId, requireAdmin, ROLES, roleLabel } from "@/lib/auth";
import { isBankEditorEmail } from "@/lib/bank-details";
import { db } from "@/lib/db";
import { changePassword, createUser, deleteUser, renameUser, setDisabled, setRole } from "./actions";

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
      role: true,
    },
  });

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

      <p className="muted">
        <strong>Admin</strong> can use everything in the portal. <strong>Staff</strong> can only work on products, photos, stock,
        options, categories, brands and series. Only the store owner can disable accounts.
      </p>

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
              <legend>Role</legend>
              {ROLES.map((r, i) => (
                <label key={r.value} className="choice">
                  <input type="radio" name="role" value={r.value} defaultChecked={i === 0} />{" "}
                  <span>
                    <strong>{r.label}:</strong> {r.hint}
                  </span>
                </label>
              ))}
            </fieldset>
            <SubmitButton className="btn btn-primary" busyText="Adding the user">
              Add user
            </SubmitButton>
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
                    <th scope="col">Role</th>
                    <th scope="col">Added</th>
                    <th scope="col">
                      <span className="visually-hidden">Manage</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    return (
                      <tr key={u.id}>
                        <td>
                          <strong>{u.name ?? u.email}</strong> {u.disabled && <span className="badge badge-draft">Disabled</span>}
                          {u.name && <div className="muted">{u.email}</div>}
                        </td>
                        <td>{roleLabel(u.role)}</td>
                        <td>{u.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}</td>
                        <td>
                          {isBankEditorEmail(u.email) && !me.isOwner ? (
                            <span className="muted">Changes the bank details, so only the store owner can manage it.</span>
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
                                    <SubmitButton className="btn btn-small">
                                      Save name
                                    </SubmitButton>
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
                                    <SubmitButton className="btn btn-primary btn-small">
                                      Save password
                                    </SubmitButton>
                                  </form>
                                </>
                              )}
                              <form action={setRole.bind(null, u.id)}>
                                <fieldset className="field">
                                  <legend>Role</legend>
                                  {ROLES.map((r) => (
                                    <label key={r.value} className="choice">
                                      <input type="radio" name="role" value={r.value} defaultChecked={u.role === r.value} /> {r.label}
                                    </label>
                                  ))}
                                </fieldset>
                                <SubmitButton className="btn btn-small">
                                  Save role
                                </SubmitButton>
                              </form>
                              <div className="actions">
                                {me.isOwner && (
                                  <form action={setDisabled.bind(null, u.id, !u.disabled)}>
                                    <SubmitButton className="btn btn-small">
                                      {u.disabled ? "Turn account back on" : "Disable account"}
                                    </SubmitButton>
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
