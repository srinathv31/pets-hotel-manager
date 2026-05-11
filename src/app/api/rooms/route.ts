import { listRooms } from "@/lib/queries";
import { jsonError, jsonOk } from "@/lib/api";

export function GET() {
  try {
    return jsonOk(listRooms());
  } catch (err) {
    console.error("GET /api/rooms error:", err);
    return jsonError("Internal server error", 500);
  }
}
