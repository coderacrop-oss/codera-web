import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The local database (PGlite) ships WASM files that must load from node_modules, not the bundle.
  // Photos up to 5 MB and slips go through server actions.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  // Receipt fonts are read from disk at runtime.
  outputFileTracingIncludes: { "/**": ["./assets/fonts/**"] },
  serverExternalPackages: ["@electric-sql/pglite", "pglite-prisma-adapter"],
};
export default config;
