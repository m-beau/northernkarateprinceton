// The sign-in page and the frame of the administrator's page. The sign-in page is built here,
// not kept as a file in public/kata/, because everything in public/kata/ is only served to
// signed-in members.
import { esc } from "./core.js";

const STYLE = `
  :root { --red: #c41230; --red-dark: #9e0f27; --black: #1a1a1a; --gray: #666; --line: #d9d9d9; --paper: #fff; --wash: #f5f5f5; }
  * { box-sizing: border-box; }
  html, body { margin: 0; }
  body { font-family: 'Open Sans', 'Helvetica Neue', Arial, sans-serif; font-size: 16px; line-height: 1.5; color: var(--black); background: var(--black); min-height: 100vh; display: flex; flex-direction: column; }
  .top { display: flex; align-items: center; gap: 12px; padding: 14px 20px; color: #fff; text-decoration: none; }
  .top img { height: 44px; width: auto; }
  .top b { font-family: 'Bebas Neue', Impact, sans-serif; font-weight: 400; font-size: 20px; letter-spacing: .05em; text-transform: uppercase; line-height: 1.1; display: block; }
  .top span span { color: var(--red); font-size: 12px; letter-spacing: .15em; text-transform: uppercase; display: block; }
  main { flex: 1; display: grid; place-items: start center; padding: 24px 16px 48px; }
  .card { width: min(440px, 100%); background: var(--paper); border-radius: 10px; padding: 32px 28px 24px; }
  .card.wide { width: min(860px, 100%); }
  h1 { font-family: 'Bebas Neue', Impact, sans-serif; font-weight: 400; font-size: 40px; letter-spacing: .04em; line-height: 1; margin: 0 0 12px; text-transform: uppercase; }
  h2 { font-size: 17px; margin: 28px 0 8px; }
  p { margin: 0 0 16px; }
  .note { color: var(--gray); }
  label { display: block; font-weight: 600; font-size: 14px; margin: 14px 0 6px; }
  input[type=email], input[type=text] { width: 100%; min-height: 46px; padding: 10px 12px; font: inherit; border: 1px solid var(--line); border-radius: 6px; background: #fff; color: var(--black); }
  #code { font-size: 24px; letter-spacing: .3em; text-align: center; }
  button { font: inherit; cursor: pointer; }
  .primary { display: block; width: 100%; min-height: 48px; margin-top: 18px; border: 0; border-radius: 6px; background: var(--red); color: #fff; font-family: 'Bebas Neue', Impact, sans-serif; font-size: 20px; letter-spacing: .05em; text-transform: uppercase; }
  .primary:hover { background: var(--red-dark); }
  .primary:disabled { opacity: .6; cursor: default; }
  .plain { border: 0; background: none; padding: 0; color: var(--black); text-decoration: underline; margin-top: 16px; font-size: 14px; }
  input:focus-visible, button:focus-visible, a:focus-visible { outline: 3px solid var(--red); outline-offset: 2px; }
  #msg { min-height: 1.5em; margin: 14px 0 0; font-size: 14px; }
  #msg.bad { color: var(--red); font-weight: 600; }
  .back { margin: 22px 0 0; font-size: 14px; }
  .back a { color: var(--black); }
  .cf-turnstile { margin-top: 16px; }
  [hidden] { display: none !important; }
  /* Shared with the student database (public/kata/admin.css) */
  .who { flex: 1 1 240px; min-width: 0; }
  .who b { display: block; overflow-wrap: anywhere; }
  .who span { color: var(--gray); font-size: 14px; overflow-wrap: anywhere; }
  .when { color: var(--gray); font-size: 13px; flex: 0 0 auto; }
  .acts { display: flex; gap: 8px; flex: 0 0 auto; }
  .acts button { min-height: 38px; padding: 6px 14px; border-radius: 6px; border: 1px solid var(--black); background: #fff; color: var(--black); font-weight: 600; font-size: 14px; }
  .acts button.go { background: var(--red); border-color: var(--red); color: #fff; }
  .tag { font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; color: var(--gray); }
  .empty { color: var(--gray); font-size: 14px; padding: 8px 0; border-top: 1px solid var(--line); }
`;

