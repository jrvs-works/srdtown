// Reference entries for an invented game, Lanternfall: SRD.town ships no game text.
import '@srdtown/ui/citation'
import '@srdtown/ui/entity-card'
import '@srdtown/ui/note'
import '@srdtown/ui/prose'
import '@srdtown/ui/stack'
import '@srdtown/ui/stat-block'
import type { Meta, StoryObj } from '@storybook/web-components-vite'
import { html } from 'lit'

export default { title: 'Reference' } satisfies Meta

const stats = [
  { label: 'Grit', value: 3 },
  { label: 'Wick', value: 2 },
  { label: 'Ward', value: '+1' },
  { label: 'Oil', value: 6 }
]

export const EntityCard: StoryObj = {
  args: { name: 'Lantern Keeper', kicker: 'Calling', open: true },
  render: ({
    name,
    kicker,
    open
  }) => html`<st-entity-card name=${name} kicker=${kicker} ?open=${open}>
    <st-citation slot="meta" book="Lanternfall SRD" page="12"></st-citation>
    <st-stack gap="3">
      <st-stat-block label=${name} .stats=${stats}></st-stat-block>
      <st-prose><p>Keepers carry the last light. Once a scene, spend one Oil to push the dark back a step.</p></st-prose>
      <st-note tone="errata">Oil now refills at a long rest, not a short one.</st-note>
    </st-stack>
  </st-entity-card>`
}

export const StatBlock: StoryObj = {
  args: { inline: false },
  render: ({ inline }) =>
    html`<st-stat-block label="Lantern Keeper" ?inline=${inline} .stats=${stats}></st-stat-block>`
}

export const Citation: StoryObj = {
  args: { book: 'Lanternfall SRD', page: 48 },
  render: ({ book, page }) => html`<st-citation book=${book} page=${page}></st-citation>`
}

export const Note: StoryObj = {
  args: { tone: 'errata' },
  argTypes: { tone: { control: 'inline-radio', options: ['info', 'errata', 'warning'] } },
  render: ({ tone }) =>
    html`<st-note tone=${tone}>Oil now refills at a long rest, not a short one.</st-note>`
}

export const Prose: StoryObj = {
  render: () => html`<st-prose>
    <h2>The Long Dark</h2>
    <p>When the last lantern goes out, every creature drawn to light <strong>moves first</strong>.</p>
    <ul><li>Roll a d6 for each lit lantern.</li><li>On a 1, it gutters.</li></ul>
  </st-prose>`
}
