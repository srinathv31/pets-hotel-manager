import type { Species, Pet } from "./schemas";
import { getDb } from "./db";

const FETCH_TIMEOUT_MS = 3000;

async function fetchWithTimeout(url: string): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    // cache: "no-store" opts out of Next.js persistent fetch caching so each
    // call hits the remote API independently (no cross-request deduplication).
    // The AbortController signal additionally opts out of within-render-pass
    // memoization per the Next.js fetch docs.
    return await fetch(url, { signal: ctrl.signal, cache: "no-store" });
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
