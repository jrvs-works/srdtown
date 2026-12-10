// Every story wears srd.town's Sage theme; the toolbar switches day and night.
import '@fontsource/familjen-grotesk/400.css'
import '@fontsource/familjen-grotesk/700.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@srdtown/ui/themes/sage.css'
import type { Preview } from '@storybook/web-components-vite'

const preview: Preview = {
  globalTypes: {
    mode: {
      description: 'Sage, day or night',
      toolbar: {
        title: 'Mode',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Day' },
          { value: 'dark', title: 'Night' }
        ],
        dynamicTitle: true
      }
    }
  },
  initialGlobals: { mode: 'light' },
  decorators: [
    (story, context) => {
      document.documentElement.dataset.stMode = String(context.globals.mode ?? 'light')
      return story()
    }
  ],
  parameters: {
    layout: 'padded',
    controls: { expanded: true },
    backgrounds: { disable: true }
  }
}

export default preview
