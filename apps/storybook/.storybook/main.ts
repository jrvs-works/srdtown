// The @srdtown/ui Storybook. `bun run build` writes it into srd.town's public
// folder, so the site serves it at /storybook/ and embeds it in its UI section.
import type { StorybookConfig } from '@storybook/web-components-vite'

const config: StorybookConfig = {
  stories: ['../stories/*.stories.ts'],
  framework: { name: '@storybook/web-components-vite', options: {} },
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
  // Served under srd.town/storybook/, never at the root.
  viteFinal: viteConfig => ({ ...viteConfig, base: './' })
}

export default config
