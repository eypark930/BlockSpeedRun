import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Account and admin pages: nothing there for a search engine.
      disallow: ["/admin", "/api/", "/settings", "/profile/edit", "/rules/edit", "/runs/*/edit", "/forgot-password", "/reset-password"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
