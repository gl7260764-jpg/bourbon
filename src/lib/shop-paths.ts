/**
 * Where a category page lives: /shop/<slug>.
 *
 * It used to be /shop?category=<slug>, which SEO tools flag as a dynamic URL.
 * Old links still work: src/proxy.ts sends full page loads of the old form
 * here with a 308, and next.config.ts rewrites in-app navigations from it.
 * Every link, canonical and sitemap entry goes through this function so the
 * shape can never drift between them again.
 */
export function categoryPath(slug: string): string {
  return `/shop/${encodeURIComponent(slug)}`;
}
