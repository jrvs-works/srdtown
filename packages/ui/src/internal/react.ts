// What every React wrapper shares. Strings, numbers and booleans go to the
// element as attributes, so server rendering (React 19) writes them; arrays,
// objects and false-after-true are set as properties after each render; and
// each `on*` handler the wrapper maps listens for its DOM event. The same
// code runs on React 18 and 19. Not a public entry.
import { createElement, forwardRef, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import type {
  CSSProperties,
  ForwardRefExoticComponent,
  ForwardedRef,
  PropsWithoutRef,
  ReactNode,
  RefAttributes
} from 'react'
import type React from 'react'
import { split } from './attributes'

// useLayoutEffect warns during server rendering, where there is no element anyway
const useLayoutEffectSafe: typeof useLayoutEffect =
  typeof document === 'undefined' ? useEffect : useLayoutEffect

/** What every wrapper takes besides the element's own properties. */
export interface BaseProps {
  readonly id?: string | undefined
  readonly className?: string | undefined
  readonly style?: CSSProperties | undefined
  /** The parent element's slot this one goes in. */
  readonly slot?: string | undefined
  readonly children?: ReactNode
}

/** A wrapper component: the element's properties, its event handlers and the base props. */
/** A wrapper component: the element's properties, its event handlers and the base props; its ref is the element. */
export type Wrapper<P> = ForwardRefExoticComponent<
  PropsWithoutRef<P & BaseProps> & RefAttributes<HTMLElement>
>

type Listener = (event: Event) => void

interface HostProps {
  readonly tag: string
  readonly events: Readonly<Record<string, string>>
  readonly props: Readonly<Record<string, unknown>> & BaseProps
  /** The caller's ref, which gets the element. */
  readonly forwarded: ForwardedRef<HTMLElement>
}

/** Renders one element for a wrapper: one component at module level, so React keeps its state. */
function Host({ tag, events, props, forwarded }: HostProps): React.JSX.Element {
  const { id, className, style, slot, children, ...rest } = props
  const values: Record<string, unknown> = {}
  const handlers: Record<string, Listener | undefined> = {}
  for (const [name, value] of Object.entries(rest)) {
    const type = events[name]
    if (type === undefined) values[name] = value
    else handlers[type] = typeof value === 'function' ? (value as Listener) : undefined
  }
  const { attributes, properties } = split(values)

  const element = useRef<HTMLElement | null>(null)
  const current = useRef(handlers)
  current.current = handlers

  // What each property was last set to, so a value is written only when the
  // caller changes it (as React does for attributes): a parent re-render never
  // undoes what the element changed itself, such as a card the user opened.
  const applied = useRef<Map<string, unknown>>(new Map())

  useLayoutEffectSafe(() => {
    const el = element.current
    if (el === null) return
    const last = applied.current
    const next = new Map<string, unknown>()
    for (const [name, value] of Object.entries(values)) {
      // Attributes carry the rest; a property set here also clears a stale `true`.
      if (!(name in properties) && value !== false) continue
      next.set(name, value)
      if (!last.has(name) || !Object.is(last.get(name), value)) Reflect.set(el, name, value)
    }
    for (const name of last.keys()) {
      // Cleared only when the caller stopped passing it; a value now sent as an attribute stays.
      if (!next.has(name) && (values[name] === undefined || values[name] === null)) {
        Reflect.set(el, name, undefined)
      }
    }
    applied.current = next
  })

  const names = Object.keys(handlers).sort().join(' ')
  useEffect(() => {
    const el = element.current
    if (el === null || names === '') return
    const off = names.split(' ').map(type => {
      const listener: Listener = event => current.current[type]?.(event)
      el.addEventListener(type, listener)
      return () => el.removeEventListener(type, listener)
    })
    return () => {
      for (const stop of off) stop()
    }
  }, [names])

  const ref = useCallback(
    (el: HTMLElement | null) => {
      element.current = el
      if (typeof forwarded === 'function') forwarded(el)
      else if (forwarded !== null) forwarded.current = el
    },
    [forwarded]
  )

  return createElement(tag, { ref, id, className, style, slot, ...attributes }, children)
}

/**
 * Makes the React component for `tag`. `events` maps each handler prop the
 * component accepts (`onStChange`) to the DOM event it listens for
 * (`st-change`).
 */
export function wrap<P extends object>(
  tag: string,
  events: Readonly<Record<string, string>> = {}
): Wrapper<P> {
  const component = forwardRef<HTMLElement, P & BaseProps>((props, forwarded) =>
    createElement(Host, {
      tag,
      events,
      props: props as Readonly<Record<string, unknown>> & BaseProps,
      forwarded
    })
  )
  component.displayName = tag
  return component as Wrapper<P>
}
