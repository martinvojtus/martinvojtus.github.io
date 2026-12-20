/* Slovak / English strings. Language persists in localStorage. */
(function (global) {
  "use strict";

  const STR = {
    sk: {
      htmlLang: "sk",
      title: "Dobro vs. Zlo — Nočná metropola",
      kicker: "Nočná hliadka · v1",
      lead: "Vyber si stranu a vstúp do nočnej metropoly. Centrum, prístav, elektráreň, park aj stanica sú blízko seba.",
      dobro: "Dobro",
      zlo: "Zlo",
      dobroSquad: "Strážcovia",
      zloSquad: "Syndikát",
      dobroBlurb: "Hliadkuj, zneškodňuj sabotáže, zachytávaj zločincov a zabezpeč mestské zóny.",
      zloBlurb: "Vylúp trezory, rozmiestni majáky chaosu a unikni pred dolapením.",
      metaRound: "Kolo trvá 3 minúty · sólo proti AI",
      metaInput: "Mobil · klávesnica · gamepad",
      scoreDobro: "Dobro",
      scoreZlo: "Zlo",
      dash: "ŠPRINT",
      jump: "SKOK",
      gadget: "GADGET",
      action: "AKCIA",
      hit: "ÚDER",
      grab: "ZOBRAŤ",
      mapBtn: "🗺 MAPA",
      mapTitle: "Taktická mapa",
      mapClose: "Zavrieť",
      muteOn: "Zvuk zap.",
      muteOff: "Zvuk vyp.",
      muteAria: "Prepínač zvuku",
      langAria: "Jazyk",
      resultsKicker: "Koniec kola",
      resultsIdle: "Mesto stíchlo",
      again: "Nová noc",
      againSub: "Späť na výber strany",
      againHint: "Ďalšie kolo začína okamžite po voľbe.",
      hintPc: "WASD pohyb · myš kamera · Space úder · Shift šprint · E zobrať · M mapa",
      hintTouch: "",
      hintPad: "Ľavá páčka pohyb · pravá kamera · A úder · B šprint · X mapa",
      tipTitle: "Ako hrať",
      tip1: "Choď k svetelnému lúču — v kruhu sa misia zaberá sama.",
      tip2: "Úder zasiahne blízkeho súpera. Šprint ťa zrýchli.",
      tip3: "MAPA ukáže celé mesto, súperov aj lúče.",
      tipDismiss: "Rozumiem",
      beamDobro: "🔵",
      beamZlo: "🔴",
      goTo: "{beam} {dist} m",
      hold: "{beam} {dist} m",
      capturing: "ZABERÁM...",
      defusing: "ZNEŠKODŇUJEM...",
      grabbing: "BERIEM...",
      ko: "KO!",
      taskVaultZlo: "Vylúp trezor",
      taskVaultDobro: "Zastav lúpež",
      taskVaultDobroWait: "Zaber trezor",
      taskBeaconZlo: "Zapni maják chaosu",
      taskBeaconDobro: "Zneškodni maják",
      taskBeaconDobroWait: "Zneškodni maják",
      taskZone: "Zaber mestskú zónu",
      taskInterceptDobro: "Zadrž kuriéra",
      taskInterceptZlo: "Kry kuriéra",
      taskHunt: "Zadrž člena Syndikátu",
      taskFlee: "Unikni pred Strážcami",
      objVault: "Trezor",
      objBeacon: "Maják chaosu",
      objZone: "Mestská zóna",
      objIntercept: "Kuriér",
      feedStart: "Nočná hliadka začína.",
      feedEnd: "Kolo skončilo.",
      feedRespawn: "{name} sa vracia.",
      scoreVault: "misia",
      scoreStopHeist: "misia",
      scoreBeaconOn: "misia",
      scoreBeaconOff: "misia",
      scoreCourierCaught: "misia",
      scoreCourierGone: "misia",
      scoreChaos: "chaos",
      scoreZone: "misia",
      scoreCapture: "KO",
      scoreMission: "misia",
      scoreKo: "KO",
      winDraw: "Remíza nad mestom",
      winYou: "Tvoja strana ovládla noc",
      winThem: "Mesto padlo do cudzích rúk",
      resultBody: "Dobro {d}  ·  Zlo {z}  ·  hral si za {squad}",
      you: "Ty",
      districts: {
        priemysel: "Priemyselná zóna / Elektráreň",
        centrum: "Centrum",
        park: "Mestský park",
        namestie: "Námestie",
        policia: "Policajná stanica",
        pristav: "Prístav / Doky",
        nemocnica: "Nemocnica",
        mosty: "Mosty nad riekou",
      },
      landmarks: {
        elektraren: "Elektráreň",
        stanica: "Policajná stanica",
        nemocnica: "Nemocnica",
        radnica: "Radnica",
        vez: "Nočná veža",
      },
      gadgetDobro: "Pulz",
      gadgetZlo: "Dym",
    },
    en: {
      htmlLang: "en",
      title: "Good vs. Evil — Night Metropolis",
      kicker: "Night watch · v1",
      lead: "Pick a side and enter the night city. Downtown, harbor, power plant, park, and station sit close together.",
      dobro: "Good",
      zlo: "Evil",
      dobroSquad: "Wardens",
      zloSquad: "Syndicate",
      dobroBlurb: "Patrol, stop sabotage, catch criminals, and secure city zones.",
      zloBlurb: "Crack vaults, plant chaos beacons, and slip the chase.",
      metaRound: "A round lasts 3 minutes · solo vs AI",
      metaInput: "Mobile · keyboard · gamepad",
      scoreDobro: "Good",
      scoreZlo: "Evil",
      dash: "DASH",
      jump: "JUMP",
      gadget: "GADGET",
      action: "ACTION",
      hit: "HIT",
      grab: "GRAB",
      mapBtn: "🗺 MAP",
      mapTitle: "Tactical map",
      mapClose: "Close",
      muteOn: "Sound on",
      muteOff: "Sound off",
      muteAria: "Mute toggle",
      langAria: "Language",
      resultsKicker: "Round over",
      resultsIdle: "The city went quiet",
      again: "New night",
      againSub: "Back to side select",
      againHint: "The next round starts as soon as you pick a side.",
      hintPc: "WASD move · mouse camera · Space hit · Shift dash · E grab · M map",
      hintTouch: "",
      hintPad: "Left stick move · right stick camera · A hit · B dash · X map",
      tipTitle: "How to play",
      tip1: "Walk into the light beam — the mission captures itself.",
      tip2: "Hit strikes a nearby rival. Dash gives you a burst of speed.",
      tip3: "MAP shows the whole city, rivals, and beams.",
      tipDismiss: "Got it",
      beamDobro: "🔵",
      beamZlo: "🔴",
      goTo: "{beam} {dist} m",
      hold: "{beam} {dist} m",
      capturing: "CAPTURING...",
      defusing: "DEFUSING...",
      grabbing: "GRABBING...",
      ko: "KO!",
      taskVaultZlo: "Crack the vault",
      taskVaultDobro: "Stop the heist",
      taskVaultDobroWait: "Take the vault",
      taskBeaconZlo: "Arm the chaos beacon",
      taskBeaconDobro: "Disable the beacon",
      taskBeaconDobroWait: "Disable the beacon",
      taskZone: "Take the city zone",
      taskInterceptDobro: "Catch the courier",
      taskInterceptZlo: "Cover the courier",
      taskHunt: "Capture a Syndicate runner",
      taskFlee: "Escape the Wardens",
      objVault: "Vault",
      objBeacon: "Chaos beacon",
      objZone: "City zone",
      objIntercept: "Courier",
      feedStart: "Night watch begins.",
      feedEnd: "Round over.",
      feedRespawn: "{name} returns.",
      scoreVault: "mission",
      scoreStopHeist: "mission",
      scoreBeaconOn: "mission",
      scoreBeaconOff: "mission",
      scoreCourierCaught: "mission",
      scoreCourierGone: "mission",
      scoreChaos: "chaos",
      scoreZone: "mission",
      scoreCapture: "KO",
      scoreMission: "mission",
      scoreKo: "KO",
      winDraw: "Draw over the city",
      winYou: "Your side owns the night",
      winThem: "The city fell to the other side",
      resultBody: "Good {d}  ·  Evil {z}  ·  you played as {squad}",
      you: "You",
      districts: {
        priemysel: "Industrial Zone / Power Plant",
        centrum: "Downtown",
        park: "City Park",
        namestie: "Square",
        policia: "Police Station",
        pristav: "Harbor / Docks",
        nemocnica: "Hospital",
        mosty: "River Bridges",
      },
      landmarks: {
        elektraren: "Power Plant",
        stanica: "Police Station",
        nemocnica: "Hospital",
        radnica: "City Hall",
        vez: "Night Tower",
      },
      gadgetDobro: "Pulse",
      gadgetZlo: "Smoke",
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
    const table = (STR[lang] || STR.sk).districts;
    return (table && table[id]) || id;
  }

  function landmarkName(id) {
    const table = (STR[lang] || STR.sk).landmarks;
    return (table && table[id]) || id;
  }

  function objName(type) {
    if (type === "vault") return t("objVault");
    if (type === "beacon") return t("objBeacon");
    if (type === "zone") return t("objZone");
    if (type === "intercept") return t("objIntercept");
    return type;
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
    landmarkName: landmarkName,
    objName: objName,
  };
})(window);
