// Hands-free voice control for the video window, so a student can follow along without touching the screen.
// Speech is recognised by the browser (Web Speech API): Chrome, Edge and Safari. Firefox doesn't offer it.
// The video is controlled through YouTube's embed messages (enablejsapi=1), with no extra script to load.
(function () {
  const bar = document.getElementById("voiceBar"), dlg = document.getElementById("player");
  if (!bar || !dlg) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];
  const YT = "https://www.youtube-nocookie.com";

  // ---------- Talking to the YouTube player ----------
  let yt = { time: 0, rate: 1, state: -1, muted: false, duration: 0 };
  const frame = () => document.getElementById("ytFrame");
  function cmd(func, args = []) { const f = frame(); if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ event: "command", func, args }), YT); }
  function listen() { const f = frame(); if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ event: "listening", id: "ytFrame", channel: "widget" }), YT); }
  window.addEventListener("message", (e) => {
    if (!/youtube(-nocookie)?\.com$/.test(new URL(e.origin).hostname)) return;
    let d; try { d = typeof e.data === "string" ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    const info = d && d.info;
    if (!info) return;
    if (typeof info.currentTime === "number") yt.time = info.currentTime;
    if (typeof info.playbackRate === "number") yt.rate = info.playbackRate;
    if (typeof info.playerState === "number") yt.state = info.playerState;
    if (typeof info.duration === "number") yt.duration = info.duration;
    if (typeof info.muted === "boolean") yt.muted = info.muted;
  });
  const seek = (t) => { yt.time = Math.max(0, yt.duration ? Math.min(yt.duration - 1, t) : t); cmd("seekTo", [yt.time, true]); };
  const setRate = (r) => { yt.rate = r; cmd("setPlaybackRate", [r]); };
  const rateLabel = (r) => (r === 1 ? "normal speed" : `${r}× speed`);

  // ---------- Commands ----------
  const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60 };
  const secondsIn = (t) => { const m = t.match(/(\d+|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|sixty)\s*(second|sec|minute|min)?/); if (!m) return null; const n = +m[1] || WORDS[m[1]]; return /^min/.test(m[2] || "") ? n * 60 : n; };
  let lastMark = 0;
  const COMMANDS = [
    { say: "Pause", re: /\b(pause|stop|wait|hold( on)?|freeze)\b/, run: () => { cmd("pauseVideo"); return "Paused"; } },
    { say: "Play", re: /\b(play|resume|continue|go( on)?|keep going|unpause)\b/, run: () => { cmd("playVideo"); return "Playing"; } },
    { say: "Slow down", re: /\b(slow( it)? down|slower|slow motion|half speed)\b/, run: (t) => { const r = /half|motion/.test(t) ? 0.5 : RATES[Math.max(0, RATES.indexOf(nearest(yt.rate)) - 1)]; setRate(r); return `Slowed to ${rateLabel(r)}`; } },
    { say: "Speed up", re: /\b(speed( it)? up|faster|double speed)\b/, run: (t) => { const r = /double/.test(t) ? 2 : RATES[Math.min(RATES.length - 1, RATES.indexOf(nearest(yt.rate)) + 1)]; setRate(r); return `Sped up to ${rateLabel(r)}`; } },
    { say: "Normal speed", re: /\b(normal|regular|full) speed\b/, run: () => { setRate(1); return "Back to normal speed"; } },
    { say: "Fast forward", re: /\b(fast forward|skip( ahead)?|forward|jump ahead|ahead)\b/, run: (t) => { const s = secondsIn(t) || 10; seek(yt.time + s); return `Forward ${s} seconds`; } },
    { say: "Go back", re: /\b(go back|back|rewind|back up)\b/, run: (t) => { const s = secondsIn(t) || 10; seek(yt.time - s); return `Back ${s} seconds`; } },
    { say: "Repeat that", re: /\b(repeat( that)?|again|one more time|show me again)\b/, run: () => { seek(yt.time - 5); cmd("playVideo"); return "Replaying the last 5 seconds"; } },
    { say: "Start over", re: /\b(start over|restart|from the (top|start|beginning)|beginning)\b/, run: () => { seek(0); cmd("playVideo"); return "Starting over"; } },
    { say: "Mark this", re: /\b(mark( this| it)?|save (this|my) (spot|place)|bookmark)\b/, run: () => { lastMark = yt.time; return `Marked ${clock(lastMark)}`; } },
    { say: "Go to mark", re: /\b(go to (the )?mark|back to (the )?mark|my (spot|place))\b/, run: () => { seek(lastMark); cmd("playVideo"); return `Back to your mark at ${clock(lastMark)}`; } },
    { say: "Mute", re: /\b(mute|quiet|silence)\b/, run: () => { cmd("mute"); return "Muted"; } },
    { say: "Unmute", re: /\b(unmute|sound on|volume on)\b/, run: () => { cmd("unMute"); return "Sound on"; } },
    { say: "Close video", re: /\b(close( the)? video|close|done|exit|i'?m finished)\b/, run: () => { setTimeout(() => dlg.close(), 400); return "Closing the video"; } },
    { say: "Stop listening", re: /\b(stop listening|mic off|microphone off|turn off( the)? mic)\b/, run: () => { stop(); return "Mic off"; } },
    { say: "What can I say", re: /\b(help|what can i say|commands)\b/, run: () => { help.hidden = false; return "Here's what you can say"; } },
  ];
  // Check the more specific phrases first, so "stop listening" isn't read as "stop" and "go back" isn't read as "go".
  const ORDER = ["Stop listening", "What can I say", "Close video", "Normal speed", "Slow down", "Speed up", "Start over", "Go to mark", "Mark this", "Repeat that", "Fast forward", "Go back", "Unmute", "Mute", "Pause", "Play"];
  const nearest = (r) => RATES.reduce((a, b) => (Math.abs(b - r) < Math.abs(a - r) ? b : a));
  const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
  function handle(text) {
    const t = text.toLowerCase().replace(/[.,!?]/g, " ").trim();
    for (const name of ORDER) {
      const c = COMMANDS.find((x) => x.say === name);
      if (c.re.test(t)) { show(`“${text.trim()}” → ${c.run(t)}`, true); return; }
    }
    show(`Didn't catch a command in “${text.trim()}”. Say “what can I say” for the list.`);
  }

  // ---------- The mic button and what it shows ----------
  bar.innerHTML = `
    <button type="button" class="mic" id="micBtn" aria-pressed="false" ${SR ? "" : "disabled"}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4M9 21h6"/></svg>
      <span class="mic-txt">${SR ? "Voice control" : "Voice control needs Chrome, Edge or Safari"}</span>
    </button>
    <p class="voice-heard" id="voiceHeard" aria-live="polite">${SR ? "Tap the mic, then say “pause”, “slow down” or “go back”." : ""}</p>
    <button type="button" class="voice-help-btn" id="voiceHelpBtn" ${SR ? "" : "hidden"}>Commands</button>
    <div class="voice-help" id="voiceHelp" hidden><ul>${COMMANDS.map((c) => `<li>${c.say}</li>`).join("")}</ul><p>Add a number to jump further, like “go back 30 seconds”.</p></div>`;
  const mic = document.getElementById("micBtn"), heard = document.getElementById("voiceHeard"), help = document.getElementById("voiceHelp");
  document.getElementById("voiceHelpBtn").addEventListener("click", () => (help.hidden = !help.hidden));
  let flashT = 0;
  function show(msg, ok) { heard.textContent = msg; heard.classList.toggle("ok", !!ok); heard.classList.remove("pop"); void heard.offsetWidth; heard.classList.add("pop"); clearTimeout(flashT); }

  let rec = null, on = false;
  function start() {
    if (!SR || on) return;
    rec = new SR();
    rec.lang = navigator.language || "en-US";
    rec.continuous = true; rec.interimResults = false; rec.maxAlternatives = 1;
    rec.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) handle(e.results[i][0].transcript); };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { stop(); show("The microphone is blocked for this page. Allow it in the browser's site settings to use voice control."); }
      else if (e.error === "audio-capture") { stop(); show("No microphone was found."); }
    };
    // Browsers end recognition after a pause, so start it again while the mic is on.
    rec.onend = () => { if (on) { try { rec.start(); } catch (x) {} } };
    try { rec.start(); } catch (x) { return; }
    on = true; mic.setAttribute("aria-pressed", "true"); mic.classList.add("live");
    mic.querySelector(".mic-txt").textContent = "Listening";
    show("Listening. Say “what can I say” for the list.");
    listen();
  }
  function stop() {
    on = false; mic.setAttribute("aria-pressed", "false"); mic.classList.remove("live");
    mic.querySelector(".mic-txt").textContent = "Voice control";
    if (rec) { try { rec.abort(); } catch (x) {} rec = null; }
  }
  mic.addEventListener("click", () => (on ? stop() : start()));
  window.addEventListener("player-open", () => { yt = { time: 0, rate: 1, state: -1, muted: false, duration: 0 }; lastMark = 0; help.hidden = true; const f = frame(); if (f) f.addEventListener("load", () => setTimeout(listen, 300), { once: true }); });
  dlg.addEventListener("close", () => { stop(); if (SR) show("Tap the mic, then say “pause”, “slow down” or “go back”."); });

  window.__voiceHandle = handle; // used by the local tests
})();
