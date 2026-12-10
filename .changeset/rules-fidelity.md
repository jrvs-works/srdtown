---
'@srdtown/rules': minor
---

Add `@srdtown/rules/fidelity`: the rules-fidelity check from SalvageUnion.io, made game-neutral. `collectProse` gathers a dataset's strings with their citations; `verifyProse` compares each with the books (tiered exact search near the cited page, then a token alignment whose differences are filed as layout artefacts, the site's named deviations, or drift); `lockFromResults` and `runLockGate` keep the lock of verdicts that CI checks without the books. Data hashes match SalvageUnion.io's lock; a site re-runs the comparison once on adoption, since the near-miss rules are stricter about numbers and page breaks.
