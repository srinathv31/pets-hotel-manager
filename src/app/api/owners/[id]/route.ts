import { getOwner } from "@/lib/queries";
import { jsonError, jsonOk } from "@/lib/api";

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
    console.error("GET /api/owners/[id] error:", err);
    return jsonError("Internal server error", 500);
  }
}
