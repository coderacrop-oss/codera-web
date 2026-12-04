"use client";
// Top bar links with icons, the same set and look as the current alumni system.
// On phones they become a bottom tab bar (see globals.css).
import Link from "next/link";
import { usePathname } from "next/navigation";

const P: Record<string, string> = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  users: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8",
  tree: "M12 3v5M5 14v-3h14v3M5 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4M19 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4M12 8a2 2 0 1 0 0 4M12 12v2M12 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4",
  biz: "M3 8h18v12H3zM8 8V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3M3 13h18",
  heart: "M20.8 5.6a5.5 5.5 0 0 0-7.8 0L12 6.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-8.6a5.5 5.5 0 0 0 0-7.8z",
  shield: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM9 12l2 2 4-4",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  me: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0",
};
export const Icon = ({ n }: { n: string }) => (
  <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={P[n]} /></svg>
);

export function NavLinks({ items }: { items: { href: string; label: string; icon: string; wide?: boolean }[] }) {
  const path = usePathname() || "/";
  const on = (h: string) => (h === "/" ? path === "/" : path === h || path.startsWith(h + "/"));
  return (
    <div className="nav">
      {items.map((x) => (
        <Link key={x.href} href={x.href} className={x.wide ? "wide" : undefined} aria-current={on(x.href) ? "page" : undefined}>
          <Icon n={x.icon} />{x.label}
        </Link>
      ))}
    </div>
  );
}
