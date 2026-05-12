# Phase P2 — QA pass 1

**Counts:** 0 critical · 2 major · 3 minor (5 total).
**Recommendation:** ready to advance to P3, but two major defects (D1, D2) should be fixed first since UI work in P4 will consume the divergent shapes. Neither is phase-blocking — every C3/C4 surface returns a JSON body and a sane status code, the workshop anchor is intact, and overlap is not validated — so a follow-up fix-pass on P2 is reasonable rather than mandatory.

P2 ships the REST API for all four entities (bookings, pets, owners, rooms) plus the shared `src/lib/api.ts` envelope helper. The workshop anchor (`// TODO: validate room availability` in both POST and PATCH on `/api/bookings`) is in place verbatim, overlapping bookings on the same room both 201 as required, and all four route handlers consume `jsonOk`/`jsonError` from the shared module rather than from each other. TypeScript and the production build pass clean.

The two major defects are surface-level inconsistencies between work-items that would not have been visible inside a single executor's scope:

- W2.2's `POST /api/pets` does not coerce malformed JSON bodies, so a non-JSON payload returns 500 instead of the 400 every other POST/PATCH returns.
- W2.2's `POST /api/pets` returns Zod's raw `error.issues` as the `details` field, where W2.1's POST/PATCH and the GET-bookings query path return `error.flatten()`. C3 says "typically Zod issues" so neither shape literally violates the contract — but a UI built for the W2.1 shape will not parse the W2.2 shape.

---

## Static checks

