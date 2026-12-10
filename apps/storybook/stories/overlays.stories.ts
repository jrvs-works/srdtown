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
