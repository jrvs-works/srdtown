// <DiscordReply>: <st-discord-reply> for Vue. Props are the element's properties; listen with `@st-…`.
import { wrapVue } from '../internal/vue'
import type { VueWrapper } from '../internal/vue'
import type { DiscordReplySample } from '../discord-reply'
import '../discord-reply'

export type DiscordReplyProps = {
  readonly reply?: DiscordReplySample
  readonly label?: string
  readonly author?: string
  readonly avatar?: string
  readonly tag?: string
}

export const DiscordReply: VueWrapper<DiscordReplyProps> = wrapVue<DiscordReplyProps>(
  'StDiscordReply',
  'st-discord-reply',
  ['reply', 'label', 'author', 'avatar', 'tag']
)
