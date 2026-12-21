/* Guide books: a cover tile opens a book you can turn page by page.
   Click either half of the book, use the arrows or keys, or drag a corner to turn.
   Page turning uses StPageFlip (MIT, vendor/page-flip.browser.js), loaded on first open. */
(function () {
  "use strict";
  const BOOKS = {
    student: { title: "Student Guide", sub: "Northern Karate Schools, 2017", dir: "img/guides/student/", pages: 24 },
    masters: { title: "Masters Guide", sub: "Shodan to Rokudan, 2017", dir: "img/guides/masters/", pages: 26 },
  };
  const RATIO = 1159 / 1500; // page width / height
  window.GUIDE_BOOKS = BOOKS;

  const $ = (s) => document.querySelector(s);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const src = (b, i) => `${b.dir}p${String(i + 1).padStart(2, "0")}.jpg`;
  let flip = null, cur = null, libP = null;

  function lib() {
    if (window.St && window.St.PageFlip) return Promise.resolve();
    if (!libP) libP = new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = "vendor/page-flip.browser.js"; s.onload = ok; s.onerror = no;
      document.head.appendChild(s);
    });
    return libP;
  }

  // Cover tiles, drawn at the top of the Optional section by app.js.
  window.guideTiles = function () {
    return `<div class="books">${Object.entries(BOOKS).map(([k, b]) => `
      <button type="button" class="book-tile" data-book="${k}" aria-label="Open the ${b.title}">
        <span class="book-3d"><img src="${b.dir}cover.jpg" alt="" loading="lazy" width="200" height="259"><span class="book-spine"></span></span>
        <span class="book-txt"><strong>${b.title}</strong><small>${b.sub} · ${b.pages - (k === "masters" ? 2 : 1)} pages</small><em>Open the book</em></span>
      </button>`).join("")}</div>`;
  };

  function size() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const two = vw >= 760 && vw > vh * 0.95;
    const availW = vw - (two ? 120 : 24), availH = vh - (two ? 150 : 140);
    let h = Math.min(availH, (two ? availW / 2 : availW) / RATIO);
    h = Math.max(240, Math.floor(h));
    return { w: Math.floor(h * RATIO), h, two };
  }

  function build(start) {
    const b = BOOKS[cur];
    const host = $("#bookStage");
    if (flip) { try { flip.destroy(); } catch (e) { /* already gone */ } flip = null; }
    host.innerHTML = `<div class="book-flip" id="bookFlip">${Array.from({ length: b.pages }, (_, i) => `
      <div class="book-page${i === 0 || i === b.pages - 1 ? " hard" : ""}"${i === 0 || i === b.pages - 1 ? ' data-density="hard"' : ""}>
        <img src="${src(b, i)}" alt="Page ${i + 1} of the ${b.title}" ${i < 4 ? "" : 'loading="lazy"'} decoding="async" draggable="false">
      </div>`).join("")}</div>`;
    const s = size();
    const el = $("#bookFlip");
    el.style.width = (s.two ? s.w * 2 : s.w) + "px";
    el.style.height = s.h + "px";
    host.style.setProperty("--pw", s.w + "px");
    host.classList.toggle("two", s.two);
    flip = new window.St.PageFlip(el, {
      width: s.w, height: s.h, size: "fixed", autoSize: true,
      showCover: true, usePortrait: true, drawShadow: true, maxShadowOpacity: 0.45,
      flippingTime: reduce ? 300 : 900, mobileScrollSupport: true, startPage: start || 0,
    });
    flip.loadFromHTML(el.querySelectorAll(".book-page"));
    flip.on("flip", paint);
    flip.on("changeOrientation", paint);
    paint();
  }

  // Keep a closed book centred, like a real one sitting on the table.
  function paint() {
    if (!flip) return;
    const b = BOOKS[cur], i = flip.getCurrentPageIndex(), last = b.pages - 1;
    const st = $("#bookStage");
    const landscape = flip.getOrientation() === "landscape";
    st.classList.toggle("at-front", landscape && i === 0);
    st.classList.toggle("at-back", landscape && i >= last);
    let label;
    if (i === 0) label = "Cover";
    else if (i >= last) label = "Back cover";
    else if (landscape) label = `Pages ${i + 1}–${Math.min(i + 2, last)} of ${last + 1}`;
    else label = `Page ${i + 1} of ${last + 1}`;
    $("#bookCount").textContent = label;
    $("#bookPrev").disabled = i === 0;
    $("#bookNext").disabled = i >= last;
  }

  function open(key, opener) {
    cur = key;
    const b = BOOKS[key];
    $("#bookTitle").textContent = b.title;
    $("#bookCount").textContent = "Opening…";
    $("#bookStage").innerHTML = `<p class="book-loading">Opening the book…</p>`;
    $("#bookZoom").hidden = true;
    const d = $("#reader");
    d._opener = opener;
    d.showModal();
    document.documentElement.classList.add("reading");
    lib().then(() => build(0)).catch(() => { $("#bookStage").innerHTML = `<p class="book-loading">Couldn't open the book. Check your connection and try again.</p>`; });
  }

  function zoom() {
    if (!flip) return;
    const b = BOOKS[cur], i = flip.getCurrentPageIndex(), last = b.pages - 1;
    const idx = flip.getOrientation() === "landscape" && i > 0 && i < last ? [i, i + 1].filter((n) => n < last) : [i];
    $("#bookZoomPages").innerHTML = idx.map((n) => `<img src="${src(b, n)}" alt="Page ${n + 1} of the ${b.title}">`).join("");
    const z = $("#bookZoom");
    z.hidden = false; z.scrollTop = 0;
    $("#bookZoomClose").focus();
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest(".book-tile[data-book]");
    if (t) { e.preventDefault(); open(t.dataset.book, t); }
  });

  function wire() {
    const d = $("#reader");
    if (!d) return;
    $("#bookClose").onclick = () => d.close();
    $("#bookPrev").onclick = () => flip && flip.flipPrev("bottom");
    $("#bookNext").onclick = () => flip && flip.flipNext("bottom");
    $("#bookZoomBtn").onclick = zoom;
    $("#bookZoomClose").onclick = () => { $("#bookZoom").hidden = true; $("#bookZoomBtn").focus(); };
    d.addEventListener("keydown", (e) => {
      if (!$("#bookZoom").hidden) { if (e.key === "Escape") { e.preventDefault(); $("#bookZoom").hidden = true; } return; }
      if (e.key === "ArrowRight") { e.preventDefault(); flip && flip.flipNext("bottom"); }
      if (e.key === "ArrowLeft") { e.preventDefault(); flip && flip.flipPrev("bottom"); }
    });
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
    d.addEventListener("close", () => {
      if (flip) { try { flip.destroy(); } catch (err) { /* already gone */ } flip = null; }
      $("#bookStage").innerHTML = "";
      document.documentElement.classList.remove("reading");
      if (d._opener) d._opener.focus();
    });
    let rt;
    window.addEventListener("resize", () => {
      if (!d.open || !flip) return;
      clearTimeout(rt);
      rt = setTimeout(() => { const i = flip.getCurrentPageIndex(); build(i); }, 200);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire); else wire();
})();
