/* Slovak / English strings. Language persists in localStorage. */
(function (global) {
  "use strict";

  const STR = {
    sk: {
      htmlLang: "sk",
      title: "Dobro vs. Zlo — Nočný labyrint",
      kicker: "Nočný labyrint · 2D",
      lead: "Celá mapa naraz. Štyri smery. Nepriestrelné steny, priestrelné mreže a tri páry červích dier.",
      dobro: "Dobro",
      zlo: "Zlo",
      dobroSquad: "Strážcovia",
      zloSquad: "Syndikát",
      modeCtf: "Vlajky (CTF)",
      modeTdm: "Eliminácia (TDM)",
      modeCtfShort: "CTF",
      modeTdmShort: "TDM",
      modeLabel: "Režim",
      teamLabel: "Tím",
      play: "HRAŤ",
      playSub: "3v3 · 3 minúty",
      metaRound: "Vlajky: prvý na 3 · Eliminácia: prvý na 15",
      metaInput: "D-pad · WASD · 4 smery",
      scoreDobro: "DOBRO",
      scoreZlo: "ZLO",
      fire: "STREĽBA",
      dash: "ŠPRINT",
      muteAria: "Prepínač zvuku",
      langAria: "Jazyk",
      menuBtn: "MENU",
      deckToggle: "OVLÁDANIE",
      legendTitle: "Legenda",
      legendSolid: "Nepriestrelná stena — zastaví pohyb aj strely",
      legendGrate: "Priestrelná mreža — zastaví pohyb, strely prejdú",
      legendWorm: "Červia diera A / B / C — rovnaké písmeno = pár",
      resultsKicker: "Koniec kola",
      resultsIdle: "Labyrint stíchol",
      again: "Nové kolo",
      againSub: "Späť do menu",
      hintPc: "WASD / šípky pohyb · Space / J streľba · Shift / K šprint",
      feedStartCtf: "Vlajky začínajú. Ukradni súperovu a vráť sa domov.",
      feedStartTdm: "Eliminácia začína. Prvý tím na 15 KO.",
      feedRespawn: "{name} sa vracia do labyrintu.",
      flagTaken: "{name} berie vlajku!",
      flagDropped: "Vlajka padla!",
      flagReturned: "Vlajka vrátená.",
      flagCaptured: "{team} skóruje vlajkou!",
      pickupMed: "+40 HP",
      pickupShield: "+50 štít",
      pickupSpeed: "Zrýchlenie",
      wormhole: "Červia diera",
      doubleKill: "DOUBLE KILL!",
      tripleKill: "TRIPLE KILL!",
      dominate: "DOMINÁCIA!",
      ko: "KO!",
      winDraw: "Remíza v labyrinte",
      winYou: "Tvoja strana ovládla labyrint",
      winThem: "Súper ovládol labyrint",
      resultBody: "Dobro {d}  ·  Zlo {z}  ·  hral si za {squad}",
      you: "Ty",
      hp: "HP",
      shield: "ŠTÍT",
    },
    en: {
      htmlLang: "en",
      title: "Good vs. Evil — Night Labyrinth",
      kicker: "Night labyrinth · 2D",
      lead: "The whole map stays on screen. Four directions. Solid walls, shoot-through grates, and three wormhole pairs.",
      dobro: "Good",
      zlo: "Evil",
      dobroSquad: "Wardens",
      zloSquad: "Syndicate",
      modeCtf: "Flags (CTF)",
      modeTdm: "Elimination (TDM)",
      modeCtfShort: "CTF",
      modeTdmShort: "TDM",
      modeLabel: "Mode",
      teamLabel: "Team",
      play: "PLAY",
      playSub: "3v3 · 3 minutes",
      metaRound: "Flags: first to 3 · Elimination: first to 15",
      metaInput: "D-pad · WASD · 4 directions",
      scoreDobro: "GOOD",
      scoreZlo: "EVIL",
      fire: "FIRE",
      dash: "DASH",
      muteAria: "Mute toggle",
      langAria: "Language",
      menuBtn: "MENU",
      deckToggle: "CONTROLS",
      legendTitle: "Legend",
      legendSolid: "Solid wall — blocks movement and shots",
      legendGrate: "Shoot-through grate — blocks movement, shots pass",
      legendWorm: "Wormhole A / B / C — matching letters are a pair",
      resultsKicker: "Round over",
      resultsIdle: "The labyrinth went quiet",
      again: "New round",
      againSub: "Back to menu",
      hintPc: "WASD / arrows move · Space / J fire · Shift / K dash",
      feedStartCtf: "Flags are live. Steal theirs and bring it home.",
      feedStartTdm: "Elimination is live. First team to 15 KOs.",
      feedRespawn: "{name} is back in the labyrinth.",
      flagTaken: "{name} stole the flag!",
      flagDropped: "Flag dropped!",
      flagReturned: "Flag returned.",
      flagCaptured: "{team} scores a capture!",
      pickupMed: "+40 HP",
      pickupShield: "+50 shield",
      pickupSpeed: "Speed boost",
      wormhole: "Wormhole",
      doubleKill: "DOUBLE KILL!",
      tripleKill: "TRIPLE KILL!",
      dominate: "DOMINATING!",
      ko: "KO!",
      winDraw: "Draw in the labyrinth",
      winYou: "Your side owns the labyrinth",
      winThem: "The other side owns the labyrinth",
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
  };
})(window);
