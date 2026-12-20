/* Slovak / English strings. Language persists in localStorage. */
(function (global) {
  "use strict";

  const STR = {
    sk: {
      htmlLang: "sk",
      title: "Dobro vs. Zlo — Nočná aréna",
      kicker: "Nočná aréna · UT",
      lead: "Kompaktná nočná strecha. Vlajky alebo eliminácia. Prvý kontakt so súperom príde za pár sekúnd.",
      dobro: "Dobro",
      zlo: "Zlo",
      dobroSquad: "Strážcovia",
      zloSquad: "Syndikát",
      dobroBlurb: "Modro-zlatá citadela. Drž vlajku a krytím pretlač stred.",
      zloBlurb: "Karmínová pevnosť. Ukradni vlajku a rozbi súperovu líniu.",
      modeCtf: "Vlajky (CTF)",
      modeTdm: "Eliminácia (TDM)",
      modeLabel: "Režim",
      teamLabel: "Tím",
      play: "HRAŤ",
      playSub: "4v4 · 3 minúty",
      metaRound: "Vlajky: prvý na 3 · Eliminácia: prvý na 20",
      metaInput: "Mobil · klávesnica · gamepad",
      scoreDobro: "Dobro",
      scoreZlo: "Zlo",
      fire: "STREĽBA",
      dash: "ŠPRINT",
      autoFire: "AUTO",
      muteAria: "Prepínač zvuku",
      langAria: "Jazyk",
      resultsKicker: "Koniec kola",
      resultsIdle: "Aréna stíchla",
      again: "Nové kolo",
      againSub: "Späť do menu",
      againHint: "Vyber režim, tím a stlač HRAŤ.",
      hintPc: "WASD pohyb · myš/Q-E kamera · klik/Space streľba · Shift šprint",
      hintPad: "Ľavá páčka pohyb · pravá kamera · RT/A streľba · B šprint",
      hintTouch: "Joystick · pravá strana kamera · drž STREĽBA a ťahaj · AUTO",
      feedStartCtf: "Vlajky začínajú. Ukradni súperovu a vráť sa domov.",
      feedStartTdm: "Eliminácia začína. Prvý tím na 20 KO.",
      feedRespawn: "{name} sa vracia do arény.",
      flagTaken: "{name} berie vlajku!",
      flagDropped: "Vlajka padla!",
      flagReturned: "Vlajka vrátená.",
      flagCaptured: "{team} skóruje vlajkou!",
      pickupMed: "+40 HP",
      pickupShield: "+50 štít",
      pickupPower: "Štít + boost",
      pickupOvercharge: "Preťaženie · štít + poškodenie",
      pickupSpeed: "Zrýchlenie",
      wormhole: "Červia diera",
      jumpPad: "Odrazový mostík",
      overcharge: "Preťaženie",
      doubleKill: "DOUBLE KILL!",
      tripleKill: "TRIPLE KILL!",
      dominate: "DOMINÁCIA!",
      ko: "KO!",
      winDraw: "Remíza v aréne",
      winYou: "Tvoja strana ovládla arénu",
      winThem: "Súper ovládol arénu",
      resultBody: "Dobro {d}  ·  Zlo {z}  ·  hral si za {squad}",
      you: "Ty",
      hp: "HP",
      shield: "ŠTÍT",
    },
    en: {
      htmlLang: "en",
      title: "Good vs. Evil — Night Arena",
      kicker: "Night arena · UT",
      lead: "A compact night rooftop. Capture the flag or team deathmatch. First contact lands in a few seconds.",
      dobro: "Good",
      zlo: "Evil",
      dobroSquad: "Wardens",
      zloSquad: "Syndicate",
      dobroBlurb: "Blue-gold citadel. Hold the flag and push the courtyard.",
      zloBlurb: "Crimson fortress. Steal the flag and break their line.",
      modeCtf: "Flags (CTF)",
      modeTdm: "Elimination (TDM)",
      modeLabel: "Mode",
      teamLabel: "Team",
      play: "PLAY",
      playSub: "4v4 · 3 minutes",
      metaRound: "Flags: first to 3 · Elimination: first to 20",
      metaInput: "Mobile · keyboard · gamepad",
      scoreDobro: "Good",
      scoreZlo: "Evil",
      fire: "FIRE",
      dash: "DASH",
      autoFire: "AUTO",
      muteAria: "Mute toggle",
      langAria: "Language",
      resultsKicker: "Round over",
      resultsIdle: "The arena went quiet",
      again: "New round",
      againSub: "Back to menu",
      againHint: "Pick a mode, a team, then press PLAY.",
      hintPc: "WASD move · mouse/Q-E camera · click/Space fire · Shift dash",
      hintPad: "Left stick move · right stick camera · RT/A fire · B dash",
      hintTouch: "Stick move · right side camera · hold FIRE and drag · AUTO",
      feedStartCtf: "Flags are live. Steal theirs and bring it home.",
      feedStartTdm: "Elimination is live. First team to 20 KOs.",
      feedRespawn: "{name} is back in the arena.",
      flagTaken: "{name} stole the flag!",
      flagDropped: "Flag dropped!",
      flagReturned: "Flag returned.",
      flagCaptured: "{team} scores a capture!",
      pickupMed: "+40 HP",
      pickupShield: "+50 shield",
      pickupPower: "Shield + boost",
      pickupOvercharge: "Overcharge · shield + damage",
      pickupSpeed: "Speed boost",
      wormhole: "Wormhole",
      jumpPad: "Jump pad",
      overcharge: "Overcharge",
      doubleKill: "DOUBLE KILL!",
      tripleKill: "TRIPLE KILL!",
      dominate: "DOMINATING!",
      ko: "KO!",
      winDraw: "Draw in the arena",
      winYou: "Your side owns the arena",
      winThem: "The other side owns the arena",
      resultBody: "Good {d}  ·  Evil {z}  ·  you played as {squad}",
      you: "You",
      hp: "HP",
      shield: "SHIELD",
    },
  };

  let lang = "sk";

  function detect() {
    try {
      const saved = localStorage.getItem("dvz_lang");
      if (saved === "en" || saved === "sk") return saved;
    } catch (e) {}
    return "sk";
  }

  function t(key, vars) {
    const table = STR[lang] || STR.sk;
    let text = table[key];
    if (text == null) text = STR.sk[key];
    if (text == null) return key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        text = String(text).split("{" + k + "}").join(String(vars[k]));
      });
    }
    return text;
  }

  function districtName(id) {
    return id === "arena" ? (lang === "en" ? "Arena" : "Aréna") : id;
  }

  function applyDom() {
    document.documentElement.lang = t("htmlLang");
    document.title = t("title");
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
    });
    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      btn.classList.toggle("is-on", btn.getAttribute("data-lang") === lang);
    });
  }

  function setLang(next) {
    lang = next === "en" ? "en" : "sk";
    try { localStorage.setItem("dvz_lang", lang); } catch (e) {}
    applyDom();
    return lang;
  }

  function getLang() { return lang; }

  lang = detect();

  global.DVZ = global.DVZ || {};
  global.DVZ.I18n = {
    t: t,
    setLang: setLang,
    getLang: getLang,
    applyDom: applyDom,
    districtName: districtName,
    landmarkName: districtName,
    objName: function (type) { return type; },
  };
})(window);
