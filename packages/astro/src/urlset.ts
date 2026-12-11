/**
 * A sitemap urlset for pages a server answers rather than the build writes
 * (an app's public pages), in the shape `@astrojs/sitemap` writes the
 * build's: no newlines or indentation, no `<changefreq>` or `<priority>`,
 * and the four namespace declarations it puts on `<urlset>`. List it in the
 * index with `sitemap.customSitemaps`. Pure, with no Node imports, so a
 * Worker can serve it.
 */

const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>'

/** One page: its absolute URL, and the date its content last changed, where known. */
export interface UrlsetEntry {
  url: string
  lastmod?: string | undefined
}

/** Text made safe for XML text. */
const escapeXml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

/** A urlset of absolute page URLs, in the order given. */
export function urlsetXml(entries: readonly (string | UrlsetEntry)[]): string {
  const urls = entries
    .map(entry => {
      const { url, lastmod } =
        typeof entry === 'string' ? { url: entry, lastmod: undefined } : entry
      const date = lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : ''
      return `<url><loc>${escapeXml(url)}</loc>${date}</url>`
    })
    .join('')
  return [
    XML_DECLARATION,
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    ' xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"',
    ' xmlns:xhtml="http://www.w3.org/1999/xhtml"',
    ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"',
    ' xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">',
    urls,
    '</urlset>'
  ].join('')
}
