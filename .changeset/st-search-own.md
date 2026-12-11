---
'@srdtown/ui': minor
---

`st-search own` drives a field and result rows the site draws itself (combobox ARIA, arrow keys, Enter fires `st-option` and clicks the row). Enter that picks nothing, with something typed, now fires `st-submit` with the query (cancel it to keep the key); before, it did nothing. ArrowUp with nothing highlighted goes to the last suggestion (it went to the second-to-last). `st-state` with an empty `heading` draws none, for a site that titles the state itself, and draws no actions row without actions.
