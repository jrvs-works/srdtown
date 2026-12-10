// The UI gallery's demos: the colour-mode switch, the overlays and the form.
import { confirmDialog } from '@srdtown/ui/confirm'
import type { StDialog } from '@srdtown/ui/dialog'
import type { StSegmented } from '@srdtown/ui/segmented'
import { toast } from '@srdtown/ui/toaster'

const root = document.documentElement
document.querySelector<StSegmented>('#mode')?.addEventListener('change', event => {
  const { value } = event.currentTarget as StSegmented
  if (value === 'system') delete root.dataset.stMode
  else root.dataset.stMode = value
})

const dialog = document.querySelector<StDialog>('#demo-dialog')
document.querySelector('#open-dialog')?.addEventListener('click', () => {
  if (dialog) dialog.open = true
})
document.querySelector('#close-dialog')?.addEventListener('click', () => {
  if (dialog) dialog.open = false
})

document.querySelector('#open-confirm')?.addEventListener('click', async () => {
  const ok = await confirmDialog({
    heading: 'Retire Wren Ashby?',
    message: 'The sheet moves to your retired characters. You can bring it back.',
    confirmLabel: 'Retire',
    danger: true
  })
  toast(ok ? 'Wren Ashby retired.' : 'Kept Wren Ashby.')
})

document.querySelector('#open-toast')?.addEventListener('click', () => {
  toast('Saved. Your table sees the change.')
})

document.querySelector('#demo-form')?.addEventListener('submit', event => {
  event.preventDefault()
  toast('The form is valid. Nothing was sent.')
})
