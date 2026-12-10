"use client";
// Top bar links and the phone tab bar, as in the prototype.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ic } from "./icons";
import { Avatar } from "./avatar";

export type NavItem = { href: string; label: string; icon: string; tab?: string; me?: { name: string; src: string | null } };
const useOn = () => {
  const path = usePathname() || "/";
  return (h: string) => (h === "/" ? path === "/" : path === h || path.startsWith(h + "/") || (h.startsWith("/m/") && path.startsWith("/profile")));
};
const Ti = ({ x, size }: { x: NavItem; size: number }) => <span className="ti">{x.me ? <Avatar name={x.me.name} src={x.me.src} size={size} /> : <Ic n={x.icon} />}</span>;

export function NavLinks({ items }: { items: NavItem[] }) {
  const on = useOn();
  return (
    <nav className="nav" aria-label="เมนูหลัก">
      {items.map((x) => <Link key={x.href} href={x.href} aria-current={on(x.href) ? "page" : undefined}><Ti x={x} size={24} /><span>{x.label}</span></Link>)}
    </nav>
  );
}

export function TabBar({ items }: { items: NavItem[] }) {
  const on = useOn();
  return (
    <nav className="tabbar" aria-label="เมนูหลัก">
      {items.filter((x) => x.tab).map((x) => <Link key={x.href} href={x.href} aria-current={on(x.href) ? "page" : undefined}><Ti x={x} size={26} /><span>{x.tab}</span></Link>)}
    </nav>
  );
}
