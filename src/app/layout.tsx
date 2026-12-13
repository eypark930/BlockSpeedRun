import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Minecraft Item Speedruns", template: "%s | Minecraft Item Speedruns" },
  description: SITE_DESCRIPTION,
  // Pages set only a title and description; link previews take both from them. Don't set
  // `openGraph` on a page: it would replace this whole object.
  openGraph: { siteName: SITE_NAME, type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <SiteHeader />
        <main>{children}</main>
      </body>
    </html>
  );
}
