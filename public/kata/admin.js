// The administrator's student database (/kata/admin).
//
// Everything here goes through /kata/api/members, which answers administrators only, so this
// file holds no data of its own: a member who opened it would see the code and nothing else.
//
// Two views of the same database:
//   Table       one row per student, with the fields an instructor changes (name, belt, kata counts)
//   Raw tables  the rows as they are stored (members, kata_runs)
// Every change is one small request. The page then reads the database again, so what is on
// screen is always what is stored.
(function () {
  const $ = (id) => document.getElementById(id);
  const API = "/kata/api/members";
  const BOARD = 5; // runs of one kata that break a board

  // el("td", { class: "num", text: "3" }, child, child)
  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
      else if (k in n && k !== "list") n[k] = v;
      else n.setAttribute(k, v === true ? "" : v);
    });
    kids.flat(Infinity).forEach((c) => { if (c != null && c !== false) n.append(c); });
    return n;
  }
  const pad = (n) => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const fmtStamp = (s) => (s ? new Date(s * 1000).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "");
  const fmtDay = (s) => { if (!s) return ""; const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }); };
  const msg = (t, bad) => { $("msg").textContent = t || ""; $("msg").classList.toggle("bad", !!bad); };

  const state = {
    members: [], belts: [], forms: [], raw: null,
    view: "table", showOut: false, q: "", sort: "name", desc: false,
    open: new Set(), rawMember: "",
  };
  const beltIndex = (key) => state.belts.findIndex((b) => b.key === key);
  const beltLabel = (key) => (state.belts.find((b) => b.key === key) || {}).label || "";
  const formName = (id) => (state.forms.find((f) => f.id === id) || {}).name || id;
  const formOrder = (id) => { const i = state.forms.findIndex((f) => f.id === id); return i < 0 ? 1e6 : i; };

  // ---------- Talking to the database ----------
  async function get(query) {
    try {
      const r = await fetch(API + query, { cache: "no-store" });
      if (r.status === 401) { location.href = "/kata/signin"; return null; }
      return r.ok ? await r.json() : null;
    } catch (e) { return null; }
  }
  async function post(body) {
    try {
      const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (r.status === 401) { location.href = "/kata/signin"; return null; }
      return await r.json();
    } catch (e) { return null; }
  }
  async function load() {
    const [list, raw] = await Promise.all([get("?today=" + today()), state.view === "raw" ? get("?raw=1") : null]);
    if (!list) return msg("The database didn't load. Please refresh the page.", true);
    state.members = list.members; state.belts = list.belts;
    if (raw) state.raw = raw;
    render();
  }
  // One change: send it, say what happened, read the database again. `focus` names the control
  // to put the keyboard back on once the page has been redrawn.
  let saving = false;
  async function change(body, done, focus) {
    if (saving) return;
    saving = true; document.body.classList.add("saving");
    const out = await post(body);
    saving = false; document.body.classList.remove("saving");
    if (out && out.ok) msg(typeof done === "function" ? done(out) : done);
    else msg(out && out.error === "nothing" ? "There was nothing to take away." : "That didn't save. Nothing was changed. Please try again.", true);
    await load();
    if (focus) { const n = document.querySelector(`[data-k="${focus}"]`); if (n) n.focus(); }
  }

  // ---------- Small parts ----------
  // A button that asks once more before it acts: the first press arms it, the second does it.
  function sureButton(label, sure, cls, act) {
    let armed = false, timer = null;
    const b = el("button", { type: "button", class: cls || "", text: label });
    b.addEventListener("click", () => {
      if (!armed) {
        armed = true; b.textContent = sure; b.classList.add("armed");
        timer = setTimeout(() => { armed = false; b.textContent = label; b.classList.remove("armed"); }, 5000);
        return;
      }
      clearTimeout(timer); b.disabled = true; act();
    });
    return b;
  }
  // − n + for a whole number. Each press changes the stored number by exactly one.
  function stepper(n, key, label, step) {
    return el("span", { class: "step" },
      el("button", { type: "button", class: "step-b", text: "−", disabled: n <= 0, "aria-label": `One fewer: ${label}`, "data-k": key + ":-", onclick: () => step(-1, key + ":-") }),
      el("b", { class: "step-n", text: String(n) }),
      el("button", { type: "button", class: "step-b", text: "+", "aria-label": `One more: ${label}`, "data-k": key + ":+", onclick: () => step(1, key + ":+") }));
  }
  function nameInput(m, key) {
    const input = el("input", { type: "text", class: "cell-input", value: m.name, maxLength: 80, "aria-label": `Name of ${m.email}`, "data-k": key });
    const save = () => {
      const v = input.value.trim().replace(/\s+/g, " ");
      if (!v || v === m.name) { input.value = m.name; return; }
      change({ id: m.id, action: "update", name: v }, `Name saved: ${v}.`);
    };
    input.addEventListener("change", save);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") input.blur(); if (e.key === "Escape") { input.value = m.name; input.blur(); } });
    return input;
  }
  function beltSelect(m, key) {
    const sel = el("select", { class: "cell-select", "aria-label": `Belt of ${m.name}`, "data-k": key },
      el("option", { value: "", text: "Not set" }),
      state.belts.map((b) => el("option", { value: b.key, text: b.label })));
    sel.value = m.belt || "";
    sel.addEventListener("change", () => change({ id: m.id, action: "update", belt: sel.value }, sel.value ? `${m.name} is now ${beltLabel(sel.value)}.` : `${m.name} has no belt recorded.`, key));
    return sel;
  }
  // Status, for putting right a wrong Approve, Decline or Revoke. An administrator's own access
  // is set in ADMIN_EMAIL, so theirs is shown but can't be changed here.
  const STATUS_DONE = {
    pending: (m) => `${m.name} is back to waiting for approval and is signed out.`,
    approved: (m) => (r) => r.emailed ? `${m.name} is approved and has been emailed a sign-in link.` : `${m.name} is approved, but the email didn't send. Ask them to enter their email on the sign-in page.`,
    declined: (m) => `${m.name} is now declined and is signed out.`,
    revoked: (m) => `${m.name} is now revoked and is signed out.`,
  };
  function statusSelect(m, key) {
    if (m.admin) return el("span", { class: "mono", text: m.status, title: "An administrator's access is set in ADMIN_EMAIL" });
    const sel = el("select", { class: "cell-select", "aria-label": `Status of ${m.name}`, "data-k": key },
      Object.keys(STATUS_DONE).map((s) => el("option", { value: s, text: s })));
    sel.value = m.status;
    sel.addEventListener("change", () => change({ id: m.id, action: "status", status: sel.value }, STATUS_DONE[sel.value](m), key));
    return sel;
  }
  // A list of every kata, grouped by belt, for adding a run.
  function formSelect(skip) {
    const sel = el("select", { class: "cell-select" }, el("option", { value: "", text: "Choose a kata" }));
    const groups = new Map();
    state.forms.forEach((f) => { if (skip && skip.has(f.id)) return; if (!groups.has(f.rank)) groups.set(f.rank, []); groups.get(f.rank).push(f); });
    groups.forEach((list, rank) => sel.append(el("optgroup", { label: beltLabel(rank) || rank }, list.map((f) => el("option", { value: f.id, text: f.name })))));
    return sel;
  }

  // ---------- Waiting for approval ----------
  function renderPending() {
    const box = $("pending"); box.textContent = "";
    const list = state.members.filter((m) => m.status === "pending");
    $("hPending").textContent = `Waiting for approval (${list.length})`;
    box.classList.toggle("has", list.length > 0);
    if (!list.length) return box.append(el("p", { class: "empty", text: "Nobody is waiting." }));
    list.forEach((m) => box.append(el("div", { class: "pend" },
      el("div", { class: "who" }, el("b", { text: m.name }), el("span", { text: m.email })),
      el("div", { class: "when", text: "Asked " + fmtStamp(m.requested_at) }),
      el("div", { class: "acts" },
        el("button", { type: "button", class: "go", text: "Approve", onclick: () => change({ id: m.id, action: "approve" }, (r) => r.emailed ? `${m.name} is approved and has been emailed a sign-in link.` : `${m.name} is approved, but the email didn't send. Ask them to enter their email on the sign-in page.`) }),
        sureButton("Decline", "Decline for sure?", "", () => change({ id: m.id, action: "decline" }, `${m.name} was declined.`))))));
  }

  // ---------- The table ----------
  const COLS = [
    ["name", "Name", (m) => m.name.toLowerCase()],
    ["email", "Email", (m) => m.email],
    ["belt", "Belt", (m) => beltIndex(m.belt)],
    ["total", "Kata", (m) => m.total, "num", "Every kata run logged, all-time"],
    ["boards", "Boards", (m) => m.boards, "num", "Boards broken: one for every 5 runs of the same kata"],
    ["streak", "Streak", (m) => m.streak, "num", "Days in a row with practice, up to today"],
    ["practice_days", "Days", (m) => m.practice_days, "num", "Days with at least one kata logged, all-time"],
    ["last_day", "Last practice", (m) => m.last_day],
    ["decided_at", "Approved", (m) => m.decided_at || 0],
    ["last_seen_at", "Last here", (m) => m.last_seen_at || 0],
  ];
  function sorted(list) {
    const col = COLS.find((c) => c[0] === state.sort) || COLS[0];
    const out = list.slice().sort((a, b) => { const x = col[2](a), y = col[2](b); return x < y ? -1 : x > y ? 1 : a.name.localeCompare(b.name); });
    return state.desc ? out.reverse() : out;
  }
  const matches = (m) => !state.q || (m.name + " " + m.email).toLowerCase().includes(state.q);

  function kataPanel(m) {
    const ids = Object.keys(m.katas).sort((a, b) => formOrder(a) - formOrder(b));
    const add = formSelect(new Set(ids));
    const addBtn = el("button", { type: "button", class: "small", text: "Add one run", onclick: () => { if (add.value) change({ id: m.id, action: "kata", form: add.value, delta: 1, day: today() }, `One run of ${formName(add.value)} added for ${m.name}.`); else add.focus(); } });
    return el("div", { class: "katas" },
      el("p", { class: "katas-h" }, el("b", { text: `${m.name}: runs logged per kata` }), el("span", { text: ` Every ${BOARD} runs of a kata break a board. + adds a run today; − takes the latest one away.` })),
      ids.length
        ? el("ul", { class: "kata-list" }, ids.map((id) => el("li", {},
          el("span", { class: "kata-name", text: formName(id) }),
          stepper(m.katas[id], `k:${m.id}:${id}`, `${formName(id)} for ${m.name}`, (d, k) => change({ id: m.id, action: "kata", form: id, delta: d, day: today() }, `${formName(id)} for ${m.name}: one run ${d > 0 ? "added" : "taken away"}.`, k)),
          el("span", { class: "kata-boards", text: `${Math.floor(m.katas[id] / BOARD)} ${Math.floor(m.katas[id] / BOARD) === 1 ? "board" : "boards"}` }))))
        : el("p", { class: "empty", text: "No runs logged yet." }),
      el("div", { class: "kata-add" }, el("label", {}, el("span", { text: "Another kata " }), add), addBtn));
  }

  function memberRow(m) {
    const out = m.status !== "approved";
    const open = state.open.has(m.id);
    const acts = el("td", { class: "acts-cell" });
    if (out) {
      acts.append(
        el("button", { type: "button", class: "small go", text: "Approve", onclick: () => change({ id: m.id, action: "approve" }, (r) => r.emailed ? `${m.name} is approved and has been emailed a sign-in link.` : `${m.name} is approved, but the email didn't send.`) }),
        sureButton("Remove", "Delete for good?", "small", () => change({ id: m.id, action: "remove" }, `${m.name} was removed, with their logged practice.`)));
    } else {
      acts.append(el("button", { type: "button", class: "small", text: open ? "Hide kata" : "Kata", "aria-expanded": String(open), "data-k": `open:${m.id}`, onclick: () => { if (open) state.open.delete(m.id); else state.open.add(m.id); render(); const n = document.querySelector(`[data-k="open:${m.id}"]`); if (n) n.focus(); } }));
      acts.append(m.admin ? el("span", { class: "tag", text: "Administrator" }) : sureButton("Revoke", "Revoke for sure?", "small", () => change({ id: m.id, action: "revoke" }, `${m.name} was revoked and is signed out.`)));
    }
    const tr = el("tr", { class: out ? "out" : "" },
      el("td", { class: "name-cell" }, nameInput(m, `name:${m.id}`), out ? el("span", { class: "tag", text: m.status }) : null),
      el("td", { class: "email-cell", text: m.email }),
      el("td", {}, beltSelect(m, `belt:${m.id}`)),
      el("td", { class: "num", text: String(m.total) }),
      el("td", { class: "num", text: String(m.boards) }),
      el("td", { class: "num", text: String(m.streak) }),
      el("td", { class: "num", text: String(m.practice_days) }),
      el("td", { class: "date", text: fmtDay(m.last_day) || "Never" }),
      el("td", { class: "date", text: fmtStamp(m.decided_at) }),
      el("td", { class: "date", text: fmtStamp(m.last_seen_at) || "Not yet" }),
      acts);
    return open && !out ? [tr, el("tr", { class: "detail" }, el("td", { colSpan: COLS.length + 1 }, kataPanel(m)))] : [tr];
  }

  function renderTable() {
    const approved = sorted(state.members.filter((m) => m.status === "approved" && matches(m)));
    const outAll = state.members.filter((m) => m.status === "declined" || m.status === "revoked");
    const out = state.showOut ? sorted(outAll.filter(matches)) : [];
    $("hStudents").textContent = `Students (${state.members.filter((m) => m.status === "approved").length})`;
    $("outCount").textContent = `Show declined and revoked (${outAll.length})`;
    const head = el("tr", {}, COLS.map(([key, label, , cls, tip]) => {
      const on = state.sort === key;
      return el("th", { scope: "col", class: cls || "", title: tip || null, "aria-sort": on ? (state.desc ? "descending" : "ascending") : null },
        el("button", { type: "button", class: "sort" + (on ? " on" : ""), text: label + (on ? (state.desc ? " ↓" : " ↑") : ""), "data-k": `sort:${key}`, onclick: () => { if (on) state.desc = !state.desc; else { state.sort = key; state.desc = false; } render(); const n = document.querySelector(`[data-k="sort:${key}"]`); if (n) n.focus(); } }));
    }), el("th", { scope: "col" }, el("span", { class: "sr-only", text: "Actions" })));
    const body = el("tbody", {}, approved.map(memberRow), out.map(memberRow));
    if (!approved.length && !out.length) body.append(el("tr", {}, el("td", { colSpan: COLS.length + 1, class: "empty", text: state.q ? "Nobody matches that search." : "No approved students yet." })));
    const box = $("table"); box.textContent = "";
    box.append(el("table", { class: "db" }, el("thead", {}, head), body));
    fit();
  }
  // Tells the styles how wide the visible part of the table is (see .katas in admin.css).
  const fit = () => $("table").style.setProperty("--boxw", $("table").clientWidth + "px");
  addEventListener("resize", fit);

  // ---------- Raw tables ----------
  function renderRaw() {
    const box = $("raw"); box.textContent = "";
    if (!state.raw) return box.append(el("p", { class: "empty", text: "Loading the tables…" }));
    const { members, kata_runs: runs } = state.raw.tables;
    const byId = new Map(state.members.map((m) => [m.id, m]));
    const stamp = (s) => (s == null ? el("td", { class: "raw-null", text: "NULL" }) : el("td", { class: "mono", text: String(s), title: fmtStamp(s) }));

    box.append(el("h3", { text: `members (${members.length} rows)` }),
      el("p", { class: "note small-note", text: "Name, status and belt can be changed here. Setting someone to approved emails them a sign-in link; any other status signs them out. Dates are stored as seconds since 1970; hover over one to read it." }),
      el("div", { class: "scroll" }, el("table", { class: "db raw" },
        el("thead", {}, el("tr", {}, ["id", "email", "name", "status", "belt", "requested_at", "decided_at", "last_seen_at"].map((c) => el("th", { scope: "col", text: c })))),
        el("tbody", {}, members.map((r) => { const m = byId.get(r.id) || r; return el("tr", {},
          el("td", { class: "mono", text: String(r.id) }), el("td", { class: "email-cell", text: r.email }),
          el("td", {}, nameInput(m, `rname:${r.id}`)), el("td", {}, statusSelect(m, `rstatus:${r.id}`)),
          el("td", {}, beltSelect(m, `rbelt:${r.id}`)), stamp(r.requested_at), stamp(r.decided_at), stamp(r.last_seen_at)); })))));

    // kata_runs: one row per student, kata and day.
    const filter = el("select", { class: "cell-select", "aria-label": "Show the rows of" }, el("option", { value: "", text: "All students" }),
      members.map((r) => el("option", { value: String(r.id), text: `${r.id} · ${r.name}` })));
    filter.value = state.rawMember;
    filter.addEventListener("change", () => { state.rawMember = filter.value; render(); });
    const shown = runs.filter((r) => !state.rawMember || String(r.member_id) === state.rawMember);

    const who = el("select", { class: "cell-select", "aria-label": "Student" }, members.filter((r) => r.status === "approved").map((r) => el("option", { value: String(r.id), text: `${r.id} · ${r.name}` })));
    if (state.rawMember && [...who.options].some((o) => o.value === state.rawMember)) who.value = state.rawMember;
    const what = formSelect();
    const when = el("input", { type: "date", class: "cell-input date-input", value: today(), max: today(), "aria-label": "Day" });
    const addRow = el("div", { class: "kata-add" }, el("span", { text: "Add a run: " }), who, what, when,
      el("button", { type: "button", class: "small", text: "Add one run", onclick: () => {
        if (!who.value || !what.value || !when.value) return msg("Choose a student, a kata and a day first.", true);
        change({ id: Number(who.value), action: "run", form: what.value, day: when.value, delta: 1 }, `One run of ${formName(what.value)} added on ${fmtDay(when.value)}.`);
      } }));

    box.append(el("h3", { text: `kata_runs (${shown.length} rows${runs.length >= state.raw.limit ? `, the latest ${state.raw.limit} only` : ""})` }),
      el("p", { class: "note small-note", text: "One row for each student, kata and day. A day with at least one row counts toward the streak, so adding a run on a missed day mends a streak. A count that reaches 0 deletes its row." }),
      el("div", { class: "raw-tools" }, el("label", {}, el("span", { text: "Rows of " }), filter)), addRow,
      el("div", { class: "scroll" }, el("table", { class: "db raw" },
        el("thead", {}, el("tr", {}, ["member_id", "(student)", "form_id", "(kata)", "day", "count"].map((c) => el("th", { scope: "col", text: c })))),
        el("tbody", {}, shown.length ? shown.map((r) => el("tr", {},
          el("td", { class: "mono", text: String(r.member_id) }), el("td", { class: "derived", text: (byId.get(r.member_id) || {}).name || "" }),
          el("td", { class: "mono", text: r.form_id }), el("td", { class: "derived", text: formName(r.form_id) }),
          el("td", { class: "mono", text: r.day }),
          el("td", {}, stepper(r.count, `r:${r.member_id}:${r.form_id}:${r.day}`, `${formName(r.form_id)} on ${r.day}`, (d, k) => change({ id: r.member_id, action: "run", form: r.form_id, day: r.day, delta: d }, `${formName(r.form_id)} on ${fmtDay(r.day)}: one run ${d > 0 ? "added" : "taken away"}.`, k)))))
          : el("tr", {}, el("td", { colSpan: 6, class: "empty", text: "No runs logged." }))))));
  }

  // Kata are listed in belt order, as in the app. Done once both the belts and the kata have loaded.
  let ordered = false;
  function orderForms() {
    if (ordered || !state.forms.length || !state.belts.length) return;
    const at = (f) => { const i = beltIndex(f.rank); return i < 0 ? 99 : i; };
    state.forms = state.forms.map((f, i) => [f, i]).sort((a, b) => at(a[0]) - at(b[0]) || a[1] - b[1]).map((x) => x[0]);
    ordered = true;
  }

  function render() {
    orderForms();
    renderPending();
    const raw = state.view === "raw";
    $("viewTable").setAttribute("aria-pressed", String(!raw)); $("viewRaw").setAttribute("aria-pressed", String(raw));
    $("tableView").hidden = raw; $("raw").hidden = !raw;
    if (raw) renderRaw(); else renderTable();
  }

  // ---------- Controls ----------
  $("viewTable").addEventListener("click", () => { state.view = "table"; render(); });
  $("viewRaw").addEventListener("click", () => { state.view = "raw"; render(); load(); });
  $("showOut").addEventListener("change", (e) => { state.showOut = e.target.checked; render(); });
  $("search").addEventListener("input", (e) => { state.q = e.target.value.trim().toLowerCase(); renderTable(); });

  // Kata names come from the curriculum itself, placed under their belts the same way as in the app.
  fetch("/kata/data/curriculum.json").then((r) => r.json()).then((d) => {
    if (window.KATA_PREP) window.KATA_PREP(d);
    state.forms = d.forms || [];
    if (state.members.length) render();
  }).catch(() => {});
  load();
})();
