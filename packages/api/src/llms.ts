/**
 * `/llms.txt`: a site's summary for language models, in the llmstxt.org
 * shape. A title, a one-line summary, prose, then sections of links.
 */

export interface LlmsLink {
  title: string
  url: string
  note?: string | undefined
}

export interface LlmsSection {
  heading: string
  /** Prose under the heading, before its links. */
  text?: string | undefined
  links?: readonly LlmsLink[] | undefined
}

export interface LlmsTxt {
  title: string
  summary: string
  /** Paragraphs after the summary. */
  text?: readonly string[] | undefined
  sections: readonly LlmsSection[]
}

const oneLine = (text: string): string => text.replace(/\s*\n\s*/g, ' ').trim()

/** A link's text with its brackets escaped, and its URL with what would end it encoded. */
function link(item: LlmsLink): string {
  const note = item.note ? `: ${oneLine(item.note)}` : ''
  const title = oneLine(item.title).replace(/[[\]\\]/g, '\\$&')
  const url = item.url.replace(
    /[()\s<>]/g,
    c => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`
  )
  return `- [${title}](${url})${note}`
}

/** The file, closing newline included. */
export function llmsTxt(doc: LlmsTxt): string {
  const parts = [`# ${oneLine(doc.title)}`, `> ${oneLine(doc.summary)}`, ...(doc.text ?? [])]
  for (const section of doc.sections) {
    parts.push(`## ${oneLine(section.heading)}`)
    if (section.text) parts.push(section.text.trim())
    if (section.links?.length) parts.push(section.links.map(link).join('\n'))
  }
  return `${parts.join('\n\n')}\n`
}
