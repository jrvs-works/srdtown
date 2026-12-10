// <OfflineBanner>: <st-offline-banner> for React. Props are the element's properties; see ../offline-banner.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../offline-banner'

export type OfflineBannerProps = Record<never, never>

export const OfflineBanner: Wrapper<OfflineBannerProps> =
  wrap<OfflineBannerProps>('st-offline-banner')
