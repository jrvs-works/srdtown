// Discord's own dark-theme colours, for <st-discord-reply>. They are the one
// place the kit draws in colours no site theme sets: a picture of a Discord
// reply is recognisable because it wears Discord's greys and blurple, so it
// keeps Discord's values whatever the site around it looks like. A site can
// still override any of them (`--st-discord-*`). Not a public entry.
import { css } from 'lit'
import type { CSSResult } from 'lit'

export const discord: CSSResult = css`
  :host {
    --_dc-ground: var(--st-discord-ground, #313338);
    --_dc-card: var(--st-discord-card, #2b2d31);
    --_dc-box: var(--st-discord-box, #1e1f22);
    --_dc-line: var(--st-discord-line, #3f4147);
    --_dc-ink: var(--st-discord-ink, #dbdee1);
    --_dc-ink-strong: var(--st-discord-ink-strong, #f2f3f5);
    --_dc-ink-muted: var(--st-discord-ink-muted, #949ba4);
    --_dc-command: var(--st-discord-command, #c9cdfb);
    --_dc-command-ground: var(--st-discord-command-ground, rgb(88 101 242 / 0.3));
    --_dc-blurple: var(--st-discord-blurple, #5865f2);
    --_dc-button: var(--st-discord-button, #4e5058);
    --_dc-on-button: var(--st-discord-on-button, #ffffff);
    --_dc-link: var(--st-discord-link, #00a8fc);
    --_dc-font: var(--st-discord-font, 'gg sans', 'Noto Sans', system-ui, sans-serif);
  }
`
