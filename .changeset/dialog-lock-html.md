---
'@srdtown/ui': patch
---

st-dialog's scroll lock locks the element(s) that hold the page's scroll and never makes a new scroll box, so `position: sticky` bars stay stuck behind a modal.
