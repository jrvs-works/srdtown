import { afterEach, expect, test } from 'bun:test'
import type { StInstallPrompt } from '../src/install-prompt'
import '../src/install-prompt'

afterEach(() => {
  document.body.replaceChildren()
})

test('an offer made before the element connects still shows the button', async () => {
  const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: async () => {},
    userChoice: Promise.resolve({ outcome: 'accepted' as const })
  })
  window.dispatchEvent(offer)
  expect(offer.defaultPrevented).toBe(true)
  document.body.innerHTML = '<st-install-prompt></st-install-prompt>'
  const element = document.querySelector('st-install-prompt') as StInstallPrompt
  await element.updateComplete
  expect(element.available).toBe(true)
  window.dispatchEvent(new Event('appinstalled'))
  await element.updateComplete
  expect(element.available).toBe(false)
})
