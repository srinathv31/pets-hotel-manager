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
