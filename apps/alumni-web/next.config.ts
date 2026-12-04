import type { NextConfig } from "next";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The local database (PGlite) ships WASM files that must load from node_modules, not the bundle.
  serverExternalPackages: ["@electric-sql/pglite", "pglite-prisma-adapter"],
};
export default config;
