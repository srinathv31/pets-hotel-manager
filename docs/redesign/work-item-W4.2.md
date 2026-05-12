# W4.2 — Bookings list and detail (`/bookings`, `/bookings/[id]`)

**Phase:** P4
**Depends on:** W3.1
**Parallel-safe within phase:** yes (with W4.1, W4.3, W4.4)

## Goal

Build the full bookings UI: a filterable DataTable on `/bookings` with a "New Booking" Dialog, and an editable detail page on `/bookings/[id]`. After this item, a participant can list, filter, create, view, edit, and delete bookings entirely through the UI.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rules 4, 5, 6, 7, 11)
- `docs/redesign/contracts.md` (C3 — error envelope, C4 — bookings surface, C6 — page container, C7 — query helpers)
- `src/lib/queries.ts`, `src/lib/schemas.ts`
- `src/components/ui/table.tsx`, `dialog.tsx`, `form.tsx`, `select.tsx`, `input.tsx`, `textarea.tsx`, `date-picker.tsx`, `button.tsx`, `badge.tsx`, `dropdown-menu.tsx`, `sonner.tsx`
- `@tanstack/react-table` README (in node_modules) for usage

## Files this item creates / edits

- `src/app/bookings/page.tsx` (create — server component, lists bookings)
- `src/app/bookings/[id]/page.tsx` (create — server component, detail view)
- `src/components/bookings/bookings-data-table.tsx` (create — client component, table + filters)
- `src/components/bookings/booking-form.tsx` (create — client component, react-hook-form + zod)
- `src/components/bookings/new-booking-dialog.tsx` (create — Dialog wrapper around BookingForm)
- `src/components/bookings/booking-status-badge.tsx` (create — small Badge wrapper)
- `src/components/bookings/edit-booking-form.tsx` (create — variant of BookingForm for edit)

## Implementation notes

### `/bookings/page.tsx`

Server component. Loads `listBookings()`, `listRooms()`, `listPets()` and passes them as props to a client `BookingsDataTable`. Uses `<PageContainer>` with title "Bookings" and a `<NewBookingDialog>` in the `actions` slot.

### `BookingsDataTable` (client)

Powered by `@tanstack/react-table`. Columns:

| Col      | Header     | Cell                                                                                                                  |
| -------- | ---------- | --------------------------------------------------------------------------------------------------------------------- |
| pet      | Pet        | Link to `/pets/[id]`, name from joined map                                                                            |
| room     | Room       | Room name                                                                                                             |
| checkIn  | Check-in   | Formatted `MMM d, yyyy` (`date-fns`)                                                                                  |
| checkOut | Check-out  | Same                                                                                                                  |
| status   | Status     | `<BookingStatusBadge>`                                                                                                |
| actions  | (icon col) | Dropdown → View, Edit (links to `/bookings/[id]`), Delete (calls `DELETE /api/bookings/[id]`, toast on success/error) |

Above the table, three filter controls in a row:

- Status `<Select>`: All / Confirmed / Checked in / Checked out / Cancelled
- Room `<Select>`: All / each room name
- Date range: two `<DatePicker>` instances side-by-side ("From", "To"), with a "Clear" button

Filters re-fetch from `/api/bookings?status=...&roomId=...&from=...&to=...`. On mutation (Delete), refetch.

Use `useState` for filter values; debounce date changes 200ms before refetching. Use `useTransition` to keep the UI responsive.

### `BookingStatusBadge`

Maps each status to a shadcn `Badge` variant + label:

- `confirmed` → outline / "Confirmed"
- `checked_in` → default (terracotta primary) / "Checked in"
- `checked_out` → secondary (muted) / "Checked out"
- `cancelled` → destructive / "Cancelled"

### `NewBookingDialog` + `BookingForm`

`<Dialog>` triggered by a `<Button>("New booking", icon: Plus)>` in the page actions slot. Inside the dialog body: `<BookingForm>` with these fields:

