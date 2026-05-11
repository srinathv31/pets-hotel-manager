import type { NextRequest } from "next/server";
import { getPet } from "@/lib/queries";
import { jsonOk, jsonError } from "@/lib/api";
import { ensurePetPhoto } from "@/lib/pet-photo";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const pet = getPet(id);
    if (!pet) {
      return jsonError("Pet not found", 404);
    }
    const withPhoto = await ensurePetPhoto(pet);
    return jsonOk(withPhoto);
  } catch (err) {
    console.error("GET /api/pets/[id] error:", err);
    return jsonError("Internal server error", 500);
  }
}
