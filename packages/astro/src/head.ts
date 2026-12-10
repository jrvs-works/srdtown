/**
 * A page's head: its title, description, canonical address and link
 * preview, as the tags every SRD site writes. `@srdtown/astro/Head.astro`
 * renders them; a React or other renderer can map {@link headTags} itself.
 */

export interface PageHead {
  /** The page's title, as the tab shows it. */
  title: string
  /** One or two sentences: search results and link previews show it. */
  description?: string | undefined
  /** The site's origin: `https://lantern.example`. A path on it is ignored. */
  site: string
  /** The page's whole path, Astro's `base` included: `Astro.url.pathname`. */
  path: string
  /**
   * The link preview image: an absolute URL, or a path that, like `path`,
   * includes Astro's `base` (`/srd/og/x.png`); a relative one is read from the page.
   */
  image?: string | undefined
  /** The preview image's alt text. */
  imageAlt?: string | undefined
  /** The site's name, for `og:site_name`. */
  siteName?: string | undefined
  /** `og:type`. Default `website`. */
  type?: 'website' | 'article' | undefined
  /** Keep the page out of search results (a search's results, the offline page). */
  noindex?: boolean | undefined
}

/** One head tag: its element, its attributes, and a title's text. */
export interface HeadTag {
  tag: 'title' | 'meta' | 'link'
  attrs: Readonly<Record<string, string>>
  text?: string
}

/** `path` on the site's origin: any path `site` carries is dropped, as `path` is the page's whole path. */
const absolute = (site: string, path: string): string =>
  // A request path such as `//other.example/x` stays on this origin.
  new URL(path.replace(/^\/{2,}/, '/'), new URL(site).origin).href

/** The head tags for a page, in the order they are written. */
export function headTags(head: PageHead): HeadTag[] {
  const url = absolute(head.site, head.path)
  const tags: HeadTag[] = [
    { tag: 'title', attrs: {}, text: head.title },
    { tag: 'link', attrs: { rel: 'canonical', href: url } }
  ]
  if (head.description)
    tags.push({ tag: 'meta', attrs: { name: 'description', content: head.description } })
  if (head.noindex) tags.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex' } })
  tags.push(
    { tag: 'meta', attrs: { property: 'og:type', content: head.type ?? 'website' } },
    { tag: 'meta', attrs: { property: 'og:url', content: url } },
    { tag: 'meta', attrs: { property: 'og:title', content: head.title } }
  )
  if (head.siteName)
    tags.push({ tag: 'meta', attrs: { property: 'og:site_name', content: head.siteName } })
  if (head.description)
    tags.push({ tag: 'meta', attrs: { property: 'og:description', content: head.description } })
  if (head.image) {
    tags.push({
      tag: 'meta',
      // A relative image path is relative to the page, as a browser reads it.
      attrs: {
        property: 'og:image',
        content: new URL(head.image, absolute(head.site, head.path)).href
      }
    })
    if (head.imageAlt)
      tags.push({ tag: 'meta', attrs: { property: 'og:image:alt', content: head.imageAlt } })
  }
  tags.push({
    tag: 'meta',
    attrs: { name: 'twitter:card', content: head.image ? 'summary_large_image' : 'summary' }
  })
  return tags
}

const escapeHtml = (text: string): string =>
  text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c)

/** The tags as HTML, every value escaped. */
export function renderHead(tags: readonly HeadTag[]): string {
  return tags
    .map(({ tag, attrs, text }) => {
      const attributes = Object.entries(attrs)
        .map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
        .join('')
      return tag === 'title'
        ? `<title${attributes}>${escapeHtml(text ?? '')}</title>`
        : `<${tag}${attributes}>`
    })
    .join('\n')
}
