// <Note>: <st-note> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { NoteTone } from '../note'
import '../note'

export type NoteProps = {
  readonly tone?: NoteTone
  readonly heading?: string
  readonly inline?: boolean
  readonly href?: string
}

export const Note: VueWrapper<NoteProps> = wrapVue<NoteProps>('StNote', 'st-note', [
  'tone',
  'heading',
  'inline',
  'href'
])
