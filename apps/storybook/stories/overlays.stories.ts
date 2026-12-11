import '@srdtown/ui/button'
import '@srdtown/ui/dialog'
import '@srdtown/ui/popover'
import { confirmDialog } from '@srdtown/ui/confirm'
import type { StDialog } from '@srdtown/ui/dialog'
import { toast } from '@srdtown/ui/toaster'
import type { Meta, StoryObj } from '@storybook/web-components-vite'
import { html } from 'lit'

export default { title: 'Overlays' } satisfies Meta

export const Dialog: StoryObj = {
  render: () => html`<st-button
      @click=${(event: Event) => {
        const dialog = (event.currentTarget as HTMLElement).nextElementSibling as StDialog
        dialog.open = true
      }}
      >Share this character</st-button
    >
    <st-dialog heading="Share this character">
      <p>Anyone with the link can read the sheet. They can't change it.</p>
    </st-dialog>`
}

export const Confirm: StoryObj = {
  render: () => html`<st-button
    variant="danger"
    @click=${async () => {
      const ok = await confirmDialog({
        heading: 'Retire Wren Ashby?',
        message: 'The sheet moves to your retired characters.',
        confirmLabel: 'Retire',
        danger: true
      })
      toast(ok ? 'Retired.' : 'Kept.')
    }}
    >Retire</st-button
  >`
}

export const Toast: StoryObj = {
  render: () =>
    html`<st-button @click=${() => toast('Saved. Your table sees the change.')}>Save</st-button>`
}

export const Popover: StoryObj = {
  render: () => html`<st-popover label="More">
    <st-button slot="trigger" variant="quiet">More</st-button>
    <a href="#copy">Copy link</a>
  </st-popover>`
}

export const PopoverAbove: StoryObj = {
  render: () => html`<div style="overflow: hidden; padding: 8rem 1rem 1rem; border: 1px solid">
    <st-popover side="top" align="center" offset="6" arrow label="Max Grit">
      <st-button slot="trigger" variant="quiet">Max Grit</st-button>
      <p>Base 18, shield +10. It opens over the card, never clipped by it.</p>
    </st-popover>
  </div>`
}

export const PopoverOnHover: StoryObj = {
  render: () => html`<st-popover hover align="end" offset="8" label="Supplies">
    <st-button slot="trigger" variant="quiet">Supplies</st-button>
    <a href="#meaning">What supplies are</a>
  </st-popover>`
}
