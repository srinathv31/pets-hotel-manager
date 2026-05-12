# W4.3 — Pets list and detail (`/pets`, `/pets/[id]`)

**Phase:** P4
**Depends on:** W3.1
**Parallel-safe within phase:** yes (with W4.1, W4.2, W4.4)

## Goal

Build the pet pages: `/pets` shows pets as photo cards (lazy-loaded from Dog CEO / TheCatAPI on first request), `/pets/[id]` shows a profile with the photo, owner contact, and full booking history. Looks great on screen-share.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rules 7, 11, 13)
- `docs/redesign/contracts.md` (C4 — pets surface, C6 — page container, C7 — query helpers)
- `src/lib/queries.ts` (`listPets`, `getPet`, `listOwners`, `listBookings`)
- `src/lib/pet-photo.ts` (use `ensurePetPhoto`)
- `src/components/ui/card.tsx`, `avatar.tsx`, `badge.tsx`, `empty.tsx`

## Files this item creates / edits

- `src/app/pets/page.tsx` (create — server component)
- `src/app/pets/[id]/page.tsx` (create — server component)
- `src/components/pets/pet-card.tsx` (create — server component)
- `src/components/pets/pet-photo.tsx` (create — client wrapper around `next/image` with placeholder fallback)
- `src/components/pets/pet-booking-history.tsx` (create — server component)
- `next.config.ts` (edit — allow remote image domains for `images.dog.ceo`, `cdn2.thecatapi.com`, etc.)

## Implementation notes

### `next.config.ts` edits

`next/image` blocks remote images by default. Add allowed remote patterns:

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.dog.ceo" },
      { protocol: "https", hostname: "**.thecatapi.com" },
      { protocol: "https", hostname: "cdn2.thecatapi.com" },
    ],
  },
};

export default nextConfig;
```

> Verify hostname patterns match real responses by curling once: `curl -s https://dog.ceo/api/breeds/image/random | jq '.message'`. Adjust `hostname` if responses use a different subdomain.

### `/pets/page.tsx`

Server component. Steps:

```ts
const pets = listPets();
const owners = new Map(listOwners().map((o) => [o.id, o]));
const hydrated = await Promise.all(pets.map(ensurePetPhoto));
```

Render a responsive grid (`grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6`) of `<PetCard pet owner />`. Each card links to `/pets/[id]`.

> First load takes ~3s due to 30 photo fetches. Subsequent loads are instant. That's acceptable for a workshop. The brief explicitly chose lazy fetch.

### `PetCard`

```
┌───────────────┐
│ ┌───────────┐ │   <PetPhoto> — square, rounded-md
│ │  photo    │ │
│ └───────────┘ │
│ Buddy         │   <h3 font-serif>
│ Golden retr.  │   <small>
│ Owner: Alice  │   <small muted-foreground>
│ [dog]         │   <Badge>
└───────────────┘
```

Wrap the entire card in a `<Link>` to `/pets/[id]` so the whole card is the click target.

### `PetPhoto` (client component)

Uses `next/image`. If `photoUrl` is null, render a tinted placeholder using initials (first two letters of pet name, in primary color). The placeholder doesn't need an avatar component — a simple `<div>` with `bg-secondary text-foreground` works.

```tsx
"use client";

import Image from "next/image";

export function PetPhoto({
  src,
  alt,
  fallbackInitials,
}: {
  src: string | null;
  alt: string;
  fallbackInitials: string;
}) {
  if (!src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="bg-secondary text-muted-foreground flex aspect-square w-full items-center justify-center rounded-md font-serif text-3xl"
      >
        {fallbackInitials}
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={400}
      height={400}
      className="aspect-square w-full rounded-md object-cover"
      unoptimized
    />
  );
}
```

> `unoptimized` is acceptable here because the third-party CDN already serves optimized JPEGs and we don't want Next's image-optimization layer eating bandwidth.

### `/pets/[id]/page.tsx`

Server component. Fetches the pet, owner, and `listBookings({ })` filtered to `petId === id`.

Layout: two-column on `md+`, single column on mobile.

- Left column: `<PetPhoto>` (large), pet name (serif h1), species/breed badges, notes if present, owner card (name + email + phone, "Contact" mailto link).
- Right column: `<PetBookingHistory>` — list of bookings ordered by `check_in DESC`, each row shows room name, dates, status badge. Empty state: "Buddy hasn't stayed with us yet."

Use `<PageContainer title={pet.name}>` with the pet's species in the description (e.g. "Golden retriever (dog)").

### Owner contact card

Just a small `<Card>`. No need for a separate component file — inline it in the detail page.

## Acceptance criteria

- [x] `/pets` renders a 4-column (on desktop) grid of all 30 seeded pets
- [x] On first load, photos populate (some may take up to 3s); on reload, photos are immediate (cached in DB)
- [x] Pets without a photo (network failure) show an initials placeholder, not a broken image
- [x] Each pet card links to `/pets/[id]`
- [x] `/pets/[id]` shows the pet's photo, name, species/breed, notes, owner info, and booking history
- [x] A pet with no bookings shows the empty state message
- [x] A pet with multiple bookings shows them ordered by check-in date descending
- [x] `next.config.ts` permits the photo CDN hostnames; `next/image` does not throw a 4xx for remote URLs
- [x] **Runtime check via Playwright MCP:** at `/pets`, page shows at least 6 pet cards each with a name and a species; at `/pets/<seed-id>`, page shows the pet name as an `<h1>` and an "Owner" section
- [x] `pnpm typecheck` passes
- [x] `pnpm lint` passes

## Out of scope

- Do **not** add a "create pet" Dialog — brief scope on `/pets` is read-only display
- Do **not** persist photos locally / proxy through your own server — use the third-party URL directly
- Do **not** add filtering / search on `/pets` — keep it a clean grid
- Do **not** edit any API route or `src/lib/queries.ts`