- Pet: `<Select>` listing all pets as `${pet.name} (${owner.name})`, value is petId
- Room: `<Select>` listing all rooms as `${room.name} (${tier})`, value is roomId
- Check-in: `<DatePicker>`, required
- Check-out: `<DatePicker>`, required, must be ≥ check-in
- Status: `<Select>`, default "confirmed"
- Notes: `<Textarea>`, optional

Use `react-hook-form` + `zodResolver(CreateBookingSchema)`. On submit:

```ts
const res = await fetch("/api/bookings", {
  method: "POST",
  body: JSON.stringify(values),
  headers: { "content-type": "application/json" },
});
if (!res.ok) {
  const err = await res.json().catch(() => ({}));
  toast.error(err.error ?? "Could not create booking");
  return;
}
toast.success("Booking created");
router.refresh();
setOpen(false);
```

> Note for the live session: when the API eventually returns 409 for overlap conflicts, this same code path will surface the toast — the only addition will be linking to the conflicting booking. Plan the toast-error code so that small extension is easy.

### `/bookings/[id]/page.tsx`

Server component. Awaits `params`, calls `getBooking(id)`. If null, calls `notFound()` from `next/navigation`. Loads pet (and via pet, owner) and room for inline display.

Layout: a card with the booking summary (status badge, check-in/check-out, room), then an inline `<EditBookingForm>` below. Pet info card on the right (name, species, breed, owner contact).

### `EditBookingForm` (client)

Same fields as the create form, pre-populated from the booking. Submit calls `PATCH /api/bookings/:id`. On success, toast + `router.refresh()`. There's also a "Delete booking" button (destructive variant) that opens an `<AlertDialog>` confirmation; on confirm, `DELETE /api/bookings/:id`, toast, then `router.push("/bookings")`.

## Reference template / Reference JSX

For the new-booking dialog opener:

```tsx
<Dialog open={open} onOpenChange={setOpen}>
  <DialogTrigger asChild>
    <Button>
      <Plus className="size-4" />
      New booking
    </Button>
  </DialogTrigger>
  <DialogContent className="sm:max-w-lg">
    <DialogHeader>
      <DialogTitle>New booking</DialogTitle>
      <DialogDescription>Reserve a room for a pet's stay.</DialogDescription>
    </DialogHeader>
    <BookingForm onSuccess={() => setOpen(false)} pets={pets} rooms={rooms} />
  </DialogContent>
</Dialog>
```

## Acceptance criteria

- [x] `/bookings` renders a DataTable with all 20 seeded bookings
- [x] Filtering by status reduces row count appropriately (verifiable: filter to `cancelled`, see ~2 rows)
- [x] Filtering by room reduces row count appropriately
- [x] Filtering by date range works for both `from` and `to`
- [x] Pet column is a clickable link to `/pets/[id]`
- [x] "New booking" Dialog opens, accepts a valid form, calls `POST /api/bookings`, closes on success, and the new row appears after `router.refresh()`
- [x] Submitting an invalid form (e.g. checkOut before checkIn) shows inline form errors before hitting the network
- [x] **Submitting two overlapping bookings on the same room both succeed without complaint** — confirms the API has no overlap check yet
- [x] `/bookings/[id]` renders the booking with editable fields
- [x] PATCH from edit form succeeds with a toast
- [x] DELETE confirmation in AlertDialog removes the booking and redirects to `/bookings`
- [x] **Runtime check via Playwright MCP:** at `/bookings`, filter dropdown for status is present; clicking "New booking" opens a dialog with a "Pet" select
- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes

## Out of scope

- Do **not** implement client-side conflict detection or disable dates that conflict — that's part of the live session (parallel-agent demo)
- Do **not** add bulk-edit or bulk-delete
- Do **not** add CSV export, print view, or any other "polish" beyond what the brief lists
- Do **not** edit `src/lib/queries.ts` or any `src/app/api/...` route
- Do **not** add a 409-conflict toast handler beyond the generic error toast — the conflict response doesn't exist yet
