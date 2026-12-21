// Places each kata under its belt. Shared by the curriculum page (app.js) and the administrator's
// student database (/kata/admin), so both give a kata the same id and name.
// Use: window.KATA_PREP(d), where d is data/curriculum.json. It changes d.forms in place.
(function () {
  // The sheet lists the five Heian kata in one row under Shodan. Each gets its own belt section,
  // as in the Northern Karate student guide (Hart picked it, Dec 18).
  const HEIAN_BELT = { Shodan: "White", Nidan: "Yellow", Sandan: "Orange", Yondan: "Green", Godan: "Blue" };
  function splitHeian(d) {
    const left = d.forms.find((f) => /^Heian .*\(Hidari\)/.test(f.name));
    const right = d.forms.find((f) => /^Heian .*\(Migi\)/.test(f.name));
    if (!left) return;
    const parts = Object.keys(HEIAN_BELT);
    const made = parts.map((p, n) => ({
      ...left,
      id: left.id + "-" + p.toLowerCase(),
      rank: HEIAN_BELT[p],
      name: "Heian " + p,
      meaning: "Peaceful Mind, level " + (n + 1),
      notes: left.notes,
      videos: left.videos.filter((v) => v.label === p || new RegExp("Heian " + p, "i").test(v.title || "")),
    }));
    d.forms = d.forms.filter((f) => f !== left && f !== right);
    d.forms.unshift(...made);
  }

  // The sheet puts the rest of the coloured-belt kata under Shodan too. The Northern Karate student guide
  // gives each one its own belt, so they move there. Shodan then reviews them all.
  const GUIDE_BELT = { "Bas-sai Dai": "Blue advanced", "Ji-on": "Purple", "Em-pi": "Purple advanced", "Kan-ku Dai": "Brown", "Chi-bana no Sai": "Brown", "Kan-ku Sho": "Brown advanced", "To-ku-yama no Tonfa": "Brown advanced", "Sui-shi no Kon": "Brown advanced" };
  function placeByGuide(d) {
    d.forms.forEach((f) => { if (f.rank === "Shodan (1st)" && GUIDE_BELT[f.name]) f.rank = GUIDE_BELT[f.name]; });
  }

  window.KATA_PREP = function (d) { splitHeian(d); placeByGuide(d); return d; };
})();
