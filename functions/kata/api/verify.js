// POST /kata/api/verify
// Finishes signing in, one of two ways:
//   - the "Sign in" button on the page an emailed link opens (a form post with `token`), or
//   - the 6-digit code typed on the sign-in page (JSON with `email` and `code`).
// Either way the browser gets its session cookie.
import {
  json, redirect, sameOrigin, clientIp, normEmail, limited,
  memberByEmail, memberById, redeemLink, redeemCode, startSession,
} from "../../../server/kata/core.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ state: "error" }, 403);
  const isJson = (request.headers.get("Content-Type") || "").includes("application/json");
  if (await limited(env, "verify:" + clientIp(request), 30, 3600)) {
    return isJson ? json({ state: "slow" }, 429) : redirect("/kata/signin?e=slow");
  }

  if (isJson) {
    let body;
    try { body = await request.json(); } catch (e) { return json({ state: "invalid" }, 400); }
    const member = await memberByEmail(env, normEmail(body && body.email));
    if (!member || member.status !== "approved") return json({ state: "expired" }, 400);
    const result = await redeemCode(env, member, body.code);
    if (result !== "ok") return json({ state: result }, 400);
    return json({ state: "ok" }, 200, { "Set-Cookie": await startSession(env, member.id) });
  }

  const form = await request.formData().catch(() => null);
  const memberId = await redeemLink(env, form && String(form.get("token") || ""));
  const member = memberId && (await memberById(env, memberId));
  if (!member || member.status !== "approved") return redirect("/kata/signin?e=expired");
  return redirect("/kata/", { "Set-Cookie": await startSession(env, member.id) });
}
