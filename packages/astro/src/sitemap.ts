/**
 * The sitemap: Astro's own (`@astrojs/sitemap`, `sitemap-index.xml` over
 * `sitemap-0.xml`), with the pages no search engine should list kept out by
 * name and by a net under the names.
 */

import { isFilePath } from './refusals'

export interface SitemapOptions {
  /**
   * Routes kept out: an exact route (`/search`), or a prefix ending in `/*`
   * (`/embed/*`). Trailing slashes don't matter.
   */
  exclude?: readonly string[]
  /** A page's `<lastmod>`, where the site knows one (from its data's git history, say). */
  lastmod?: (url: string) => string | undefined
  /** Other sitemaps the index lists (an app's own, served by its Worker). */
  customSitemaps?: readonly string[]
}

/** Always out: error pages and the offline page. */
export const ALWAYS_EXCLUDED: readonly string[] = ['/404', '/500', '/offline']

const trim = (route: string): string => `/${route.replace(/^\/+|\/+$/g, '')}`

/**
 * The sitemap's page filter: takes a page's full URL, with Astro's `base`
 * (`/srd`, no trailing slash) in it when the site has one. Out are the routes
 * named in `exclude` and {@link ALWAYS_EXCLUDED}, every path in `files` (the
 * integration's own files and preview images), and, as the net under the
 * names, any URL ending in a file's extension (`.png`, `.json`), which is a
 * file and not a page.
 */
export function sitemapFilter(
  exclude: readonly string[] = [],
  files: ReadonlySet<string> = new Set(),
  base = ''
): (page: string) => boolean {
  const exact = new Set<string>()
  const prefixes: string[] = []
  for (const route of [...ALWAYS_EXCLUDED, ...exclude]) {
    if (route.endsWith('/*')) prefixes.push(`${trim(route.slice(0, -2))}/`.replace('//', '/'))
    else exact.add(trim(route))
  }
  return page => {
    const encoded = new URL(page).pathname
    let served = encoded
    try {
      served = decodeURI(encoded)
    } catch {
      // A malformed escape: compare it as it is.
    }
    const pathname = base && served.startsWith(`${base}/`) ? served.slice(base.length) : served
    const route = trim(pathname)
    if (exact.has(route) || files.has(pathname)) return false
    if (prefixes.some(prefix => `${route}/`.startsWith(prefix))) return false
    return !isFilePath(route)
  }
}