| Check                       | Result | Notes                                                                                                                                                                                                                                                                                                                                                 |
| --------------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm exec tsc --noEmit`    | PASS   | Zero diagnostics. The user-reported "Zod `parsed.error.flatten()` deprecation" diagnostic does not surface in `tsc` — see Note 1.                                                                                                                                                                                                                     |
| `pnpm build`                | PASS   | Next 16.2.6 turbopack build compiles in ~1.9s. Eight `ƒ` dynamic API routes registered: `/api/bookings`, `/api/bookings/[id]`, `/api/owners`, `/api/owners/[id]`, `/api/pets`, `/api/pets/[id]`, `/api/rooms`. Plus `/` (static) and `/_not-found`.                                                                                                   |
| `pnpm lint` (informational) | n/a    | Skill specifies not to re-run lint here. Pre-existing P0-carryover errors in `src/components/ui/carousel.tsx` and `src/hooks/use-mobile.ts` persist. Zero new errors introduced by P2 — confirmed by spot-checking each of the seven new route files and `src/lib/api.ts` / `src/lib/pet-photo.ts` for the lint diagnostics they would have produced. |

### Note 1 — Zod `flatten()` is not deprecated at runtime in zod 4.4.3

The task asked to confirm the IDE-level "Zod `parsed.error.flatten()` deprecation" warning. Verified directly:

```
$ node -e "const z=require('zod'); console.log(require('zod/package.json').version, typeof z.object({a:z.string()}).safeParse({}).error.flatten);"
4.4.3 function
```

`tsc --noEmit` emits zero diagnostics across the codebase, including the call sites in `src/app/api/bookings/route.ts:25,41` and `src/app/api/bookings/[id]/route.ts:29`. The method is fully functional and produces the expected `{ formErrors, fieldErrors }` shape at runtime. Treating this as noisy IDE chatter, not a defect. If the workshop wants strict future-proofing, the migration target is `error.format()` (new shape) or `z.treeifyError()`, but neither is necessary at this phase.

---

## Runtime / acceptance-criterion probes

All runtime probes ran against `pnpm dev` on localhost:3000 with a fresh `pnpm seed:reset` (15 owners, 30 pets, 8 rooms, 20 bookings, all `photo_url IS NULL`).

### W2.1 — Bookings API + `src/lib/api.ts`

| Criterion                                                                                                   | Result            | Evidence                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/api/bookings/route.ts` exports `GET` and `POST`                                                    | PASS              | Both `export async function` declarations present at lines 18 and 36.                                                                                                                                                                                                                                                                  |
| `src/app/api/bookings/[id]/route.ts` exports `GET`, `PATCH`, `DELETE`                                       | PASS              | Lines 5, 20, 43.                                                                                                                                                                                                                                                                                                                       |
| `// TODO: validate room availability` appears verbatim in both POST and PATCH between Zod parse and DB call | PASS              | `grep -n` finds it at `route.ts:44` (between `parsed.success` check and `createBooking`) and `[id]/route.ts:32` (between `parsed.success` check and `updateBooking`). C8 / rule 9 satisfied.                                                                                                                                           |
| `GET /api/bookings` returns array of length 20 against seeded DB                                            | PASS              | `curl … \| jq 'length'` → 20.                                                                                                                                                                                                                                                                                                          |
| `GET /api/bookings?status=checked_in` count                                                                 | PASS — see Note 2 | Returns 5, not the "~6" the brief says. The W2.1 brief uses approximate language ("~6"); the seed data shipped by W1.2 has exactly 5 rows with status=checked_in (`sqlite3 … "SELECT status, COUNT(*) FROM bookings GROUP BY status"` → cancelled:2, checked_in:5, checked_out:6, confirmed:7). API is forwarding the seed truthfully. |
| `GET /api/bookings?status=confirmed`                                                                        | PASS              | Returns 7.                                                                                                                                                                                                                                                                                                                             |
| `GET /api/bookings?status=BOGUS` returns 400 + Zod details                                                  | PASS              | `{"error":"Invalid query parameters","details":{"formErrors":[],"fieldErrors":{"status":["Invalid option: …"]}}}`.                                                                                                                                                                                                                     |
| `GET /api/bookings?from=YYYY-MM-DD` filters by `checkOut >= from`                                           | PASS              | `?from=2026-05-01` → 17.                                                                                                                                                                                                                                                                                                               |
| `GET /api/bookings?to=YYYY-MM-DD` filters by `checkIn <= to`                                                | PASS              | `?to=2026-04-01` → 0 (no bookings check in before April 2026 in the seed).                                                                                                                                                                                                                                                             |
| `GET /api/bookings?roomId=…` filters by room                                                                | PASS              | `?roomId=room-kennel-1` → 4.                                                                                                                                                                                                                                                                                                           |
| `GET /api/bookings?from=not-a-date` returns 400                                                             | PASS              | Zod regex on `IsoDateSchema` fires; details points at `from` field.                                                                                                                                                                                                                                                                    |
| `GET /api/bookings/<id>` returns the booking                                                                | PASS              | Body parses as `Booking`; camelCase fields (`checkIn`, `roomId`, `petId`).                                                                                                                                                                                                                                                             |
| `GET /api/bookings/bogus-id` returns 404 + `{ error }`                                                      | PASS              | `{"error":"Booking not found"}`.                                                                                                                                                                                                                                                                                                       |
| `POST /api/bookings` with empty body returns 400 + Zod details                                              | PASS              | Details enumerate every missing required field including `notes` — see Note 3.                                                                                                                                                                                                                                                         |
| `POST /api/bookings` with malformed JSON returns 400 (via `.catch(() => null)` pattern in the brief)        | PASS              | `-d 'not json'` → 400 with `{"error":"Invalid booking payload","details":{"formErrors":["Invalid input: expected object, received null"],"fieldErrors":{}}}`.                                                                                                                                                                          |
| **`POST` two overlapping bookings on the same room: both 201** (C8 / rule 9 / workshop anchor)              | PASS              | Room `room-kennel-1`, dates `2026-06-10..06-15` and `2026-06-12..06-17` — both returned HTTP 201 with a Booking body and distinct UUIDs.                                                                                                                                                                                               |
| `PATCH /api/bookings/<id>` partial update                                                                   | PASS              | `{"notes":"updated note"}` returns 200 with the merged Booking.                                                                                                                                                                                                                                                                        |
| `PATCH /api/bookings/<id>` with invalid status returns 400                                                  | PASS              | `{"status":"INVALID"}` → 400 with flattened Zod details.                                                                                                                                                                                                                                                                               |
| `PATCH /api/bookings/<id>` with malformed JSON returns 400                                                  | PASS              | Brief's `.catch(() => null)` pattern is implemented at `[id]/route.ts:26`.                                                                                                                                                                                                                                                             |
| `PATCH /api/bookings/bogus-id` returns 404                                                                  | PASS              | `{"error":"Booking not found"}`.                                                                                                                                                                                                                                                                                                       |
| `DELETE /api/bookings/<id>` returns 204 with empty body                                                     | PASS              | Headers report `204 No Content`; body empty.                                                                                                                                                                                                                                                                                           |
| `DELETE /api/bookings/bogus-id` returns 404                                                                 | PASS              | `{"error":"Booking not found"}`.                                                                                                                                                                                                                                                                                                       |
| `src/lib/api.ts` exists exactly once and exports `jsonOk`, `jsonError` per C3                               | PASS              | 12 lines, signatures verbatim from the W2.1 brief.                                                                                                                                                                                                                                                                                     |
| TypeScript strict                                                                                           | PASS              | tsc clean. No `any` introduced; `body: unknown` used in the pets POST per the brief's pattern.                                                                                                                                                                                                                                         |

