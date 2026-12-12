// What srd.town draws around the packages: where each one runs, and the sites
// that wear the kit. Themes are in styles/themes.css, keyed by `theme`.

export type Layer = 'page' | 'server' | 'under'

export interface Placement {
  readonly layer: Layer
  /** A few words on what it does, for the map. */
  readonly does: string
}

export const layers: readonly { readonly id: Layer; readonly name: string }[] = [
  { id: 'page', name: 'Page' },
  { id: 'server', name: 'Server' },
  { id: 'under', name: 'Core' }
]

/** Where each package sits. A package missing here lands in Core with its own description. */
export const placements: Readonly<Record<string, Placement>> = {
  ui: { layer: 'page', does: 'Themeable web components' },
  astro: { layer: 'page', does: 'Pages, previews, API files' },
  worker: { layer: 'server', does: 'Sign-in, D1, backups' },
  api: { layer: 'server', does: 'Public dataset API' },
  bot: { layer: 'server', does: 'Discord commands' },
  core: { layer: 'under', does: 'Citations, slugs, licences' },
  rules: { layer: 'under', does: 'Rules text by page' },
  gates: { layer: 'under', does: 'Site checks' }
}

export interface FamilySite {
  readonly name: string
  readonly href: string
  readonly theme: string
  readonly uses: string
}

/** The sites built on SRD.town, each shown in its own theme. */
export const family: readonly FamilySite[] = [
  {
    name: 'SalvageUnion.io',
    href: 'https://salvageunion.io/',
    theme: 'salvage',
    uses: 'Rules site'
  },
  {
    name: 'Duality.town',
    href: 'https://duality.town/',
    theme: 'duality',
    uses: 'Rules site'
  },
  {
    name: 'Kith.town',
    href: 'https://kith.town/',
    theme: 'kith',
    uses: 'Campaign hub'
  },
  {
    name: 'Vellum',
    href: 'https://vellumhud.com/',
    theme: 'vellum',
    uses: 'Character HUD'
  },
  {
    name: 'RANDSUM',
    href: 'https://randsum.dev/',
    theme: 'randsum',
    uses: 'Dice'
  }
]
