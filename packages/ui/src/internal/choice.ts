// The look st-checkbox and st-radio share: a box (or dot) at the tap's
// minimum target and the words beside it, one press target. Not a public entry.
import { css } from 'lit'
import type { CSSResult } from 'lit'

export const choice: CSSResult = css`
  :host {
    display: inline-flex;
    vertical-align: middle;
  }
  :host([native]) {
    display: contents;
  }
  label {
    display: inline-flex;
    align-items: center;
    gap: var(--_space-2);
    min-block-size: var(--_tap);
    color: var(--_ink);
    font: var(--_text-md) / 1.3 var(--_font-body);
    cursor: pointer;
  }
  input {
    flex: none;
    inline-size: 1.5rem;
    block-size: 1.5rem;
    margin: 0;
    accent-color: var(--_brand);
    cursor: inherit;
  }
  input:focus-visible {
    outline: 2px solid var(--_focus);
    outline-offset: 2px;
  }
  input:disabled,
  input:disabled + .words {
    cursor: not-allowed;
    opacity: 0.55;
  }
  .words.empty {
    display: none;
  }
`
