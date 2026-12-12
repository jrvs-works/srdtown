---
'@srdtown/ui': minor
---

Four elements for record-heavy pages such as a GM's dashboard. `st-status` is a state in a word with a dot in its tone (`success`, `warning`, `danger`, `brand`, or `neutral`), text rather than a pill. `st-data-table` wraps a site's own `<table>` in the light DOM (with `@srdtown/ui/data-table.css`), scrolls it sideways when it is wide, and sorts a column whose header has `data-sort` (`text`, `number` or `date`; a cell's `data-value` sorts in place of its text). `st-inbox-item` is one thing waiting on someone: its status, source and time, a heading, a line of facts and its buttons, which wrap under the words on a narrow screen. `st-month` is a month as a calendar, a week to a row, with a slot per day named by its ISO date (`monthWeeks()` gives the grid).
