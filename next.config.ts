import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Samostatný server pro Docker (záložní cesta mimo Vercel).
  output: "standalone",
  // Obnova demo dat (lib/demo-data.ts) čte seed.sql za běhu: cron i tlačítko „Přegenerovat demo data“.
  outputFileTracingIncludes: { "/api/demo-reset": ["./seed.sql"], "/admin": ["./seed.sql"], "/o-demu": ["./seed.sql"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
