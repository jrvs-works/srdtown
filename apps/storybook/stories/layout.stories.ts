import '@srdtown/ui/box'
import '@srdtown/ui/cluster'
import '@srdtown/ui/grid'
import '@srdtown/ui/stack'
import '@srdtown/ui/tab-panel'
import '@srdtown/ui/tabs'
import type { Meta, StoryObj } from '@storybook/web-components-vite'
import { html } from 'lit'

export default { title: 'Layout' } satisfies Meta

export const Box: StoryObj = {
  args: { label: 'Fields', tone: 'raised' },
  argTypes: { tone: { control: 'inline-radio', options: ['raised', 'sunken', 'ground', 'brand'] } },
  render: ({ label, tone }) =>
    html`<st-box label=${label} tone=${tone} pad="5">A box holds one group of things.</st-box>`
}

export const Grid: StoryObj = {
  render: () => html`<st-grid gap="3">
    ${['One', 'Two', 'Three', 'Four'].map(n => html`<st-box tone="raised" pad="4">${n}</st-box>`)}
  </st-grid>`
}

export const Tabs: StoryObj = {
  render: () => html`<st-tabs label="Lantern Keeper">
    <st-tab-panel label="Overview" selected>The Keeper holds the light so others can work in it.</st-tab-panel>
    <st-tab-panel label="Abilities">Push the Dark, Steady Flame, Last Wick.</st-tab-panel>
    <st-tab-panel label="Gear">A hooded lantern, a flask of oil, a long knife.</st-tab-panel>
  </st-tabs>`
}
