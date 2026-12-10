// Round photo, or initials when there is no photo. Same markup as the prototype: span.av > img.
export function Avatar({ name, src, size = 48, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  const ini = name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
  return (
    <span className={"av" + (className ? " " + className : "")} style={{ width: size, height: size, fontSize: Math.round(size / 3) }} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" /> : ini}
    </span>
  );
}
