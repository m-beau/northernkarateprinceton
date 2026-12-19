// Mountain climb header: each belt, white to Rokudan, is a ledge on the way to the peak.
// The karateka climbs as you scroll: the further down the page you read, the higher up the mountain they are,
// and their belt changes colour as they reach each ledge.
(function () {
  const T = window.RANK_TITLES || {};
  const LEVELS = (window.CLIMB_LEVELS || []).map((L) => ({ ...L, name: L.short, title: T[L.key] || "" }));
  if (!LEVELS.length) return;

  // Ledge positions in the 1200 x 300 scene, from the valley floor to the summit.
  const H = 300;
  // The mountain's left slope, valley to summit. Ledges sit evenly along it, just inside the rock.
  const SLOPE = [[40, 280], [180, 252], [320, 226], [440, 194], [560, 160], [660, 124], [770, 86], [860, 40], [900, 28]];
  const slopeY = (x) => { for (let k = 1; k < SLOPE.length; k++) if (x <= SLOPE[k][0]) { const [x1, y1] = SLOPE[k - 1], [x2, y2] = SLOPE[k]; return y1 + (y2 - y1) * (x - x1) / (x2 - x1); } return 28; };
  const PTS = LEVELS.map((_, i) => { const x = Math.round(90 + i * (868 - 90) / (LEVELS.length - 1)); return [x, Math.round(slopeY(x) + 5)]; });
  const LAST = PTS.length - 1;
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  const root = document.getElementById("climb");
  if (!root) return;

  const ledges = PTS.map(([x, y], i) => {
    const L = LEVELS[i];
    const fill = L.kohaku ? "url(#kohaku)" : L.redBlack ? "url(#godan)" : L.belt;
    return `<g class="ledge" data-level="${i}" tabindex="0" role="button" aria-label="${L.name}${L.title ? ", " + L.title : ""}">
      <path class="ledge-face" d="M${x - 22} ${y} h44 l-4 8 h-36 z"/>
      <rect class="ledge-top" x="${x - 22}" y="${y - 3}" width="44" height="4" rx="2"/>
      <g class="flag" transform="translate(${x + 15} ${y - 3})"><line y2="-22"/><path d="M0 -22 l14 4.5 -14 4.5z" style="fill:${fill}"/>${L.kyu && L.stripes ? `<line class="flag-adv" x1="0.5" y1="-17.5" x2="13" y2="-17.5"/>` : ""}</g>
      <g class="ledge-earned" transform="translate(${x - 15} ${y - 12})"><circle r="6.5"/><path d="M-3 0 l2.2 2.4 4-4.6"/></g>
      <text class="ledge-name" x="${x}" y="${y + 20}" text-anchor="middle">${L.name}</text>
    </g>`;
  }).join("");

  const pathD = "M" + PTS.map((p) => p.join(" ")).join(" L");

  root.innerHTML = `
  <div class="climb-scene" id="climbScene">
    <svg id="climbSvg" viewBox="0 0 1200 ${H}" preserveAspectRatio="xMidYMax slice" role="group" aria-label="A karateka climbing a mountain, one ledge for each belt">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="sky1"/><stop offset="1" class="sky2"/></linearGradient>
        <linearGradient id="mtnGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="mtn1"/><stop offset="1" class="mtn2"/></linearGradient>
        <linearGradient id="gi" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9d9d4"/></linearGradient>
        <linearGradient id="giRed" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d8283a"/><stop offset="1" stop-color="#a3151f"/></linearGradient>
        <linearGradient id="giBlack" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#34343a"/><stop offset="1" stop-color="#16161a"/></linearGradient>
        <pattern id="kohaku" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="3" height="6" fill="#c8102e"/><rect x="3" width="3" height="6" fill="#fff"/></pattern>
        <pattern id="godan" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="2.5" height="5" fill="#c8102e"/><rect x="2.5" width="2.5" height="5" fill="#141414"/></pattern>
        <pattern id="godanT1" width="6" height="3.6" patternUnits="userSpaceOnUse" patternTransform="translate(0 1.9)"><rect width="6" height="1.8" fill="#c8102e"/><rect y="1.8" width="6" height="1.8" fill="#141414"/></pattern>
        <pattern id="godanT2" width="6" height="3.6" patternUnits="userSpaceOnUse" patternTransform="rotate(-20.5) translate(0 1.26)"><rect width="6" height="1.8" fill="#c8102e"/><rect y="1.8" width="6" height="1.8" fill="#141414"/></pattern>
        <pattern id="kohakuT1" width="6" height="3.6" patternUnits="userSpaceOnUse" patternTransform="translate(0 1.9)"><rect width="6" height="1.8" fill="#c8102e"/><rect y="1.8" width="6" height="1.8" fill="#fff"/></pattern>
        <pattern id="kohakuT2" width="6" height="3.6" patternUnits="userSpaceOnUse" patternTransform="rotate(-20.5) translate(0 1.26)"><rect width="6" height="1.8" fill="#c8102e"/><rect y="1.8" width="6" height="1.8" fill="#fff"/></pattern>
      </defs>
      <rect x="-2000" y="-200" width="5200" height="${H + 200}" fill="url(#sky)"/>
      <circle class="sun" cx="1010" cy="74" r="46"/>
      <g class="clouds"><ellipse cx="200" cy="70" rx="90" ry="14"/><ellipse cx="560" cy="48" rx="120" ry="12"/><ellipse cx="1080" cy="120" rx="100" ry="13"/><ellipse cx="-260" cy="96" rx="110" ry="12"/><ellipse cx="1460" cy="60" rx="110" ry="12"/></g>
      <path class="mtn-far" d="M-2000 300 L-2000 210 L-600 190 L-380 140 L-200 180 L0 200 L120 150 L230 190 L360 120 L470 170 L600 110 L700 150 L1000 90 L1100 140 L1200 110 L1380 150 L1560 120 L1800 170 L3200 190 L3200 300 Z"/>
      <path class="mtn" fill="url(#mtnGrad)" d="M-2000 300 L-2000 292 L-300 290 L0 284 L40 280 L180 252 L320 226 L440 194 L560 160 L660 124 L770 86 L860 40 L900 28 L945 52 L1030 110 L1120 170 L1200 210 L1360 250 L1600 274 L3200 286 L3200 300 Z"/>
      <path class="mtn-shade" d="M900 28 L945 52 L1030 110 L1120 170 L1200 210 L1360 250 L1600 274 L1600 300 L960 300 L930 160 Z"/>
      <path class="snow" d="M860 40 L900 28 L945 52 L925 58 L910 50 L895 62 L878 52 Z"/>
      <path class="trail" d="${pathD}"/>
      <path class="trail-done" id="trailDone" d="${pathD}"/>
      ${ledges}
      <g id="karateka" class="karateka">
        <ellipse class="k-shadow" cx="1" cy="0.6" rx="12" ry="2.2"/>
        <g id="kBody">
          <g id="armB" class="limb back" transform="translate(0.6 -53.4)">
            <path class="sleeve" d="M-3 -1.6 C-3.3 3.5 -3.1 7.5 -2.8 11 L2.8 11 C3.1 7.5 3.3 3.5 3 -1.6 Z"/>
            <g class="elbow" transform="translate(0 10.4)">
              <path class="sleeve" d="M-2.7 -0.4 L-2.4 6.2 L2.4 6.2 L2.7 -0.4 Z"/>
              <path class="skin" d="M-1.7 5.6 L-1.5 8.6 L1.5 8.6 L1.7 5.6 Z"/>
              <ellipse class="skin fist" cx="0.3" cy="10" rx="2.3" ry="2.5"/>
            </g>
          </g>
          <g id="legB" class="limb back" transform="translate(-0.6 -32)">
            <path class="pant" d="M-4.1 -1.2 C-4.5 5 -4.1 10 -3.3 15.6 L3.5 15.6 C4.1 10 4.5 5 4.3 -1.2 Z"/>
            <g class="knee" transform="translate(0 15)">
              <path class="pant" d="M-3.3 -0.6 C-3.6 5 -3.4 9.5 -3 13.4 L3.4 13.4 C3.8 9.5 3.8 5 3.5 -0.6 Z"/>
              <path class="hem" d="M-3 13.2 L3.4 13.2"/>
              <g class="ankle" transform="translate(0 14)">
                <path class="skin" d="M-2.3 -1.2 L2.4 -1.2 L2.9 0.6 C5.2 0.8 7.4 1.3 7.6 2.2 L7.6 3 L-2.6 3 C-2.9 1.6 -2.7 0 -2.3 -1.2 Z"/>
              </g>
            </g>
          </g>
          <g id="legF" class="limb" transform="translate(0.6 -32)">
            <path class="pant" d="M-4.2 -1.2 C-4.6 5 -4.2 10 -3.4 15.6 L3.6 15.6 C4.2 10 4.6 5 4.4 -1.2 Z"/>
            <path class="crease" d="M0.6 1 C0.8 6 0.8 10 0.4 15"/>
            <g class="knee" transform="translate(0 15)">
              <path class="pant" d="M-3.4 -0.6 C-3.7 5 -3.5 9.5 -3.1 13.4 L3.5 13.4 C3.9 9.5 3.9 5 3.6 -0.6 Z"/>
              <path class="crease" d="M0.4 1 C0.6 5 0.6 9 0.3 12.6"/>
              <path class="hem" d="M-3.1 13.2 L3.5 13.2"/>
              <g class="ankle" transform="translate(0 14)">
                <path class="skin" d="M-2.4 -1.2 L2.5 -1.2 L3 0.6 C5.4 0.8 7.6 1.3 7.8 2.2 L7.8 3 L-2.7 3 C-3 1.6 -2.8 0 -2.4 -1.2 Z"/>
                <path class="toe" d="M5.6 1.2 L5.8 2.8"/>
              </g>
            </g>
          </g>
          <g id="upper">
            <path class="skin neck" d="M-0.6 -59.6 L3.4 -59.6 L3.6 -54.6 L-0.8 -54.6 Z"/>
            <path class="jacket" d="M-0.8 -57.4 C-4.4 -57 -6.6 -55 -6.9 -51.4 C-7.3 -44 -7.4 -35.6 -7.8 -23.2 L8 -23.2 C7.8 -30.8 7.5 -39.8 7.1 -47 C6.9 -52 5.2 -56.2 2.6 -57.4 L1 -53.2 Z"/>
            <path class="jacket-shade" d="M-6.9 -51.4 C-7.3 -44 -7.4 -35.6 -7.8 -23.2 L-3.4 -23.2 C-3.6 -33 -3.8 -43 -4.4 -55.6 C-5.8 -54.6 -6.7 -53.2 -6.9 -51.4 Z"/>
            <path class="fold" d="M-6 -45 C-3.4 -44 -1 -43.4 1.6 -44 M-6.6 -28.4 C-2 -27.8 3 -27.8 7.6 -28.4 M3.4 -46 C4.4 -42 5.2 -40 6.4 -38"/>
            <path class="lapel" d="M2.6 -57.4 L1 -53.2 L6.6 -37"/>
            <path class="lapel-edge" d="M2.6 -57.4 C4.4 -51 5.6 -45 7 -37.4"/>
            <rect class="belt" x="-7.6" y="-36.6" width="16.2" height="3.6" rx="0.8"/>
            <rect class="belt-adv" x="-7.6" y="-35.2" width="16.2" height="0.8"/>
            <path class="belt knot" d="M6.6 -37.2 C9.6 -37.6 10.6 -35.8 9.8 -34.2 C8.8 -33 6.8 -33.4 6.4 -35 Z"/>
            <g id="beltTails" transform="translate(8.2 -34.2)">
              <path class="belt tail2" d="M0 0 C1.4 3.2 2.6 6.4 3.6 9.6 L5.8 8.8 C4.7 5.8 3.4 2.6 1.8 -0.4 Z"/>
              <path class="belt tail1" d="M-1.3 0 C-1.3 3.6 -1.5 7.2 -1.9 10.8 L0.9 11 C1.3 7.2 1.4 3.6 1.3 0 Z"/>
              <path class="belt-adv tail-adv" d="M0.95 0.2 C2.2 3.3 3.4 6.4 4.5 9.4"/><path class="belt-adv tail-adv" d="M0 0.2 C0 3.7 -0.2 7.2 -0.5 10.8"/>
              <g id="danBars"><rect x="-1.7" y="9.2" width="2.7" height="1"/><rect x="-1.6" y="7.6" width="2.7" height="1"/><rect x="-1.5" y="6" width="2.7" height="1"/><rect x="-1.4" y="4.4" width="2.7" height="1"/><rect x="-1.4" y="2.8" width="2.7" height="1"/></g>
            </g>
            <g class="head">
              <path class="skin" d="M-3.6 -62.6 C-3.8 -66.6 -1 -68.4 2 -68.2 C5.2 -68 7.2 -65.8 7.2 -62.8 C7.2 -61.6 7.6 -61 8 -60.4 C7.6 -60 7 -59.8 6.9 -59.2 C6.6 -57.8 5.4 -57 3.8 -57 C1 -57 -3.4 -58.6 -3.6 -62.6 Z"/>
              <ellipse class="ear" cx="0.6" cy="-62" rx="1.2" ry="1.7"/>
              <path class="brow" d="M4.4 -64.4 L6.6 -64.2"/>
              <ellipse class="eye" cx="5.5" cy="-62.9" rx="0.55" ry="0.75"/>
              <path class="mouth" d="M5.4 -59.2 L6.6 -59.3"/>
              <path class="age-lines" d="M6.9 -62.2 L7.5 -61.8 M6.8 -61.6 L7.4 -61.1 M4.2 -60.8 C4.6 -60.2 5 -60 5.3 -59.9" fill="none" stroke="#8a5a3e" stroke-width=".3" stroke-linecap="round" style="opacity:0"/>
              <path class="hair" d="M-3.8 -61.6 C-4.8 -66.6 -1.6 -69.2 2.2 -68.8 C5.6 -68.6 7.6 -66.6 7.3 -64.4 C5.4 -65.6 2.4 -65.8 0.4 -64.6 C-0.6 -63.6 -1.2 -61.8 -1.6 -59.6 C-2.8 -59.8 -3.5 -60.4 -3.8 -61.6 Z"/>
              <path class="hachimaki" d="M-4.2 -65 C-0.6 -66.2 3.6 -66.4 7.2 -65.2 L7.2 -63.6 C3.6 -64.8 -0.6 -64.6 -4.2 -63.4 Z"/>
              <g class="hachi-tails"><path class="hachimaki" d="M-4 -64.4 C-6.6 -65 -9.2 -63.8 -11.6 -62 L-10.6 -60.8 C-8.4 -62.4 -6.2 -63.4 -3.8 -63.2 Z"/><path class="hachimaki" d="M-4 -63.8 C-6.6 -63 -8.6 -61 -10.2 -58.8 L-9 -58 C-7.6 -60 -6 -61.8 -3.8 -62.6 Z"/></g>
            </g>
          </g>
          <g id="armF" class="limb" transform="translate(2.4 -53.4)">
            <path class="sleeve" d="M-3.2 -1.6 C-3.5 3.5 -3.3 7.5 -3 11 L3 11 C3.3 7.5 3.5 3.5 3.2 -1.6 Z"/>
            <path class="fold" d="M-2.8 5 C-1 5.6 1 5.6 2.8 5"/>
            <g class="elbow" transform="translate(0 10.4)">
              <path class="sleeve" d="M-2.9 -0.4 L-2.6 6.2 L2.6 6.2 L2.9 -0.4 Z"/>
              <path class="skin" d="M-1.8 5.6 L-1.6 8.6 L1.6 8.6 L1.8 5.6 Z"/>
              <ellipse class="skin fist" cx="0.3" cy="10.1" rx="2.5" ry="2.7"/>
              <path class="knuckle" d="M1.6 9 C2.4 9.6 2.4 10.8 1.6 11.4"/>
            </g>
          </g>
        </g>
      </g>

    </svg>
  </div>
  <div class="climb-bar">
    <button class="climb-zoom" id="climbZoom" aria-pressed="false" title="See the whole mountain"><span class="z-ico" aria-hidden="true">⤢</span><span class="z-txt">Whole mountain</span></button>
    <button class="climb-toggle" id="climbToggle" aria-expanded="true" aria-controls="climbScene" title="Hide the climb"><span class="t-txt">Hide</span><span class="t-ico" aria-hidden="true">⌃</span></button>
  </div>`;

  const svg = document.getElementById("climbSvg");
  const fig = document.getElementById("karateka");
  const done = document.getElementById("trailDone");
  // Length along the trail at each ledge, so the red "climbed" line can follow the karateka.
  const AT = [0];
  for (let i = 1; i < PTS.length; i++) AT.push(AT[i - 1] + Math.hypot(PTS[i][0] - PTS[i - 1][0], PTS[i][1] - PTS[i - 1][1]));
  const TOTAL = AT[LAST];

  let pos = 0, target = 0, anim = null, shown = -1, dir = 1, fx = PTS[0][0], fy = PTS[0][1];

  const J = {};
  ["kBody", "upper", "beltTails", "armF", "armB", "legF", "legB"].forEach((id) => (J[id] = document.getElementById(id)));
  const sub = (el, c) => el && el.querySelector(c);
  const KNEE = { F: sub(J.legF, ".knee"), B: sub(J.legB, ".knee") }, ANK = { F: sub(J.legF, ".ankle"), B: sub(J.legB, ".ankle") };
  const ELB = { F: sub(J.armF, ".elbow"), B: sub(J.armB, ".elbow") };
  // Keep each joint's resting position from the drawing, and add the rotation on top of it.
  [J.armF, J.armB, J.legF, J.legB, KNEE.F, KNEE.B, ANK.F, ANK.B, ELB.F, ELB.B].forEach((el) => { if (el) el._t = ((el.getAttribute("transform") || "").match(/translate\([^)]*\)/) || [""])[0]; });
  const rot = (el, a, cx = 0, cy = 0) => el && el.setAttribute("transform", `${el._t} rotate(${a.toFixed(2)} ${cx} ${cy})`);

  // The climber grows up on the way: a toddler at white belt, a child by green, a teenager by purple,
  // a grown adult at black belt, greying from Sandan, grey at Godan and white-haired at Rokudan,
  // with a slight stoop at the dan ranks. No beard or other gendered features, so anyone can see themselves in it.
  const AGE = LEVELS.map((L, i) => {
    const rank = (k) => LEVELS.findIndex((x) => x.key === k);
    const at = (k) => { const r = rank(k); return r >= 0 && i >= r; };
    return {
      size: Math.min(1, 0.46 + i * 0.054),
      head: Math.max(1, 1.8 - i * 0.08),
      hair: at("6th") ? "#dcd9d2" : at("Godan (5th)") ? "#b4b1ac" : at("Yondan (4th)") ? "#85827d" : at("Sandan (3rd)") ? "#4f4c48" : "#1a1a1a",
      lines: at("Sandan (3rd)"),
      lean: at("6th") ? 6 : at("Godan (5th)") ? 3.5 : at("Yondan (4th)") ? 1.5 : 0,
    };
  });
  let lean = 0;
  function paintAge(i) {
    const A = AGE[i] || AGE[0], head = fig.querySelector(".head");
    if (head) head.setAttribute("transform", `translate(1.7 -58) scale(${A.head.toFixed(3)}) translate(-1.7 58)`);
    fig.querySelectorAll(".hair").forEach((h) => { h.style.fill = A.hair; h.style.stroke = A.hair === "#1a1a1a" ? "" : "rgba(60,50,40,.45)"; h.style.strokeWidth = ".35"; });
    fig.querySelectorAll(".brow").forEach((b) => (b.style.stroke = A.hair === "#1a1a1a" ? "" : A.hair));
    const show = (sel, on) => fig.querySelectorAll(sel).forEach((el) => (el.style.opacity = on ? 1 : 0));
    show(".age-lines", A.lines);
    lean = A.lean;
    pose();
  }

  function paintBelt(i) {
    paintAge(i);
    const L = LEVELS[i];
    fig.querySelectorAll(".belt").forEach((b) => b.setAttribute("fill", L.belt));
    // Godan and Rokudan: the belt round the waist has blocks; past the knot the hanging ends carry bands across them (Godan red and black, Rokudan red and white).
    const tails = L.redBlack ? "godanT" : L.kohaku ? "kohakuT" : "";
    if (tails) { fig.querySelector(".tail1")?.setAttribute("fill", `url(#${tails}1)`); fig.querySelector(".tail2")?.setAttribute("fill", `url(#${tails}2)`); }
    // Dan grades show gold bars on the belt end. Advanced kyu belts have a black line along the middle of the belt.
    const adv = !!(L.kyu && L.stripes);
    fig.querySelectorAll("#danBars rect").forEach((r, n) => { r.style.opacity = !adv && n < (L.stripes || 0) ? 1 : 0; r.style.fill = L.gold ? "#d4a72c" : "#111"; });
    fig.querySelectorAll(".belt-adv").forEach((el) => (el.style.opacity = adv ? 1 : 0));

    fig.classList.toggle("white-belt", L.key === "White");
    // Gi colour by grade: white at white belt, red from yellow belt, black from brown belt onward.
    const brownAt = LEVELS.findIndex((l) => l.key === "Brown");
    const giBlack = brownAt >= 0 && i >= brownAt, giRed = !giBlack && L.key !== "White";
    fig.classList.toggle("gi-red", giRed); fig.classList.toggle("gi-black", giBlack);
    root.querySelectorAll(".ledge").forEach((g) => { g.classList.toggle("reached", +g.dataset.level <= i); g.classList.toggle("current", +g.dataset.level === i); });
  }

  // Walk cycle: the legs, arms and belt move with the distance walked, so the steps match the climb.
  let phase = 0, amp = 0;
  function pose() {
    const s = Math.sin(phase), c = Math.cos(phase);
    const leg = (k, ph) => {
      const sn = Math.sin(ph), cs = Math.cos(ph);
      const thigh = -26 * sn * amp, knee = amp * (5 + 38 * Math.max(0, cs) ** 2);
      rot(k === "F" ? J.legF : J.legB, thigh, 0, 0); rot(KNEE[k], knee, 0, 0); rot(ANK[k], -(thigh + knee) * 0.7, 0, 0);
    };
    leg("F", phase); leg("B", phase + Math.PI);
    const arm = (k, sh) => { rot(k === "F" ? J.armF : J.armB, 22 * sh * amp, 0, 0); rot(ELB[k], -(8 + (12 + 14 * Math.max(0, -sh)) * amp), 0, 0); };
    arm("F", s); arm("B", -s);
    if (J.kBody) J.kBody.setAttribute("transform", `translate(0 ${(-1.4 * amp * Math.abs(c)).toFixed(2)})`);
    if (J.upper) J.upper.setAttribute("transform", `rotate(${(4 * amp + lean).toFixed(2)} 0 -32)`);
    if (J.beltTails) J.beltTails.setAttribute("transform", `translate(8.2 -34.2) rotate(${(4 + 8 * Math.sin(2 * phase) * amp).toFixed(2)})`);
  }

  // Horse stance punch (kiba-dachi choku-zuki) when the climber settles after earning a new belt.
  // s: how far into the stance, p: how far the front punch is out.
  const lerp = (a, b, t) => a + (b - a) * t;
  function poseStance(s, p) {
    const th = 34 * s;
    rot(J.legF, -th); rot(KNEE.F, th); rot(ANK.F, 0);
    rot(J.legB, th); rot(KNEE.B, -th); rot(ANK.B, 0);
    // Front arm: from the hip chamber out to a straight punch at shoulder height. Back arm pulls to the hip.
    rot(J.armF, lerp(lerp(0, 38, s), -88, p)); rot(ELB.F, lerp(lerp(-8, -128, s), 0, p));
    rot(J.armB, lerp(0, 38, s)); rot(ELB.B, lerp(-8, -128, s));
    if (J.kBody) J.kBody.setAttribute("transform", `translate(0 ${(2.8 * s).toFixed(2)})`);
    if (J.upper) J.upper.setAttribute("transform", `rotate(${(-2 * p + lean * (1 - p)).toFixed(2)} 0 -32)`);
    if (J.beltTails) J.beltTails.setAttribute("transform", `translate(8.2 -34.2) rotate(${(4 + 10 * p * Math.max(0, 1 - p)).toFixed(2)})`);
  }
  let punchT = -1, punched = -1;
  const PUNCH = 950;
  function punchFrame(t) {
    const e = (x) => x < 0 ? 0 : x > 1 ? 1 : 1 - Math.pow(1 - x, 3);
    const s = t < 760 ? e(t / 180) : 1 - e((t - 760) / 190);
    const p = t < 260 ? 0 : t < 760 ? e((t - 260) / 110) : 1 - e((t - 760) / 170);
    poseStance(s, p);
  }

  // The camera starts zoomed in on the climber and follows them. "Whole mountain" eases out to show every ledge.
  let whole = false;
  let cam = null, introK = 0;
  function camera(snap) {
    const r = svg.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const ratio = r.width / r.height;
    root.classList.toggle("narrow", ratio < 4);
    let w, h, x, y;
    if (whole) {
      w = Math.max(1000, H * ratio); h = w / ratio; x = 480 - w / 2; y = H - h;
    } else {
      h = Math.min(H, Math.max(96, 520 / ratio)); w = h * ratio;
      x = Math.max(-200, Math.min(1300 - w, fx - w * 0.5));
      y = Math.max(-40, Math.min(H - h, fy - 30 - h * 0.45));
    }
    if (!cam || snap || reduce) cam = { x, y, w, h };
    else { const k = introK || 0.14; cam.x += (x - cam.x) * k; cam.y += (y - cam.y) * k; cam.w += (w - cam.w) * k; cam.h += (h - cam.h) * k; }
    svg.setAttribute("viewBox", `${cam.x.toFixed(1)} ${cam.y.toFixed(1)} ${cam.w.toFixed(1)} ${cam.h.toFixed(1)}`);
    root.classList.toggle("whole", whole);
    const moving = Math.abs(x - cam.x) + Math.abs(y - cam.y) + Math.abs(w - cam.w) > 0.5;
    if (!moving) introK = 0;
    return moving;
  }

  function place(p) {
    const i = Math.min(LAST - 1, Math.floor(p)), t = p - i;
    const [x1, y1] = PTS[i], [x2, y2] = PTS[i + 1];
    fx = x1 + (x2 - x1) * t; fy = y1 + (y2 - y1) * t - 3;
    const sc = 0.9 * AGE[Math.min(LAST, Math.floor(p + 0.04))].size;
    fig.setAttribute("transform", `translate(${fx.toFixed(1)} ${fy.toFixed(1)}) scale(${sc * dir} ${sc})`);
    const len = AT[i] + (AT[i + 1] - AT[i]) * t;
    done.style.strokeDasharray = `${len.toFixed(1)} ${TOTAL + 10}`;
    // The belt changes once the climber steps onto a ledge.
    const lvl = Math.min(LAST, Math.floor(p + 0.04));
    if (lvl !== shown) {
      const up = lvl > shown && shown >= 0;
      shown = lvl; paintBelt(lvl);
      if (up && !reduce) { fig.classList.remove("levelup"); void fig.getBBox(); fig.classList.add("levelup"); }
    }
    return camera();
  }

  // Ease the climber toward where the reader is on the page.
  function run() {
    if (reduce) { pos = target; place(pos); camera(true); return; }
    if (anim) return;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(64, now - last); last = now;
      const d = target - pos;
      if (punchT >= 0) {
        const t = now - punchT;
        if (t < PUNCH) { punchFrame(t); camera(); anim = requestAnimationFrame(step); return; }
        punchT = -1;
      }
      if (Math.abs(d) <= 0.002 && amp < 0.08 && shown > punched) {
        punched = shown; amp = 0; punchT = now; punchFrame(0); anim = requestAnimationFrame(step); return;
      }
      if (shown < punched) punched = shown;
      if (Math.abs(d) > 0.002) {
        dir = d < 0 ? -1 : 1;
        // Glide most of the way, but cap the speed so a big jump still reads as a climb.
        const move = Math.sign(d) * Math.min(Math.abs(d), Math.max(Math.abs(d) * dt / 220, dt / 2400), dt / 300);
        pos += move;
        const i = Math.min(LAST - 1, Math.floor(pos));
        phase += Math.abs(move) * Math.hypot(PTS[i + 1][0] - PTS[i][0], PTS[i + 1][1] - PTS[i][1]) * 0.12;
        amp = Math.min(1, amp + dt / 180);
      } else {
        pos = target;
        amp = Math.max(0, amp - dt / 220);
        if (amp > 0) phase += dt * 0.004;
      }
      pose();
      const camMoving = place(pos);
      if (pos !== target || camMoving || amp > 0) anim = requestAnimationFrame(step);
      else anim = null;
    };
    anim = requestAnimationFrame(step);
  }

  const zoom = document.getElementById("climbZoom");
  zoom.addEventListener("click", () => {
    whole = !whole;
    zoom.setAttribute("aria-pressed", String(whole));
    zoom.title = whole ? "Zoom back in on the climber" : "See the whole mountain";
    zoom.querySelector(".z-txt").textContent = whole ? "Zoom in" : "Whole mountain";
    zoom.querySelector(".z-ico").textContent = whole ? "⤡" : "⤢";
    camera(reduce); run();
  });

  const toggle = document.getElementById("climbToggle");
  function setCollapsed(c) {
    root.classList.toggle("collapsed", c);
    toggle.setAttribute("aria-expanded", String(!c));
    toggle.title = c ? "Show the climb" : "Hide the climb";
    toggle.querySelector(".t-txt").textContent = c ? "Show the climb" : "Hide";
    try { localStorage.setItem("climb-collapsed", c ? "1" : "0"); } catch (e) {}
    if (!c) requestAnimationFrame(() => camera(true));
  }
  toggle.addEventListener("click", () => setCollapsed(!root.classList.contains("collapsed")));
  try { if (localStorage.getItem("climb-collapsed") === "1") setCollapsed(true); } catch (e) {}

  const stickyH = () => (document.getElementById("stickyTop") || root).offsetHeight;
  function go(i) {
    const L = LEVELS[i];
    const sec = L.key && document.querySelector(`.stage[data-key="${CSS.escape(L.key)}"]`);
    if (sec) window.scrollTo({ top: sec.getBoundingClientRect().top + scrollY - stickyH() + 2, behavior: reduce ? "auto" : "smooth" });
    else { target = i; run(); }
  }
  root.addEventListener("click", (e) => { const g = e.target.closest(".ledge"); if (g) go(+g.dataset.level); });
  root.addEventListener("keydown", (e) => { const g = e.target.closest(".ledge"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); go(+g.dataset.level); } });

  // Where the reader is: a reading line just under the sticky header. The climber is at a ledge when that
  // belt's stage reaches the line, and part of the way to the next ledge in between.
  // Optional forms and self defence are side paths, so they don't move the climber.
  function onScroll() {
    const line = stickyH() + 80;
    const maxS = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const marks = [{ i: 0, a: 0 }];
    document.querySelectorAll(".stage[data-key]").forEach((s) => {
      const idx = LEVELS.findIndex((L) => L.key === s.dataset.key);
      if (idx > 0) marks.push({ i: idx, a: Math.max(1, s.getBoundingClientRect().top + scrollY - line) });
    });
    marks.sort((m, n) => m.a - n.a);
    // Stages near the bottom may never reach the line, so squeeze them into the scroll that's left.
    for (let k = marks.length - 1, cap = maxS; k > 0; k--) {
      marks[k].a = Math.min(marks[k].a, cap);
      cap = marks[k].a - 30;
    }
    const s = scrollY;
    let p = marks[marks.length - 1].i;
    for (let k = 0; k < marks.length - 1; k++) {
      const m = marks[k], n = marks[k + 1];
      if (s < n.a) {
        const f = n.a > m.a ? Math.max(0, (s - m.a) / (n.a - m.a)) : 1;
        p = m.i + (n.i - m.i) * f;
        break;
      }
    }
    target = Math.max(0, Math.min(LAST, p));
    run();
  }
  let ticking = false;
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; onScroll(); }); } }, { passive: true });
  addEventListener("resize", () => { camera(true); onScroll(); });
  window.climbGo = go;
  // Belts whose kata are all stamped get a gold mark on their ledge.
  window.climbEarned = (keys) => root.querySelectorAll(".ledge").forEach((g) => g.classList.toggle("earned", keys.includes(LEVELS[+g.dataset.level].key)));
  window.climbRefresh = () => { onScroll(); paintBelt(shown < 0 ? 0 : shown); };

  place(0);
  paintBelt(0);
  shown = 0;
  punched = 0;
  // On load the whole mountain shows first, then the view drifts slowly in on the white belt climber.
  if (reduce) camera(true);
  else {
    whole = true; camera(true); whole = false;
    setTimeout(() => { introK = 0.022; place(pos); run(); }, 900);
  }
})();
