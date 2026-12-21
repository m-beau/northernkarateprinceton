// /kata/api/members  For administrators only (the addresses in ADMIN_EMAIL).
//   GET ?today=YYYY-MM-DD   -> { belts, members: [...] }   each member with their practice summary
//   GET ?raw=1              -> { tables }                  the database tables as they are stored
//   POST { id, action, ... }
//     approve | decline | revoke | remove      who may come in
//     status  { status }                       set any status directly, to correct a mistake
//     update  { name?, belt? }                 the administrator is the only one who sets a belt
//     kata    { form, delta, day }             one run more (on `day`) or one fewer (from the latest day)
//     run     { form, day, delta }             the same, for one exact row of the practice log
import {
  json, sameOrigin, isAdmin, cleanName, memberById, setStatus, issueLink, sendWelcomeEmail,
} from "../../../server/kata/core.js";
import {
  BELTS, validBelt, validForm, validDay, addRun, removeRun, formTotal, allProgress,
} from "../../../server/kata/practice.js";

const forbidden = () => json({ error: "forbidden" }, 403);
const invalid = () => json({ error: "invalid" }, 400);
const RAW_LIMIT = 5000;
const STATUSES = ["pending", "approved", "declined", "revoked"];

export async function onRequestGet({ request, env, data }) {
  if (!data.session.admin) return forbidden();
  const url = new URL(request.url);

  if (url.searchParams.get("raw")) {
    const [members, runs] = await env.DB.batch([
      env.DB.prepare("SELECT id, email, name, status, belt, requested_at, decided_at, last_seen_at FROM members ORDER BY id"),
      env.DB.prepare("SELECT member_id, form_id, day, count FROM kata_runs ORDER BY day DESC, member_id, form_id LIMIT ?").bind(RAW_LIMIT),
    ]);
    return json({ limit: RAW_LIMIT, tables: { members: members.results || [], kata_runs: runs.results || [] } });
  }

  const today = validDay(url.searchParams.get("today")) ? url.searchParams.get("today") : new Date().toISOString().slice(0, 10);
  const rows = await env.DB.prepare(
    "SELECT id, email, name, status, belt, requested_at, decided_at, last_seen_at FROM members ORDER BY name COLLATE NOCASE"
  ).all();
  const progress = await allProgress(env, today);
  const none = { katas: {}, total: 0, boards: 0, last_day: "", streak: 0, practice_days: 0 };
  const members = (rows.results || []).map((m) => ({ ...m, admin: isAdmin(env, m.email), ...(progress[m.id] || none) }));
  return json({ belts: BELTS, members });
}

export async function onRequestPost({ request, env, data }) {
  if (!data.session.admin) return forbidden();
  if (!sameOrigin(request)) return forbidden();
  let body;
  try { body = await request.json(); } catch (e) { return invalid(); }
  const member = await memberById(env, Number(body && body.id));
  if (!member) return json({ error: "not_found" }, 404);
  const action = body.action;

  // Details and practice counts can be corrected for anyone, administrators included.
  if (action === "update") {
    const sets = [], values = [];
    if (body.name !== undefined) { const name = cleanName(body.name); if (!name) return invalid(); sets.push("name = ?"); values.push(name); }
    if (body.belt !== undefined) { if (!validBelt(body.belt)) return invalid(); sets.push("belt = ?"); values.push(body.belt); }
    if (!sets.length) return invalid();
    await env.DB.prepare(`UPDATE members SET ${sets.join(", ")} WHERE id = ?`).bind(...values, member.id).run();
    return json({ ok: true });
  }
  if (action === "kata" || action === "run") {
    const { form, delta } = body;
    if (!validForm(form) || (delta !== 1 && delta !== -1)) return invalid();
    if (delta === 1 || action === "run") { if (!validDay(body.day)) return invalid(); }
    let day = body.day;
    if (delta === 1) await addRun(env, member.id, form, day);
    else day = await removeRun(env, member.id, form, action === "run" ? body.day : undefined);
    if (!day) return json({ error: "nothing" }, 409);
    return json({ ok: true, day, total: await formTotal(env, member.id, form) });
  }

  // Who may come in. An administrator's own access is changed in ADMIN_EMAIL, not here.
  if (isAdmin(env, member.email)) return json({ error: "is_admin" }, 400);
  let emailed = null;
  switch (action) {
    case "approve": {
      if (member.status === "approved") break;
      await setStatus(env, member.id, "approved");
      const link = await issueLink(env, request, member, { welcome: true });
      emailed = await sendWelcomeEmail(env, member, link);
      break;
    }
    case "decline":
      if (member.status !== "pending") return invalid();
      await setStatus(env, member.id, "declined");
      break;
    case "revoke":
      if (member.status !== "approved") return invalid();
      await setStatus(env, member.id, "revoked");
      break;
    case "status": {
      // Any status to any other, to put right a wrong click. Becoming approved sends the
      // welcome email, as Approve does; leaving approved signs them out everywhere.
      const to = body.status;
      if (!STATUSES.includes(to)) return invalid();
      if (to === member.status) break;
      await setStatus(env, member.id, to);
      if (to === "approved") {
        const link = await issueLink(env, request, member, { welcome: true });
        emailed = await sendWelcomeEmail(env, member, link);
      }
      break;
    }
    case "remove":
      // Forgets the person completely, with their logged practice. They could ask for access again.
      if (member.status === "approved") return invalid();
      await env.DB.batch([
        env.DB.prepare("DELETE FROM sessions WHERE member_id = ?").bind(member.id),
        env.DB.prepare("DELETE FROM login_tokens WHERE member_id = ?").bind(member.id),
        env.DB.prepare("DELETE FROM kata_runs WHERE member_id = ?").bind(member.id),
        env.DB.prepare("DELETE FROM members WHERE id = ?").bind(member.id),
      ]);
      break;
    default:
      return invalid();
  }
  return json({ ok: true, emailed });
}