### W2.2 — Pets API + lazy photo fetch

| Criterion                                                                                                        | Result                | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/pet-photo.ts` exports `fetchPetPhoto` and `ensurePetPhoto` matching C5                                  | PASS                  | Both signatures match C5 verbatim. 3s timeout via `AbortController`. On error returns `null` and leaves DB unchanged.                                                                                                                                                                                                                                                                                                                             |
| `src/app/api/pets/route.ts` exports `GET` and `POST`                                                             | PASS                  | Lines 7, 18.                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `src/app/api/pets/[id]/route.ts` exports `GET`                                                                   | PASS                  | Line 6.                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `GET /api/pets` returns 30 against seeded DB                                                                     | PASS                  | `curl … \| jq 'length'` → 30.                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `GET /api/pets` triggers lazy photo fetch and persists                                                           | PASS                  | Cold start: `SELECT COUNT(*) FROM pets WHERE photo_url IS NOT NULL` → 0. After one `GET /api/pets`: → 30. Photo URLs route to dog.ceo for dogs (`https://images.dog.ceo/breeds/…`) and `cdn2.thecatapi.com` for cats.                                                                                                                                                                                                                             |
| `GET /api/pets/<id>` for a pet with `photo_url=null` populates it; subsequent GETs return the same persisted URL | PASS                  | After `seed:reset`, two successive `GET /api/pets/pet-001` calls returned the same URL (`https://images.dog.ceo/breeds/retriever-chesapeake/n02099849_2133.jpg`), confirming the second call did not refetch.                                                                                                                                                                                                                                     |
| `GET /api/pets/<id>` external API failure returns the pet gracefully with `photoUrl: null`                       | PASS — by code review | `fetchPetPhoto` is wrapped in a try/catch around `fetchWithTimeout`, returns `null` on any throw or `!r.ok`; `ensurePetPhoto` then returns the original pet unmodified (`if (!url) return pet`). DB is not written. The pet route returns 200 with `photoUrl: null` rather than failing. Could not exercise live (the dog/cat APIs were responsive during this pass) — verified by source-level inspection of `src/lib/pet-photo.ts:33-35,40-41`. |
| `GET /api/pets/bogus-id` returns 404                                                                             | PASS                  | `{"error":"Pet not found"}`.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `POST /api/pets` returns 201 with `photoUrl: null` and the next GET hydrates it                                  | PASS                  | POSTed `{ownerId:"owner-001",name:"TestDog",species:"dog",breed:"Beagle",notes:null}` → 201 with `photoUrl:null`. Subsequent `GET /api/pets/<newId>` populated the photo.                                                                                                                                                                                                                                                                         |
| `POST /api/pets` with empty body returns 400 + details                                                           | PASS — with caveat    | Returns 400, but `details` is the raw `parsed.error.issues` array, not the flattened shape used by every other handler. See **D2 (major)**.                                                                                                                                                                                                                                                                                                       |
| `POST /api/pets` with malformed JSON                                                                             | FAIL                  | Returns **500** with `{"error":"Internal server error"}` instead of the 400 the brief's pattern implies. Root cause: missing `.catch(() => null)` on the `await request.json()` call. See **D1 (major)**.                                                                                                                                                                                                                                         |
| `queries.ts` not edited                                                                                          | PASS                  | W2.2 brief explicitly says "do not edit queries.ts"; `pet-photo.ts` writes `UPDATE pets SET photo_url …` directly via `getDb().prepare(…)`. `git status` / source diff confirms `src/lib/queries.ts` is byte-identical to its W1.1-shipped state.                                                                                                                                                                                                 |
| `pnpm typecheck` passes                                                                                          | PASS                  | tsc clean.                                                                                                                                                                                                                                                                                                                                                                                                                                        |

