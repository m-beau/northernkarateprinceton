// GET /kata/api/session  A tiny script that tells the app who is signed in.
// index.html loads it with <script src="api/session"> before the app's own scripts, because
// games.js reads window.NKS_USER once, as it loads, to pick whose progress to show.
export async function onRequestGet({ data }) {
  const s = data.session;
  const user = { id: "m" + s.member.id, name: s.member.name, email: s.member.email, role: "student", admin: s.admin };
  // "<" is escaped so a name can never close the script tag.
  const body = `window.NKS_USER = ${JSON.stringify(user).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, "")};`;
  return new Response(body, { headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "no-store" } });
}
