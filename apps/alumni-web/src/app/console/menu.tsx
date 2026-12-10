"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ic } from "@/components/icons";

const ITEMS = [
  { href: "/console", label: "องค์กรทั้งหมด", icon: "grid" },
  { href: "/console/team", label: "ทีม Console", icon: "key" },
  { href: "/console/audit", label: "ประวัติการใช้งาน", icon: "shield" },
];

export function ConsoleMenu() {
  const path = usePathname() || "";
  const on = (h: string) => (h === "/console" ? path === h || path.startsWith("/console/t/") : path.startsWith(h));
  return <nav className="side">{ITEMS.map((x) => <Link key={x.href} href={x.href} aria-current={on(x.href) ? "true" : undefined}><Ic n={x.icon} />{x.label}</Link>)}</nav>;
}
