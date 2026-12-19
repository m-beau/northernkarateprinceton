// Practice streaks, kata stamps (hanko) and the board-break moment.
// Prototype: progress is kept in this browser (localStorage). In the full app it would be saved per
// student behind the website's sign-in, and "Instructor view" would come from the instructor's account.
(function () {
  const NEED = 5; // practice runs that earn a kata's stamp
  // Sign-in hook: when the app sits behind the website's login, the host page can set
  // window.NKS_USER = { id, name, role } before the scripts load. Progress is then kept per student.
  const USER = window.NKS_USER && window.NKS_USER.id ? window.NKS_USER : null;
  const KEY = "kata-progress-v1" + (USER ? ":" + USER.id : "");
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  // ---------- Saved progress ----------
  const blank = () => ({ runs: {}, log: [], stamps: {}, days: [], bonus: [], mode: "daily", beltsDone: {}, instructor: false });
  let P = blank();
  let pendingUndo = null; // form id waiting on "Remove it / Keep it"
  try { P = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  // The daily/weekly switch and Instructor view are gone for now: the streak counts by day, and sign-off and bonus days wait for instructor accounts.
  P.mode = "daily"; P.instructor = false;
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {}
    // auth.js sets this when a student is signed in, to copy progress to their account.
    if (typeof window.NKS_SYNC === "function") { try { window.NKS_SYNC(P); } catch (e) {} }
  };
  // auth.js uses this to read progress and to load the merged copy from the student's account.
  window.NKS_PROGRESS = {
    key: KEY,
    get: () => JSON.parse(JSON.stringify(P)),
    replace(obj) {
      P = Object.assign(blank(), obj || {}); P.mode = "daily"; P.instructor = false;
      try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {}
      if (typeof window.gamesPaint === "function") window.gamesPaint();
    },
  };

  // ---------- Dates and streaks ----------
  const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const monday = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const parse = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const covered = () => new Set([...P.days, ...P.bonus]);
  const coveredWeeks = () => new Set([...covered()].map((s) => ymd(monday(parse(s)))));

  function streak() {
    const now = new Date(); now.setHours(12, 0, 0, 0);
    if (P.mode === "weekly") {
      const W = coveredWeeks(); let w = monday(now); const thisWeek = W.has(ymd(w));
      if (!thisWeek) w = addDays(w, -7);
      let n = 0; while (W.has(ymd(w))) { n++; w = addDays(w, -7); }
      return { n, todayDone: thisWeek, unit: "week" };
    }
    const C = covered(); let d = now; const todayDone = C.has(ymd(d));
    if (!todayDone) d = addDays(d, -1);
    let n = 0; while (C.has(ymd(d))) { n++; d = addDays(d, -1); }
    return { n, todayDone, unit: "day" };
  }
  // An instructor's bonus day fills the most recent missed day (or week) before today, so a gap stops breaking the streak.
  function awardBonus() {
    const now = new Date(); now.setHours(12, 0, 0, 0);
    if (P.mode === "weekly") {
      const W = coveredWeeks(); let w = addDays(monday(now), -7);
      while (W.has(ymd(w))) w = addDays(w, -7);
      P.bonus.push(ymd(w));
    } else {
      const C = covered(); let d = addDays(now, -1);
      while (C.has(ymd(d))) d = addDays(d, -1);
      P.bonus.push(ymd(d));
    }
    save(); paintBar(true);
  }

  // ---------- The streak: a flame tile at the top of the page, counted by day ----------
  const flame = `<svg class="flame" viewBox="0 0 24 32" aria-hidden="true"><defs><radialGradient id="flG" cx=".5" cy=".75" r=".7"><stop offset="0" stop-color="#ffe27a"/><stop offset=".45" stop-color="#ff8a1c"/><stop offset="1" stop-color="#d81b0f"/></radialGradient></defs><path class="fl-outer" d="M12 1c1 6 8 9 8 17a8 8 0 0 1-16 0c0-4 2-6 3-8 0 3 1 5 3 5-1-5 0-10 2-14z" fill="url(#flG)"/><path class="fl-inner" d="M12 15c.5 3 4 4 4 8a4 4 0 0 1-8 0c0-2 1-3 1.5-4 .3 1.5 1 2 1.6 2-.4-2 0-4 .9-6z" fill="#fff3b0"/></svg>`;
  function paintBar(bump) {
    const s = streak();
    const label = s.n ? `${s.n}-${s.unit} streak` : "No streak yet";
    const hint = !s.n ? "Log a practice run to start one." : s.todayDone ? (s.unit === "day" ? "You've practised today." : "You've practised this week.") : (s.unit === "day" ? "Practise today to keep it going." : "Practise this week to keep it going.");
    // The streak shows as a flame tile at the top of the page, with the count in the flame.
    const tile = document.getElementById("streakTile");
    if (tile) {
      tile.className = `streak-tile ${s.n ? "lit" : ""} ${bump ? "bump" : ""}`;
      tile.title = `${label}. ${hint}`;
      tile.setAttribute("aria-label", `${label}. ${hint}`);
      tile.innerHTML = `${flame}<span class="streak-n" aria-hidden="true">${s.n}</span><span class="streak-unit" aria-hidden="true">${s.unit === "week" ? "wk" : "day"}${s.n === 1 ? "" : "s"}</span>`;
    }
  }

  // ---------- Cards: practice runs, sign-off and the stamp ----------
  const forms = () => window.KATA_FORMS || [];
  const formById = (id) => forms().find((f) => f.id === id);
  const stampSvg = (cls = "") => `<svg class="hanko ${cls}" viewBox="0 0 120 120" aria-hidden="true"><g filter="url(#bbRough)" mask="url(#bbInk)" transform="rotate(-6 60 60)"><rect x="8" y="8" width="104" height="104" rx="16" fill="none" stroke="#c8102e" stroke-width="8"/><rect x="18" y="18" width="84" height="84" rx="9" fill="none" stroke="#c8102e" stroke-width="2.5"/><text x="60" y="82" text-anchor="middle" font-family="'Shippori Mincho','Hiragino Mincho ProN','Yu Mincho','Noto Serif JP',serif" font-weight="800" font-size="62" fill="#c8102e">型</text></g></svg>`;

  function paintCard(row) {
    const id = row.dataset.form, runs = P.runs[id] || 0, st = P.stamps[id];
    const card = row.closest(".card");
    const n = Math.min(runs, NEED);
    row.innerHTML = `
      <div class="runs"><span class="pips" aria-hidden="true">${Array.from({ length: NEED }, (_, i) => `<i class="${i < n || st ? "on" : ""}"></i>`).join("")}</span>
        <span class="runs-txt">${st ? (st.by === "instructor" ? "Stamped by instructor sign-off" : "Stamped") : `Practice runs ${runs} of ${NEED}`}</span>
        ${runs ? `<button type="button" class="undo-run" data-act="undo" title="Remove the last practice run logged for this kata">Remove last run</button>` : ""}</div>
      ${pendingUndo === id ? `<div class="undo-confirm" role="group" aria-label="Confirm removing the run"><span>This takes away the stamp for ${esc(formById(id)?.name || "this kata")}.</span><button type="button" class="undo-yes" data-act="undo-yes">Remove it</button><button type="button" class="undo-no" data-act="undo-no">Keep it</button></div>` : ""}
      <div class="practice-btns"><button type="button" class="break-btn ${breakKind(id)} ${st ? "done" : ""}" data-act="run" aria-label="${st ? "Practise again" : `Log a practice run, ${runs} of ${NEED} done`}"><canvas class="break-cv" aria-hidden="true"></canvas><span class="break-label">${st ? "Practise again" : "Log a Practice Run"}</span></button>
      ${P.instructor && !st ? `<button type="button" class="sign-off" data-act="sign">Sign off</button>` : ""}</div>`;
    drawBreak(row);
    if (card) {
      card.classList.toggle("stamped", !!st);
      let seal = card.querySelector(":scope > .card-seal");
      if (st && !seal) { card.insertAdjacentHTML("beforeend", `<div class="card-seal" title="Stamp earned">${stampSvg()}</div>`); }
      if (!st && seal) seal.remove();
    }
  }

  const kyuKeys = () => new Set((window.CLIMB_LEVELS || []).filter((L) => L.kyu).map((L) => L.key));
  function beltProgress() {
    document.querySelectorAll(".review-item").forEach((li) => li.classList.toggle("stamped", !!P.stamps[li.dataset.form]));
    document.querySelectorAll(".belt-progress").forEach((p) => {
      // Shodan has no forms of its own: it shows how many coloured-belt forms are stamped for the grading.
      const K = kyuKeys();
      const own = forms().filter((f) => f.rank === p.dataset.belt);
      const list = own.length || p.dataset.belt !== "Shodan (1st)" ? own : forms().filter((f) => K.has(f.rank));
      const got = list.filter((f) => P.stamps[f.id]).length;
      p.innerHTML = list.length ? `<span class="bp-bar" role="img" aria-label="${got} of ${list.length} stamped"><i style="width:${(got / list.length) * 100}%"></i></span>${P.beltsDone[p.dataset.belt] ? ` <b class="bp-done">Belt complete</b>` : ""}` : "";
    });
    // A finished belt is marked in the top belt bar the same way as on the mountain: a gold check.
    document.querySelectorAll("#stageNav a[data-key]").forEach((a) => {
      const done = !!P.beltsDone[a.dataset.key];
      a.classList.toggle("done", done);
      let c = a.querySelector(".nav-done");
      if (done && !c) { c = document.createElement("span"); c.className = "nav-done"; c.innerHTML = '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="7.2"/><path d="M4.8 8.2l2.1 2.2 4.3-4.7"/></svg>'; a.append(c); }
      if (!done && c) c.remove();
      if (c) c.setAttribute("aria-label", "complete"), c.setAttribute("role", "img");
    });
    if (window.climbEarned) window.climbEarned(Object.keys(P.beltsDone));
  }

  function paint() { paintBar(); document.querySelectorAll(".practice-row").forEach(paintCard); beltProgress(); }
  window.gamesPaint = paint;

  document.addEventListener("click", (e) => {
    const b = e.target.closest(".practice-row [data-act]");
    if (!b) return;
    const row = b.closest(".practice-row"), id = row.dataset.form, f = formById(id);
    if (!f) return;
    const today = ymd(new Date());
    // Taking a run back works even while the board-break plays, so a stalled animation can't lock it.
    if (b.dataset.act === "undo") return undoRun(f, row, false);
    if (b.dataset.act === "undo-yes") return undoRun(f, row, true);
    if (b.dataset.act === "undo-no") { pendingUndo = null; paintCard(row); return row.querySelector(".undo-run")?.focus(); }
    if (busy) return;
    if (b.dataset.act === "run") {
      P.runs[id] = (P.runs[id] || 0) + 1;
      P.log.push({ f: id, d: today });
      const firstToday = !P.days.includes(today);
      if (firstToday) P.days.push(today);
      const earn = !P.stamps[id] && P.runs[id] >= NEED;
      if (earn) P.stamps[id] = { at: today, by: "runs" };
      save();
      const hit = hitPoint(b, e);
      if (earn) { busy = true; return smash(row, hit, () => { busy = false; earned(f, row); }); }
      paintCard(row); paintBar(firstToday);
      strike(row, hit);
      const pip = row.querySelectorAll(".pips i")[Math.min(P.runs[id], NEED) - 1];
      if (pip && !reduce && !P.stamps[id]) { pip.classList.add("pop"); }
      say(P.stamps[id] ? `Practice run logged for ${f.name}.` : `Practice run ${P.runs[id]} of ${NEED} logged for ${f.name}.`);
    } else if (b.dataset.act === "sign") {
      P.stamps[id] = { at: today, by: "instructor" };
      save();
      earned(f, row);
    }
  });

  // A run logged by mistake can be taken back. The streak loses that day if it was the only run logged that day.
  // A stamp earned by runs goes if the count drops below the number needed, and the belt's "complete" mark goes with it.
  // A stamp from an instructor's sign-off stays.
  // The check before losing a stamp is shown in the card itself, not as a browser pop-up, because
  // embedded pages (like the preview) often block pop-ups and the removal then silently did nothing.
  function undoRun(f, row, sure) {
    const id = f.id, st = P.stamps[id];
    if (!P.runs[id]) return;
    const losesStamp = st && st.by === "runs" && P.runs[id] - 1 < NEED;
    if (losesStamp && !sure) {
      pendingUndo = id; paintCard(row);
      row.querySelector(".undo-yes")?.focus();
      return say(`Removing this run takes away the stamp for ${f.name}. Choose Remove it or Keep it.`);
    }
    pendingUndo = null;
    P.runs[id]--;
    let k = -1;
    for (let i = P.log.length - 1; i >= 0; i--) if (P.log[i].f === id) { k = i; break; }
    if (k >= 0) {
      const day = P.log.splice(k, 1)[0].d;
      if (!P.log.some((e) => e.d === day)) P.days = P.days.filter((x) => x !== day);
    }
    if (losesStamp) { delete P.stamps[id]; delete P.beltsDone[f.rank]; }
    save(); paintCard(row); paintBar(); beltProgress();
    say(losesStamp ? `Run removed. ${f.name} is no longer stamped.` : `Run removed. ${f.name} is at ${P.runs[id]} of ${NEED}.`);
  }

  // A stamp is earned: break the board, land the hanko on the card, and check whether the belt is complete.
  let busy = false;
  function earned(f, row) {
    const list = forms().filter((x) => x.rank === f.rank);
    const levels = window.CLIMB_LEVELS || [];
    const li = levels.findIndex((L) => L.key === f.rank);
    const beltDone = li >= 0 && list.length && list.every((x) => P.stamps[x.id]) && !P.beltsDone[f.rank];
    if (beltDone) { P.beltsDone[f.rank] = new Date().toISOString(); save(); }
    const L = levels[li];
    busy = true;
    const failsafe = setTimeout(() => { busy = false; paintCard(row); paintBar(); beltProgress(); }, 4000);
    breakBoard({ big: !!beltDone, banner: beltDone ? `${L.short} complete` : f.name, card: row.closest(".card") }, () => {
      paintCard(row); paintBar(true); beltProgress();
      const seal = row.closest(".card").querySelector(".card-seal");
      if (seal && !reduce) seal.classList.add("land");
    }, () => {
      clearTimeout(failsafe); busy = false;
      say(beltDone ? `${f.name} stamped. ${L.short} complete.` : `${f.name} stamped.`);
      // The climber steps up to the next ledge.
      if (beltDone && li + 1 < levels.length && window.climbGo && !reduce) setTimeout(() => window.climbGo(li + 1), 250);
    });
  }

  // ---------- The practice board in each card ----------
  // Each practice run is a strike on a board: every click cracks it a little more, and the run that earns
  // the stamp breaks it. From brown belt on the board is a cinder block. Drawn in code (canvas), so the
  // cracks start where the click lands and the board fits any card width.
  const BROWN_AT = () => (window.CLIMB_LEVELS || []).findIndex((L) => L.key === "Brown");
  function breakKind(id) {
    const f = formById(id), levels = window.CLIMB_LEVELS || [], li = f ? levels.findIndex((L) => L.key === f.rank) : -1;
    return li >= 0 && BROWN_AT() >= 0 && li >= BROWN_AT() ? "block" : "board";
  }
  const hashStr = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rng = (seed) => () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296);
  // Rendered in Blender (Cycles): a pine board seen face on, and a cinder block from slightly above.
  // face is where the front face sits in each picture, as fractions [left, top, right, bottom].
  const ART = {"board": {"face": [0.0283, 0.1438, 0.9717, 0.8995], "ratio": 4.663}, "block": {"face": [0.0283, 0.3445, 0.9717, 0.9528], "ratio": 2.913}};
  const IMG = {};
  ["board", "block"].forEach((k) => {
    const im = new Image(); im.decoding = "async"; im.src = `img/${k}.webp`;
    im.onload = () => document.querySelectorAll(".practice-row").forEach((r) => breakKind(r.dataset.form) === k && drawBreak(r));
    IMG[k] = im;
  });
  const artReady = (k) => IMG[k] && IMG[k].complete && IMG[k].naturalWidth > 0;
  let woodTex = null, stoneTex = null;
  function textures() {
    if (!woodTex) woodTex = makeWood(720, 150, 0);
    if (!stoneTex) {
      const w = 720, h = 220, c = document.createElement("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d"), img = g.createImageData(w, h), d = img.data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const n = fbm(x * 0.035, y * 0.035, 4), grit = vnoise(x * 0.7, y * 0.7), pit = vnoise(x * 0.23 + 40, y * 0.23) > 0.86 ? -38 : 0;
        const v = 158 + (n - 0.5) * 54 + (grit - 0.5) * 26 + pit;
        const i = (y * w + x) * 4; d[i] = v * 1.01; d[i + 1] = v; d[i + 2] = v * 0.95; d[i + 3] = 255;
      }
      g.putImageData(img, 0, 0); stoneTex = c;
    }
  }
  const hitAt = {}; // where the latest clicks landed on each card's board, 0 to 1 across
  function hitPoint(btn, e) {
    const r = btn.getBoundingClientRect();
    const x = e && e.clientX && r.width ? (e.clientX - r.left) / r.width : 0.5;
    return Math.max(0.22, Math.min(0.78, x));
  }
  function geom(w, h, kind) {
    if (artReady(kind)) { const [l, t, r, b] = ART[kind].face; return { art: true, x: l * w, y: t * h, w: (r - l) * w, h: (b - t) * h, top: kind === "block" ? t * h : 0, edge: kind === "board" ? (1 - b) * h * 0.5 : 0, skew: 0 }; }
    if (kind === "block") { const top = Math.round(h * 0.2); return { x: 8, y: 4 + top, w: w - 16, h: h - top - 12, top, skew: Math.round(top * 1.1) }; }
    return { x: 6, y: 9, w: w - 12, h: h - 26, edge: 7 };
  }
  // The cracks a card has: one per run logged toward the stamp, each from where its click landed.
  function cracksFor(id, kind, level, G) {
    const R = rng(hashStr(id + kind)), list = [];
    const hits = hitAt[id] || [];
    for (let i = 0; i < level; i++) {
      const hx = hits[i] != null ? hits[i] : 0.32 + R() * 0.36, cx = G.x + G.w * hx, cy = G.y + G.h * (0.3 + R() * 0.4);
      const k = (i + 1) / NEED, branches = kind === "block" ? 2 + (i % 2) : 2 + (i > 1 ? 1 : 0);
      const lines = [];
      for (let bI = 0; bI < branches; bI++) {
        // Wood splits across the grain, up and down from the strike, with a short run along the grain; concrete spreads out from it.
        const along = kind === "board" && bI === 2;
        let ang = kind === "block" ? R() * Math.PI * 2 : along ? (R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 0.15 : (bI % 2 ? -Math.PI / 2 : Math.PI / 2) + (R() - 0.5) * 0.45;
        const len = kind === "block" ? (G.h * 0.5 + G.w * 0.12) * (0.45 + k * 0.9) : along ? G.w * 0.1 * (0.5 + k) : G.h * 0.5 * (0.7 + k * 0.6);
        const pts = [[cx, cy]]; let x = cx, y = cy;
        const steps = 6 + Math.round(k * 6);
        for (let sI = 0; sI < steps; sI++) { ang += (R() - 0.5) * 0.9; x += Math.cos(ang) * len / steps; y += Math.sin(ang) * len / steps; pts.push([x, y]); }
        lines.push(pts);
      }
      list.push({ cx, cy, lines });
    }
    return list;
  }
  function paintBoard(cv, id, kind, level, opts = {}) {
    if (!cv.getContext) return;
    const g = cv.getContext("2d"); if (!g) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || 280, h = cv.clientHeight || 76;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const G = geom(w, h, kind), R = rng(hashStr(id));
    const shake = opts.shake || 0;
    g.save(); g.translate(shake * (R() - 0.5) * 2, shake * 0.6);
    if (!G.art) {
      // Drawn in code until the rendered picture has loaded.
      textures();
      g.fillStyle = "rgba(0,0,0,.22)"; g.beginPath(); g.ellipse(w / 2, h - 5, w * 0.44, 4.5, 0, 0, Math.PI * 2); g.fill();
    }
    if (G.art) {
      g.drawImage(IMG[kind], 0, 0, w, h);
      g.save(); g.beginPath(); g.rect(G.x, G.y, G.w, G.h); g.clip();
      drawCracks(g, id, kind, level, G, opts);
      g.restore();
      if (opts.flash) { const f = opts.flash; const fg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 34 * f.a + 6); fg.addColorStop(0, `rgba(255,250,225,${0.9 * f.a})`); fg.addColorStop(1, "rgba(255,250,225,0)"); g.fillStyle = fg; g.beginPath(); g.arc(f.x, f.y, 40, 0, Math.PI * 2); g.fill(); }
      g.restore();
      return G;
    }
    const tex = kind === "block" ? stoneTex : woodTex;
    const ox = Math.floor(R() * Math.max(1, tex.width - G.w)), oy = Math.floor(R() * Math.max(1, tex.height - G.h));
    const face = () => { g.beginPath(); g.rect(G.x, G.y, G.w, G.h); };
    if (kind === "block") {
      // Top of the block, with the two hollow cores.
      g.save(); g.beginPath(); g.moveTo(G.x, G.y); g.lineTo(G.x + G.skew, G.y - G.top); g.lineTo(G.x + G.w + G.skew * 0, G.y - G.top); g.lineTo(G.x + G.w, G.y); g.closePath();
      g.clip(); g.drawImage(tex, ox, oy, G.w + G.skew, G.top, G.x, G.y - G.top, G.w + G.skew, G.top);
      g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(G.x, G.y - G.top, G.w + G.skew, G.top);
      const cw = G.w * 0.3, ch = G.top * 0.55;
      [0.27, 0.68].forEach((fx) => { const x0 = G.x + G.w * fx + G.skew * 0.5 - cw / 2, y0 = G.y - G.top * 0.78; g.fillStyle = "#3b3b3d"; g.beginPath(); g.moveTo(x0 + 4, y0); g.lineTo(x0 + cw + 4, y0); g.lineTo(x0 + cw - 2, y0 + ch); g.lineTo(x0 - 2, y0 + ch); g.closePath(); g.fill(); g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(x0, y0 + ch * 0.55, cw, ch * 0.45); });
      g.restore();
      g.strokeStyle = "rgba(40,40,40,.55)"; g.lineWidth = 1; g.beginPath(); g.moveTo(G.x, G.y); g.lineTo(G.x + G.skew, G.y - G.top); g.lineTo(G.x + G.w, G.y - G.top); g.lineTo(G.x + G.w, G.y); g.stroke();
    }
    // Front face.
    g.save(); face(); g.clip();
    g.drawImage(tex, ox, oy + (kind === "block" ? G.top : 0), G.w, G.h, G.x, G.y, G.w, G.h);
    const lg = g.createLinearGradient(0, G.y, 0, G.y + G.h);
    if (kind === "block") { lg.addColorStop(0, "rgba(255,255,255,.08)"); lg.addColorStop(1, "rgba(0,0,0,.22)"); }
    else { lg.addColorStop(0, "rgba(255,250,235,.22)"); lg.addColorStop(0.55, "rgba(0,0,0,0)"); lg.addColorStop(1, "rgba(70,35,10,.18)"); }
    g.fillStyle = lg; g.fillRect(G.x, G.y, G.w, G.h);
    drawCracks(g, id, kind, level, G, opts);
    g.restore();
    // Board edge (wood) and outline.
    if (kind === "board") {
      const eg = g.createLinearGradient(0, G.y + G.h, 0, G.y + G.h + G.edge); eg.addColorStop(0, "#9b6a3c"); eg.addColorStop(1, "#5a3618");
      g.fillStyle = eg; g.fillRect(G.x, G.y + G.h, G.w, G.edge);
      g.strokeStyle = "rgba(50,25,8,.55)"; g.lineWidth = 1; g.strokeRect(G.x + 0.5, G.y + 0.5, G.w - 1, G.h + G.edge - 1);
    } else { g.strokeStyle = "rgba(40,40,40,.55)"; g.lineWidth = 1; g.strokeRect(G.x + 0.5, G.y + 0.5, G.w - 1, G.h - 1); }
    // Flash where the strike lands.
    if (opts.flash) { const f = opts.flash; const fg = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 34 * f.a + 6); fg.addColorStop(0, `rgba(255,250,225,${0.9 * f.a})`); fg.addColorStop(1, "rgba(255,250,225,0)"); g.fillStyle = fg; g.beginPath(); g.arc(f.x, f.y, 40, 0, Math.PI * 2); g.fill(); }
    g.restore();
    return G;
  }
  function drawCracks(g, id, kind, level, G, opts) {
    // Cracks, each drawn as a dark split with a lit lip so it reads as depth.
    const cr = cracksFor(id, kind, level, G), grow = opts.grow == null ? 1 : opts.grow;
    cr.forEach((c, i) => {
      const part = i === cr.length - 1 ? grow : 1;
      // Dent where the strike landed.
      const rg = g.createRadialGradient(c.cx, c.cy, 0, c.cx, c.cy, kind === "block" ? 11 : 8);
      rg.addColorStop(0, kind === "block" ? "rgba(40,40,40,.45)" : "rgba(60,28,8,.4)"); rg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = rg; g.beginPath(); g.arc(c.cx, c.cy, 12, 0, Math.PI * 2); g.fill();
      c.lines.forEach((pts) => {
        const n = Math.max(2, Math.round(pts.length * part));
        const path = () => { g.beginPath(); pts.slice(0, n).forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); };
        g.lineJoin = "round"; g.lineCap = "round";
        g.save(); g.translate(0.8, 0.8); path(); g.strokeStyle = kind === "block" ? "rgba(255,255,255,.35)" : "rgba(255,236,200,.55)"; g.lineWidth = 1.1; g.stroke(); g.restore();
        path(); g.strokeStyle = kind === "block" ? "rgba(25,25,25,.85)" : "rgba(40,18,4,.85)"; g.lineWidth = 1.5 + (i + 1) * 0.25; g.stroke();
      });
    });
  }
  function levelOf(id) { const runs = P.runs[id] || 0; return P.stamps[id] ? Math.max(0, runs - NEED) % NEED : Math.min(NEED - 1, runs); }
  function drawBreak(row) {
    const cv = row.querySelector(".break-cv"), id = row.dataset.form;
    if (!cv) return;
    // The board's size is known only once the card is laid out.
    requestAnimationFrame(() => paintBoard(cv, id, breakKind(id), levelOf(id)));
  }
  // Particles shared by a strike and a break, drawn on a canvas laid over the card's board.
  function particles(btn, kind, x, y, count, power) {
    const cv = document.createElement("canvas"); cv.className = "break-fx"; btn.append(cv);
    const r = btn.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const pad = 60; cv.width = (r.width + pad * 2) * dpr; cv.height = (r.height + pad * 2) * dpr; cv.style.cssText = `left:${-pad}px;top:${-pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
    const g = cv.getContext && cv.getContext("2d"); if (!g) return cv.remove();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cols = kind === "block" ? ["#9a9a96", "#7d7d79", "#b8b7b1", "#5f5f5c"] : ["#e8c896", "#d9ad73", "#c48f55", "#a87442"];
    const ps = [];
    for (let i = 0; i < count; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.6, sp = (60 + Math.random() * 220) * power; ps.push({ x: x + pad, y: y + pad, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: Math.random() * 6, vr: (Math.random() - 0.5) * 20, s: 1.2 + Math.random() * (kind === "block" ? 3.2 : 2.4), c: cols[i % cols.length], life: 0.5 + Math.random() * 0.4, splinter: kind === "board" && i % 2 === 0 }); }
    for (let i = 0; i < Math.round(count / 3); i++) ps.push({ dust: true, x: x + pad, y: y + pad, vx: (Math.random() - 0.5) * 90, vy: -20 - Math.random() * 50, s: 6 + Math.random() * 10, life: 0.5 + Math.random() * 0.3, max: 0.8 });
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      g.clearRect(0, 0, cv.width, cv.height);
      for (const p of ps) {
        p.life -= dt; if (p.life <= 0) continue;
        if (p.dust) { p.x += p.vx * dt; p.y += p.vy * dt; p.s += 30 * dt; const a = (p.life / p.max) * 0.3, rg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s); rg.addColorStop(0, kind === "block" ? `rgba(200,198,190,${a})` : `rgba(235,210,170,${a})`); rg.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = rg; g.beginPath(); g.arc(p.x, p.y, p.s, 0, Math.PI * 2); g.fill(); continue; }
        p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.min(1, p.life * 3); g.fillStyle = p.c;
        if (p.splinter) { g.beginPath(); g.moveTo(-p.s * 2.4, 0); g.lineTo(0, -p.s * 0.45); g.lineTo(p.s * 2.4, 0); g.lineTo(0, p.s * 0.45); g.closePath(); g.fill(); }
        else { g.beginPath(); g.moveTo(-p.s, -p.s * 0.5); g.lineTo(p.s * 0.7, -p.s * 0.8); g.lineTo(p.s, p.s * 0.6); g.lineTo(-p.s * 0.4, p.s * 0.8); g.closePath(); g.fill(); }
        g.restore();
      }
      if (ps.some((p) => p.life > 0)) requestAnimationFrame(step); else cv.remove();
    };
    requestAnimationFrame(step);
  }
  // A run that doesn't earn the stamp: the board jolts, flashes where it was struck and a new crack runs out.
  function strike(row, hx) {
    const id = row.dataset.form, kind = breakKind(id), btn = row.querySelector(".break-btn"), cv = btn && btn.querySelector(".break-cv");
    if (!cv) return;
    const lvl = levelOf(id);
    if (!P.stamps[id]) { (hitAt[id] = hitAt[id] || [])[lvl - 1] = hx; }
    if (reduce) return paintBoard(cv, id, kind, lvl);
    btn.classList.remove("hit"); void btn.offsetWidth; btn.classList.add("hit");
    const t0 = performance.now(), D = 260;
    const G0 = geom(cv.clientWidth || 280, cv.clientHeight || 76, kind), fx = G0.x + G0.w * hx, fy = G0.y + G0.h * 0.5;
    particles(btn, kind, fx, fy, kind === "block" ? 14 : 12, kind === "block" ? 0.8 : 1);
    const step = (now) => {
      const t = Math.min(1, (now - t0) / D);
      paintBoard(cv, id, kind, lvl, { grow: Math.min(1, t * 2.2), shake: (1 - t) * 3, flash: t < 0.6 ? { x: fx, y: fy, a: 1 - t / 0.6 } : null });
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // The run that earns the stamp: the board (or block) splits in two at the strike and the halves fall away.
  function smash(row, hx, done) {
    const id = row.dataset.form, kind = breakKind(id), btn = row.querySelector(".break-btn"), cv = btn && btn.querySelector(".break-cv");
    if (!cv || reduce || !cv.getContext || !cv.getContext("2d")) return done();
    const w = cv.clientWidth || 280, h = cv.clientHeight || 76, G = geom(w, h, kind);
    // Take a picture of the fully cracked board, then animate its two halves.
    paintBoard(cv, id, kind, NEED - 1);
    const snap = document.createElement("canvas"); snap.width = cv.width; snap.height = cv.height; snap.getContext("2d").drawImage(cv, 0, 0);
    const dpr = cv.width / w, splitX = G.x + G.w * hx, R = rng(hashStr(id + "split"));
    const seam = []; for (let i = 0; i <= 8; i++) seam.push([splitX + (R() - 0.5) * (kind === "block" ? 22 : 10), (kind === "block" ? G.y - G.top : G.y) + i * ((kind === "block" ? G.h + G.top : G.h + G.edge) / 8)]);
    const half = (side) => { const g = cv.getContext("2d"); g.beginPath(); g.moveTo(side < 0 ? 0 : w, 0); seam.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(side < 0 ? 0 : w, h); g.closePath(); };
    btn.classList.add("smashing");
    particles(btn, kind, splitX, G.y + G.h * 0.5, kind === "block" ? 34 : 30, 1.5);
    const t0 = performance.now(), D = 520;
    const step = (now) => {
      const t = Math.min(1, (now - t0) / D), g = cv.getContext("2d");
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      [-1, 1].forEach((side) => {
        g.save();
        const fall = t * t * 46, ang = side * t * (kind === "block" ? 0.35 : 0.55);
        g.translate(splitX + side * t * 14, (G.y + G.h) + fall); g.rotate(ang); g.translate(-splitX, -(G.y + G.h));
        g.globalAlpha = 1 - Math.max(0, (t - 0.7) / 0.3);
        half(side); g.clip(); g.drawImage(snap, 0, 0, snap.width, snap.height, 0, 0, w, h);
        g.restore();
      });
      if (t < 1) requestAnimationFrame(step); else { btn.classList.remove("smashing"); done(); }
    };
    requestAnimationFrame(step);
  }

  // ---------- Screen-reader notes ----------
  const live = document.createElement("p");
  live.className = "sr-only"; live.setAttribute("aria-live", "polite");
  document.body.append(live);
  function say(t) { live.textContent = ""; setTimeout(() => (live.textContent = t), 30); }

  // ---------- The board break ----------
  const overlay = document.createElement("div");
  overlay.className = "bb"; overlay.setAttribute("aria-hidden", "true");
  overlay.innerHTML = `
    <svg width="0" height="0" style="position:absolute"><defs>
      <filter id="bbRough" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.2"/></filter>
      <filter id="bbSpeckle" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -2.2 1.25"/></filter>
      <mask id="bbInk" maskContentUnits="userSpaceOnUse"><rect width="120" height="120" fill="#fff"/><rect width="120" height="120" filter="url(#bbSpeckle)" fill="#000" opacity=".9"/></mask>
    </defs></svg>
    <div class="bb-stage">
      <canvas class="bb-cv"></canvas>
      <div class="bb-streak"></div>
      <svg class="bb-fist" viewBox="0 0 200 300">
        <defs>
          <linearGradient id="bbSleeve" x1="0" x2="1"><stop offset="0" stop-color="#cfccc4"/><stop offset=".35" stop-color="#ffffff"/><stop offset=".75" stop-color="#f1efe9"/><stop offset="1" stop-color="#bdb9b0"/></linearGradient>
          <linearGradient id="bbSkin" x1="0" x2="1"><stop offset="0" stop-color="#b9784f"/><stop offset=".3" stop-color="#e4a87d"/><stop offset=".62" stop-color="#eab48b"/><stop offset="1" stop-color="#a86a44"/></linearGradient>
          <linearGradient id="bbSkinV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#4a2410" stop-opacity=".35"/></linearGradient>
          <radialGradient id="bbKnuckle" cx=".45" cy=".35" r=".7"><stop offset="0" stop-color="#f3c39c"/><stop offset=".7" stop-color="#d9946a"/><stop offset="1" stop-color="#a8653f"/></radialGradient>
          <linearGradient id="bbThumb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eeb790"/><stop offset="1" stop-color="#c27d54"/></linearGradient>
        </defs>
        <path d="M30 0 L170 0 L162 118 C140 128 60 128 38 118 Z" fill="url(#bbSleeve)" stroke="#8d8a82" stroke-width="2"/>
        <path d="M58 20 C62 60 60 90 56 114 M104 6 C108 50 106 90 102 122 M142 24 C140 60 142 92 146 114" fill="none" stroke="#b8b4ab" stroke-width="2" stroke-linecap="round"/>
        <path d="M36 104 C70 114 130 114 164 104 L162 120 C130 130 70 130 38 120 Z" fill="#e6e3dc" stroke="#8d8a82" stroke-width="2"/>
        <path d="M64 120 L136 120 L140 150 L60 150 Z" fill="url(#bbSkin)"/><path d="M64 120 L136 120 L140 150 L60 150 Z" fill="url(#bbSkinV)"/>
        <rect x="42" y="138" width="116" height="118" rx="30" fill="url(#bbSkin)" stroke="#7a4426" stroke-width="2.2"/><rect x="42" y="138" width="116" height="118" rx="30" fill="url(#bbSkinV)"/>
        <path d="M74 200 L72 258 M100 202 L100 262 M126 200 L128 258" stroke="#8a4c2c" stroke-width="2.4" stroke-linecap="round" fill="none" opacity=".75"/>
        <path d="M52 214 C66 222 84 222 98 216 M102 216 C116 222 134 222 148 214" stroke="#9a5a36" stroke-width="2" fill="none" opacity=".55"/>
        <g stroke="#7a4426" stroke-width="2"><ellipse cx="60" cy="252" rx="17" ry="14" fill="url(#bbKnuckle)"/><ellipse cx="86" cy="258" rx="17" ry="15" fill="url(#bbKnuckle)"/><ellipse cx="114" cy="258" rx="17" ry="15" fill="url(#bbKnuckle)"/><ellipse cx="140" cy="252" rx="17" ry="14" fill="url(#bbKnuckle)"/></g>
        <path d="M52 250 C54 244 60 242 66 244 M78 256 C80 250 86 248 92 250 M106 256 C108 250 114 248 120 250 M132 250 C134 244 140 242 146 244" stroke="#fff" stroke-opacity=".45" stroke-width="2.2" fill="none" stroke-linecap="round"/>
        <path d="M40 168 C52 160 92 164 124 176 C136 181 138 196 124 198 C100 200 66 194 46 190 C34 188 32 174 40 168 Z" fill="url(#bbThumb)" stroke="#7a4426" stroke-width="2.2"/>
        <path d="M106 180 C116 180 126 184 128 190 C126 194 116 194 106 192 Z" fill="#f2cfb2" stroke="#9a5a36" stroke-width="1.4"/>
        <path d="M56 172 C70 170 86 172 98 176" stroke="#fff" stroke-opacity=".4" stroke-width="2" fill="none" stroke-linecap="round"/>
      </svg>
      <div class="bb-flash"></div>
      <svg class="bb-kiai" viewBox="0 0 520 300">
        <defs>
          <pattern id="bbDots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="4.5" cy="4.5" r="2.6" fill="#ff6a00"/></pattern>
          <radialGradient id="bbDotMaskG" cx=".5" cy=".55" r=".6"><stop offset=".35" stop-color="#000"/><stop offset="1" stop-color="#fff"/></radialGradient>
          <mask id="bbDotMask"><rect width="520" height="300" fill="url(#bbDotMaskG)"/></mask>
          <linearGradient id="bbTxt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5b3a"/><stop offset=".55" stop-color="#e4120b"/><stop offset="1" stop-color="#9e0000"/></linearGradient>
        </defs>
        <g class="bb-burst-shadow" transform="translate(10 12)"></g><g class="bb-burst"></g><g class="bb-lines"></g>
        <g transform="translate(262 186) rotate(-7) skewX(-10)">
          <text text-anchor="middle" font-family="Impact,'Arial Black','Helvetica Neue',sans-serif" font-weight="900" font-size="128" letter-spacing="4" fill="#111" transform="translate(7 8)">KIAI!</text>
          <text text-anchor="middle" font-family="Impact,'Arial Black','Helvetica Neue',sans-serif" font-weight="900" font-size="128" letter-spacing="4" fill="url(#bbTxt)" stroke="#111" stroke-width="11" paint-order="stroke" stroke-linejoin="round">KIAI!</text>
          <text text-anchor="middle" font-family="Impact,'Arial Black','Helvetica Neue',sans-serif" font-weight="900" font-size="128" letter-spacing="4" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.5" transform="translate(-3 -4)">KIAI!</text>
        </g>
      </svg>
      <p class="bb-banner"></p>
    </div>`;
  document.body.append(overlay);
  const stage = $(".bb-stage", overlay), cv = $(".bb-cv", overlay), ctx = cv.getContext && cv.getContext("2d");
  const fist = $(".bb-fist", overlay), streakEl = $(".bb-streak", overlay), flash = $(".bb-flash", overlay), kiai = $(".bb-kiai", overlay), banner = $(".bb-banner", overlay);

  (function buildBurst() {
    const cx = 260, cy = 150, n = 26, pts = [];
    for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2; const rr = i % 2 ? 0.68 + Math.random() * 0.08 : 0.96 + Math.random() * 0.12; pts.push([cx + Math.cos(a) * 248 * rr, cy + Math.sin(a) * 138 * rr]); }
    const d = "M" + pts.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join(" L") + "Z";
    $(".bb-burst-shadow", overlay).innerHTML = `<path d="${d}" fill="#111"/>`;
    $(".bb-burst", overlay).innerHTML = `<path d="${d}" fill="#ffd21a"/><path d="${d}" fill="url(#bbDots)" mask="url(#bbDotMask)"/><path d="${d}" fill="none" stroke="#111" stroke-width="8" stroke-linejoin="miter"/>`;
    let lines = "";
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.2; const r2 = 1.22 + Math.random() * 0.1; const x1 = cx + Math.cos(a) * 248 * 1.05, y1 = cy + Math.sin(a) * 138 * 1.05, x2 = cx + Math.cos(a) * 248 * r2, y2 = cy + Math.sin(a) * 138 * r2; const nx = -Math.sin(a) * 5, ny = Math.cos(a) * 5; lines += `<path d="M${x1 + nx} ${y1 + ny} L${x2} ${y2} L${x1 - nx} ${y1 - ny} Z" fill="#111"/>`; }
    $(".bb-lines", overlay).innerHTML = lines;
  })();

  // Value noise for the wood grain and the concrete blocks.
  const PERM = new Uint8Array(512); { const p = [...Array(256).keys()]; let s = 1337; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
  const fade = (t) => t * t * (3 - 2 * t);
  function vnoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, h = (a, b) => PERM[(PERM[a & 255] + b) & 511] / 255;
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1), u = fade(xf), v = fade(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); a *= 0.5; f *= 2; } return s; };

  function makeWood(w, h, edge) {
    const c = document.createElement("canvas"); c.width = w; c.height = h + edge;
    const g = c.getContext("2d"), img = g.createImageData(w, h), d = img.data;
    const knots = [[w * 0.27, h * 0.62, h * 0.22], [w * 0.78, h * 0.3, h * 0.16]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let gx = x + 26 * fbm(y * 0.006, 3.1) + 7 * fbm(y * 0.03, x * 0.002 + 9);
      for (const [kx, ky, kr] of knots) { const dx = x - kx, dy = (y - ky) * 1.6, dd = Math.sqrt(dx * dx + dy * dy); gx += 34 * Math.exp(-(dd * dd) / (kr * kr * 2.2)) * Math.sign(dx || 1); }
      const ring = 0.5 + 0.5 * Math.sin(gx * 0.16 + 2.2 * fbm(x * 0.01, y * 0.004)), line = Math.pow(ring, 6), fine = fbm(x * 0.5, y * 0.03, 2);
      let r = 232, gg = 196, b = 146;
      const dk = line * 0.38 + (fine - 0.5) * 0.16 + fbm(x * 0.004, y * 0.004, 3) * 0.12;
      r -= dk * 120; gg -= dk * 115; b -= dk * 95;
      for (const [kx, ky, kr] of knots) { const dx = x - kx, dy = (y - ky) * 1.6, dd = Math.sqrt(dx * dx + dy * dy) / (kr * 0.42); if (dd < 1.4) { const k = 1 - dd / 1.4, rk = 0.5 + 0.5 * Math.sin(dd * 15); r -= k * (60 + 40 * rk); gg -= k * (62 + 40 * rk); b -= k * (55 + 30 * rk); } }
      const i = (y * w + x) * 4; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, "rgba(255,248,230,.18)"); sh.addColorStop(0.5, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(60,30,10,.22)");
    g.fillStyle = sh; g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(0, 0, w, 1.5);
    const eg = g.createLinearGradient(0, h, 0, h + edge); eg.addColorStop(0, "#9b6a3c"); eg.addColorStop(1, "#5e3a1c");
    g.fillStyle = eg; g.fillRect(0, h, w, edge);
    for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(40,20,5,${0.08 + 0.12 * vnoise(x * 0.2, 7)})`; g.fillRect(x, h, 1.2, edge); }
    return c;
  }
  function makeBlock(w, h) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"), img = g.createImageData(w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = fbm(x * 0.05, y * 0.05, 4), s = vnoise(x * 0.9, y * 0.9), v = 150 + (n - 0.5) * 60 + (s > 0.92 ? -55 : 0) - (y / h) * 30;
      const i = (y * w + x) * 4; d[i] = v; d[i + 1] = v * 0.98; d[i + 2] = v * 0.94; d[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(0, 0, w, 3);
    g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(w * 0.3, h * 0.28, w * 0.4, h * 0.44);
    return c;
  }

  let W = 0, H = 0, sizeKey = "", board = null, board2 = null, blocks = null, crack = [], halves = [], parts = [];
  const B = { w: 0, h: 0, edge: 0, x: 0, y: 0 };
  function layout(big) {
    const r = stage.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    B.w = Math.round(W * 0.56); B.h = Math.round(H * 0.15); B.edge = Math.max(6, Math.round(B.h * 0.14));
    B.x = Math.round((W - B.w) / 2); B.y = Math.round(H * (big ? 0.48 : 0.52));
    const k = `${B.w}x${B.h}`;
    if (k !== sizeKey) { sizeKey = k; board = makeWood(B.w, B.h, B.edge); board2 = null; blocks = makeBlock(Math.round(W * 0.15), Math.round(H * 0.28)); }
    if (big && !board2) { board2 = makeWood(B.w, B.h, B.edge); }
    crack = []; const steps = 14;
    for (let i = 0; i <= steps; i++) { const t = i / steps; crack.push([B.w * 0.5 + (Math.random() - 0.5) * B.w * 0.07 + (i % 2 ? 3 : -3), t * (B.h + B.edge)]); }
  }
  // Boards stacked: one for a stamp, two for a belt.
  const stack = (big) => (big ? [0, 1] : [0]);
  const stackH = () => B.h + B.edge;
  function halfPath(g, side) {
    g.beginPath();
    if (side < 0) { g.moveTo(0, 0); crack.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(0, B.h + B.edge); }
    else { g.moveTo(B.w, 0); crack.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(B.w, B.h + B.edge); }
    g.closePath();
  }
  function drawScene(big, phase) {
    ctx.clearRect(0, 0, W, H);
    const sp = ctx.createRadialGradient(W / 2, H * 0.42, 10, W / 2, H * 0.5, W * 0.55);
    sp.addColorStop(0, "rgba(255,236,200,.18)"); sp.addColorStop(1, "rgba(255,236,200,0)");
    ctx.fillStyle = sp; ctx.fillRect(0, 0, W, H);
    const n = stack(big).length, baseY = B.y + n * stackH();
    const bw = blocks.width, bh = blocks.height;
    ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.beginPath(); ctx.ellipse(W / 2, baseY + bh + 4, W * 0.36, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(blocks, B.x - bw * 0.25, baseY); ctx.drawImage(blocks, B.x + B.w - bw * 0.75, baseY);
    if (phase !== "broken") {
      stack(big).forEach((i) => {
        ctx.save(); ctx.translate(B.x, B.y + i * stackH()); ctx.drawImage(i ? board2 : board, 0, 0);
        if (phase === "cracking") { ctx.strokeStyle = "rgba(30,14,4,.9)"; ctx.lineWidth = 2.6; ctx.shadowColor = "rgba(255,220,160,.8)"; ctx.shadowBlur = 8; ctx.beginPath(); crack.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
        ctx.restore();
      });
    } else {
      for (const h of halves) {
        ctx.save(); ctx.translate(h.x, h.y); ctx.rotate(h.r); ctx.translate(-h.ox, -h.oy);
        ctx.shadowColor = "rgba(0,0,0,.45)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 10;
        halfPath(ctx, h.side); ctx.save(); ctx.clip(); ctx.shadowColor = "transparent"; ctx.drawImage(h.img, 0, 0); ctx.restore();
        ctx.shadowColor = "transparent"; ctx.strokeStyle = "#f3dcb4"; ctx.lineWidth = 1.2;
        ctx.beginPath(); crack.forEach(([x, y], k) => { if (k % 2) { ctx.moveTo(x, y); ctx.lineTo(x + h.side * -(4 + (k * 7) % 9), y + 2); } }); ctx.stroke();
        ctx.restore();
      }
    }
    for (const p of parts) {
      ctx.save(); ctx.translate(p.x, p.y);
      if (p.k === "splinter") { ctx.rotate(p.r); ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(-p.len / 2, 0); ctx.lineTo(0, -p.w / 2); ctx.lineTo(p.len / 2, 0); ctx.lineTo(0, p.w / 2); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "rgba(60,30,10,.35)"; ctx.lineWidth = 0.6; ctx.stroke(); }
      else if (p.k === "chip") { ctx.rotate(p.r); ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.c; ctx.beginPath(); ctx.moveTo(-p.size, -p.size * 0.4); ctx.lineTo(p.size * 0.6, -p.size * 0.7); ctx.lineTo(p.size, p.size * 0.5); ctx.lineTo(-p.size * 0.3, p.size * 0.7); ctx.closePath(); ctx.fill(); }
      else { const a = Math.max(0, p.life / p.max) * 0.28, g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size); g.addColorStop(0, `rgba(230,205,165,${a})`); g.addColorStop(1, "rgba(230,205,165,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  }
  function spawn(big) {
    const x = B.x + B.w / 2, y = B.y, tall = stack(big).length * stackH(), mult = big ? 1.6 : 1;
    const woods = ["#e8c896", "#d9ad73", "#c48f55", "#f3dcb4", "#a87442"];
    for (let i = 0; i < 46 * mult; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5, s = 260 + Math.random() * 620; parts.push({ k: "splinter", x: x + (Math.random() - 0.5) * 16, y: y + Math.random() * tall, vx: Math.cos(a) * s * 0.9, vy: Math.sin(a) * s * 0.75 + 80, r: Math.random() * 6, vr: (Math.random() - 0.5) * 26, len: 6 + Math.random() * (B.h * 0.32), w: 1.2 + Math.random() * 2.2, c: woods[i % 5], life: 1.5 }); }
    for (let i = 0; i < 34 * mult; i++) { const a = Math.random() * Math.PI * 2, s = 120 + Math.random() * 420; parts.push({ k: "chip", x, y: y + Math.random() * tall, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 160, r: Math.random() * 6, vr: (Math.random() - 0.5) * 18, size: 2 + Math.random() * 4.5, c: woods[(i + 2) % 5], life: 1.4 }); }
    for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 160; parts.push({ k: "dust", x, y: y + tall * 0.5, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6 - 30, size: 10 + Math.random() * 26, life: 0.9 + Math.random() * 0.5, max: 1.4 }); }
    halves = [];
    stack(big).forEach((i) => {
      const oy = (B.h + B.edge) / 2, y0 = B.y + i * stackH() + oy, spin = 1 + i * 0.4;
      halves.push({ side: -1, img: i ? board2 : board, ox: B.w * 0.25, oy, x: B.x + B.w * 0.25, y: y0, vx: -90 - i * 50, vy: 120 + i * 40, r: 0, vr: 3.4 * spin });
      halves.push({ side: 1, img: i ? board2 : board, ox: B.w * 0.75, oy, x: B.x + B.w * 0.75, y: y0, vx: 110 + i * 50, vy: 140 + i * 40, r: 0, vr: -3.8 * spin });
    });
  }

  const ease = { outBack: (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }, inQuad: (t) => t * t, outCubic: (t) => 1 - Math.pow(1 - t, 3) };
  const c01 = (v) => Math.max(0, Math.min(1, v));

  // Timeline in ms: fist lands at 240, the board splits at 285, KIAI at 330, the overlay lifts from 1000
  // and the stamp lands on the card at about 1150. A belt break runs a little longer and stronger.
  function breakBoard(o, onStamp, onDone) {
    banner.textContent = o.banner;
    overlay.classList.toggle("big", o.big);
    if (reduce || !ctx) {
      // Calm version: no strike, shake or flying pieces.
      overlay.classList.add("calm", "on");
      kiai.style.transform = "translate(-50%,0) scale(1)"; kiai.style.opacity = 1;
      onStamp();
      setTimeout(() => { overlay.classList.remove("on", "calm"); kiai.style.opacity = 0; onDone(); }, o.big ? 1600 : 1100);
      return;
    }
    const IMPACT = 240, SPLIT = 285, KIAI = 330, LIFT = o.big ? 1350 : 1000, STAMP = LIFT + 150, END = LIFT + 400;
    overlay.classList.add("on");
    layout(o.big); parts = []; halves = [];
    let phase = "falling", stamped = false, t0 = performance.now(), last = t0;
    const fistTo = ((B.y / H) * 100 + 2) * 1.06;
    function frame(now) {
      const t = now - t0, dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      const fd = c01(t / IMPACT), back = c01((t - IMPACT - 60) / 380);
      fist.style.transform = `translate(-50%, ${-110 + ease.inQuad(fd) * fistTo - ease.outCubic(back) * 34}%)`;
      fist.style.opacity = t < IMPACT + 420 ? 1 : Math.max(0, 1 - (t - IMPACT - 420) / 220);
      fist.style.filter = t < IMPACT ? "drop-shadow(0 18px 18px rgba(0,0,0,.45)) blur(1.2px)" : "drop-shadow(0 18px 18px rgba(0,0,0,.45))";
      streakEl.style.opacity = t < IMPACT ? 0.9 * fd : Math.max(0, 0.9 - (t - IMPACT) / 120);
      streakEl.style.height = `${(B.y / H) * 100 * fd}%`;
      if (t >= IMPACT && phase === "falling") phase = "cracking";
      if (t >= SPLIT && phase === "cracking") { phase = "broken"; spawn(o.big); }
      const sh = t > IMPACT && t < IMPACT + (o.big ? 480 : 320) ? (1 - (t - IMPACT) / (o.big ? 480 : 320)) * (o.big ? 14 : 9) : 0;
      stage.style.transform = sh ? `translate(${(Math.random() - 0.5) * sh}px, ${(Math.random() - 0.5) * sh}px)` : "";
      flash.style.opacity = t > IMPACT ? Math.max(0, 1 - (t - IMPACT) / 160) : 0;
      const kt = c01((t - KIAI) / 240);
      kiai.style.opacity = t < KIAI ? 0 : 1;
      kiai.style.transform = `translate(-50%, 0) scale(${t < KIAI ? 0 : (0.25 + ease.outBack(kt) * 0.75) * (o.big ? 1.08 : 1)}) rotate(${(1 - kt) * -14}deg)`;
      banner.style.opacity = c01((t - KIAI - 120) / 200);
      overlay.style.opacity = t < LIFT ? 1 : Math.max(0, 1 - (t - LIFT) / 260);
      if (!stamped && t >= STAMP) { stamped = true; onStamp(); }
      for (const h of halves) { h.vy += 2100 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.r += h.vr * dt; }
      for (const p of parts) { p.life -= dt; if (p.k === "dust") { p.vx *= 0.94; p.vy *= 0.94; p.size += dt * 40; } else { p.vy += 1900 * dt; p.vx *= 0.995; p.r += p.vr * dt; } p.x += p.vx * dt; p.y += p.vy * dt; }
      parts = parts.filter((p) => p.life > 0 && p.y < H + 60);
      drawScene(o.big, phase);
      if (t < END) requestAnimationFrame(frame);
      else {
        overlay.classList.remove("on"); overlay.style.opacity = ""; stage.style.transform = "";
        kiai.style.opacity = 0; banner.style.opacity = 0; fist.style.transform = "translate(-50%,-110%)";
        if (!stamped) onStamp();
        onDone();
      }
    }
    requestAnimationFrame(frame);
  }

  paintBar();
})();
