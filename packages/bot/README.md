# @srdtown/bot

The Discord plumbing every SRD site's bot repeats, built on [`@randsum/discord`](https://randsum.dev/tools/discord-kit/). A site imports Discord from here, never from `@randsum/discord`: this package re-exports all of it (`createWorker`, `gameCommand`, `rollContainer`, `registerCommands`…) and adds:

| Export | What it does |
| --- | --- |
| `customIds({ namespace, actions, retired })` | Component ids: `make` (null when over Discord's 100 characters, never truncated) and `parse` (a press, a retired action, or an id that is not this bot's). `joinFields`, `splitFields`, `readInt` and `readFlag` pack a payload. |
| `commandList(command, { needsAccount })` | Every leaf subcommand, read from the registered command, for the site's /bot page. `renderCommandListModule` writes it as a committed module. |
| `rollNotation(notation)` | Free-form dice (`2d8+3`, `4d6L`) on `@randsum/roller`, held to `DICE_LIMITS` (dice, sides, groups, and the pool an explode can grow to). Returns the kept and dropped dice, or `{ problem }` in words a player can act on. `notationProblem` checks notation without rolling; `rollDie(sides)` rolls one die. |
| `sampleReply(command, view)` | A reply as the /bot page pictures it: component ids and menu options dropped. `renderSampleRepliesModule` writes the samples as a committed module. |
| `createTermFinder(() => terms, options)` | The terms a chat message names, longest first, for a "Look up" message menu. One-word names need their capital unless `matchCase` says otherwise. Punctuation between a name's words (`Warden: Ember`) is part of it, and a message may respace it or leave it out. |
| `familyCredit({ dice })` | The family's credit line for a card's end: "Rolls by RANDSUM · JRVS.works" (linked), or "JRVS.works" alone on a card that rolls nothing. Each bot keeps its own design and ends on this line, so every bot reads as one family. Also `ROLLS_BY_RANDSUM` and `JRVS_WORKS`. |

The generated modules are JSON-shaped: format them after writing (and format the fresh render before a drift test compares it), or leave them out of the formatter.

The site brings everything game-specific: its commands, its game's `@randsum/games` spec, its entries and its cards.

```ts
import { commandList, createTermFinder, createWorker, customIds } from '@srdtown/bot'

const ids = customIds({ namespace: 'gx', actions: ['roll', 'post'], retired: ['peek'] })
const findTerms = createTermFinder(() => entries.map(e => ({ name: e.name, value: e })))
```

MIT.
