# W2.1 — Bookings API (the live-session anchor lives here)

**Phase:** P2
**Depends on:** W1.1, W1.2
**Parallel-safe within phase:** yes (with W2.2, W2.3, W2.4)

## Goal

Implement the full Bookings REST API. **No double-booking validation** — leave the literal comment `// TODO: validate room availability` exactly where the check would go on POST and PATCH. This comment is the workshop's anchor for the live feature build (W5.3 references it by exact string).

This item also produces `src/lib/api.ts` (shared error envelope helper) which the other P2 items consume — see C3 coordination note.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rules 4, 5, 9)
- `docs/redesign/contracts.md` (C3 — error envelope, C4 — bookings surface, C7 — query helpers)
- `src/lib/queries.ts` (use `listBookings`, `getBooking`, `createBooking`, `updateBooking`, `deleteBooking`)
- `src/lib/schemas.ts` (use `CreateBookingSchema`, `UpdateBookingSchema`)
- `node_modules/next/dist/docs/01-app/03-api-reference/02-file-conventions/route.md` and similar — Next.js 16 route handler conventions

## Files this item creates / edits

- `src/lib/api.ts` (create — shared `jsonOk` / `jsonError` helpers per C3)
- `src/app/api/bookings/route.ts` (create — `GET`, `POST`)
- `src/app/api/bookings/[id]/route.ts` (create — `GET`, `PATCH`, `DELETE`)

## Implementation notes

### `src/lib/api.ts`

```ts
export function jsonOk<T>(data: T, status = 200): Response {
  return Response.json(data, { status });
}

export function jsonError(
  error: string,
  status: number,
  details?: unknown,
): Response {
  return Response.json({ error, details }, { status });
}
```

If you start before W2.2/W2.3/W2.4, **you create this file**. If they start first, they create it; you read it. The harness should serialize the first write — but coordinate by checking `src/lib/api.ts` exists before writing.

### `GET /api/bookings`

Parse `searchParams`:

- `status` — must be a `BookingStatusSchema` value if present
- `roomId` — string if present
- `from`, `to` — must match `IsoDateSchema` if present

Build a Zod schema for the query params; on parse failure, return 400 with the Zod issues. On success, call `listBookings(filters)` and return the array with `jsonOk`.

### `GET /api/bookings/[id]`

Next.js 16 route handlers receive `params` as a **Promise**. Match the version's signature precisely:

```ts
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const booking = getBooking(id);
  if (!booking) return jsonError("Booking not found", 404);
  return jsonOk(booking);
}
```

(Confirm by reading `node_modules/next/dist/docs/01-app/03-api-reference/02-file-conventions/route.md` — if it differs, follow the doc.)

### `POST /api/bookings`

```ts
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = CreateBookingSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid booking payload", 400, parsed.error.flatten());
  }

  // TODO: validate room availability

  const booking = createBooking(parsed.data);
  return jsonOk(booking, 201);
}
```

The `// TODO: validate room availability` comment **must be present, must be exact, and must sit between the Zod parse and the `createBooking` call.** This is the workshop anchor.

### `PATCH /api/bookings/[id]`

Same shape — parse with `UpdateBookingSchema`, then the same `// TODO: validate room availability` comment, then `updateBooking(id, parsed.data)`. Return 404 if `updateBooking` returns null.

### `DELETE /api/bookings/[id]`

Call `deleteBooking(id)`. Return 204 (use `new Response(null, { status: 204 })`) on success, 404 if no row matched.

### Error handling

Wrap each handler body in try/catch. On unexpected errors, log to console and return `jsonError("Internal server error", 500)`. Do not expose stack traces.

## Acceptance criteria

- [x] `src/app/api/bookings/route.ts` exports `GET` and `POST`
- [x] `src/app/api/bookings/[id]/route.ts` exports `GET`, `PATCH`, `DELETE`
- [x] The literal string `// TODO: validate room availability` appears in both POST and PATCH handlers, between Zod parse and the DB call (`grep -n "// TODO: validate room availability" src/app/api/bookings -r` returns at least 2 hits)
- [x] `curl -s http://localhost:3000/api/bookings | jq 'length'` returns 20 against the seeded DB
- [x] `curl -s 'http://localhost:3000/api/bookings?status=checked_in' | jq 'length'` returns ~6 (matches active-today bookings from seed)
- [x] `curl -X POST http://localhost:3000/api/bookings -H 'content-type: application/json' -d '{}'` returns 400 with a `details` field listing the missing fields
- [x] `curl -X POST` with **two overlapping bookings on the same room** both succeed with 201 (this is intentional — overlap check is the live session)
- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes (pre-existing errors in carousel.tsx and use-mobile.ts; no new errors introduced)

## Out of scope

- Do **not** implement an overlap-check function — that's the live-session feature
- Do **not** write tests for the bookings API — also the live-session feature
- Do **not** add a 409 response code anywhere — reserved for the overlap response, which doesn't exist yet
- Do **not** edit `src/lib/queries.ts` — that's W1.1's surface
