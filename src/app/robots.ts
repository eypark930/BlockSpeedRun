import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

const SEO_CRAWLERS = ["SemrushBot", "AhrefsBot", "MJ12bot", "DotBot", "BLEXBot", "DataForSeoBot"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // SEO tools' crawlers fetch every page over and over and bring no visitors.
      { userAgent: SEO_CRAWLERS, disallow: "/" },
      {
        userAgent: "*",
        allow: "/",
        // Account and admin pages: nothing there for a search engine. Every item and run links to its
        // own /login?next=… address, so crawlers would otherwise fetch the login page thousands of times.
        disallow: ["/admin", "/moderation", "/api/", "/login", "/settings", "/profile/edit", "/rules/edit", "/runs/*/edit", "/forgot-password", "/reset-password"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
