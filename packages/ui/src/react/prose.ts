// <Prose>: <st-prose> for React. Props are the element's properties; see ../prose.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import '../prose'

export type ProseProps = Record<never, never>

export const Prose: Wrapper<ProseProps> = wrap<ProseProps>('st-prose')
