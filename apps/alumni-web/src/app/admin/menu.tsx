"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function AdminMenu({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="smenu">
      {items.map((x) => <Link key={x.href} href={x.href} aria-current={(x.href === "/admin" ? path === x.href : path.startsWith(x.href)) ? "page" : undefined}>{x.label}</Link>)}
    </nav>
  );
}
