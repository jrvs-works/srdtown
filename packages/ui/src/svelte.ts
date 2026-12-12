// Svelte needs no wrapper: Svelte 5 sets a custom element's properties and
// listens for its events directly. This entry adds the elements' types to
// Svelte's markup. Import it once for types, and each element for its tag:
//
//   <script>
//     import '@srdtown/ui/search'
//     import type {} from '@srdtown/ui/svelte'
//   </script>
//   <st-search filter results={items} onst-select={e => go(e.detail.result)} />
import type { HTMLAttributes } from 'svelte/elements'
import type { Space } from './internal/element'
import type { BoxTone } from './box'
import type { PageWidth } from './page'
import type { ButtonVariant } from './button'
import type { FieldType } from './field'
import type { StTabsChangeEvent } from './tabs'
import type { SegmentedOption } from './segmented'
import type { StCloseEvent } from './dialog'
import type { StToggleEvent } from './popover'
import type { StateKind } from './state'
import type { Stat } from './stat-block'
import type {
  SearchResult,
  StOptionEvent,
  StSearchEvent,
  StSelectEvent,
  StSubmitEvent
} from './search'
import type { NoteTone } from './note'
import type { StatusTone } from './status'
import type { StInstallEvent } from './install-prompt'
import type { StampVariant } from './jrvs-works-stamp'
import type { StThemeEvent, ThemeChoice } from './theme-toggle'
import type { DiscordReplySample } from './discord-reply'
import type { BackupImporter, StImportErrorEvent } from './backup-tools'

/** What every element takes: the attributes any HTML element does. */
type Base = HTMLAttributes<HTMLElement>

