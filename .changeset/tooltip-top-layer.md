---
'@srdtown/ui': minor
---

`st-tooltip` opens its bubble in the top layer (a manual popover) beside its content, so a card with `overflow: hidden` no longer clips it. It flips below when there is no room above, stays inside the viewport, opens after `delay` ms of hover (default 200) and at once on keyboard focus, and draws an arrow (`::part(arrow)`). It follows its content through scrolls while open. Before script runs (server-rendered) it still shows in place on hover and focus. `delay` is a property on every wrapper.
