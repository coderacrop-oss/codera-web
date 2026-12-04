export function Avatar({ name, src, size = 48 }: { name: string; src?: string | null; size?: number }) {
  const ini = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img className="av" src={src} alt="" width={size} height={size} referrerPolicy="no-referrer" /> : <span className="av" style={{ width: size, height: size }} aria-hidden>{ini}</span>;
}
