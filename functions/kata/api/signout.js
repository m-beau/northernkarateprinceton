// POST /kata/api/signout  Signs this browser out.
import { json, sameOrigin, endSession, clearCookie } from "../../../server/kata/core.js";

export async function onRequestPost({ request, env, data }) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  if (data.session) await endSession(env, data.session.hash);
  return json({ ok: true }, 200, { "Set-Cookie": clearCookie() });
}
