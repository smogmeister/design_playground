import type { Answer } from "../../lib/files";

/**
 * Runs a save route. Next lets any website call a route, so a request has to prove that it comes from
 * the app itself before anything is read or written.
 */
export async function respond(request: Request, save: (body: unknown) => Answer): Promise<Response> {
  if (!isFromApp(request.headers)) return Response.json({ error: "forbidden" }, { status: 403 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid", message: "The request is not valid JSON." }, { status: 400 });
  }
  const answer = save(body);
  return Response.json(answer.body, { status: answer.status });
}

function isFromApp(headers: Headers): boolean {
  const host = headers.get("host") ?? "";
  return (
    process.env.NODE_ENV === "development" &&
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) &&
    headers.get("origin") === `http://${host}` &&
    headers.get("content-type")?.split(";")[0].trim().toLowerCase() === "application/json"
  );
}