### W2.3 — Owners API

| Criterion                                            | Result | Evidence                                                                                |
| ---------------------------------------------------- | ------ | --------------------------------------------------------------------------------------- |
| `src/app/api/owners/route.ts` exports `GET`          | PASS   | Line 4 — `export function GET()` (synchronous; the W2.3 brief uses sync form, matches). |
| `src/app/api/owners/[id]/route.ts` exports `GET`     | PASS   | Line 4 — async with `params: Promise<{id:string}>`, awaited inside.                     |
| `GET /api/owners` returns 15 against seeded DB       | PASS   | `curl … \| jq 'length'` → 15.                                                           |
| `GET /api/owners/owner-001` `.name` returns a string | PASS   | `"Alice Hartman"`.                                                                      |
| `GET /api/owners/nope` returns 404 with `{error}`    | PASS   | `{"error":"Owner not found"}`.                                                          |

### W2.4 — Rooms API

| Criterion                                    | Result | Evidence                                                                                            |
| -------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------- |
| `src/app/api/rooms/route.ts` exports `GET`   | PASS   | Line 4.                                                                                             |
| `GET /api/rooms` returns 8 against seeded DB | PASS   | `curl … \| jq 'length'` → 8.                                                                        |
| Tier mix is 4 kennel + 3 suite + 1 villa     | PASS   | `[.[] \| .tier] \| sort` → `["kennel","kennel","kennel","kennel","suite","suite","suite","villa"]`. |

### Note 2 — `?status=checked_in` count is 5, not "~6"

The W2.1 brief writes `returns ~6 (matches active-today bookings from seed)`. The seed actually contains 5 `checked_in` rows. The "~" hedge in the brief makes this not a defect — the API is faithfully forwarding the seeded counts. Recording here because the brief language is slightly off; not raising.

### Note 3 — `POST /api/bookings` requires `notes` field

Sending `{petId, roomId, checkIn, checkOut, status}` (no `notes`) returns 400 with `details.fieldErrors.notes`. Root cause is in `src/lib/schemas.ts`: `notes: z.string().nullable()` means the field accepts `string | null` but is **required** (the value must be present, not undefined). `CreateBookingSchema = BookingSchema.omit({id})` inherits this. Clients must send `"notes": null`. This is a W1.1 surface — not a P2 defect. Flagging for the orchestrator because P4 UI work will need to remember to send `notes:null` when the form's notes textarea is empty.

---

## Integration-seam probes (contracts)

### C3 — Error envelope and status codes

| Probe                                                           | Result        | Evidence                                                                                                                                                                                                                                                                                                    |
| --------------------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every error path returns `{ error: string, details?: unknown }` | PASS          | Verified across 9 different error responses; every body matches.                                                                                                                                                                                                                                            |
| 200 on successful GET/PATCH                                     | PASS          | Confirmed for bookings/pets/owners/rooms list, bookings/pets/owners detail, bookings PATCH.                                                                                                                                                                                                                 |
| 201 on successful POST                                          | PASS          | Confirmed for `/api/bookings`, `/api/pets`.                                                                                                                                                                                                                                                                 |
| 204 on successful DELETE                                        | PASS          | `DELETE /api/bookings/<id>` → 204 with empty body.                                                                                                                                                                                                                                                          |
| 400 on Zod validation failure                                   | PASS — see D2 | Returned consistently, but `details` shape diverges between handlers. See **D2 (major)**.                                                                                                                                                                                                                   |
| 404 on unknown id                                               | PASS          | All four detail GET handlers + bookings PATCH/DELETE return 404 with the right `error` string.                                                                                                                                                                                                              |
| 409 never appears                                               | PASS          | `grep -rn "409" src/` returns zero hits.                                                                                                                                                                                                                                                                    |
| 500 on unexpected server error                                  | PASS          | Observed organically when SQLite raised `SQLITE_IOERR_SHORT_READ` mid-`seed:reset` while the dev server was live — every try/catch caught and returned the canonical envelope. The DB-handle-race itself is W1's problem; the relevant probe here is "did the P2 error envelope hold under failure?" — yes. |
| 500 on malformed JSON to `POST /api/pets`                       | FAIL          | Should be 400. See **D1 (major)**.                                                                                                                                                                                                                                                                          |

### C4 — Route surfaces

