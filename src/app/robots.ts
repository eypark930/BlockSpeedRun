import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // Account and admin pages: nothing there for a search engine. Every item and run links to its
      // own /login?next=… address, so crawlers would otherwise fetch the login page thousands of times.
      disallow: ["/admin", "/moderation", "/api/", "/login", "/settings", "/profile/edit", "/rules/edit", "/runs/*/edit", "/forgot-password", "/reset-password"],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
