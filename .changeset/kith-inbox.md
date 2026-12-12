---
"@srdtown/kith": minor
---

Adds Kith's inbox to the contract: `GET /me/inbox` (evenings on hold, people at the door, recaps due, stop signs and suggestions) and the answers it gives in place (`POST /sessions/{id}/gm-call`, `PUT /door/{id}`, `POST /sessions/{id}/recap`, `PUT /suggestions/{id}`). Agenda entries gain `circleId` and `role`.
