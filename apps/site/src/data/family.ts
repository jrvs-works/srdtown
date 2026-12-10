// What srd.town draws around the packages: where each one runs, and the sites
// that wear the kit. Themes are in styles/themes.css, keyed by `theme`.

export type Layer = 'page' | 'server' | 'under'

export interface Placement {
  readonly layer: Layer
  /** A few words on what it does, for the map. */
  readonly does: string
}

export const layers: readonly {
  readonly id: Layer
  readonly name: string
  readonly where: string
}[] = [
  { id: 'page', name: 'On the page', where: 'What a reader sees and taps' },
  { id: 'server', name: 'On the server', where: 'One Cloudflare Worker per site' },
  { id: 'under', name: 'Underneath', where: 'The contracts and the checks' }
]

/** Where each package sits. A package missing here lands Underneath with its own description. */
export const placements: Readonly<Record<string, Placement>> = {
  ui: { layer: 'page', does: 'Web components each site themes' },
  astro: { layer: 'page', does: 'Pages, previews, sitemap, API files' },
  worker: { layer: 'server', does: 'Sign-in, D1, backups, live tables' },
  api: { layer: 'server', does: 'The public dataset API and llms.txt' },
  bot: { layer: 'server', does: 'Discord commands, dice and lookups' },
  core: { layer: 'under', does: 'Citations, slugs, editions, licences' },
  rules: { layer: 'under', does: 'A game’s private rules text, by page' },
  gates: { layer: 'under', does: 'Every check a site runs, in one table' }
}

export interface FamilySite {
  readonly name: string
  readonly href: string
  readonly theme: string
  readonly uses: string
}

/** The sites built on SrdTown, each shown in its own theme. */
export const family: readonly FamilySite[] = [
  {
    name: 'SalvageUnion.io',
    href: 'https://salvageunion.io/',
    theme: 'salvage',
    uses: 'A rules site on the kit'
  },
  {
    name: 'Duality.town',
    href: 'https://duality.town/',
    theme: 'duality',
    uses: 'A rules site on the kit'
  },
  {
    name: 'Kith.town',
    href: 'https://kith.town/',
    theme: 'kith',
    uses: 'A campaign hub in the kit’s UI'
  },
  {
    name: 'Vellum',
    href: 'https://vellumhud.com/',
    theme: 'vellum',
    uses: 'A character HUD in the kit’s UI'
  },
  {
    name: 'RANDSUM',
    href: 'https://randsum.dev/',
    theme: 'randsum',
    uses: 'Its dice UI extends the kit'
  }
]
