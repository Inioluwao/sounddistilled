"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/enquiries", label: "Enquiries" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/discounts", label: "Discounts" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/brands", label: "Brands" },
  { href: "/admin/series", label: "Series" },
  { href: "/admin/regions", label: "Locations" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/policies", label: "Policy pages" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/help", label: "Help" },
  { href: "/admin/account", label: "My account" },
];

const STAFF_LINKS = ["/admin/orders", "/admin/products", "/admin/categories", "/admin/brands", "/admin/series", "/admin/help", "/admin/account"];

export function AdminNav({ isOwner = false, isStaff = false, discounts = true }: { isOwner?: boolean; isStaff?: boolean; discounts?: boolean }) {
  const pathname = usePathname();
  const all = isStaff
    ? LINKS.filter((l) => STAFF_LINKS.includes(l.href))
    : isOwner
      ? [...LINKS.slice(0, -3), { href: "/admin/activity", label: "Activity" }, { href: "/admin/launch", label: "Launch checklist" }, ...LINKS.slice(-3)]
      : LINKS;
  // Discounts page shows only while discount codes are on (Settings > Advanced).
  const links = discounts ? all : all.filter((l) => l.href !== "/admin/discounts");
  return (
    <nav className="admin-nav" aria-label="Admin">
      <ul>
        {links.map((link) => {
          const active = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
          return (
            <li key={link.href}>
              <Link href={link.href} aria-current={active ? "page" : undefined}>
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
