// Screenshot the prototype (alumni/app, mock data) and the new Next app (local PGlite + test
// sign-in) on the same screens, desktop and phone, in headless Chrome.
//   npm run build && node tests/e2e/compare.mjs <out dir>
import { spawn, execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, rmSync, existsSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const OUT = process.argv[2] || "compare-shots";
const ROOT = normalize(join(process.cwd(), "../.."));
const PORT = 3191, BASE = `http://demo-school.localhost:${PORT}`, PROTO = "http://127.0.0.1:8811/alumni/app/";
mkdirSync(OUT, { recursive: true });

// Static server for the prototype (needs /alumni/app/img/...).
const types = { ".html": "text/html; charset=utf-8", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp" };
const stat = createServer((q, r) => {
  let p = normalize(join(ROOT, decodeURIComponent(q.url.split("?")[0])));
  if (!p.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
  if (!existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": types[extname(p)] || "application/octet-stream" }); r.end(readFileSync(p));
}).listen(8811);

const env = { ...process.env, DATABASE_URL: "pglite:.cmp-db", STORAGE_DIR: ".cmp-files", STORAGE_URL: "", RESEND_API_KEY: "", ALUMNI_TEST_AUTH: "1", NODE_ENV: "production" };
rmSync(".cmp-db", { recursive: true, force: true }); rmSync(".cmp-files", { recursive: true, force: true });
execFileSync("npx", ["tsx", "scripts/local-seed.ts"], { env, stdio: "inherit" });
const srv = spawn("node_modules/.bin/next", ["start", "-p", String(PORT)], { env, stdio: "ignore", detached: true });
for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${PORT}/terms`, { headers: { host: `demo-school.localhost:${PORT}` } }); break; } catch { await new Promise((r) => setTimeout(r, 500)); } }

const SCREENS = [
  // [file, prototype hash, admin tab, new app path, sign in as]
  ["login", "login", null, "/login", null],
  ["home", "home", null, "/", "owner"],
  ["directory", "directory", null, "/directory", "owner"],
  ["profile", "profile", null, "@me", "owner"],
  ["edit", "edit", null, "/profile/edit", "owner"],
  ["privacy", "privacy", null, "/settings/privacy", "owner"],
  ["business", "business", null, "/business", "owner"],
  ["groups", "groups", null, "/org", "owner"],
  ["admin-ov", "admin", "ov", "/admin", "owner"],
  ["admin-mem", "admin", "mem", "/admin/members", "owner"],
  ["admin-bc", "admin", "bc", "/admin/broadcast", "owner"],
  ["admin-cp", "admin", "cp", "/admin/donations", "owner"],
  ["admin-io", "admin", "io", "/admin/io", "owner"],
];
const VPS = { desk: { width: 1280, height: 900 }, mob: { width: 390, height: 844 } };

const br = await chromium.launch();
const errs = [];
async function signIn(ctx, sub) {
  const p = await ctx.newPage();
  await p.goto(`${BASE}/login`);
  await p.fill(".test-login [name=email]", `${sub}@example.com`);
  await p.fill(".test-login [name=sub]", sub);
  await p.fill(".test-login [name=name]", "ทดสอบ " + sub);
  await Promise.all([p.waitForURL((u) => !u.pathname.startsWith("/login")), p.click(".test-login button")]);
  await p.goto(`${BASE}/`); await p.waitForLoadState("networkidle");
  const me = await p.getAttribute('a[aria-current], .nav a[href^="/m/"]', "href").catch(() => null);
  const href = await p.$$eval('.nav a[href^="/m/"]', (as) => as[0]?.getAttribute("href")).catch(() => null);
  await p.close();
  return href || me;
}
try {
  for (const [vk, vp] of Object.entries(VPS)) {
    const proto = await (await br.newContext({ viewport: vp })).newPage();
    proto.on("pageerror", (e) => errs.push(`proto ${e.message}`));
    const ctxs = {};
    for (const [file, hash, tab, path, who] of SCREENS) {
      await proto.goto(`${PROTO}#${hash}`); await proto.waitForLoadState("networkidle");
      if (tab) await proto.click(`[data-adm="${tab}"]`);
      await proto.waitForTimeout(700);
      await proto.screenshot({ path: `${OUT}/${vk}-${file}-proto.png`, fullPage: true });

      let ctx = ctxs[who || "anon"];
      if (!ctx) { ctx = ctxs[who || "anon"] = { c: await br.newContext({ viewport: vp }) }; if (who) ctx.me = await signIn(ctx.c, who); }
      const p = await ctx.c.newPage();
      p.on("pageerror", (e) => errs.push(`${file} ${e.message}`));
      const r = await p.goto(`${BASE}${path === "@me" ? ctx.me : path}`); await p.waitForLoadState("networkidle"); await p.waitForTimeout(500);
      if (!r || r.status() >= 400) errs.push(`${vk} ${file} HTTP ${r?.status()}`);
      await p.screenshot({ path: `${OUT}/${vk}-${file}-new.png`, fullPage: true });
      await p.close();
      console.log(`${vk} ${file} ok`);
    }
  }
} finally {
  await br.close(); stat.close();
  try { process.kill(-srv.pid); } catch {}
  rmSync(".cmp-db", { recursive: true, force: true }); rmSync(".cmp-files", { recursive: true, force: true });
}
console.log(errs.length ? "ERRORS\n" + errs.join("\n") : "no page errors");
