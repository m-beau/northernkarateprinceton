// POST /kata/api/practice  { form, delta, day }
// A member logs one run of a kata (delta 1, on their own date `day`) or takes their last one back
// (delta -1). Answers with that kata's new all-time count and the day that changed.
import { json, sameOrigin, limited } from "../../../server/kata/core.js";
import { validForm, nearToday, addRun, removeRun, formTotal } from "../../../server/kata/practice.js";

export async function onRequestPost({ request, env, data }) {
  if (!sameOrigin(request)) return json({ error: "forbidden" }, 403);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "invalid" }, 400); }
  const id = data.session.member.id;
  const form = body && body.form, delta = body && body.delta;
  if (!validForm(form) || (delta !== 1 && delta !== -1)) return json({ error: "invalid" }, 400);
  if (await limited(env, "practice:" + id, 300, 3600)) return json({ error: "slow" }, 429);

  let day = null;
  if (delta === 1) {
    if (!nearToday(body.day)) return json({ error: "invalid" }, 400);
    day = body.day;
    await addRun(env, id, form, day);
  } else {
    day = await removeRun(env, id, form);
    if (!day) return json({ error: "nothing" }, 409);
  }
  return json({ ok: true, day, total: await formTotal(env, id, form) });
}