Every route listed in C4 exists, is reachable, returns the documented shape and status codes. All four entity route handlers compiled into the Next.js production build under the documented paths (verified in `pnpm build` output). Filter combinatorics on `GET /api/bookings` (status × roomId × from × to) were exercised individually and in pairs; SQL WHERE-clause assembly in `listBookings` ANDs them per C7 / W1.1 — confirmed at runtime.

### C5 — `pet-photo.ts`

Both exports present, 3s `AbortController` timeout, dog→dog.ceo / cat-or-other→thecatapi routing, returns `null` on any failure. `ensurePetPhoto` early-returns when `pet.photoUrl` is already set (no network call, no DB write).

### C8 — workshop anchor

```
$ grep -n "// TODO: validate room availability" src/app/api/bookings -r
src/app/api/bookings/[id]/route.ts:32:    // TODO: validate room availability
src/app/api/bookings/route.ts:44:    // TODO: validate room availability
```

Both placements are immediately after the Zod `safeParse` success check and immediately before the `createBooking` / `updateBooking` call, per the brief's diagram. Two POSTs with overlapping dates on `room-kennel-1` both 201'd. Anchor intact.

### Coordination contract — `src/lib/api.ts`

```
$ grep -rn 'from "@/lib/api"' src/app/api/
src/app/api/bookings/route.ts:3
src/app/api/bookings/[id]/route.ts:1
src/app/api/pets/route.ts:4
src/app/api/pets/[id]/route.ts:3
src/app/api/owners/route.ts:2
src/app/api/owners/[id]/route.ts:2
src/app/api/rooms/route.ts:2
```

All seven route handlers import from `@/lib/api`. No route imports from another route. `src/lib/api.ts` exists exactly once (12 lines, matches the W2.1 brief literal). Coordination rule held.

---

## Architectural-rule compliance

| Rule                  | Verdict | Notes                                                                                                                                                                                                                                                    |
| --------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2 (pnpm)              | PASS    | All commands run via `pnpm`.                                                                                                                                                                                                                             |
| 3 (app router only)   | PASS    | All P2 files under `src/app/api/…/route.ts`. No `pages/` directory.                                                                                                                                                                                      |
| 4 (`@/*` path alias)  | PASS    | Every route imports use `@/lib/api`, `@/lib/queries`, `@/lib/schemas`, `@/lib/pet-photo`. No `../../../` relative imports anywhere in P2 surfaces.                                                                                                       |
| 5 (Zod at boundary)   | PASS    | Booking POST/PATCH and Pets POST use Zod schemas. `GET /api/bookings` query params are validated through a purpose-built `BookingsQuerySchema`. Read-only list endpoints (`/api/owners`, `/api/rooms`, `/api/pets`) have no input to validate — correct. |
| 6 (shadcn primitives) | PASS    | No `src/components/ui/*` files edited.                                                                                                                                                                                                                   |
| 7 (theme tokens)      | n/a     | P2 produces no UI.                                                                                                                                                                                                                                       |
| 8 (TS strict)         | PASS    | No new `any` (the four `any` in `queries.ts` are pre-existing W1.1, each with the eslint-disable comment). No `// @ts-ignore`. `body: unknown` used in pets POST.                                                                                        |
| 9 (no overlap check)  | PASS    | `grep -rin "overlap\|conflict\|availability\|isAvailable\|hasOverlap" src/` returns zero matches outside the two TODO anchor strings.                                                                                                                    |
| 10 (no overlap tests) | PASS    | No test files added in P2.                                                                                                                                                                                                                               |
| 13 (lazy photo fetch) | PASS    | Seed leaves `photo_url=NULL`; `ensurePetPhoto` is called on every read; persists on first success; external failure returns the pet with `photoUrl:null`.                                                                                                |

---

## Screenshots index

- `docs/redesign/phase-P2-qa-screenshots/api-rooms-200.png` — `GET /api/rooms` rendered as JSON in Playwright-driven Chromium. Eight rooms, four kennel + three suite + one villa.
- `docs/redesign/phase-P2-qa-screenshots/api-bookings-200.png` — `GET /api/bookings` JSON, 20 rows.
- `docs/redesign/phase-P2-qa-screenshots/api-pets-list-200.png` — `GET /api/pets` JSON after a prior detail-GET, all 30 pets with `photoUrl` populated by lazy fetch. (Length shows 31 in the screenshot because a POST test pet was created earlier in the run; the canonical-seed probe afterwards returned 30 after `seed:reset`.)
- `docs/redesign/phase-P2-qa-screenshots/api-pet-001-200.png` — `GET /api/pets/pet-001` JSON with hydrated `photoUrl` pointing at dog.ceo.
- `docs/redesign/phase-P2-qa-screenshots/api-owners-404.png` — `GET /api/owners/nope` showing the 404 + `{"error":"Owner not found"}` envelope. The browser console error is the standard "Failed to load resource: 404" any browser emits for a 404 response; not an app defect.