function page(title, body, { wide = false, full = false, head = "" } = {}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <title>${esc(title)} | Northern Karate Princeton</title>
  <link rel="icon" href="/NKS-logo.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Open+Sans:wght@400;600;700&display=swap" rel="stylesheet">
  <style>${STYLE}</style>
  ${head}
</head>
<body>
  <a class="top" href="/"><img src="/NKS-logo.png" alt=""><span><b>Northern Karate</b><span>Princeton</span></span></a>
  <main><div class="card${wide ? " wide" : ""}${full ? " full" : ""}">${body}</div></main>
</body>
</html>`;
}

// ---------- /kata/signin ----------
const NOTICES = {
  expired: "That sign-in link has expired or was already used. Enter your email and we'll send a new one.",
  slow: "Too many tries just now. Please wait a few minutes and try again.",
};

export function signInPage({ siteKey = "", notice = "" } = {}) {
  const head = siteKey ? `<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>` : "";
  const body = `
    <h1>Members space</h1>
    <div id="stepEmail">
      <p class="note">For members of our dojo. Enter your email and we'll send you a sign-in link. No password needed.</p>
      <form id="emailForm" novalidate>
        <label for="email">Email</label>
        <input id="email" type="email" autocomplete="email" inputmode="email" required>
        <div id="nameRow" hidden>
          <label for="name">Your full name</label>
          <input id="name" type="text" autocomplete="name" maxlength="80">
        </div>
        ${siteKey ? `<div class="cf-turnstile" id="human" data-sitekey="${esc(siteKey)}"></div>` : ""}
        <button class="primary" type="submit">Continue</button>
      </form>
    </div>
    <div id="stepCode" hidden>
      <p>We sent a sign-in link to <b id="sentTo"></b>.</p>
      <p class="note">Open the link on this device, or type the 6-digit code from the email here.</p>
      <form id="codeForm" novalidate>
        <label for="code">Code</label>
        <input id="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6">
        <button class="primary" type="submit">Sign in</button>
      </form>
      <button class="plain" type="button" id="startOver">Use a different email</button>
    </div>
    <div id="stepPending" hidden>
      <p><b>Your request is with the instructor.</b></p>
      <p class="note">You'll get an email with a sign-in link as soon as you're approved. You can close this page.</p>
    </div>
    <p id="msg" role="status" aria-live="polite"${notice && NOTICES[notice] ? ` class="bad">${esc(NOTICES[notice])}` : ">"}</p>
    <p class="back"><a href="/">Back to Northern Karate Princeton</a></p>
    <script>
    (function () {
      const $ = (id) => document.getElementById(id);
      const msg = (t, bad) => { $("msg").textContent = t || ""; $("msg").classList.toggle("bad", !!bad); };
      const show = (step) => ["stepEmail", "stepCode", "stepPending"].forEach((s) => { $(s).hidden = s !== step; });
      // The spam check (Turnstile) puts its answer in a hidden field inside the form. An answer
      // can be used once, so a fresh one is requested after every try.
      const check = () => { const f = document.querySelector('#emailForm [name="cf-turnstile-response"]'); return f ? f.value : ""; };
      const freshCheck = () => { try { if (window.turnstile && $("human")) window.turnstile.reset("#human"); } catch (e) {} };
      let email = "";

      $("emailForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        email = $("email").value.trim();
        const asking = !$("nameRow").hidden;
        const name = $("name").value.trim();
        if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) return msg("Please enter your email address.", true);
        if (asking && !name) return msg("Please enter your name.", true);
        const btn = e.target.querySelector("button"); btn.disabled = true; msg("One moment…");
        let state = "error";
        try {
          const r = await fetch("/kata/api/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, name: asking ? name : "", turnstile: check() }) });
          state = (await r.json()).state;
        } catch (err) {}
        btn.disabled = false; freshCheck();
        if (state === "sent") { $("sentTo").textContent = email; show("stepCode"); msg(""); $("code").focus(); }
        else if (state === "need_name") { $("nameRow").hidden = false; btn.textContent = "Ask for access"; msg("We don't know this email yet. Add your name and we'll ask the instructor to approve you."); $("name").focus(); }
        else if (state === "pending") { show("stepPending"); msg(""); }
        else if (state === "not_approved") msg("This email isn't approved for the members space. Please speak to your instructor.", true);
        else if (state === "slow") msg("Too many tries just now. Please wait a few minutes and try again.", true);
        else if (state === "check") msg("Please complete the check above, then try again.", true);
        else if (state === "invalid") msg("Please check your email address.", true);
        else if (state === "mail_failed") msg("We couldn't send the email. Please try again in a few minutes.", true);
        else msg("Something went wrong. Please try again.", true);
      });

      // Changing the email starts again from the first question.
      $("email").addEventListener("input", () => { if (!$("nameRow").hidden) { $("nameRow").hidden = true; $("emailForm").querySelector("button").textContent = "Continue"; msg(""); } });

      $("codeForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const code = $("code").value.replace(/\\D/g, "");
        if (code.length !== 6) return msg("The code has 6 digits.", true);
        const btn = e.target.querySelector("button"); btn.disabled = true; msg("Signing you in…");
        let state = "error";
        try {
          const r = await fetch("/kata/api/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, code }) });
          state = (await r.json()).state;
        } catch (err) {}
        if (state === "ok") { location.replace("/kata/"); return; }
        btn.disabled = false;
        if (state === "wrong") msg("That code isn't right. Please check the email and try again.", true);
        else if (state === "expired") msg("That code has expired. Use a different email below to start again and get a new one.", true);
        else if (state === "slow") msg("Too many tries just now. Please wait a few minutes and try again.", true);
        else msg("Something went wrong. Please try again.", true);
      });

      $("startOver").addEventListener("click", () => { $("code").value = ""; show("stepEmail"); msg(""); $("email").focus(); });
    })();
    </script>`;
  return page("Members space sign-in", body, { head });
}

// The page an emailed link opens. Signing in takes a button press, because email scanners
// open links by themselves and would otherwise use the link up before the member does.
export function confirmPage(token) {
  return page("Members space sign-in", `
    <h1>Members space</h1>
    <p>You're almost in. Press the button to finish signing in on this device.</p>
    <form method="post" action="/kata/api/verify">
      <input type="hidden" name="token" value="${esc(token)}">
      <button class="primary" type="submit">Sign in</button>
    </form>
    <p class="back"><a href="/">Back to Northern Karate Princeton</a></p>`);
}

// ---------- /kata/admin ----------
// The student database. This is only the page's frame: what it shows and does is in
// public/kata/admin.js and admin.css, and every number comes from /kata/api/members.
export function adminPage() {
  return page("Student database", `
    <h1>Student database</h1>
    <p class="note">Everyone with access to the members space, their belt and the kata they have logged. Only you can set a belt. Students log their own kata, and you can correct the counts.</p>
    <p id="msg" role="status" aria-live="polite"></p>
    <section class="pending-box">
      <h2 id="hPending">Waiting for approval</h2>
      <div id="pending"></div>
    </section>
    <div class="tools">
      <h2 id="hStudents">Students</h2>
      <div class="seg" role="group" aria-label="View">
        <button type="button" id="viewTable" aria-pressed="true">Table</button>
        <button type="button" id="viewRaw" aria-pressed="false">Raw tables</button>
      </div>
    </div>
    <div id="tableView">
      <div class="filters">
        <input id="search" type="search" placeholder="Search by name or email" aria-label="Search students">
        <label class="check"><input type="checkbox" id="showOut"> <span id="outCount">Show declined and revoked</span></label>
      </div>
      <div class="scroll" id="table"></div>
    </div>
    <div id="raw" hidden></div>
    <p class="back"><a href="/kata/">Back to the members space</a></p>
    <script src="/kata/forms.js"></script>
    <script src="/kata/admin.js"></script>`, { full: true, head: `<link rel="stylesheet" href="/kata/admin.css">` });
}

export function messagePage(title, text) {
  return page(title, `<h1>${esc(title)}</h1><p>${esc(text)}</p><p class="back"><a href="/kata/">Open the members space</a></p>`);
}
