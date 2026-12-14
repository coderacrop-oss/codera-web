"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Ic } from "@/components/icons";

export function AdminMenu({ items }: { items: { href: string; label: string; icon: string; also?: string }[] }) {
  const path = usePathname() || "";
  const ref = useRef<HTMLElement>(null);
  const on = (x: (typeof items)[number]) => (x.href === "/admin" ? path === "/admin" : path.startsWith(x.href) || (!!x.also && path.startsWith(x.also)));
  // On phones the menu is one scrolling row: bring the current item to the middle, as the prototype does.
  useEffect(() => {
    const sd = ref.current, a = sd?.querySelector<HTMLElement>("[aria-current=true]");
    if (sd && a) sd.scrollLeft = a.offsetLeft - sd.clientWidth / 2 + a.offsetWidth / 2;
  }, [path]);
  return <nav className="side" ref={ref}>{items.map((x) => <Link key={x.href} href={x.href} aria-current={on(x) ? "true" : undefined}><Ic n={x.icon} />{x.label}</Link>)}</nav>;
}
