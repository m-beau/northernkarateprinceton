// Shared code for the members space sign-in (the Cloudflare Pages Functions under functions/kata/).
//
// How sign-in works:
//   1. Someone enters their email at /kata/signin.
//   2. An email we don't know becomes a "pending" member, and the administrator is emailed.
//   3. The administrator approves them at /kata/admin. Approval never expires.
//   4. An approved member is emailed a link (and a 6-digit code) that signs that browser in.
//   5. functions/kata/_middleware.js lets only signed-in members load anything under /kata/.
//
// Settings (see DEPLOYMENT.md):
//   DB                 the D1 database (wrangler.toml)
//   ADMIN_EMAIL        administrator address(es), comma separated. Always approved.
//   RESEND_API_KEY     sends the emails
//   EMAIL_FROM         sender shown on the emails (optional)
//   TURNSTILE_SITE_KEY, TURNSTILE_SECRET   spam check on the sign-in form (optional)
//   EMAIL_MODE=log     local development only: print emails to the console instead of sending

export const SESSION_COOKIE = "nks_session";
const SESSION_DAYS = 400;          // browsers keep a cookie for 400 days at most; every visit renews it
const SIGNIN_MINUTES = 20;         // how long an emailed sign-in link and code work
const WELCOME_HOURS = 72;          // how long the link in the "you're approved" email works
const MAX_CODE_ATTEMPTS = 5;
const DEFAULT_FROM = "Northern Karate Princeton <maxime@northernkarateprinceton.com>";

export const now = () => Math.floor(Date.now() / 1000);

// ---------- Small helpers ----------
export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}
export function html(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      // Other sites learn only our domain, never the full address, so a sign-in link in the
      // address can't leak. (Stricter settings break our own forms and the Turnstile check.)
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Frame-Options": "DENY",
      ...headers,
    },
  });
}
export const redirect = (to, headers = {}) => new Response(null, { status: 303, headers: { Location: to, "Cache-Control": "no-store", ...headers } });

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const normEmail = (s) => String(s ?? "").trim().toLowerCase();
export const validEmail = (s) => s.length <= 254 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(s);
export const cleanName = (s) => String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

export function adminEmails(env) {
  return String(env.ADMIN_EMAIL || "").split(",").map(normEmail).filter(Boolean);
}
export const isAdmin = (env, email) => adminEmails(env).includes(normEmail(email));

// Requests that change something must come from our own pages, not from another website.
export function sameOrigin(request) {
  // Browsers set Sec-Fetch-Site themselves; a web page can't fake it.
  const site = request.headers.get("Sec-Fetch-Site");
  if (site) return site === "same-origin";
  // Older browsers: fall back to the Origin header.
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}
export const clientIp = (request) => request.headers.get("CF-Connecting-IP") || "local";

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function randomCode() {
  const max = 4294000000; // largest multiple of 1,000,000 below 2^32, so every code is equally likely
  let n;
  do { n = crypto.getRandomValues(new Uint32Array(1))[0]; } while (n >= max);
  return String(n % 1000000).padStart(6, "0");
}
const codeHash = (memberId, code) => sha256(`${memberId}:${code}`);

