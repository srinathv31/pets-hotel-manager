# W2.2 — Pets API with lazy photo fetch

**Phase:** P2
**Depends on:** W1.1, W1.2
**Parallel-safe within phase:** yes (with W2.1, W2.3, W2.4)

## Goal

Implement Pets REST endpoints and the lazy photo-fetch utility. After this item, hitting `GET /api/pets/[id]` for the first time fetches a photo from Dog CEO (dogs) or TheCatAPI (cats / other) and persists it to the row; subsequent reads serve the cached URL.

## Inputs to read before writing code

- `docs/redesign/work-phases.md` (rules 4, 5, 13)
- `docs/redesign/contracts.md` (C3 — error envelope, C4 — pets surface, C5 — photo util, C7 — query helpers)
- `src/lib/queries.ts` (use `listPets`, `getPet`, `createPet`)
- `src/lib/schemas.ts` (use `CreatePetSchema`, `Pet`, `Species`)

## Files this item creates / edits

- `src/lib/pet-photo.ts` (create — exports per C5)
- `src/lib/api.ts` (create only if W2.1 hasn't yet — see C3 coordination note)
- `src/app/api/pets/route.ts` (create — `GET`, `POST`)
- `src/app/api/pets/[id]/route.ts` (create — `GET`)
- `src/lib/queries.ts` (small edit — add `updatePetPhoto(id, url)` helper if not already there from W1.1)

## Implementation notes

### `src/lib/pet-photo.ts`

```ts
import type { Species, Pet } from "./schemas";
import { getDb } from "./db";

const FETCH_TIMEOUT_MS = 3000;

async function fetchWithTimeout(url: string): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

export async function fetchPetPhoto(species: Species): Promise<string | null> {
  try {
    if (species === "dog") {
      const r = await fetchWithTimeout(
        "https://dog.ceo/api/breeds/image/random",
      );
      if (!r.ok) return null;
      const data = (await r.json()) as { message?: string };
      return data.message ?? null;
    }
    // cat or other
    const r = await fetchWithTimeout(
      "https://api.thecatapi.com/v1/images/search",
    );
    if (!r.ok) return null;
    const data = (await r.json()) as Array<{ url?: string }>;
    return data[0]?.url ?? null;
  } catch {
    return null;
  }
}

export async function ensurePetPhoto(pet: Pet): Promise<Pet> {
  if (pet.photoUrl) return pet;
  const url = await fetchPetPhoto(pet.species);
  if (!url) return pet;
  getDb()
    .prepare("UPDATE pets SET photo_url = ? WHERE id = ?")
    .run(url, pet.id);
  return { ...pet, photoUrl: url };
}
```

### `GET /api/pets`

List pets, then **in parallel** call `ensurePetPhoto` on each. Use `Promise.all`. The 3s timeout per fetch caps worst-case latency at ~3s for a fully-cold cache. After the first request, all photos are cached and subsequent requests are sub-100ms.

```ts
export async function GET() {
  try {
    const pets = listPets();
    const withPhotos = await Promise.all(pets.map(ensurePetPhoto));
    return jsonOk(withPhotos);
  } catch (err) {
    console.error(err);
    return jsonError("Internal server error", 500);
  }
}
```

> Performance note: this _will_ make 30 outbound requests on the first list-load. That's fine for a workshop. The brief doesn't ask for a more sophisticated caching strategy.

### `GET /api/pets/[id]`

Same pattern as W2.1's `GET /api/bookings/[id]`. Call `ensurePetPhoto(pet)` before returning.

### `POST /api/pets`

Standard Zod parse → `createPet(parsed.data)` → return 201. Do not photo-fetch on POST; the next read will hydrate the photo.

### Coordination on `src/lib/api.ts`

Per C3: if W2.1 hasn't created `src/lib/api.ts` yet, you create it with the canonical contents. If it exists, import from it. Check existence before writing to avoid clobbering.

### Coordination on `src/lib/queries.ts`

Adding `updatePetPhoto` is a small surgical edit. If W1.1 already includes it (recommended), skip this edit. If not, append:

```ts
export function updatePetPhoto(id: string, url: string): void {
  getDb().prepare("UPDATE pets SET photo_url = ? WHERE id = ?").run(url, id);
}
```

But note: `pet-photo.ts` does this inline already, so the helper is optional. Prefer keeping `pet-photo.ts` self-contained and skip the queries.ts edit entirely. **Do not edit queries.ts.**

## Acceptance criteria

- [ ] `src/lib/pet-photo.ts` exports `fetchPetPhoto` and `ensurePetPhoto` matching C5 signatures
- [ ] `src/app/api/pets/route.ts` exports `GET` and `POST`
- [ ] `src/app/api/pets/[id]/route.ts` exports `GET`
- [ ] `curl -s http://localhost:3000/api/pets | jq 'length'` returns 30 against the seeded DB
- [ ] First `curl` of `GET /api/pets` populates `photo_url` for some/all pets in SQLite (verify with `sqlite3 data/pet-hotel.db "SELECT COUNT(*) FROM pets WHERE photo_url IS NOT NULL"` after the call — count > 0)
- [ ] If the network is offline, `GET /api/pets` still returns 200 with all 30 pets (some with `photoUrl: null`)
- [ ] `curl -X POST http://localhost:3000/api/pets -H 'content-type: application/json' -d '{}'` returns 400 with details
- [ ] `pnpm typecheck` passes
- [ ] `pnpm lint` passes

## Out of scope

- Do **not** add `PATCH /api/pets/[id]` or `DELETE /api/pets/[id]` — brief explicitly only asks for list/get/create
- Do **not** add image proxying or download — store the third-party URL only
- Do **not** edit `src/lib/queries.ts` — keep `pet-photo.ts` self-contained
- Do **not** introduce a queue / debounce / dedupe layer for photo fetches — the brief doesn't require it; lazy + cache-on-write is sufficient
