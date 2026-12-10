// What every Vue wrapper shares. Strings, numbers and booleans go to the
// element as attributes (so server rendering writes them); arrays and objects
// are set as DOM properties with Vue's `.name` prefix. Class, style, slot and
// `@st-*` listeners fall through to the element as with any Vue component.
// Not a public entry.
import { defineComponent, h } from 'vue'
import type { DefineSetupFnComponent } from 'vue'
import { split } from './attributes'

/** A wrapper component over the element's properties `P`. */
export type VueWrapper<P extends Record<string, unknown>> = DefineSetupFnComponent<P>

/** Makes the Vue component for `tag`, declaring `props` as its properties. */
export function wrapVue<P extends Record<string, unknown>>(
  name: string,
  tag: string,
  props: readonly string[]
): VueWrapper<P> {
  return defineComponent(
    (properties: P, { slots }) =>
      () => {
        const { attributes, properties: objects } = split(properties as Record<string, unknown>)
        const bound: Record<string, unknown> = { ...attributes }
        for (const [key, value] of Object.entries(objects)) bound[`.${key}`] = value
        // A boolean that is false is left out, so an attribute set before goes away.
        return h(tag, bound, slots.default?.())
      },
    { name, props: [...props] as never }
  )
}
