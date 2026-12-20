import type { NextConfig } from "next";

/** Sent with every response the site renders. */
const SECURITY_HEADERS = [
  // No other site may show this one in a frame, where it could trick players into clicking things.
  // X-Frame-Options says the same to browsers too old for frame-ancestors.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  // Browsers must go by the declared file type, so an upload can't be run as something else.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // After one visit, browsers use HTTPS for a year without trying HTTP first.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  // Other sites learn which site a visitor came from, but not which page.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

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
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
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
