import type { NextConfig } from "next";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

const nextConfig: NextConfig = {
  // Live-data app: pages fetch devnet state client-side on every visit.
  // cacheComponents (static prerendering) conflicts with that, so it stays off.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
    // @pm-amm/sdk + @anchor-lang/core need a browser Buffer, and the
    // browser build of @anchor-lang/core references Node's `fs` (file-wallet
    // path, never executed in the browser) — stub it out.
    resolveAlias: {
      buffer: "./node_modules/buffer/index.js",
      fs: "./src/stubs/empty.ts",
    },
  },
  webpack: (config) => {
    // Same polyfills for non-Turbopack builds.
    config.resolve.fallback = {
      ...config.resolve.fallback,
      buffer: require.resolve("buffer"),
      fs: false,
    };
    return config;
  },
};

export default nextConfig;
