# W2.4 — Rooms API

**Phase:** P2
**Depends on:** W1.1, W1.2
**Parallel-safe within phase:** yes (with W2.1, W2.2, W2.3)

## Goal

Implement the single Rooms read endpoint. Trivial item; included as its own brief because it has its own route file and acceptance criterion.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rules 4, 5)
- `docs/redesign/contracts.md` (C3 — error envelope, C4 — rooms surface, C7 — query helpers)
- `src/lib/queries.ts` (use `listRooms`)

## Files this item creates / edits

- `src/lib/api.ts` (create only if W2.1 hasn't yet — see C3 coordination note)
- `src/app/api/rooms/route.ts` (create — `GET`)

## Implementation notes

```ts
import { listRooms } from "@/lib/queries";
import { jsonError, jsonOk } from "@/lib/api";

export function GET() {
  try {
    return jsonOk(listRooms());
  } catch (err) {
    console.error(err);
    return jsonError("Internal server error", 500);
  }
}
```

### Coordination on `src/lib/api.ts`

Per C3: check existence before writing. If another P2 item created it first, import from it.

## Acceptance criteria

- [x] `src/app/api/rooms/route.ts` exports `GET`
- [x] `curl -s http://localhost:3000/api/rooms | jq 'length'` returns 8 against the seeded DB
- [x] `curl -s http://localhost:3000/api/rooms | jq '[.[] | .tier] | sort'` returns 4× kennel, 3× suite, 1× villa (in some order)
- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes

## Out of scope

- Do **not** add a "current occupancy" field to the rooms response — the dashboard / `/rooms` page computes that on its own
- Do **not** add room CRUD — brief only asks for `GET /api/rooms`
- Do **not** edit `src/lib/queries.ts`
