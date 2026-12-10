import '@srdtown/ui/button'
import '@srdtown/ui/field'
import '@srdtown/ui/segmented'
import '@srdtown/ui/switch'
import '@srdtown/ui/tooltip'
import type { Meta, StoryObj } from '@storybook/web-components-vite'
import { html } from 'lit'

export default { title: 'Controls' } satisfies Meta

export const Button: StoryObj = {
  args: { variant: 'primary', size: 'md', label: 'Save', busy: false, disabled: false },
  argTypes: {
    variant: { control: 'inline-radio', options: ['primary', 'secondary', 'quiet', 'danger'] },
    size: { control: 'inline-radio', options: ['md', 'sm'] }
  },
  render: ({ variant, size, label, busy, disabled }) =>
    html`<st-button variant=${variant} size=${size} ?busy=${busy} ?disabled=${disabled}>${label}</st-button>`
}

export const Field: StoryObj = {
  args: {
    label: 'Character name',
    hint: 'Players see it.',
    error: '',
    required: true,
    multiline: false
  },
  render: ({ label, hint, error, required, multiline }) =>
    html`<st-field label=${label} hint=${hint} error=${error} ?required=${required} ?multiline=${multiline} placeholder="Wren Ashby"></st-field>`
}

export const Switch: StoryObj = {
  args: { checked: true, label: "Show the GM's notes" },
  render: ({ checked, label }) => html`<st-switch ?checked=${checked}>${label}</st-switch>`
}

export const Segmented: StoryObj = {
  render: () =>
    html`<st-segmented
      label="View"
      value="list"
      .options=${[
        { value: 'list', label: 'List' },
        { value: 'cards', label: 'Cards' },
        { value: 'table', label: 'Table' }
      ]}
    ></st-segmented>`
}

export const Tooltip: StoryObj = {
  args: { text: 'A few words, never the only copy' },
  render: ({ text }) =>
    html`<st-tooltip text=${text}><st-button size="sm">Hover or focus me</st-button></st-tooltip>`
}
