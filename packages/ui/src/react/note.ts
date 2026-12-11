// <Note>: <st-note> for React. Props are the element's properties; see ../note.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { NoteTone } from '../note'
import '../note'

export type { NoteTone } from '../note'

export interface NoteProps {
  readonly tone?: NoteTone
  readonly heading?: string
  readonly inline?: boolean
  readonly href?: string
}

export const Note: Wrapper<NoteProps> = wrap<NoteProps>('st-note')
