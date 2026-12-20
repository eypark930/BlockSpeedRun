/**
 * Returns `value` when it's a path on this site, otherwise `fallback`, so a crafted link or form
 * can't send someone to another site. The URL parser decides, the way a browser would: "//evil.com",
 * "/\evil.com" and "/<tab>/evil.com" all start with "/" yet lead elsewhere.
 */
export function safePath(value: unknown, fallback: string): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  const here = "https://this-site.invalid";
  return URL.canParse(value, here) && new URL(value, here).origin === here ? value : fallback;
}
