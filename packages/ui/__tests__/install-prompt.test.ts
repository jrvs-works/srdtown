import { afterEach, expect, test } from 'bun:test'
import type { StInstallPrompt } from '../src/install-prompt'
import { holdInstallOffer } from '../src/install-prompt'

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

test('a native element shows the site’s own button and spends an offer handed to it', async () => {
  let prompted = 0
  const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: async () => {
      prompted += 1
    },
    userChoice: Promise.resolve({ outcome: 'dismissed' as const })
  })
  document.body.innerHTML =
    '<st-install-prompt native><button class="site">Install app</button></st-install-prompt>'
  const element = document.querySelector('st-install-prompt') as StInstallPrompt
  await element.updateComplete
  expect(element.available).toBe(false)
  expect(element.shadowRoot?.querySelector('button')).toBeNull()
  holdInstallOffer(offer)
  expect(offer.defaultPrevented).toBe(true)
  await element.updateComplete
  expect(element.available).toBe(true)
  const installed = new Promise<CustomEvent>(resolve =>
    element.addEventListener('st-install', event => resolve(event as CustomEvent), { once: true })
  )
  element.querySelector('button')?.click()
  expect((await installed).detail.outcome).toBe('dismissed')
  expect(prompted).toBe(1)
  await element.updateComplete
  expect(element.available).toBe(false)
})
