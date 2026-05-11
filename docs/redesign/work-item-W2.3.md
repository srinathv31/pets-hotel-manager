# W2.3 — Owners API

**Phase:** P2
**Depends on:** W1.1, W1.2
**Parallel-safe within phase:** yes (with W2.1, W2.2, W2.4)

## Goal

Implement the Owners read-only REST endpoints. Small, self-contained item.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rules 4, 5)
- `docs/redesign/contracts.md` (C3 — error envelope, C4 — owners surface, C7 — query helpers)
- `src/lib/queries.ts` (use `listOwners`, `getOwner`)

## Files this item creates / edits

- `src/lib/api.ts` (create only if W2.1 hasn't yet — see C3 coordination note)
- `src/app/api/owners/route.ts` (create — `GET`)
- `src/app/api/owners/[id]/route.ts` (create — `GET`)

## Implementation notes

### `GET /api/owners`

```ts
import { listOwners } from "@/lib/queries";
import { jsonError, jsonOk } from "@/lib/api";

export function GET() {
  try {
    return jsonOk(listOwners());
  } catch (err) {
    console.error(err);
    return jsonError("Internal server error", 500);
  }
}
```

### `GET /api/owners/[id]`

Same pattern as W2.1's bookings detail handler. Note Next.js 16 awaits `params`:

```ts
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const owner = getOwner(id);
    if (!owner) return jsonError("Owner not found", 404);
    return jsonOk(owner);
  } catch (err) {
    console.error(err);
    return jsonError("Internal server error", 500);
  }
}
```

### Coordination on `src/lib/api.ts`

Per C3: check existence before writing. If W2.1 or another P2 item created it first, import from it.

## Acceptance criteria

- [x] `src/app/api/owners/route.ts` exports `GET`
- [x] `src/app/api/owners/[id]/route.ts` exports `GET`
- [x] `curl -s http://localhost:3000/api/owners | jq 'length'` returns 15 against the seeded DB
- [x] `curl -s http://localhost:3000/api/owners/owner-001 | jq '.name'` returns a string (assuming seed uses `owner-001` as ID format)
- [x] `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/owners/nope` returns `404`
- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes (pre-existing errors in shadcn scaffolded files are out of scope; new files lint clean)

## Out of scope

- Do **not** add POST/PATCH/DELETE — brief only specifies GET
- Do **not** include nested pets in the owner response — that's a separate fetch in the UI
- Do **not** edit `src/lib/queries.ts`
