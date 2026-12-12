import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    // Room for image uploads (block art, avatars) sent through Server Actions.
    serverActions: { bodySizeLimit: "3mb" },
  },
};

export default nextConfig;
