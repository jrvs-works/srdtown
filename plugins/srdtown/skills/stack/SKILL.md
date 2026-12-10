---
name: stack
description: Use when a change is too big for one PR and its parts depend on each other - how to slice it into a stack of small reviewed PRs, the branch and base convention, the review gate each PR passes, and how to restack the rest once the bottom one merges.
---

# Stacked, reviewed PRs

When the parts of a change depend on each other (schema under logic, logic
under UI), waiting for review between them advances one round-trip at a time.
Cut the whole slice as a **stack** instead: each PR based on the one before it,
every one open and reviewable now, landing bottom-first.

The repo's own tooling wins: SalvageUnion.io lands dependent PRs only with
`gh stack`, and Kith keeps its chains with `bun run stack`. Use what its
`AGENTS.md` names; what follows is the convention under both, and the manual
path for a repo with neither.

## The convention

- **Branch** names carry the order: `<stack>/<n>-<slug>`, such as
  `p1/3-outbox`.
- **Base** is the previous branch in the stack; the bottom PR's base is
  `main`. Set it when you open the PR: a stacked PR opened against `main` shows
  the whole stack as its diff and cannot be reviewed.
- **One PR is one reviewable idea.** Under about 400 changed lines, tests
  included; over that it is two PRs.
- **Every PR is green on its own**, with the tests for its slice in it. A PR
  that only goes green once the one above it lands is mis-sliced.
- **First line of the body names the base:** `Stacked on #<pr>`.
- **Draft until CI is green**, then ready.

## The review gate

No PR lands until all hold:

- The repo's check command locally, and Test, Audit and Review green on the PR.
- `/code-review` on the branch, its findings fixed or answered, then the
  branch's own commits stamped against its parent:
  `bun review-stamp stamp pass --base <parent branch>`. A restack that only
  moves lines keeps the stamp; any edit needs a new review.
- The invariants in the repo's `AGENTS.md`, checked against this diff by name,
  not "looks fine".

## Landing, then restacking

Merge **only the bottom PR**, squash. GitHub retargets the child onto `main`.
Then replay the rest onto the new `main` with the repo's tool, or by hand, one
branch at a time, bottom-up:

```sh
git fetch origin
git rebase --onto origin/main <old parent tip> <child branch>
git push --force-with-lease origin <child branch>
```

Then re-read the child PR's diff on GitHub: a squash plus a restack can
silently duplicate or drop a change, and the diff is the only proof it did not.

- Restack **only your own stack branches**. Never rebase a branch someone else
  has checked out, and never rebase to tidy a PR mid-review: push new commits
  instead, and the squash cleans up at the end.
- A conflict stops the restack on that branch. Resolve, continue, carry on up.
- Never merge upward to unblock yourself while the bottom PR waits on review.
