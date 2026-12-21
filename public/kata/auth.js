// The signed-in member's button (their name, top right) and the panel it opens: belt, streak,
// kata practised per day and all-time counts.
//
// Nobody reaches this page without signing in: the website checks that before it serves anything
// under /kata/ (functions/kata/_middleware.js). Signing in itself happens at /kata/signin.
//
// Load order in index.html: api/session (sets window.NKS_USER), then this file, then app.js and
// games.js. games.js reads the member's practice from the database and shares it as
// window.NKS_PRACTICE; this file only shows it.
(function () {
  const USER = window.NKS_USER && window.NKS_USER.id ? window.NKS_USER : null;
  const toSignIn = () => location.replace("/kata/signin");
  if (!USER) { toSignIn(); return; } // the session script didn't load: the sign-in has ended

  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const personIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parseDay = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  let dlg;

  // ---------- What the panel shows ----------
  function panel() {
    const PR = window.NKS_PRACTICE;
    const S = PR ? PR.get() : { belt: "", totals: {}, days: {}, recent: {} };
    const NEED = PR ? PR.NEED : 5;
    const forms = PR ? PR.forms() : [], levels = PR ? PR.levels() : [];
    const nameOf = (id) => (forms.find((f) => f.id === id) || {}).name || id;
    const streak = PR ? PR.streak() : { n: 0, todayDone: false };
    const total = Object.values(S.totals).reduce((a, n) => a + n, 0);
    const boards = Object.values(S.totals).reduce((a, n) => a + Math.floor(n / NEED), 0);
    const dayCount = Object.keys(S.days).length;

    // Belt: set by the instructor, never by the counts below.
    const L = levels.find((x) => x.key === S.belt);
    const chip = L ? `<span class="mp-chip${L.key === "White" ? " white" : ""}" style="background:${esc(L.belt || "#141414")}"></span>` : "";
    const belt = L
      ? `<p class="mp-belt">${chip}<span><b>${esc(L.short)}</b><small>Your belt, set by your instructor</small></span></p>`
      : `<p class="mp-belt none"><span><b>No belt recorded yet</b><small>Your instructor sets your belt. Practice runs don't change it.</small></span></p>`;

    // The last 14 days, oldest first, today last.
    const today = new Date(); today.setHours(12, 0, 0, 0);
    const strip = [];
    for (let i = 13; i >= 0; i--) { const d = new Date(today); d.setDate(d.getDate() - i); strip.push({ d, n: S.days[ymd(d)] || 0 }); }
    const max = Math.max(1, ...strip.map((x) => x.n));
    const bars = strip.map(({ d, n }, i) => {
      const label = `${d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}: ${n ? plural(n, "kata", "kata") : "no practice"}`;
      return `<li class="${n ? "on" : ""}${i === 13 ? " today" : ""}" title="${esc(label)}"><span class="mp-n" aria-hidden="true">${n || ""}</span><span class="mp-bar" aria-hidden="true"><i style="height:${n ? Math.max(14, Math.round((n / max) * 100)) : 0}%"></i></span><span class="mp-d" aria-hidden="true">${d.toLocaleDateString(undefined, { weekday: "narrow" })}</span><span class="sr-only">${esc(label)}</span></li>`;
    }).join("");

    // Day by day, newest first: which kata and how many times.
    const days = Object.keys(S.recent).sort().reverse().slice(0, 12);
    const byDay = days.map((day) => {
      const list = Object.entries(S.recent[day]).sort((a, b) => b[1] - a[1]);
      const n = list.reduce((a, [, c]) => a + c, 0);
      return `<li><p class="mp-day"><b>${esc(parseDay(day).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }))}</b><span>${plural(n, "kata", "kata")}</span></p>
        <p class="mp-list">${list.map(([id, c]) => `${esc(nameOf(id))}${c > 1 ? ` <i>×${c}</i>` : ""}`).join(" · ")}</p></li>`;
    }).join("");

    // All-time, most practised first.
    const allTime = Object.entries(S.totals).sort((a, b) => b[1] - a[1]).map(([id, n]) => {
      const b = Math.floor(n / NEED);
      return `<tr><th scope="row">${esc(nameOf(id))}</th><td>${n}</td><td>${b || ""}</td></tr>`;
    }).join("");

    return `<h2 id="authTitle">${esc(USER.name)}</h2>
      <p class="mp-email">${esc(USER.email)}</p>
      ${belt}
      <ul class="mp-stats">
        <li><b>${streak.n}</b><span>day streak</span></li>
        <li><b>${total}</b><span>kata all-time</span></li>
        <li><b>${boards}</b><span>${boards === 1 ? "board" : "boards"} broken</span></li>
        <li><b>${dayCount}</b><span>${dayCount === 1 ? "day" : "days"} practised</span></li>
      </ul>
      <p class="mp-hint">${!total ? "Log a practice run on any kata to start your streak." : streak.todayDone ? "You've practised today." : streak.n ? "Practise today to keep your streak going." : "Practise today to start a new streak."}</p>
      <h3>Last 14 days</h3>
      <ol class="mp-strip">${bars}</ol>
      ${byDay ? `<h3>Kata per day</h3><ul class="mp-days">${byDay}</ul>` : ""}
      ${allTime ? `<h3>All-time</h3><table class="mp-table"><thead><tr><th scope="col">Kata</th><th scope="col">Runs</th><th scope="col">Boards</th></tr></thead><tbody>${allTime}</tbody></table>` : ""}
      <div class="auth-actions">
        ${USER.admin ? '<a class="auth-secondary" href="/kata/admin">Student database</a>' : ""}
        <button type="button" class="auth-primary" data-auth="signout">Sign out</button>
      </div>`;
  }

  const isOpen = () => dlg && dlg.hasAttribute("open");
  const draw = () => { const body = dlg.querySelector(".auth-body"), y = body.scrollTop; body.innerHTML = panel(); body.scrollTop = y; };
  function open() {
    draw();
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    dlg.querySelector(".auth-body").scrollTop = 0;
  }
  const close = () => { if (typeof dlg.close === "function") dlg.close(); else dlg.removeAttribute("open"); };

  async function signOut() {
    try { await fetch("api/signout", { method: "POST" }); } catch (e) {}
    toSignIn();
  }

  function mount() {
    const bar = document.querySelector(".masthead .top-actions");
    if (!bar || document.getElementById("authBtn")) return;
    const btn = document.createElement("button");
    btn.type = "button"; btn.id = "authBtn"; btn.className = "auth-pill signed-in";
    btn.innerHTML = `${personIcon}<span class="auth-label">${esc(USER.name.split(" ")[0])}</span>`;
    btn.setAttribute("aria-label", `${USER.name}: your belt, streak and practice`);
    btn.setAttribute("aria-haspopup", "dialog");
    bar.insertBefore(btn, document.getElementById("modeToggle"));
    dlg = document.createElement("dialog");
    dlg.id = "authDialog"; dlg.className = "auth-dialog"; dlg.setAttribute("aria-labelledby", "authTitle");
    dlg.innerHTML = `<div class="auth-card"><button type="button" class="auth-close" aria-label="Close">×</button><div class="auth-body"></div></div>`;
    document.body.append(dlg);
    btn.addEventListener("click", open);
    // The streak tile opens the same panel.
    const tile = document.getElementById("streakTile");
    if (tile) { tile.tabIndex = 0; tile.classList.add("clickable"); tile.addEventListener("click", open); tile.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }); }
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg || e.target.closest(".auth-close")) return close();
      const a = e.target.closest("[data-auth]");
      if (a && a.dataset.auth === "signout") signOut();
    });
    // games.js says when the practice it holds has changed.
    document.addEventListener("nks:practice", () => { if (isOpen()) draw(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