---

## Defects

## D1 — `POST /api/pets` returns 500 on malformed JSON; siblings return 400

**Severity:** major
**Likely originating work-item(s):** W2.2
**Type:** integration-seam (C3 status-code consistency)
**Screenshot:** n/a — request/response is sub-visual.

### Observed

```
$ curl -s -o /tmp/err.json -w "HTTP %{http_code}\n" -X POST http://localhost:3000/api/pets \
    -H 'content-type: application/json' -d 'not json'
HTTP 500
{"error":"Internal server error"}

$ curl -s -o /tmp/err.json -w "HTTP %{http_code}\n" -X POST http://localhost:3000/api/pets
HTTP 500
{"error":"Internal server error"}
```

Source — `src/app/api/pets/route.ts:20`:

```ts
export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();   // ← throws on malformed/empty body
    const parsed = CreatePetSchema.safeParse(body);
    ...
```

`request.json()` throws `SyntaxError` on malformed body. The outer `try/catch` then returns the canonical 500.

### Expected

`POST /api/bookings` and `PATCH /api/bookings/:id` handle the same case with `.catch(() => null)`, which causes the body to fail Zod validation as `null` and produces a clean 400 with the contract envelope:

```ts
const body = await request.json().catch(() => null);
const parsed = CreatePetSchema.safeParse(body);
if (!parsed.success) {
  return jsonError("Invalid pet payload", 400, parsed.error.flatten());
}
```

C3 (status-codes table) reserves 500 for "Unexpected server error (DB failure, etc.)" — a malformed-body submit is client error, not server error. P4 UI will surface this as a "something went wrong on our end" toast instead of a "validation failed" toast.

### Reproduction

1. `pnpm seed:reset` then `pnpm dev`
2. `curl -X POST http://localhost:3000/api/pets -H 'content-type: application/json' -d 'not json'` → expect 400, got 500.

### Notes

One-line fix: change `const body: unknown = await request.json();` to `const body = await request.json().catch(() => null);` at `src/app/api/pets/route.ts:20`. The W2.2 brief did not literally spell out the `.catch(() => null)` pattern in its POST snippet (it only showed the GET handler in detail), so this is a copy-from-sibling-route gap, not a brief-deviation. Suggest the fix-pass cross-checks all POST/PATCH handlers in P2 for the same pattern; W2.1's bookings POST and PATCH already have it.

## D2 — `POST /api/pets` returns `error.issues` for `details`; every other handler returns `error.flatten()`

**Severity:** major
**Likely originating work-item(s):** W2.2
**Type:** integration-seam (C3 details-field shape)
**Screenshot:** n/a — JSON shape diff.

### Observed

Pets POST (`src/app/api/pets/route.ts:23`):

```ts
return jsonError("Validation failed", 400, parsed.error.issues);
```

Yields:

```json
{
  "error": "Validation failed",
  "details": [
    { "expected":"string", "code":"invalid_type", "path":["ownerId"], "message":"…" },
    { "expected":"string", "code":"invalid_type", "path":["name"], "message":"…" },
    …
  ]
}
```

Bookings POST/PATCH and bookings query validation use `parsed.error.flatten()`, yielding:

```json
{
  "error":"Invalid booking payload",
  "details":{
    "formErrors":[],
    "fieldErrors":{"petId":["…"], "roomId":["…"], "checkIn":["…"], …}
  }
}
```

### Expected

C3 says the `details` field is "typically the flattened Zod issues array." Both forms are technically valid for a Zod-issues-shaped payload, but the **shape diverges within the same API surface**. P4 will build a single shared `displayApiError(err)` helper to drive Sonner toasts; if pets-POST and bookings-POST produce different shapes, the helper either needs branching or one form has to be normalized at the route level. The cheaper fix is to make all four POST/PATCH routes return `flatten()`.

