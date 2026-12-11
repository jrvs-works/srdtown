// <DiscordReply>: <st-discord-reply> for React. Props are the element's properties; see ../discord-reply.ts.
import { wrap } from '../internal/react'
import type { Wrapper } from '../internal/react'
import type { DiscordReplySample } from '../discord-reply'
import '../discord-reply'

export type { DiscordReplySample, DiscordReplyBlock, DiscordReplyButton } from '../discord-reply'

export interface DiscordReplyProps {
  readonly reply?: DiscordReplySample
  readonly label?: string
  readonly author?: string
  readonly avatar?: string
  readonly tag?: string
}

export const DiscordReply: Wrapper<DiscordReplyProps> = wrap<DiscordReplyProps>('st-discord-reply')
