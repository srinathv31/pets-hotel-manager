# Phase P2 — QA pass 2 (verify)

**Counts:** 3 prior defects fixed · 0 still broken · 0 partially fixed · 2 deferred-by-design (D4, D5) · 0 new defects.
**Recommendation:** Phase P2 is ready to advance to P3.

---

## Fix-pass verification

| ID         | Origin pass | Source fix verified                                                                                                                                                                                                         | Runtime verified                                                                                                                                                                       | Status   |
| ---------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| D1 (major) | pass 1      | `src/app/api/pets/route.ts` line 20: `await request.json().catch(() => null)` present verbatim.                                                                                                                             | `curl -X POST /api/pets -d 'not json'` → HTTP 400, body `{"error":"Invalid pet payload","details":{"formErrors":["Invalid input: expected object, received null"],"fieldErrors":{}}}`. | FIXED    |
| D2 (major) | pass 1      | `src/app/api/pets/route.ts` line 23: `jsonError("Invalid pet payload", 400, parsed.error.flatten())` present verbatim. Both the message string and `flatten()` call are correct.                                            | `curl -X POST /api/pets -d '{}'` → HTTP 400, `details` shaped as `{formErrors:[], fieldErrors:{ownerId,name,species,breed,notes}}` — no raw issues array.                              | FIXED    |
| D3 (minor) | pass 1      | All five files checked. Every `console.error` call now has a labelled prefix matching the bookings routes pattern (`"<METHOD> /api/<path> error:"`). Full grep output shows 11 calls across 7 files; every one is labelled. | n/a — console.error style is not runtime-observable; source check is the definitive probe.                                                                                             | FIXED    |
| D4 (minor) | pass 1      | Deferred-by-design per QA pass 1 recommendation. Not re-checked.                                                                                                                                                            | —                                                                                                                                                                                      | DEFERRED |
| D5 (minor) | pass 1      | Deferred-by-design per QA pass 1 recommendation (W1.1 schema concern, out of P2 scope). Not re-checked.                                                                                                                     | —                                                                                                                                                                                      | DEFERRED |

---

## Regression sweep

| Check                                                                   | Result | Evidence                                                                                                                                                                                                              |
| ----------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm exec tsc --noEmit`                                                | PASS   | Zero diagnostics (no output).                                                                                                                                                                                         |
| `pnpm build`                                                            | PASS   | Turbopack compiles in ~2.2s. Same 8 dynamic API routes registered: `/api/bookings`, `/api/bookings/[id]`, `/api/owners`, `/api/owners/[id]`, `/api/pets`, `/api/pets/[id]`, `/api/rooms`, plus `/` and `/_not-found`. |
| `GET /api/pets` count                                                   | PASS   | 30 (matches seed).                                                                                                                                                                                                    |
| `GET /api/bookings` count                                               | PASS   | 20 (matches seed).                                                                                                                                                                                                    |
| `GET /api/owners` count                                                 | PASS   | 15 (matches seed).                                                                                                                                                                                                    |
| `GET /api/rooms` count                                                  | PASS   | 8 (matches seed).                                                                                                                                                                                                     |
| Workshop anchor `// TODO: validate room availability` in POST and PATCH | PASS   | `grep -rn` finds it at `bookings/route.ts:44` and `bookings/[id]/route.ts:32` — same lines as pass 1.                                                                                                                 |
| Overlapping bookings on same room both 201                              | PASS   | Two POSTs against `room-kennel-1` with overlapping dates (2026-07-10..07-15 and 2026-07-12..07-17) both returned 201.                                                                                                 |
| Error envelope `{error, details?}` preserved                            | PASS   | D1 and D2 runtime probes above confirm the envelope shape. D1 (malformed JSON) and D2 (empty body) both return the correct flattened shape.                                                                           |

---

## New defects

None found during the smoke pass.

---

## Smoke pass screenshots

- `docs/redesign/phase-P2-qa-pass2-screenshots/api-pets-list-pass2.png` — `GET /api/pets` in Playwright-driven Chromium, 30 pets with photoUrl populated.
- `docs/redesign/phase-P2-qa-pass2-screenshots/api-bookings-pass2.png` — `GET /api/bookings`, 20 rows.
- `docs/redesign/phase-P2-qa-pass2-screenshots/api-owners-pass2.png` — `GET /api/owners`, 15 owners.
- `docs/redesign/phase-P2-qa-pass2-screenshots/api-rooms-pass2.png` — `GET /api/rooms`, 8 rooms.
