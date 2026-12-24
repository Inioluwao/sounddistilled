import Link from "next/link";
import { requireProductAccess } from "@/lib/auth";
import { logout } from "../login/actions";
import { AdminNav } from "./AdminNav";

export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireProductAccess();
  return (
    <div className="admin">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className="admin-sidebar">
        <Link href={admin.isStaff ? "/admin/products" : "/admin"} className="admin-brand">
          <img src="/logo.jpeg" alt="" />
          Soundistilled
        </Link>
        <AdminNav isOwner={admin.isOwner} isStaff={admin.isStaff} />
        <div className="admin-account">
          <span>
            Signed in as <Link href="/admin/account">{admin.name ?? admin.email}</Link>
          </span>
          <form action={logout}>
            <button type="submit" className="btn-small">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <main id="main" className="admin-main">
        {children}
      </main>
    </div>
  );
}
