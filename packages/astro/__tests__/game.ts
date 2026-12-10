import { defineGame, type GameConfig } from '@srdtown/core'

/** An invented game: no real game text anywhere in these tests. */
export const game: GameConfig = defineGame({
  id: 'lantern-hollow',
  name: 'Lantern Hollow',
  site: 'https://lantern.example',
  books: { 'SRD 1.0': { title: 'Lantern Hollow SRD', edition: '1.0', pages: 40 } },
  editions: [{ version: '1.0', books: ['SRD 1.0'], date: '2026-01-01', errata: [] }],
  licence: {
    name: 'Example Licence',
    url: 'https://lantern.example/licence',
    attribution: 'Lantern Hollow is an invented game.',
    notices: [],
    text: 'verbatim',
    commercial: false,
    excluded: []
  },
  rules: { repo: 'example/lantern-rules', extracted: 'extracted' }
})
