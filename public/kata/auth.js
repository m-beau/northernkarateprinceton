// Student sign-in (Supabase): an emailed sign-in link, no passwords.
// The curriculum stays behind a sign-in screen until a student signs in (index.html hides it before
// the page draws). Signed-in students get their streak, runs and stamps saved to their account, so
// progress follows them to any device.
// A preview copy of the app can set window.NKS_PREVIEW = true to offer "look around without signing in".
//
// Load order: vendor/supabase.js, then this file, then app.js and games.js. This file must run before
// games.js, because games.js reads window.NKS_USER once, when it loads.
//
// Only the publishable key belongs here. It is safe in a web page: row level security on the
// kata_progress table lets each student read and write their own row and nothing else.
(function () {
  const SUPABASE_URL = "https://zzwwsylmewwetplactmt.supabase.co";
  const SUPABASE_KEY = "sb_publishable_k4TVASJ7RS86e1luCOQTHg_lKzoD_4p";
  const TOKEN_KEY = "sb-zzwwsylmewwetplactmt-auth-token"; // where supabase-js keeps the session
  const GUEST_KEY = "kata-progress-v1"; // progress kept before signing in (see games.js)
  const userKey = (id) => GUEST_KEY + ":" + id;
  const syncKey = (id) => "kata-sync:" + id; // "clean" once this device's copy is saved to the account

  // If the website itself already signed the student in (it set NKS_USER), leave sign-in to it.
  if (window.NKS_USER && window.NKS_USER.id && window.NKS_USER.source !== "supabase") { delete document.documentElement.dataset.auth; return; }
  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    // Sign-in can't load (offline, or blocked): say so on the sign-in screen.
    const off = () => { const m = document.querySelector("#authGate .auth-msg"); if (m) m.textContent = "Sign-in isn't available right now. Please check your connection and try again."; };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", off); else off();
    return;
  }

  const read = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const remove = (k) => { try { localStorage.removeItem(k); } catch (e) {} };
  const parse = (s) => { try { return JSON.parse(s || "null"); } catch (e) { return null; } };
  const nameOf = (u) => {
    const m = (u && u.user_metadata) || {};
    return m.full_name || m.name || (u && u.email ? u.email.split("@")[0] : "Student");
  };

  // ---------- Who is signed in, known before games.js runs ----------
  const stored = parse(read(TOKEN_KEY));
  const storedUser = stored && (stored.user || (stored.currentSession && stored.currentSession.user));
  const LOADED_ID = storedUser && storedUser.id ? storedUser.id : null;
  if (LOADED_ID) {
    window.NKS_USER = { id: LOADED_ID, name: nameOf(storedUser), email: storedUser.email || "", role: "student", source: "supabase" };
  }

  // ---------- Merging two copies of progress ----------
  // Used the first time a device's progress meets the account's copy. Nothing earned is lost.
  function merge(a, b) {
    a = a || {}; b = b || {};
    const out = Object.assign({}, b, a);
    const count = {};
    const add = (log, side) => (log || []).forEach((e) => {
      if (!e || !e.f || !e.d) return;
      const k = e.f + "|" + e.d; count[k] = count[k] || [0, 0]; count[k][side]++;
    });
    add(a.log, 0); add(b.log, 1);
    out.log = [];
    Object.keys(count).forEach((k) => { const [f, d] = k.split("|"); for (let i = 0; i < Math.max(...count[k]); i++) out.log.push({ f, d }); });
    out.log.sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0));
    out.runs = {};
    const ran = {}; out.log.forEach((e) => { ran[e.f] = (ran[e.f] || 0) + 1; });
    new Set([...Object.keys(a.runs || {}), ...Object.keys(b.runs || {}), ...Object.keys(ran)]).forEach((id) => {
      out.runs[id] = Math.max((a.runs || {})[id] || 0, (b.runs || {})[id] || 0, ran[id] || 0);
    });
    out.stamps = Object.assign({}, b.stamps, a.stamps);
    out.beltsDone = Object.assign({}, b.beltsDone, a.beltsDone);
    out.days = [...new Set([...(a.days || []), ...(b.days || [])])].sort();
    out.bonus = [...new Set([...(a.bonus || []), ...(b.bonus || [])])].sort();
    return out;
  }
  const hasProgress = (p) => !!p && ((p.log && p.log.length) || (p.days && p.days.length) || Object.keys(p.stamps || {}).length);

  // ---------- The Supabase client ----------
  let client;
  try {
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: TOKEN_KEY },
    });
  } catch (e) { return; }
  window.NKS_AUTH = { client, merge };

  // Back to this page, without any sign-in details left in the address.
  const here = () => location.href.split("#")[0].split("?")[0];
  const reloadOnce = () => {
    // Guards against a reload loop if the browser keeps refusing the session.
    const last = Number(sessionStorage.getItem("nks-auth-reload") || 0);
    if (Date.now() - last < 5000) return;
    try { sessionStorage.setItem("nks-auth-reload", String(Date.now())); } catch (e) {}
    location.replace(here());
  };

  // ---------- Saving to the account ----------
  let timer = null, pending = null, signedInId = null;
  async function push(id, data) {
    const { error } = await client.from("kata_progress").upsert({ user_id: id, data, updated_at: new Date().toISOString() });
    if (!error && pending === null) write(syncKey(id), "clean");
    return !error;
  }
  function queue(P) {
    if (!signedInId) return;
    write(syncKey(signedInId), "dirty");
    pending = P; clearTimeout(timer);
    timer = setTimeout(() => { const d = pending; pending = null; push(signedInId, d); }, 1200);
  }
  addEventListener("pagehide", () => { if (pending && signedInId) { const d = pending; pending = null; push(signedInId, d); } });

  // First load while signed in: bring this device and the account into step.
  async function syncDown(user) {
    signedInId = user.id;
    window.NKS_SYNC = queue;
    const prog = window.NKS_PROGRESS;
    const { data, error } = await client.from("kata_progress").select("data").eq("user_id", user.id).maybeSingle();
    if (error) { paintButton(); return; }
    const remote = data && data.data;
    const local = prog ? prog.get() : parse(read(userKey(user.id)));
    const clean = read(syncKey(user.id)) === "clean";
    let next;
    if (!remote) next = local;
    else if (clean || !hasProgress(local)) next = remote; // this device has nothing unsaved: the account wins
    else next = merge(local, remote);
    if (prog && next && JSON.stringify(next) !== JSON.stringify(local)) prog.replace(next);
    if (next && (!remote || JSON.stringify(next) !== JSON.stringify(remote))) await push(user.id, prog ? prog.get() : next);
    else write(syncKey(user.id), "clean");
  }

  // A student just signed in on this page: carry this browser's progress into their account.
  function adoptGuestProgress(id) {
    const guest = parse(read(GUEST_KEY));
    if (hasProgress(guest)) {
      const mine = parse(read(userKey(id)));
      write(userKey(id), JSON.stringify(mine ? merge(mine, guest) : guest));
      write(syncKey(id), "dirty");
      remove(GUEST_KEY); // so the next person on a shared device doesn't inherit it
    }
  }

  let current = LOADED_ID ? storedUser : null;
  client.auth.onAuthStateChange((event, session) => {
    const user = session && session.user;
    const id = user ? user.id : null;
    if (id && id !== LOADED_ID) { adoptGuestProgress(id); reloadOnce(); return; }
    if (!id && LOADED_ID && (event === "SIGNED_OUT" || event === "INITIAL_SESSION")) { reloadOnce(); return; }
    if (id && id === LOADED_ID) {
      current = user;
      if (window.NKS_USER) window.NKS_USER.name = nameOf(user);
      if (!signedInId) setTimeout(() => syncDown(user), 0);
      paintButton();
    }
  });

  // ---------- Sign in button and panel ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const personIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  let btn, dlg;

  function paintButton() {
    if (!btn) return;
    const label = current ? nameOf(current).split(" ")[0] : "Sign in";
    btn.innerHTML = `${personIcon}<span class="auth-label">${esc(label)}</span>`;
    btn.setAttribute("aria-label", current ? `Signed in as ${nameOf(current)}. Account` : "Sign in to save your progress");
    btn.classList.toggle("signed-in", !!current);
  }

  function panel() {
    if (current) {
      return `<h2 id="authTitle">Your account</h2>
        <p class="auth-who"><b>${esc(nameOf(current))}</b>${current.email ? `<br><span>${esc(current.email)}</span>` : ""}</p>
        <p class="auth-note">Your streak, practice runs and stamps are saved to your account.</p>
        <div class="auth-actions"><button type="button" class="auth-primary" data-auth="signout">Sign out</button></div>`;
    }
    return `<h2 id="authTitle">Sign in to save your progress</h2>
      <p class="auth-note">We'll email you a link, no password needed. Your streak, practice runs and stamps then follow you to any device.</p>
      <form class="auth-email" novalidate>
        <label for="authEmail">Email</label>
        <input id="authEmail" type="email" autocomplete="email" inputmode="email" required placeholder="you@example.com">
        <button type="submit" class="auth-primary">Email me a sign-in link</button>
      </form>
      <p class="auth-msg" role="status" aria-live="polite"></p>`;
  }

  function open() {
    dlg.querySelector(".auth-body").innerHTML = panel();
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
    const first = dlg.querySelector("#authEmail") || dlg.querySelector("[data-auth]");
    if (first) first.focus();
  }
  const close = () => { if (typeof dlg.close === "function") dlg.close(); else dlg.removeAttribute("open"); };
  const msgIn = (box) => (t, bad) => { const m = box && box.querySelector(".auth-msg"); if (m) { m.textContent = t; m.classList.toggle("bad", !!bad); } };

  async function emailLink(form, msg) {
    const email = form.querySelector("input[type=email]").value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg("Please enter your email address.", true); return; }
    const b = form.querySelector("button"); b.disabled = true; msg("Sending…");
    const { error } = await client.auth.signInWithOtp({ email, options: { emailRedirectTo: here(), shouldCreateUser: true } });
    b.disabled = false;
    if (error) msg(/rate|limit|seconds/i.test(error.message) ? "Too many emails just now. Please wait a minute and try again." : /signups? not allowed|not found|not authori[sz]ed/i.test(error.message) ? "That email isn't on the list yet. Please ask your instructor to add it." : "That didn't send. Please check the address and try again.", true);
    else msg(`Check your email at ${email} and tap the link to sign in.`);
  }
  async function signOut() {
    if (pending && signedInId) { const d = pending; pending = null; clearTimeout(timer); await push(signedInId, d); }
    await client.auth.signOut(); // onAuthStateChange reloads the page as a guest
    reloadOnce();
  }

  function mount() {
    const bar = document.querySelector(".masthead .top-actions");
    if (!bar || document.getElementById("authBtn")) return;
    btn = document.createElement("button");
    btn.type = "button"; btn.id = "authBtn"; btn.className = "auth-pill";
    bar.insertBefore(btn, document.getElementById("modeToggle"));
    dlg = document.createElement("dialog");
    dlg.id = "authDialog"; dlg.className = "auth-dialog"; dlg.setAttribute("aria-labelledby", "authTitle");
    dlg.innerHTML = `<div class="auth-card"><button type="button" class="auth-close" aria-label="Close">×</button><div class="auth-body"></div></div>`;
    document.body.append(dlg);
    paintButton();
    btn.addEventListener("click", open);
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg || e.target.closest(".auth-close")) return close();
      const a = e.target.closest("[data-auth]");
      if (a && a.dataset.auth === "signout") signOut();
    });
    dlg.addEventListener("submit", (e) => { e.preventDefault(); emailLink(e.target, msgIn(dlg)); });
    gate();
  }

  // ---------- The sign-in screen in front of the curriculum ----------
  function gate() {
    const g = document.getElementById("authGate");
    if (!g) return;
    const say = msgIn(g);
    const form = g.querySelector("form");
    if (form) form.addEventListener("submit", (e) => { e.preventDefault(); emailLink(form, say); });
    const h = location.hash || "";
    if (/error_code=otp_expired|error=access_denied/.test(h)) say("That sign-in link has expired or was already used. Enter your email for a new one.", true);
    else if (/access_token=|[?&]code=/.test(h + location.search)) say("Signing you in…");
    if (window.NKS_PREVIEW && !g.querySelector(".gate-preview")) {
      const p = document.createElement("button");
      p.type = "button"; p.className = "gate-preview"; p.textContent = "Look around without signing in (preview only)";
      p.addEventListener("click", () => {
        try { sessionStorage.setItem("nks-preview", "1"); location.reload(); }
        catch (e) { delete document.documentElement.dataset.auth; dispatchEvent(new Event("resize")); }
      });
      g.querySelector(".gate-card").append(p);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
