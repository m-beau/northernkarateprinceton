// GET /kata/api/progress  The signed-in member's belt and logged practice.
//   { belt, totals: { kata: all-time runs }, days: { day: runs }, recent: { day: { kata: runs } } }
// The belt is set by the administrator. Runs are logged with POST /kata/api/practice.
import { json, memberById } from "../../../server/kata/core.js";
import { memberProgress } from "../../../server/kata/practice.js";

export async function onRequestGet({ env, data }) {
  const id = data.session.member.id;
  const [member, progress] = await Promise.all([memberById(env, id), memberProgress(env, id)]);
  return json({ belt: (member && member.belt) || "", ...progress });
}
