(function () {
  // Belt order (Hart, Dec 18): white, yellow, orange, green, blue, blue advanced, purple, purple advanced,
  // brown, brown advanced, then Shodan and the dan ranks. "stripes" is the black tab on an advanced belt.
  // "romaji" is how the kanji is read aloud; it shows in red under the kanji.
  const STAGES = [
    { key: "White", kanji: "白帯", romaji: "shiro obi", short: "White belt", sub: "Kyu grade", belt: "#f4f4f1", kyu: true },
    { key: "Yellow", kanji: "黄帯", romaji: "ki obi", short: "Yellow belt", sub: "Kyu grade", belt: "#f2c419", kyu: true },
    { key: "Orange", kanji: "橙帯", romaji: "daidai obi", short: "Orange belt", sub: "Kyu grade", belt: "#ef7d1a", kyu: true },
    { key: "Green", kanji: "緑帯", romaji: "midori obi", short: "Green belt", sub: "Kyu grade", belt: "#2f9e4f", kyu: true },
    { key: "Blue", kanji: "青帯", romaji: "ao obi", short: "Blue belt", sub: "Kyu grade", belt: "#2563c9", kyu: true },
    { key: "Blue advanced", kanji: "青上級", romaji: "ao jokyu", short: "Blue advanced", sub: "Kyu grade", belt: "#2563c9", stripes: 1, kyu: true },
    { key: "Purple", kanji: "紫帯", romaji: "murasaki obi", short: "Purple belt", sub: "Kyu grade", belt: "#6d3fa6", kyu: true },
    { key: "Purple advanced", kanji: "紫上級", romaji: "murasaki jokyu", short: "Purple advanced", sub: "Kyu grade", belt: "#6d3fa6", stripes: 1, kyu: true },
    { key: "Brown", kanji: "茶帯", romaji: "cha obi", short: "Brown belt", sub: "Kyu grade", belt: "#6b4123", kyu: true },
    { key: "Brown advanced", kanji: "茶上級", romaji: "cha jokyu", short: "Brown advanced", sub: "Kyu grade", belt: "#6b4123", stripes: 1, kyu: true },
    { key: "Shodan (1st)", kanji: "初段", romaji: "shodan", short: "Shodan", sub: "1st Dan · black belt", belt: "#141414", stripes: 1, gold: true },
    { key: "Nidan (2nd)", kanji: "二段", romaji: "nidan", short: "Nidan", sub: "2nd Dan", belt: "#141414", stripes: 2, gold: true },
    { key: "Sandan (3rd)", kanji: "三段", romaji: "sandan", short: "Sandan", sub: "3rd Dan", belt: "#141414", stripes: 3, gold: true },
    { key: "Yondan (4th)", kanji: "四段", romaji: "yondan", short: "Yondan", sub: "4th Dan", belt: "#141414", stripes: 4, gold: true },
    { key: "Godan (5th)", kanji: "五段", romaji: "godan", short: "Godan", sub: "5th Dan", belt: "url(#godan)", redBlack: true }, // Hart: red and black blocks all the way round, starting with a red tip
    { key: "6th", kanji: "六段", romaji: "rokudan", short: "Rokudan", sub: "6th Dan", belt: "url(#kohaku)", kohaku: true },
    { key: "Optional", kanji: "選択", romaji: "sentaku", short: "Optional", sub: "Optional study", side: true },
    { key: "SelfDefence", kanji: "護身", romaji: "goshin", short: "Self-defense", sub: "Goshin-jutsu", side: true },
  ];
  // The mountain reads the belt ledges from here, so the page and the climb always match.
  window.CLIMB_LEVELS = STAGES.filter((s) => !s.side);

  // forms.js (loaded first) places each kata under its belt: window.KATA_PREP.
  // Also from the student guide: the weapon basics and drills that go with each belt. The sheet has no rows for them.
  const BELT_EXTRA = {
    "Blue": ["Bo kihon-waza (bo basics)"],
    "Blue advanced": ["Bo kumi-waza (bo partner drills)"],
    "Purple": ["Sai-jutsu (sai basics)"],
    "Brown": ["Tonfa-jutsu (tonfa basics)"],
    "Brown advanced": ["All five Heian and the four middle kata in quick order"],
  };
  const KYU = new Set(STAGES.filter((s) => s.kyu).map((s) => s.key));

  // Draft copy: edit freely. Describes the standard expected at each stage.
  const GOOD = {
    "White": ["Bows in and out with clear etiquette", "Ready stance is still and balanced", "Front stance holds its length and width", "Knows the floor pattern of Heian Shodan"],
    "Yellow": ["Turns are smooth, with no stepping off the line", "Blocks finish in the right place every time", "Kiai lands on the right moves", "Heian Nidan without stopping to think"],
    "Orange": ["Back stance keeps weight over the back leg", "Hips start each technique", "Combinations flow at an even pace", "Heian Sandan with clear changes of speed"],
    "Green": ["Kicks return under control before the next move", "Stances stay low through the whole kata", "Eyes lead each turn", "Heian Yondan with sharp, balanced kicks"],
    "Blue": ["Jumps and drops land in stance", "Every move shows kime (focus)", "Can show the basic bunkai for each sequence", "Heian Godan with confidence"],
    "Blue advanced": ["Bassai Dai with strong, clear hip changes", "Earlier kata stay as sharp as the newest", "Breathing matches the rhythm of the kata"],
    "Purple": ["Jion with rooted stances and even timing", "Power comes from the hips, not the arms", "Transitions are quick and quiet"],
    "Purple advanced": ["Empi with fast changes of height and speed", "Kata look the same in front of a grading panel as in class", "Helps lower belts with their kata"],
    "Brown": ["Kanku Dai holds its quality to the last move", "Bunkai can be shown with a partner"],
    "Brown advanced": ["Kanku Sho with a controlled jump and landing", "Ready for the black belt grading in every core kata", "Zanshin (awareness) holds through to the final bow"],
    "Shodan (1st)": ["Stances are deep, stable and the correct length", "Every technique finishes with clear kime (focus)", "Embusen (floor pattern) starts and ends on the same spot", "Eyes lead each turn before the body moves"],
    "Nidan (2nd)": ["Breathing is controlled and audible in Goju kata", "Tension and release are deliberate, not constant", "Rhythm shows fast and slow sections clearly", "Kobudo weapons stay under control through every transition"],
    "Sandan (3rd)": ["Hip rotation drives each strike and block", "Bunkai (application) can be shown for any sequence", "Weapon and empty-hand kata look equally confident", "No pauses to remember the next move"],
    "Yondan (4th)": ["Long kata hold the same quality to the last move", "Subtle shifts of weight are visible and intentional", "Can explain the history and lineage of each kata", "Teaches the kata clearly to junior students"],
    "Godan (5th)": ["Movement looks natural, with no wasted motion", "Awareness (zanshin) holds through to the final bow", "Rare weapons (nuntibo, tinbei, kama) are handled with ease", "Can correct others' kata precisely and kindly"],
    "6th": ["Mastery across Goju and Shotokan lineages", "Personal expression without losing the form's intent", "Leads and shapes the school curriculum"],
    "Optional": ["Chosen to broaden understanding, not for grading", "Same standard of stance, kime and zanshin as core kata"],
    "SelfDefence": ["Response starts the moment contact is made", "Techniques flow without stopping between steps", "Partner is controlled safely through to the finish"],
  };

  const state = { data: null, q: "", cat: "All", needs: false };
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Rank titles shown with each dan grade. Draft: confirm with the school.
  const TITLES = { "Shodan (1st)": "Sensei", "Nidan (2nd)": "Sensei", "Sandan (3rd)": "Sensei", "Yondan (4th)": "Sensei", "Godan (5th)": "Renshi", "6th": "Shihan" };
  window.RANK_TITLES = TITLES;

  function matches(f) {
    if (state.cat !== "All" && f.category !== state.cat) return false;
    if (state.needs && f.videos.length) return false;
    if (!state.q) return true;
    const hay = [f.name, f.meaning, f.notes, f.style, f.weapon, f.rank, TITLES[f.rank]].join(" ").toLowerCase().replace(/-/g, "");
    return hay.includes(state.q.toLowerCase().replace(/-/g, ""));
  }

  function videoBlock(f) {
    if (!f.videos.length) return `<div class="novideo"><img src="img/nks-logo.png" alt="Northern Karate Schools" loading="lazy"><span>No video yet</span></div>`;
    return `<div class="videos ${f.videos.length > 1 ? "multi" : ""}">` + f.videos.map((v) => v.host === "facebook" ? `
      <a class="thumb fb" href="${esc(v.url)}" data-vid="${esc(v.id)}" data-host="facebook" data-url="${esc(v.url)}" data-cap="${esc(f.name + (v.label ? " · " + v.label : ""))}" aria-label="Play video: ${esc(f.name + (v.label ? " · " + v.label : ""))}">
        <img loading="lazy" src="img/nks-logo.png" alt="">
        <span class="play" aria-hidden="true">▶</span>
        <span class="vlabel">Facebook video</span>
      </a>` : `
      <a class="thumb" href="https://www.youtube.com/watch?v=${esc(v.id)}" data-vid="${esc(v.id)}" data-cap="${esc(f.name + (v.label ? " · " + v.label : ""))}" aria-label="Play video: ${esc(f.name + (v.label ? " · " + v.label : ""))}">
        <img loading="lazy" src="https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg" alt="" onerror="window.noEmbed=1;this.parentNode.classList.add('noimg')">
        <span class="play" aria-hidden="true">▶</span>
        ${v.label ? `<span class="vlabel">${esc(v.label)}</span>` : ""}
        ${v.confidence === "possible" ? `<span class="pill possible">Check</span>` : ""}
        ${v.source === "sheet" ? `<span class="pill sheet">From sheet</span>` : ""}
      </a>`).join("") + `</div>` +
      `<p class="src">${esc([...new Set(f.videos.map((v) => v.channel).filter(Boolean))].join(" · ") || "Video linked in the spreadsheet")}</p>`;
  }

  // Each kata links to a page about it (f.about in curriculum.json): its Wikipedia article when there
  // is one, shown as a small globe with a W; otherwise another page on its origins, shown with an "i".
  function aboutLink(f) {
    if (!f.about) return "";
    const host = (f.about.match(/^https?:\/\/([^/]+)/) || [])[1] || "";
    const wiki = /(^|\.)wikipedia\.org$/.test(host);
    const where = wiki ? "Wikipedia" : host.replace(/^www\./, "").replace(/^web\.archive\.org$/, "the Internet Archive");
    const label = `About ${f.name}, on ${where}`;
    return `<a class="wiki${wiki ? "" : " other"}" href="${esc(f.about)}" target="_blank" rel="noopener" title="${esc(label)}" aria-label="${esc(label)}"><span aria-hidden="true">${wiki ? "W" : "i"}</span></a>`;
  }
  // "Peaceful Mind, level 2 | Shotokan", then the link about the kata.
  function meaningLine(f) {
    // The bar sits inside the upright style span: in the italic meaning it would lean like a slash.
    const text = esc(f.meaning) + (f.style ? `<span class="style">${f.meaning ? " | " : ""}${esc(f.style)}</span>` : "");
    const link = aboutLink(f);
    return text || link ? `<p class="meaning">${text}${link}</p>` : "";
  }

  function formCard(f) {
    const tags = [f.category, f.weapon].filter(Boolean);
    return `<article class="card ${f.videos.length ? "" : "missing"}" data-form="${esc(f.id)}">
      ${videoBlock(f)}
      <div class="body">
        <h3>${esc(f.name)}</h3>
        ${meaningLine(f)}
        ${f.notes ? `<p class="notes">${esc(f.notes)}</p>` : ""}
        <div class="tags">${tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>
        <div class="practice-row" data-form="${esc(f.id)}"></div>
      </div>
    </article>`;
  }

  // Optional forms: small tiles with no video preview. A tile with a video plays it on tap.
  function optTile(f) {
    const v = f.videos[0], sub = [[f.meaning, f.style].filter(Boolean).join(" | "), f.weapon].filter(Boolean).join(" · ");
    const inner = `<span class="opt-text"><strong>${esc(f.name)}</strong>${sub ? `<span>${esc(sub)}</span>` : ""}</span>`;
    return v
      ? `<li><button type="button" class="opt-tile sd-play" data-vid="${esc(v.id)}"${v.host ? ` data-host="${esc(v.host)}" data-url="${esc(v.url || "")}"` : ""} data-cap="${esc(f.name)}" aria-label="Play ${esc(f.name)}">${inner}<span class="sd-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="#fff"/></svg></span></button></li>`
      : `<li><div class="opt-tile nov">${inner}<span class="opt-none">No video yet</span></div></li>`;
  }

  // Self-defense drills shown inside each belt section, as Hart set them out: [first, last] drill numbers per video.
  // Every belt from blue on keeps all of Basic; brown and every belt after it keep all of Intermediate.
  const SD_ALL = [1, 10];
  const SD_BELT = {
    "White": { Basic: [1, 3] }, "Yellow": { Basic: [1, 3] }, "Orange": { Basic: [1, 5] }, "Green": { Basic: [1, 10] },
    "Blue": { Basic: SD_ALL, Intermediate: [1, 3] }, "Blue advanced": { Basic: SD_ALL, Intermediate: [3, 5] },
    "Purple": { Basic: SD_ALL, Intermediate: [5, 7] }, "Purple advanced": { Basic: SD_ALL, Intermediate: [8, 10] },
  };
  const sdRanges = (key) => SD_BELT[key] || (STAGES.find((x) => x.key === key)?.belt ? { Basic: SD_ALL, Intermediate: SD_ALL } : null);
  // The belt where each full set first appears; after that it shows as a review row.
  const FIRST_ALL = { Basic: "Green", Intermediate: "Brown" };
  // Where each drill starts and ends in its group's video, in seconds. Drills with no times yet play from the start of the video.
  // Start times from Hart, in seconds. Each drill stops where the next one starts; the last runs to the end of its video.
  const SD_STARTS = { Basic: [0, 22, 38, 56, 72, 87, 98, 113, 129, 143], Intermediate: [0, 25, 35, 47, 56, 73, 82, 98, 105, 120] };
  const SD_TIMES = {};
  Object.entries(SD_STARTS).forEach(([g, t], gi) => t.forEach((s, i) => (SD_TIMES[`sd-${gi * 10 + i + 1}`] = [s, t[i + 1]])));

  function beltDrills(key) {
    const r = sdRanges(key);
    if (!r || state.needs || (state.cat !== "All" && state.cat !== "Self-defense")) return { html: "", n: 0 };
    const d = state.data, q = state.q.toLowerCase().replace(/-/g, "");
    let html = "", n = 0;
    for (const g of ["Basic", "Intermediate"]) {
      if (!r[g]) continue;
      const [a, b] = r[g], v = d.selfDefenceVideos[g];
      const rows = d.selfDefence.filter((x) => x.group === g).filter((x) => { const k = +((x.name.match(/#(\d+)/) || [])[1]); return k >= a && k <= b; })
        .filter((x) => !q || [x.group, x.name, x.sequence].join(" ").toLowerCase().replace(/-/g, "").includes(q));
      if (!rows.length) continue;
      n += rows.length;
      const play = (x) => { const t = SD_TIMES[x.id] || []; return v ? `data-vid="${esc(v.id)}" data-cap="${esc(x.name)}"${t[0] != null ? ` data-start="${t[0]}"` : ""}${t[1] != null ? ` data-end="${t[1]}"` : ""}` : "disabled"; };
      // A full set already learned at an earlier belt shows as a compact review row; drills new to this belt get a full row each.
      const review = a === 1 && b === 10 && !q && FIRST_ALL[g] !== key;
      html += review
        ? `<div class="sd-belt review-set"><h4 class="sub">${esc(g)} self-defense <small>all 10, for review</small></h4><ol class="sd-chips">${rows.map((x) => `<li><button type="button" class="sd-play sd-chip" ${play(x)} title="${esc(x.name)}: ${esc(x.sequence)}" aria-label="Play ${esc(x.name)}">#${esc((x.name.match(/#(\d+)/) || [])[1] || "")}</button></li>`).join("")}</ol></div>`
        : `<div class="sd-belt"><h4 class="sub">${esc(g)} self-defense <small>${a === b ? `#${a}` : a === 1 && b === 10 ? "all 10" : `#${a} to #${b}`}</small></h4><ol class="sd-drills">${rows.map((x) => `<li><button type="button" class="sd-tile" ${play(x)} aria-label="Play ${esc(x.name)}: ${esc(x.sequence)}"><span class="sd-text"><strong>${esc(x.name)}</strong><span>${esc(x.sequence)}</span></span><span class="sd-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="#fff"/></svg></span></button></li>`).join("")}</ol></div>`;
    }
    return { html, n };
  }

  function sdBlock() {
    const d = state.data;
    const q = state.q.toLowerCase().replace(/-/g, "");
    const rows = d.selfDefence.filter((s) => !q || [s.group, s.name, s.sequence].join(" ").toLowerCase().replace(/-/g, "").includes(q));
    if (state.cat !== "All" && state.cat !== "Self-defense") return "";
    if (state.needs) return "";
    if (!rows.length) return "";
    const groups = [...new Set(rows.map((r) => r.group))];
    return groups.map((g) => {
      const v = d.selfDefenceVideos[g];
      const play = (x) => { const t = SD_TIMES[x.id] || []; return v ? `data-vid="${esc(v.id)}" data-cap="${esc(x.name)}"${t[0] != null ? ` data-start="${t[0]}"` : ""}${t[1] != null ? ` data-end="${t[1]}"` : ""}` : "disabled"; };
      const num = (x, i) => { const m = x.name.match(/#(\d+)(?:\s*-\s*#?(\d+))?/); return m ? (m[2] ? `${m[1]}-${m[2]}` : m[1]) : String(i + 1); };
      const label = (x) => (x.name.match(/\(([^)]+)\)/) || [])[1] || x.name.replace(/#\d+(\s*-\s*#?\d+)?/, "").replace(/\s*-\s*$/, "").trim() || x.name;
      return `<div class="sd-group">
        <div class="sd-head"><h3>${esc(g)}</h3>${v ? `<button type="button" class="sd-play sd-whole" data-vid="${esc(v.id)}" data-cap="${esc(v.title)}">Play the whole video</button>` : ""}</div>
        <ol class="sd-drills sd-ref">${rows.filter((r) => r.group === g).map((r, i) => `<li><button type="button" class="sd-tile" ${play(r)} aria-label="${v ? "Play " : ""}${esc(r.name)}: ${esc(r.sequence)}"><span class="sd-num" aria-hidden="true">${esc(num(r, i))}</span><span class="sd-text">${label(r) === g ? `<strong>${esc(r.sequence)}</strong>` : `<strong>${esc(label(r))}</strong><span>${esc(r.sequence)}</span>`}</span><span class="sd-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="#fff"/></svg></span></button></li>`).join("")}</ol>
      </div>`;
    }).join("");
  }

  function render() {
    const d = state.data;
    const forms = d.forms;

    let html = "";
    const nav = [];
    for (const s of STAGES) {
      let body = "";
      let count = 0;
      if (s.key === "SelfDefence") { body = sdBlock(); count = body ? 1 : 0; }
      else {
        const list = forms.filter((f) => f.rank === s.key && matches(f));
        const sd = beltDrills(s.key);
        count = list.length + sd.n;
        if (s.key === "Shodan (1st)" && !state.q && !state.needs && (state.cat === "All" || state.cat === "Kata" || state.cat === "Kobudo")) {
          const review = forms.filter((f) => KYU.has(f.rank) && (state.cat === "All" || f.category === state.cat));
          body = `<div class="review"><h4 class="sub">Black belt grading <small>reviews every coloured-belt form</small></h4>
            <ol class="review-list">${review.map((f) => `<li class="review-item" data-form="${esc(f.id)}"><button type="button" data-goto="${esc(f.id)}"><span class="rv-name">${esc(f.name)}</span><span class="rv-belt">${esc((STAGES.find((x) => x.key === f.rank) || {}).short || f.rank)}</span></button></li>`).join("")}</ol></div>`;
          count += 1;
        }
        if (!count && s.kyu && !state.q && !state.needs && state.cat === "All") {
          body = `<p class="belt-empty">No kata are listed for this belt in the sheet yet.</p>`;
          count = 1;
        }
        if (!count) continue;
        const kata = list.filter((f) => f.category === "Kata"), kob = list.filter((f) => f.category === "Kobudo");
        if (BELT_EXTRA[s.key] && !state.q && !state.needs) body = `<p class="also"><strong>Also at this belt:</strong> ${BELT_EXTRA[s.key].map(esc).join(" · ")}</p>` + body;
        // Feature cards: a lone form fills the row; on a phone, more than one form swipes sideways.
        const grid = s.key === "Optional"
          ? (list) => `<ul class="opt-tiles">${list.map(optTile).join("")}</ul>`
          : (list) => `<div class="grid${list.length === 1 ? " solo" : ""}">${list.map(formCard).join("")}</div>` + (list.length > 1 ? `<p class="swipe-hint">Swipe for more forms</p>` : "");
        // Guide books sit first in the Optional section.
        if (s.key === "Optional" && window.guideTiles && !state.q && !state.needs && state.cat === "All") body = `<h4 class="sub">Guides <small>open and turn the pages</small></h4>${window.guideTiles()}` + body;
        if (kata.length) body += `<h4 class="sub">Kata <small>empty hand</small></h4>${grid(kata)}`;
        if (kob.length) body += `<h4 class="sub">Kobudo <small>weapons</small></h4>${grid(kob)}`;
        if (sd.n) body += sd.html;
      }
      if (!count) continue;
      const id = "stage-" + s.short.toLowerCase().replace(/\s+/g, "-");
      nav.push(`<a href="#${id}" data-key="${esc(s.key)}">${s.belt ? `<span class="nav-belt" aria-hidden="true">${beltKnot(s)}</span>` : ""}${esc(s.short)}</a>`);
      html += `<section class="stage" id="${id}" data-key="${esc(s.key)}">
        <header class="stage-head">
          <div class="kanji-wrap"><div class="kanji" aria-hidden="true">${[...s.kanji].map((ch, i) => `<span style="--i:${i}">${ch}</span>`).join("")}</div><p class="romaji" lang="ja-Latn">${esc(s.romaji)}</p></div>
          <div>${s.belt ? `<div class="belt-knot-wrap">${beltKnot(s)}</div>` : ""}<p class="eyebrow">${s.belt ? `<span class="belt-chip${s.key === "White" ? " white" : ""}${s.kyu && s.stripes ? " adv" : ""}" style="background:${s.kohaku ? "repeating-linear-gradient(90deg,#c8102e 0 8px,#fff 8px 16px)" : s.redBlack ? "repeating-linear-gradient(90deg,#c8102e 0 6px,#141414 6px 12px)" : s.belt}">${s.kyu ? "" : "<i></i>".repeat(s.stripes || 0)}</span>` : ""}${esc(s.sub)}${TITLES[s.key] ? ` · <span class="rank-title">${esc(TITLES[s.key])}</span>` : ""}</p><h2>${esc(s.short)}</h2>${s.key !== "SelfDefence" ? `<p class="belt-progress" data-belt="${esc(s.key)}"></p>` : ""}</div>
        </header>
        <aside class="good"><h4>What good looks like</h4><ul>${(GOOD[s.key] || []).map((g) => `<li>${esc(g)}</li>`).join("")}</ul></aside>
        ${body}
      </section>`;
    }
    $("#stageNav").innerHTML = nav.join("");
    navKey = null; requestAnimationFrame(followNav);
    $("#stages").innerHTML = html || `<p class="empty">Nothing matches your search and filters.</p>`;
    reveal();
    if (window.climbRefresh) window.climbRefresh();
    if (window.gamesPaint) window.gamesPaint();
  }

  // Tied belt above each belt section, drawn as a flat cartoon belt: a waist band, a square knot and two tails.
  // Only the two tails move, as if blowing in the wind; the band and knot stay still.
  function beltKnot(s) {
    const two = s.redBlack ? ["#c8102e", "#141414"] : s.kohaku ? ["#c8102e", "#ffffff"] : null;
    const main = two ? two[0] : s.belt;
    const ink = "#1b1b1b";
    const adv = s.kyu && s.stripes;
    const bars = !s.kyu && !two ? s.stripes || 0 : 0;
    const hex = (main || "#888").replace("#", "");
    const lum = hex.length === 6 ? (0.299 * parseInt(hex.slice(0, 2), 16) + 0.587 * parseInt(hex.slice(2, 4), 16) + 0.114 * parseInt(hex.slice(4, 6), 16)) / 255 : 0.5;
    const stitch = lum < 0.3 ? "rgba(255,255,255,.2)" : "rgba(0,0,0,.24)";
    const uid = "bk" + Math.random().toString(36).slice(2, 8);
    const P = (p) => p.map((v) => v.toFixed(1)).join(" ");
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const qb = (a, c, b, t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];

    // Waist band: ends sit a little higher than the middle.
    const bandAt = (t) => `M${P([4 + 3 * t, 20 + 20 * t])} Q${P([80, 32 + 20 * t])} ${P([156 - 3 * t, 20 + 20 * t])}`;
    const band = "M4 20 Q80 32 156 20 L153 40 Q80 52 7 40 Z";
    let bandInner = "";
    if (two) for (let x = 4, k = 0; x < 156; x += 9, k++) if (k % 2) bandInner += `<rect x="${x}" y="10" width="9" height="50" fill="${two[1]}"/>`;
    [0.27, 0.5, 0.73].forEach((t) => { if (!(adv && t === 0.5)) bandInner += `<path d="${bandAt(t)}" fill="none" stroke="${stitch}" stroke-width="1"/>`; });
    if (adv) bandInner += `<path d="${bandAt(0.5)}" fill="none" stroke="#141414" stroke-width="3"/>`;

    // One hanging tail: top edge under the knot, two curved sides, flared end.
    function tail(side) {
      const m = (p) => (side === "r" ? [160 - p[0], p[1]] : p);
      const TL = m([57, 42]), TR = m([80, 55]), BL = m([5, 101]), BR = m([32, 112]), CO = m([25, 58]), CI = m([47, 79]);
      const d = `M${P(TL)} Q${P(CO)} ${P(BL)} L${P(BR)} Q${P(CI)} ${P(TR)} Z`;
      const across = (t0, t1) => `M${P(qb(TL, CO, BL, t0))} L${P(qb(TR, CI, BR, t0))} L${P(qb(TR, CI, BR, t1))} L${P(qb(TL, CO, BL, t1))} Z`;
      const along = (u) => `M${P(lerp(TL, TR, u))} Q${P(lerp(CO, CI, u))} ${P(lerp(BL, BR, u))}`;
      let inner = "";
      // Two-colour belts: bands across the tail, ending in red at the tip.
      if (two) { const N = 7; for (let k = 0; k < N; k++) if ((N - 1 - k) % 2) inner += `<path d="${across(k / N, (k + 1) / N)}" fill="${two[1]}"/>`; }
      [0.3, 0.5, 0.7].forEach((u) => { if (!(adv && u === 0.5)) inner += `<path d="${along(u)}" fill="none" stroke="${stitch}" stroke-width="1"/>`; });
      if (adv) inner += `<path d="${along(0.5)}" fill="none" stroke="#141414" stroke-width="2.8"/>`;
      // Dan grades: gold bars near the end of the left tail.
      if (side === "l") for (let i = 0; i < bars; i++) { const t = 0.84 - i * 0.085; inner += `<path d="${across(t, t + 0.045)}" fill="#d4a72c"/>`; }
      return `<g class="bk-tail bk-tail-${side}">
          <clipPath id="${uid}${side}"><path d="${d}"/></clipPath>
          <path d="${d}" fill="${main}"/><g clip-path="url(#${uid}${side})">${inner}</g>
          <path d="${d}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
        </g>`;
    }

    // Square knot with a diagonal wrap across it.
    const knot = "M60 20 Q80 15 100 20 L103 53 Q80 60 57 53 Z";
    const wrap = "M62 25 Q74 18 86 21 L101 49 Q93 56 84 57 Z";
    let knotInner = `<path d="${wrap}" fill="rgba(0,0,0,.14)"/>`;
    if (two) knotInner += `<rect x="54" y="12" width="52" height="15" fill="${two[1]}"/><rect x="54" y="44" width="52" height="17" fill="${two[1]}"/>`;
    [68, 80, 92].forEach((x) => { if (!(adv && x === 80)) knotInner += `<path d="M${x} 18 L${x + 1} 58" stroke="${stitch}" stroke-width="1"/>`; });
    if (adv) knotInner += `<path d="M80.5 17 L81.5 58" stroke="#141414" stroke-width="2.8"/>`;

    return `<svg class="belt-knot" viewBox="0 0 160 120" role="img" aria-label="${esc(s.short)} belt, tied">
        <clipPath id="${uid}b"><path d="${band}"/></clipPath>
        <clipPath id="${uid}k"><path d="${knot}"/></clipPath>
        <path d="${band}" fill="${main}"/><g clip-path="url(#${uid}b)">${bandInner}</g>
        <path d="${band}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
        ${tail("l")}${tail("r")}
        <path d="${knot}" fill="${main}"/><g clip-path="url(#${uid}k)">${knotInner}</g>
        <path d="${knot}" fill="none" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="${wrap}" fill="none" stroke="${ink}" stroke-width="1.4" stroke-linejoin="round" opacity=".7"/>
      </svg>`;
  }

  const reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Dark mode switch at the top of the page. The choice is kept on this device.
  (function modeToggle() {
    const btn = document.getElementById("modeToggle");
    if (!btn) return;
    const paint = () => {
      const dark = document.documentElement.dataset.mode === "dark";
      btn.setAttribute("aria-pressed", String(dark));
      // The label names the mode the switch turns on.
      const l = btn.querySelector(".mode-label"); if (l) l.textContent = dark ? "Light mode" : "Dark mode";
      btn.title = dark ? "Switch to light mode" : "Switch to dark mode";
    };
    btn.addEventListener("click", () => {
      const next = document.documentElement.dataset.mode === "dark" ? "light" : "dark";
      document.documentElement.dataset.mode = next;
      try { localStorage.setItem("kata-mode", next); } catch (e) {}
      paint();
    });
    paint();
  })();


  // Cards and stage headings slide in as they reach the screen.
  let io = null;
  // The belt bar stays at the top as you scroll: it marks the section you're reading and slides
  // sideways so that belt is always in view, on phones and on desktop.
  let navKey = null, navTick = 0;
  function followNav() {
    navTick = 0;
    const nav = $("#stageNav"); if (!nav) return;
    const line = ($("#stickyTop") || nav).getBoundingClientRect().bottom + 80;
    let key = null;
    document.querySelectorAll(".stage[data-key]").forEach((s) => { if (s.getBoundingClientRect().top <= line) key = s.dataset.key; });
    if (!key) key = document.querySelector(".stage[data-key]")?.dataset.key || null;
    if (key === navKey) return;
    navKey = key;
    let here = null;
    nav.querySelectorAll("a").forEach((a) => { const on = a.dataset.key === key; a.classList.toggle("here", on); if (on) { here = a; a.setAttribute("aria-current", "location"); } else a.removeAttribute("aria-current"); });
    if (here && nav.scrollWidth > nav.clientWidth) {
      const left = here.offsetLeft - (nav.clientWidth - here.offsetWidth) / 2;
      nav.scrollTo({ left: Math.max(0, left), behavior: reduceMotion ? "auto" : "smooth" });
    }
  }
  addEventListener("scroll", () => { if (!navTick) navTick = requestAnimationFrame(followNav); }, { passive: true });
  addEventListener("resize", () => { navKey = null; followNav(); });

  function reveal() {
    const els = document.querySelectorAll(".stage-head, .good, .card, .sd-group");
    if (reduceMotion || !("IntersectionObserver" in window)) { els.forEach((el) => el.classList.add("in")); return; }
    if (io) io.disconnect();
    // Belt titles and their Japanese lettering play again each time a section scrolls back into view.
    else io = new IntersectionObserver((entries) => entries.forEach((en) => {
      const head = en.target.classList.contains("stage-head");
      if (en.isIntersecting) { en.target.classList.add("in"); if (!head) io.unobserve(en.target); }
      else if (head) en.target.classList.remove("in");
    }), { rootMargin: "0px 0px -8% 0px" });
    els.forEach((el, n) => { el.style.setProperty("--d", (n % 4) * 70 + "ms"); io.observe(el); });
  }

  // Splash text animation: the title writes itself in letter by letter.
  function splitTitle() {
    const h = $("#brandTitle");
    h.setAttribute("aria-label", h.textContent);
    // Letters are grouped by word, so a long title can still wrap between words on a phone.
    let i = 0;
    h.innerHTML = h.textContent.trim().split(/\s+/).map((w) => `<span class="w">${[...w].map((ch) => `<span class="ch" style="--i:${i++}">${esc(ch)}</span>`).join("")}</span>`).join(" ");
  }

  function openPlayer(id, cap, start, end, host, url) {
    // A public Facebook video plays in Facebook's own embedded player. Voice controls work with YouTube only, so they hide here.
    if (host === "facebook" && /^https:\/\/www\.facebook\.com\//.test(url || "")) {
      $("#frame").innerHTML = `<iframe src="https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&autoplay=true" id="fbFrame" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="${esc(cap)}"></iframe>`;
      $("#playerCaption").innerHTML = `${esc(cap)} · <a href="${esc(url)}" target="_blank" rel="noopener">Open on Facebook</a>`;
      $("#voiceBar").hidden = true;
      return $("#player").showModal();
    }
    $("#voiceBar").hidden = false;
    if (window.noEmbed) {
      // YouTube thumbnails failed to load (host or network blocks it), so say so in the player instead of sending people to a new tab.
      $("#frame").innerHTML = `<div class="blocked"><img src="img/nks-logo.png" alt=""><p>YouTube can't be reached from this page. It may be blocked on this network.</p></div>`;
      $("#playerCaption").textContent = cap;
      return $("#player").showModal();
    }
    // YouTube refuses to play (Error 153) when the embed request carries no referrer, so send this page's origin.
    const origin = location.origin && location.origin !== "null" ? `&origin=${encodeURIComponent(location.origin)}` : "";
    // A self-defense drill starts (and stops) at its own part of the video.
    const span = (start ? `&start=${Math.floor(start)}` : "") + (end ? `&end=${Math.ceil(end)}` : "");
    $("#frame").innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&playsinline=1&enablejsapi=1${span}${origin}" id="ytFrame" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen title="${esc(cap)}"></iframe>`;
    $("#playerCaption").innerHTML = `${esc(cap)} · <a href="https://www.youtube.com/watch?v=${encodeURIComponent(id)}${start ? `&t=${Math.floor(start)}s` : ""}" target="_blank" rel="noopener">Open on YouTube</a>`;
    $("#player").showModal();
    window.dispatchEvent(new CustomEvent("player-open"));
  }

  document.addEventListener("click", (e) => {
    const g = e.target.closest("[data-goto]");
    const card = g && document.querySelector(`.card[data-form="${CSS.escape(g.dataset.goto)}"]`);
    if (card) {
      const off = ($("#stickyTop") || $("#stageNav")).offsetHeight;
      window.scrollTo({ top: card.getBoundingClientRect().top + scrollY - off - 16, behavior: reduceMotion ? "auto" : "smooth" });
      card.classList.remove("flash-card"); void card.offsetWidth; card.classList.add("flash-card");
      return;
    }
    const t = e.target.closest(".thumb, .sd-play[data-vid], .sd-tile[data-vid]");
    if (t) { e.preventDefault(); return openPlayer(t.dataset.vid, t.dataset.cap, +t.dataset.start || 0, +t.dataset.end || 0, t.dataset.host, t.dataset.url); }
    const n = e.target.closest("#stageNav a");
    const sec = n && document.querySelector(n.getAttribute("href"));
    if (sec) {
      e.preventDefault();
      const off = ($("#stickyTop") || $("#stageNav")).offsetHeight;
      return window.scrollTo({ top: sec.getBoundingClientRect().top + scrollY - off + 2, behavior: reduceMotion ? "auto" : "smooth" });
    }
    const c = e.target.closest("#catChips button");
    if (c) { state.cat = c.dataset.cat; document.querySelectorAll("#catChips button").forEach((x) => { x.classList.toggle("on", x === c); x.setAttribute("aria-pressed", x === c); }); render(); }
  });
  $("#closePlayer").onclick = () => $("#player").close();
  $("#player").addEventListener("close", () => ($("#frame").innerHTML = ""));
  $("#player").addEventListener("click", (e) => { if (e.target.id === "player") $("#player").close(); });
  $("#search").addEventListener("input", (e) => { state.q = e.target.value.trim(); render(); });

  $("#catChips").innerHTML = ["All", "Kata", "Kobudo", "Self-defense"].map((c, i) => `<button type="button" data-cat="${c}" class="${i ? "" : "on"}" aria-pressed="${!i}">${c}</button>`).join("");

  splitTitle();

  const started = performance.now();
  fetch("data/curriculum.json").then((r) => r.json()).then((d) => {
    window.KATA_PREP(d);
    state.data = d;
    window.KATA_FORMS = d.forms;
    // Keep the logo up long enough to read, then lift it.
    setTimeout(() => {
      render();
      document.body.classList.add("loaded");
      setTimeout(() => $("#loader") && $("#loader").remove(), 900);
    }, Math.max(0, 900 - (performance.now() - started)));
  }).catch(() => { $("#loader .loader-text").textContent = "Couldn't load the curriculum. Try refreshing."; });
})();