declare module 'svelte/elements' {
  interface SvelteHTMLElements {
    'st-box': Base & {
      readonly label?: string
      readonly tone?: BoxTone
      readonly pad?: Space
      readonly flush?: boolean
    }
    'st-stack': Base & { readonly gap?: Space; readonly align?: 'start' | 'center' | 'end' }
    'st-cluster': Base & {
      readonly gap?: Space
      readonly justify?: 'start' | 'center' | 'end' | 'between'
      readonly align?: 'center' | 'start' | 'baseline'
      readonly nowrap?: boolean
    }
    'st-grid': Base & { readonly gap?: Space; readonly min?: 'narrow' | 'wide' }
    'st-page': Base & { readonly width?: PageWidth }
    'st-button': Base & {
      readonly variant?: ButtonVariant
      readonly size?: 'md' | 'sm'
      readonly type?: 'button' | 'submit' | 'reset'
      readonly href?: string
      readonly target?: string
      readonly rel?: string
      readonly toggle?: boolean
      readonly pressed?: boolean
      readonly disabled?: boolean
      readonly busy?: boolean
      readonly label?: string
      readonly native?: boolean
    }
    'st-field': Base & {
      readonly label?: string
      readonly name?: string
      readonly value?: string
      readonly type?: FieldType
      readonly placeholder?: string
      readonly hint?: string
      readonly error?: string
      readonly required?: boolean
      readonly disabled?: boolean
      readonly multiline?: boolean
      readonly autocomplete?: string
      readonly native?: boolean
    }
    'st-checkbox': Base & {
      readonly checked?: boolean
      readonly disabled?: boolean
      readonly name?: string
      readonly value?: string
      readonly required?: boolean
      readonly native?: boolean
    }
    'st-radio': Base & {
      readonly value?: string
      readonly checked?: boolean
      readonly disabled?: boolean
      readonly native?: boolean
    }
    'st-radio-group': Base & {
      readonly name?: string
      readonly value?: string
      readonly label?: string
      readonly required?: boolean
      readonly disabled?: boolean
      readonly inline?: boolean
    }
    'st-switch': Base & {
      readonly checked?: boolean
      readonly disabled?: boolean
      readonly name?: string
      readonly value?: string
    }
    'st-tabs': Base & {
      readonly selected?: number
      readonly label?: string
      readonly 'onst-change'?: (event: StTabsChangeEvent) => void
    }
    'st-tab-list': Base & { readonly label?: string }
    'st-tab': Base & { readonly selected?: boolean }
    'st-tab-panel': Base & { readonly label?: string; readonly selected?: boolean }
    'st-segmented': Base & {
      readonly options?: readonly SegmentedOption[]
      readonly value?: string
      readonly multiple?: boolean
      readonly values?: readonly string[]
      readonly fill?: boolean
      readonly wrap?: boolean
      readonly label?: string
      readonly name?: string
      readonly disabled?: boolean
    }
    'st-tooltip': Base & {
      readonly text?: string
      readonly placement?: 'top' | 'bottom'
      readonly delay?: number
    }
    'st-dialog': Base & {
      readonly open?: boolean
      readonly heading?: string
      readonly size?: 'default' | 'wide'
      readonly 'close-label'?: string
      readonly native?: boolean
      readonly alert?: boolean
      readonly contained?: boolean
      readonly initialFocus?: HTMLElement | null | undefined
      readonly returnFocus?: HTMLElement | null | undefined
      readonly 'onst-close'?: (event: StCloseEvent) => void
    }
    'st-confirm': Base & {
      readonly open?: boolean
      readonly heading?: string
      readonly message?: string
      readonly 'confirm-label'?: string
      readonly 'cancel-label'?: string
      readonly danger?: boolean
      readonly 'onst-confirm'?: (event: CustomEvent<null>) => void
      readonly 'onst-cancel'?: (event: CustomEvent<null>) => void
    }
    'st-popover': Base & {
      readonly open?: boolean
      readonly side?: 'bottom' | 'top'
      readonly align?: 'start' | 'center' | 'end'
      readonly offset?: number
      readonly hover?: boolean
      readonly arrow?: boolean
      readonly label?: string
      readonly 'onst-toggle'?: (event: StToggleEvent) => void
    }
    'st-toaster': Base & {
      readonly 'close-label'?: string
      readonly position?: 'bottom-center' | 'bottom-left' | 'bottom-right' | 'top-center'
      readonly label?: string
    }
    'st-state': Base & {
      readonly kind?: StateKind
      readonly heading?: string
      readonly message?: string
      readonly compact?: boolean
    }
    'st-entity-card': Base & {
      readonly name?: string
      readonly kicker?: string
      readonly href?: string
      readonly open?: boolean
      readonly 'link-label'?: string
      readonly expandable?: boolean
      readonly 'onst-toggle'?: (event: CustomEvent<{ readonly open: boolean }>) => void
    }
    'st-stat-block': Base & {
      readonly stats?: readonly Stat[]
      readonly label?: string
      readonly inline?: boolean
    }
    'st-citation': Base & {
      readonly book?: string
      readonly page?: number
      readonly href?: string
      readonly printings?: number
      readonly separator?: string
    }
    'st-search': Base & {
      readonly label?: string
      readonly placeholder?: string
      readonly query?: string
      readonly results?: readonly SearchResult[]
      readonly filter?: boolean
      readonly autoactive?: boolean
      readonly own?: boolean
      readonly variant?: 'inline' | 'hero'
      readonly 'empty-label'?: string
      readonly 'onst-search'?: (event: StSearchEvent) => void
      readonly 'onst-select'?: (event: StSelectEvent) => void
      readonly 'onst-submit'?: (event: StSubmitEvent) => void
      readonly 'onst-option'?: (event: StOptionEvent) => void
    }
    'st-prose': Base
    'st-data-table': Base
    'st-status': Base & {
      readonly tone?: StatusTone
    }
    'st-inbox-item': Base & {
      readonly heading?: string
      readonly time?: string
      readonly datetime?: string
    }
    'st-month': Base & {
      readonly month?: string
      readonly today?: string
      readonly 'week-start'?: 0 | 1
      readonly locale?: string
      readonly heading?: string
    }
    'st-theme-toggle': Base & {
      readonly 'storage-key'?: string
      readonly fallback?: ThemeChoice
      readonly 'light-color'?: string
      readonly 'dark-color'?: string
      readonly 'onst-theme'?: (event: StThemeEvent) => void
    }
    'st-discord-reply': Base & {
      readonly reply?: DiscordReplySample
      readonly label?: string
      readonly author?: string
      readonly avatar?: string
      readonly tag?: string
    }
    'st-backup-tools': Base & {
      readonly noun?: string
      readonly count?: number
      readonly large?: boolean
      readonly failed?: string
      readonly importer?: BackupImporter
      readonly 'onst-export'?: (event: CustomEvent<null>) => void
      readonly 'onst-import-error'?: (event: StImportErrorEvent) => void
    }
    'st-note': Base & {
      readonly tone?: NoteTone
      readonly heading?: string
      readonly inline?: boolean
      readonly href?: string
    }
    'st-account-menu': Base & {
      readonly name?: string
      readonly avatar?: string
      readonly 'sign-in-href'?: string
      readonly 'sign-in-label'?: string
      readonly 'sign-out-href'?: string
      readonly 'sign-out-label'?: string
      readonly unavailable?: boolean
      readonly 'unavailable-label'?: string
      readonly open?: boolean
      readonly native?: boolean
      readonly label?: string
      readonly 'onst-toggle'?: (event: CustomEvent<{ readonly open: boolean }>) => void
      readonly 'onst-sign-out'?: (event: CustomEvent<Record<string, never>>) => void
    }
    'st-install-prompt': Base & {
      readonly native?: boolean
      readonly 'onst-install'?: (event: StInstallEvent) => void
    }
    'st-offline-banner': Base
    'st-footer': Base & {
      readonly label?: string
      readonly stamp?: StampVariant
      readonly 'stamp-target'?: string
    }
    'st-jrvs-works-stamp': Base & {
      readonly href?: string
      readonly target?: string
      readonly variant?: StampVariant
    }
    'st-srdtown-stamp': Base & {
      readonly href?: string
      readonly target?: string
      readonly 'mark-only'?: boolean
    }
  }
}
