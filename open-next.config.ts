import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";

// Build settings for the Cloudflare Worker (npm run preview / deploy).
export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
});
