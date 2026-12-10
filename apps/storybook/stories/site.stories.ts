import '@srdtown/ui/account-menu'
import '@srdtown/ui/footer'
import '@srdtown/ui/search'
import '@srdtown/ui/state'
import type { Meta, StoryObj } from '@storybook/web-components-vite'
import { html } from 'lit'

export default { title: 'Site' } satisfies Meta

export const Search: StoryObj = {
  args: { variant: 'hero' },
  argTypes: { variant: { control: 'inline-radio', options: ['hero', 'inline'] } },
  render: ({ variant }) => html`<st-search
    variant=${variant}
    label="Search Lanternfall"
    placeholder="Callings, creatures, rules…"
    filter
    .results=${[
      { id: 'keeper', label: 'Lantern Keeper', kicker: 'Calling' },
      { id: 'moth', label: 'Ember Moth', kicker: 'Creature' },
      { id: 'dark', label: 'The Long Dark', kicker: 'Rule' }
    ]}
  ></st-search>`
}

export const State: StoryObj = {
  args: { kind: 'empty' },
  argTypes: {
    kind: {
      control: 'inline-radio',
      options: ['empty', 'loading', 'not-found', 'offline', 'sign-in-unavailable']
    }
  },
  render: ({ kind }) => html`<st-state kind=${kind}></st-state>`
}

export const AccountMenu: StoryObj = {
  args: { name: 'Wren Ashby' },
  render: ({ name }) =>
    html`<st-account-menu name=${name} sign-in-href="#" sign-out-href="#"></st-account-menu>`
}

export const Footer: StoryObj = {
  render: () => html`<st-footer label="Site links">
    <a href="#">Reference</a>
    <a href="#">Builder</a>
    <span slot="note">Lanternfall is an invented game.</span>
  </st-footer>`
}
