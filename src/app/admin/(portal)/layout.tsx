import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { requireProductAccess } from "@/lib/auth";
import { logout } from "../login/actions";
import { AdminNav } from "./AdminNav";
import { getSettings } from "@/lib/settings";
import { BusyIndicator } from "@/components/BusyIndicator";
import { Drawer } from "@/components/store/Drawer";

export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const [admin, settings] = await Promise.all([requireProductAccess(), getSettings()]);
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <BusyIndicator />
      {/* Only the menu and the page go in .admin: it is the two-column grid. Anything else belongs out here. */}
      <div className="admin">
        <aside className="admin-sidebar">
          <Link href={admin.isStaff ? "/admin/products" : "/admin"} className="admin-brand">
            <img src="/logo-small.jpeg" alt="" width={44} height={44} />
            Soundistilled
          </Link>
          {/* On phones the menu and sign-out sit in a side panel, like the shop's menu. */}
          <Drawer
            title="Admin menu"
            buttonLabel={
              <>
                <span className="hamburger" aria-hidden="true" />
                Menu
              </>
            }
            buttonClassName="store-menu-button admin-menu-button"
            className="admin-menu"
          >
          <AdminNav isOwner={admin.isOwner} isStaff={admin.isStaff} discounts={settings.discountsEnabled === "yes"} />
          <div className="admin-account">
            <span>
              Signed in as <Link href="/admin/account">{admin.name ?? admin.email}</Link>
            </span>
            <form action={logout}>
              <SubmitButton className="btn-small" busyText="Signing out">
                Sign out
              </SubmitButton>
            </form>
          </div>
          </Drawer>
        </aside>
        <main id="main" className="admin-main">
          {children}
        </main>
      </div>
    </>
  );
}
