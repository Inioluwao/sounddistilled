import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { changePassword, createUser, deleteUser, renameUser } from "./actions";

export const metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const me = await requireAdmin();
  const users = await db.adminUser.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, email: true, name: true, createdAt: true },
  });
  return (
    <>
      <div className="page-head">
        <h1>Users</h1>
      </div>
      <p className="muted">People who can sign in to this admin portal. There is no public sign-up: accounts are only added here.</p>
      <Flash params={params} />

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
          <button type="submit" className="btn btn-primary">
            Add user
          </button>
        </form>
      </section>

      <section className="card">
        <h2>All users</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">User</th>
                <th scope="col">Added</th>
                <th scope="col">
                  <span className="visually-hidden">Manage</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const self = u.id === me.id;
                return (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name ?? u.email}</strong> {self && <span className="badge">You</span>}
                      {u.name && <div className="muted">{u.email}</div>}
                    </td>
                    <td>{u.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}</td>
                    <td>
                      <details className="inline-edit">
                        <summary>
                          Manage <span className="visually-hidden">{u.email}</span>
                        </summary>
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
                          <h3>{self ? "Change my password" : "Set a new password"}</h3>
                          {self && (
                            <div className="field">
                              <label htmlFor={`cur-${u.id}`}>Current password</label>
                              <input id={`cur-${u.id}`} name="current" type="password" required autoComplete="current-password" />
                            </div>
                          )}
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
                          <div className="actions">
                            <button type="submit" className="btn btn-primary btn-small">
                              Save password
                            </button>
                            {!self && (
                              <ConfirmButton
                                className="btn btn-danger btn-small"
                                formAction={deleteUser.bind(null, u.id)}
                                message={`Remove ${u.email}? They will no longer be able to sign in.`}
                              >
                                Remove user
                              </ConfirmButton>
                            )}
                          </div>
                        </form>
                      </details>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
