import { listOwners } from "@/lib/queries";
import { jsonError, jsonOk } from "@/lib/api";

export function GET() {
  try {
    return jsonOk(listOwners());
  } catch (err) {
    console.error("GET /api/owners error:", err);
    return jsonError("Internal server error", 500);
  }
}
