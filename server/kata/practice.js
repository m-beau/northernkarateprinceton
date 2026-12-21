// Belts and logged practice. The database is the one true copy of both:
//   - a member's belt is set by the administrator only (members.belt);
//   - members log their own kata runs (kata_runs), and the administrator can correct the counts.
// A run is stored as "this member did this kata this many times on this day".

// The belts, in order. The keys match STAGES in public/kata/app.js.
export const BELTS = [
  ["White", "White belt"], ["Yellow", "Yellow belt"], ["Orange", "Orange belt"], ["Green", "Green belt"],
  ["Blue", "Blue belt"], ["Blue advanced", "Blue advanced"], ["Purple", "Purple belt"], ["Purple advanced", "Purple advanced"],
  ["Brown", "Brown belt"], ["Brown advanced", "Brown advanced"],
  ["Shodan (1st)", "Shodan (1st Dan)"], ["Nidan (2nd)", "Nidan (2nd Dan)"], ["Sandan (3rd)", "Sandan (3rd Dan)"],
  ["Yondan (4th)", "Yondan (4th Dan)"], ["Godan (5th)", "Godan (5th Dan)"], ["6th", "Rokudan (6th Dan)"],
].map(([key, label]) => ({ key, label }));
export const validBelt = (s) => s === "" || BELTS.some((b) => b.key === s);

export const BOARD = 5; // runs of one kata that break a board

export const validForm = (s) => typeof s === "string" && /^[a-z0-9][a-z0-9-]{0,39}$/.test(s);
export const validDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
const shiftDay = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const utcToday = () => new Date().toISOString().slice(0, 10);
// "Today" is the member's own date, which can be a day either side of the server's.
export const nearToday = (day) => validDay(day) && day >= shiftDay(utcToday(), -1) && day <= shiftDay(utcToday(), 1);

// Days in a row with practice, ending today (or yesterday, if today isn't done yet).
export function streakOf(days, today) {
  const has = days instanceof Set ? days : new Set(days);
  let d = has.has(today) ? today : shiftDay(today, -1), n = 0;
  while (has.has(d)) { n++; d = shiftDay(d, -1); }
  return n;
}

// ---------- Changing the counts ----------
export function addRun(env, memberId, form, day) {
  return env.DB.prepare(
    "INSERT INTO kata_runs (member_id, form_id, day, count) VALUES (?, ?, ?, 1) ON CONFLICT(member_id, form_id, day) DO UPDATE SET count = count + 1"
  ).bind(memberId, form, day).run();
}

// Takes one run back: from `day` if given, otherwise from the latest day that kata was logged.
// Returns the day it came from, or null when there was nothing to take back.
export async function removeRun(env, memberId, form, day) {
  const row = day
    ? await env.DB.prepare("SELECT day, count FROM kata_runs WHERE member_id = ? AND form_id = ? AND day = ?").bind(memberId, form, day).first()
    : await env.DB.prepare("SELECT day, count FROM kata_runs WHERE member_id = ? AND form_id = ? ORDER BY day DESC LIMIT 1").bind(memberId, form).first();
  if (!row) return null;
  if (row.count <= 1) await env.DB.prepare("DELETE FROM kata_runs WHERE member_id = ? AND form_id = ? AND day = ?").bind(memberId, form, row.day).run();
  else await env.DB.prepare("UPDATE kata_runs SET count = count - 1 WHERE member_id = ? AND form_id = ? AND day = ?").bind(memberId, form, row.day).run();
  return row.day;
}

export async function formTotal(env, memberId, form) {
  const row = await env.DB.prepare("SELECT COALESCE(SUM(count), 0) AS n FROM kata_runs WHERE member_id = ? AND form_id = ?").bind(memberId, form).first();
  return row ? row.n : 0;
}

// ---------- Reading ----------
// Everything the app shows one member about their own practice.
//   totals: { kata: all-time runs }     days: { day: runs that day }, every day ever practised
//   recent: { day: { kata: runs } } for the last 60 days
export async function memberProgress(env, memberId) {
  const [totals, days, recent] = await env.DB.batch([
    env.DB.prepare("SELECT form_id, SUM(count) AS n FROM kata_runs WHERE member_id = ? GROUP BY form_id").bind(memberId),
    env.DB.prepare("SELECT day, SUM(count) AS n FROM kata_runs WHERE member_id = ? GROUP BY day ORDER BY day").bind(memberId),
    env.DB.prepare("SELECT day, form_id, count FROM kata_runs WHERE member_id = ? AND day >= ? ORDER BY day").bind(memberId, shiftDay(utcToday(), -60)),
  ]);
  const out = { totals: {}, days: {}, recent: {} };
  (totals.results || []).forEach((r) => { out.totals[r.form_id] = r.n; });
  (days.results || []).forEach((r) => { out.days[r.day] = r.n; });
  (recent.results || []).forEach((r) => { (out.recent[r.day] = out.recent[r.day] || {})[r.form_id] = r.count; });
  return out;
}

// The same for every member at once, for the administrator's table.
export async function allProgress(env, today) {
  const [byForm, byDay] = await env.DB.batch([
    env.DB.prepare("SELECT member_id, form_id, SUM(count) AS n FROM kata_runs GROUP BY member_id, form_id"),
    env.DB.prepare("SELECT member_id, day, SUM(count) AS n FROM kata_runs GROUP BY member_id, day ORDER BY day"),
  ]);
  const out = {};
  const of = (id) => (out[id] = out[id] || { katas: {}, total: 0, boards: 0, days: [], last_day: "", streak: 0 });
  (byForm.results || []).forEach((r) => { const p = of(r.member_id); p.katas[r.form_id] = r.n; p.total += r.n; p.boards += Math.floor(r.n / BOARD); });
  (byDay.results || []).forEach((r) => { const p = of(r.member_id); p.days.push(r.day); p.last_day = r.day; });
  Object.values(out).forEach((p) => { p.streak = streakOf(p.days, today); p.practice_days = p.days.length; delete p.days; });
  return out;
}
