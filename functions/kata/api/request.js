// POST /kata/api/request  { email, name?, turnstile? }
// The sign-in page calls this with an email address. What happens depends on who it is:
//   approved member   -> they are emailed a sign-in link            { state: "sent" }
//   unknown email     -> we ask for their name                       { state: "need_name" }
//   unknown + name    -> saved as pending, administrator is emailed  { state: "pending" }
//   already pending   -> nothing new happens                         { state: "pending" }
//   declined/revoked  -> nothing is sent                             { state: "not_approved" }
import {
  json, sameOrigin, clientIp, normEmail, validEmail, cleanName, isAdmin, limited, humanCheck,
  memberByEmail, createMember, setStatus, issueLink, sendSignInEmail, sendAdminRequestEmail,
} from "../../../server/kata/core.js";

export async function onRequestPost({ request, env }) {
  if (!sameOrigin(request)) return json({ state: "error" }, 403);
  let body;
  try { body = await request.json(); } catch (e) { return json({ state: "invalid" }, 400); }
  const email = normEmail(body && body.email);
  const name = cleanName(body && body.name);
  if (!validEmail(email)) return json({ state: "invalid" }, 400);

  const ip = clientIp(request);
  if (await limited(env, "request:" + ip, 12, 3600)) return json({ state: "slow" }, 429);
  if (!(await humanCheck(env, body.turnstile, ip))) return json({ state: "check" }, 400);

  let member = await memberByEmail(env, email);
  const admin = isAdmin(env, email); // the administrator never waits for approval

  if (!member) {
    if (!name) return json({ state: "need_name" });
    if (admin) {
      member = await createMember(env, email, name, "approved");
    } else {
      if (await limited(env, "new-requests", 40, 86400)) return json({ state: "slow" }, 429);
      member = await createMember(env, email, name, "pending");
      await sendAdminRequestEmail(env, request, member); // if this fails, the request still shows at /kata/admin
      return json({ state: "pending" });
    }
  } else if (admin && member.status !== "approved") {
    await setStatus(env, member.id, "approved");
    member.status = "approved";
  }

  if (member.status === "pending") return json({ state: "pending" });
  if (member.status !== "approved") return json({ state: "not_approved" });

  if (await limited(env, "mail:" + email, 5, 3600)) return json({ state: "slow" }, 429);
  const link = await issueLink(env, request, member);
  const sent = await sendSignInEmail(env, member, link);
  return sent ? json({ state: "sent" }) : json({ state: "mail_failed" }, 502);
}
