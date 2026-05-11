import type { NextRequest } from "next/server";
import { z } from "zod";
import { listPets, createPet } from "@/lib/queries";
import { CreatePetSchema } from "@/lib/schemas";
import { jsonOk, jsonError } from "@/lib/api";
import { ensurePetPhoto } from "@/lib/pet-photo";

export async function GET() {
  try {
    const pets = listPets();
    const withPhotos = await Promise.all(pets.map(ensurePetPhoto));
    return jsonOk(withPhotos);
  } catch (err) {
    console.error("GET /api/pets error:", err);
    return jsonError("Internal server error", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = CreatePetSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "Invalid pet payload",
        400,
        z.flattenError(parsed.error),
      );
    }
    const pet = createPet(parsed.data);
    return jsonOk(pet, 201);
  } catch (err) {
    console.error("POST /api/pets error:", err);
    return jsonError("Internal server error", 500);
  }
}