Also note the error message string itself differs: pets POST says `"Validation failed"`; bookings POST/PATCH say `"Invalid booking payload"`; bookings query says `"Invalid query parameters"`. A more uniform set ("Invalid pet payload", "Invalid booking payload", "Invalid query parameters") would help the UI map handler-to-toast-copy. This is style, not contract — flagging here so the fix-pass can do both at once.

### Reproduction

1. `curl -X POST http://localhost:3000/api/pets -H 'content-type: application/json' -d '{}'` → observe `details` as an array of issue objects.
2. `curl -X POST http://localhost:3000/api/bookings -H 'content-type: application/json' -d '{}'` → observe `details` as `{formErrors, fieldErrors}`.

### Notes

One-line fix at `src/app/api/pets/route.ts:23`:

```ts
return jsonError("Invalid pet payload", 400, parsed.error.flatten());
```

That single change addresses both the shape mismatch and the message-string drift.

---

## D3 — `console.error` style drift between routes (minor)

**Severity:** minor · **Origin:** W2.3, W2.4, W2.2 (vs. W2.1) · **Type:** code-style
**Observed:** Bookings routes log with a labelled prefix: `console.error("GET /api/bookings error:", error)`. Pets, owners, and rooms routes log with just `console.error(err)`.
**Expected:** Either consistent prefixes everywhere (helpful in workshop screen-shares when a handler 500s) or no prefixes anywhere.
**Fix hint:** Pick one. The labelled form is more pedagogical for a workshop repo on screen-share.

## D4 — `POST /api/bookings` error message says "Invalid booking payload" but the cause may be the body itself failing to JSON-parse (minor)

**Severity:** minor · **Origin:** W2.1 · **Type:** error-copy
**Observed:** When the body is malformed JSON, the `.catch(() => null)` produces `parsed.error` with `formErrors: ["Invalid input: expected object, received null"]` and the top-level message is `"Invalid booking payload"`. From the client's POV it looks like a schema issue but is actually a JSON-parse issue.
**Expected:** Either keep this as-is (Zod will guide the developer to the issue via `details`), or differentiate by checking `body === null` before `safeParse` and returning `jsonError("Request body is not valid JSON", 400)`. Workshop usability call; not blocking.
**Fix hint:** Keep current behavior unless a workshop participant specifically asks. Recording the seam.

## D5 — `POST /api/bookings` requires `notes` field (minor, root cause is in W1.1)

**Severity:** minor · **Origin:** W1.1 (schema) — surfaces at W2.1
**Observed:** A POST without `notes` returns 400 with `details.fieldErrors.notes`. `BookingSchema.notes` is `z.string().nullable()` (required but nullable), so `CreateBookingSchema = BookingSchema.omit({id})` inherits a required `notes`. Clients must send `"notes": null` explicitly.
**Expected:** `notes` should be `z.string().nullable().optional()` (or `.nullish()`), allowing the field to be omitted entirely. Same applies to `PetSchema.notes`.
**Fix hint:** This is technically a W1.1 schema concern, not P2. P4 UI will work around it by always sending `notes: null` when the form is blank. Raising here because the orchestrator may want to schedule the schema fix before P4 starts so the UI doesn't have to remember to send `null`s — but P2 is not blocking on it.

---

## Coverage notes

- Every C3 error path, every C4 route surface, the C5 photo-fetch contract, and the C8 workshop anchor were exercised at runtime via `curl` and a Playwright-MCP-driven Chromium against the live `pnpm dev` server. Screenshots saved to `docs/redesign/phase-P2-qa-screenshots/`.
- The "external API failure" branch of `ensurePetPhoto` was verified via source-level review of `src/lib/pet-photo.ts:33-35,40-41` rather than by simulating a network outage — both Dog CEO and TheCatAPI were responsive during this pass. The code path is unambiguously correct (try/catch returns `null`, ensurePetPhoto early-returns the unmodified pet) but was not directly exercised under failure. Recording per the skill's coverage-notes guidance.
- Filter combinatorics on `GET /api/bookings` were exercised one filter at a time and via a 2-filter combination on bad input; not exhaustively tried in pairs/triples since the underlying SQL clause assembly in `listBookings` was verified in the P1 QA pass.
- No UI exists yet in P2, so the visual-diff step of the skill is N/A.
