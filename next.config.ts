import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Off because the site runs on Cloudflare Workers, where Cache Components doesn't work yet:
  // pages are served stuck on their Suspense fallbacks. Every page still renders per request
  // and streams. Turn it back on (with `partialPrefetching: true`) once @opennextjs/cloudflare
  // supports it: https://github.com/opennextjs/opennextjs-cloudflare/pull/1318
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The full item list moved from the home page to /leaderboards; old links to it carry one of
  // these query keys. The query string passes through to the new page.
  async redirects() {
    return ["tab", "category", "q", "page"].map((key) => ({
      source: "/",
      has: [{ type: "query" as const, key }],
      destination: "/leaderboards",
      permanent: false,
    }));
  },
  experimental: {
    // Room for image uploads (block art, avatars) sent through Server Actions.
    serverActions: { bodySizeLimit: "3mb" },
  },
};

export default nextConfig;
