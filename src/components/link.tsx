import type { ComponentProps } from "react";
import NextLink from "next/link";

/**
 * The link to use for every page of the site. Next.js normally requests each linked page as soon as
 * its link scrolls into view: 44 requests for one visit to the home page, many of them reading the
 * database for the page's title. Every page here renders on request and none has a loading.js, so
 * those requests fetched almost nothing a click could use.
 */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