function readCookie(request, name) {
  const all = request.headers.get("Cookie") || "";
  for (const part of all.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}
const cookie = (value, maxAge) => `${SESSION_COOKIE}=${value}; Path=/kata; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
export const clearCookie = () => cookie("", 0);

// ---------- Slowing down abuse ----------
// True when `key` has already been used `max` times in the last `windowSec` seconds.
export async function limited(env, key, max, windowSec) {
  const t = now();
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_events WHERE key = ? AND at > ?").bind(key, t - windowSec).first();
  if (row && row.n >= max) return true;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO rate_events (key, at) VALUES (?, ?)").bind(key, t),
    env.DB.prepare("DELETE FROM rate_events WHERE at < ?").bind(t - 2 * 86400),
  ]);
  return false;
}

// Cloudflare Turnstile. Skipped unless both of its keys are set: with only the secret, the form
// would have no check to show and nobody could sign in.
export async function humanCheck(env, token, ip) {
  if (!env.TURNSTILE_SECRET || !env.TURNSTILE_SITE_KEY) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(token) });
    if (ip && ip !== "local") body.set("remoteip", ip);
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const out = await r.json();
    return !!out.success;
  } catch (e) {
    console.error("Turnstile check failed", e);
    return false;
  }
}

// ---------- Members ----------
export const memberByEmail = (env, email) => env.DB.prepare("SELECT * FROM members WHERE email = ?").bind(email).first();
export const memberById = (env, id) => env.DB.prepare("SELECT * FROM members WHERE id = ?").bind(id).first();

export async function createMember(env, email, name, status) {
  const t = now();
  await env.DB.prepare("INSERT INTO members (email, name, status, requested_at, decided_at) VALUES (?, ?, ?, ?, ?)")
    .bind(email, name, status, t, status === "pending" ? null : t).run();
  return memberByEmail(env, email);
}

export async function setStatus(env, id, status) {
  // Back to pending means undecided again, so there is no decision date.
  const steps = [env.DB.prepare("UPDATE members SET status = ?, decided_at = ? WHERE id = ?").bind(status, status === "pending" ? null : now(), id)];
  if (status !== "approved") {
    // Someone who is no longer approved is signed out everywhere, and their unused links stop working.
    steps.push(env.DB.prepare("DELETE FROM sessions WHERE member_id = ?").bind(id));
    steps.push(env.DB.prepare("DELETE FROM login_tokens WHERE member_id = ?").bind(id));
  }
  await env.DB.batch(steps);
}

// ---------- Sign-in links ----------
// Makes a one-use link for a member, with a 6-digit code they can type instead.
// The link in the "you're approved" email (`welcome`) lasts longer and has no code.
export async function issueLink(env, request, member, { welcome = false } = {}) {
  const t = now();
  const token = randomToken();
  const code = welcome ? null : randomCode();
  const steps = [env.DB.prepare("DELETE FROM login_tokens WHERE expires_at < ?").bind(t)];
  // A new code replaces the member's earlier one, so only the latest email works.
  if (!welcome) steps.push(env.DB.prepare("DELETE FROM login_tokens WHERE member_id = ? AND code_hash IS NOT NULL").bind(member.id));
  steps.push(
    env.DB.prepare("INSERT INTO login_tokens (token_hash, code_hash, member_id, expires_at) VALUES (?, ?, ?, ?)")
      .bind(await sha256(token), code ? await codeHash(member.id, code) : null, member.id, t + (welcome ? WELCOME_HOURS * 3600 : SIGNIN_MINUTES * 60))
  );
  await env.DB.batch(steps);
  return { url: `${new URL(request.url).origin}/kata/signin?t=${token}`, code, minutes: SIGNIN_MINUTES, hours: WELCOME_HOURS };
}

// Uses up an emailed link. Returns the member's id, or null when the link is unknown, used or expired.
export async function redeemLink(env, token) {
  if (!token || token.length > 200) return null;
  const row = await env.DB.prepare("DELETE FROM login_tokens WHERE token_hash = ? AND expires_at > ? RETURNING member_id")
    .bind(await sha256(token), now()).first();
  return row ? row.member_id : null;
}

// Uses up a typed code. Returns "ok", "wrong" or "expired".
export async function redeemCode(env, member, code) {
  const t = now();
  const rows = await env.DB.prepare("SELECT token_hash, code_hash FROM login_tokens WHERE member_id = ? AND code_hash IS NOT NULL AND expires_at > ?")
    .bind(member.id, t).all();
  const list = rows.results || [];
  if (!list.length) return "expired";
  const want = await codeHash(member.id, String(code).replace(/\D/g, ""));
  const hit = list.find((r) => r.code_hash === want);
  if (!hit) {
    await env.DB.batch([
      env.DB.prepare("UPDATE login_tokens SET attempts = attempts + 1 WHERE member_id = ? AND code_hash IS NOT NULL").bind(member.id),
      env.DB.prepare("DELETE FROM login_tokens WHERE member_id = ? AND attempts >= ?").bind(member.id, MAX_CODE_ATTEMPTS),
    ]);
    return "wrong";
  }
  await env.DB.prepare("DELETE FROM login_tokens WHERE token_hash = ?").bind(hit.token_hash).run();
  return "ok";
}

// ---------- Sessions ----------
// Signs this browser in. Returns the Set-Cookie value.
export async function startSession(env, memberId) {
  const id = randomToken();
  const t = now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO sessions (id_hash, member_id, created_at, renewed_at, expires_at) VALUES (?, ?, ?, ?, ?)")
      .bind(await sha256(id), memberId, t, t, t + SESSION_DAYS * 86400),
    env.DB.prepare("UPDATE members SET last_seen_at = ? WHERE id = ?").bind(t, memberId),
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(t),
  ]);
  return cookie(id, SESSION_DAYS * 86400);
}

// Who is signed in on this request, or null. Only approved members count.
// Once a day the session is pushed out to the full 400 days again, so a member who keeps
// visiting never has to sign in a second time on that browser.
export async function getSession(env, request) {
  const id = readCookie(request, SESSION_COOKIE);
  if (!id || id.length > 200) return null;
  const hash = await sha256(id);
  const t = now();
  const row = await env.DB.prepare(
    `SELECT s.renewed_at, s.expires_at, m.id, m.email, m.name, m.status
       FROM sessions s JOIN members m ON m.id = s.member_id
      WHERE s.id_hash = ?`
  ).bind(hash).first();
  if (!row || row.expires_at < t || row.status !== "approved") return null;
  const session = { hash, member: { id: row.id, email: row.email, name: row.name }, admin: isAdmin(env, row.email), setCookie: null };
  if (t - row.renewed_at > 86400) {
    await env.DB.batch([
      env.DB.prepare("UPDATE sessions SET renewed_at = ?, expires_at = ? WHERE id_hash = ?").bind(t, t + SESSION_DAYS * 86400, hash),
      env.DB.prepare("UPDATE members SET last_seen_at = ? WHERE id = ?").bind(t, row.id),
    ]);
    session.setCookie = cookie(id, SESSION_DAYS * 86400);
  }
  return session;
}

export const endSession = (env, hash) => env.DB.prepare("DELETE FROM sessions WHERE id_hash = ?").bind(hash).run();

// ---------- Email ----------
export async function sendEmail(env, { to, subject, text, html: body, replyTo }) {
  const from = env.EMAIL_FROM || DEFAULT_FROM;
  if (env.EMAIL_MODE === "log") {
    console.log(`[email] to=${[].concat(to).join(",")} subject=${subject}\n${text}\n[/email]`);
    return true;
  }
  if (!env.RESEND_API_KEY) { console.error("Email not sent: RESEND_API_KEY is not set"); return false; }
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [].concat(to), subject, text, html: body, ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
    if (!r.ok) { console.error("Email not sent:", r.status, await r.text()); return false; }
    return true;
  } catch (e) {
    console.error("Email not sent:", e);
    return false;
  }
}

const mailShell = (inner) => `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#1a1a1a;max-width:520px">${inner}<p style="color:#666;font-size:13px;margin-top:28px">Northern Karate Schools Princeton</p></div>`;
const mailButton = (url, label) => `<p style="margin:24px 0"><a href="${esc(url)}" style="background:#c41230;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:6px;display:inline-block">${esc(label)}</a></p>`;

export function sendSignInEmail(env, member, link) {
  return sendEmail(env, {
    to: member.email,
    subject: "Your sign-in link for the Northern Karate Princeton members space",
    text: `Hello ${member.name},\n\nOpen this link to sign in to the members space:\n${link.url}\n\nOr type this code on the sign-in page: ${link.code}\n\nBoth work once, for the next ${link.minutes} minutes. If you didn't ask to sign in, you can ignore this email.\n\nNorthern Karate Schools Princeton`,
    html: mailShell(`<p>Hello ${esc(member.name)},</p><p>Use the button below to sign in to the members space.</p>${mailButton(link.url, "Sign in")}<p>Or type this code on the sign-in page:</p><p style="font-size:28px;font-weight:bold;letter-spacing:4px;margin:8px 0">${esc(link.code)}</p><p style="color:#666;font-size:14px">Both work once, for the next ${link.minutes} minutes. If you didn't ask to sign in, you can ignore this email.</p>`),
  });
}

export function sendWelcomeEmail(env, member, link) {
  return sendEmail(env, {
    to: member.email,
    subject: "You're approved: Northern Karate Princeton members space",
    text: `Hello ${member.name},\n\nYour access to the Northern Karate Princeton members space is approved.\n\nOpen this link to sign in:\n${link.url}\n\nThe link works once, for the next ${link.hours} hours. After that, enter your email on the sign-in page and we'll send you a new one.\n\nNorthern Karate Schools Princeton`,
    html: mailShell(`<p>Hello ${esc(member.name)},</p><p>Your access to the Northern Karate Princeton members space is approved.</p>${mailButton(link.url, "Open the members space")}<p style="color:#666;font-size:14px">The link works once, for the next ${link.hours} hours. After that, enter your email on the sign-in page and we'll send you a new one.</p>`),
  });
}

export function sendAdminRequestEmail(env, request, member) {
  const admins = adminEmails(env);
  if (!admins.length) { console.error("No ADMIN_EMAIL is set, so nobody was told about the request from", member.email); return false; }
  const url = `${new URL(request.url).origin}/kata/admin`;
  return sendEmail(env, {
    to: admins,
    replyTo: member.email,
    subject: `Members space access request: ${member.name}`,
    text: `${member.name} (${member.email}) asked for access to the members space.\n\nApprove or decline here:\n${url}\n\nThey can't see anything until you approve them. Replying to this email writes to them.`,
    html: mailShell(`<p><b>${esc(member.name)}</b> (${esc(member.email)}) asked for access to the members space.</p>${mailButton(url, "Review the request")}<p style="color:#666;font-size:14px">They can't see anything until you approve them. Replying to this email writes to them.</p>`),
  });
}
