// <OfflineBanner>: <st-offline-banner> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import '../offline-banner'

export type OfflineBannerProps = Record<never, never>

export const OfflineBanner: VueWrapper<OfflineBannerProps> = wrapVue<OfflineBannerProps>(
  'StOfflineBanner',
  'st-offline-banner',
  []
)
