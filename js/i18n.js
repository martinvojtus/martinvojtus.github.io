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
      metaRound: "Kolo trvá 4 minúty · sólo proti AI",
      metaInput: "Mobil · klávesnica · gamepad",
      scoreDobro: "Dobro",
      scoreZlo: "Zlo",
      dash: "ŠPRINT",
      jump: "SKOK",
      gadget: "GADGET",
      action: "AKCIA",
      muteOn: "Zvuk zap.",
      muteOff: "Zvuk vyp.",
      muteAria: "Prepínač zvuku",
      langAria: "Jazyk",
      resultsKicker: "Koniec kola",
      resultsIdle: "Mesto stíchlo",
      again: "Nová noc",
      againSub: "Späť na výber strany",
      againHint: "Ďalšie kolo začína okamžite po voľbe.",
      hintPc: "WASD pohyb · myš/Q kamera · E/Space akcia · Shift šprint · F skok · R gadget",
      hintTouch: "Ľavý joystick · pravá strana kamera · Akcia, Šprint, Skok, Gadget",
      hintPad: "Ľavá páčka pohyb · pravá kamera · A akcia · B šprint · Y skok · X gadget",
      tipTitle: "Ako hrať",
      tip1: "Choď k vysokému svetelnému lúču — tam je tvoja aktuálna misia.",
      tip2: "Šípka a banner hore ukazujú smer a čo máš urobiť.",
      tip3: "V zóne drž Akciu. Šprint, skok a gadget sú na tlačidlách alebo klávesoch.",
      tipDismiss: "Rozumiem",
      beamDobro: "modrému lúču",
      beamZlo: "červenému lúču",
      goTo: "Choď k {beam} ({dist} m) — {task} [{action}]",
      hold: "Drž {action} — {task}",
      taskVaultZlo: "Vylúp trezor",
      taskVaultDobro: "Zastav lúpež",
      taskVaultDobroWait: "Stráž trezor, kým ho Syndikát neotvorí",
      taskBeaconZlo: "Zapni maják chaosu",
      taskBeaconDobro: "Zneškodni maják",
      taskBeaconDobroWait: "Hliadkuj, kým sa neobjaví hrozba",
      taskZone: "Udrž mestskú zónu",
      taskInterceptDobro: "Zadrž kuriéra",
      taskInterceptZlo: "Kry kuriéra",
      taskHunt: "Zadrž člena Syndikátu",
      taskFlee: "Unikni pred Strážcami",
      objVault: "Trezor",
      objBeacon: "Maják chaosu",
      objZone: "Mestská zóna",
      objIntercept: "Kuriér",
      feedStart: "Nočná hliadka začína. Mesto nespí.",
      feedEnd: "Kolo skončilo.",
      feedRespawn: "{name} sa vracia do ulíc.",
      scoreVault: "vykradnutý trezor v {district}",
      scoreStopHeist: "zastavená lúpež",
      scoreBeaconOn: "maják chaosu v {district}",
      scoreBeaconOff: "zneškodnený maják",
      scoreCourierCaught: "zadržaný kuriér",
      scoreCourierGone: "kuriér unikol s lupom",
      scoreChaos: "chaos v {district}",
      scoreZone: "kontrola zóny",
      scoreCapture: "zadržaný {name}",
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
      metaRound: "A round lasts 4 minutes · solo vs AI",
      metaInput: "Mobile · keyboard · gamepad",
      scoreDobro: "Good",
      scoreZlo: "Evil",
      dash: "DASH",
      jump: "JUMP",
      gadget: "GADGET",
      action: "ACTION",
      muteOn: "Sound on",
      muteOff: "Sound off",
      muteAria: "Mute toggle",
      langAria: "Language",
      resultsKicker: "Round over",
      resultsIdle: "The city went quiet",
      again: "New night",
      againSub: "Back to side select",
      againHint: "The next round starts as soon as you pick a side.",
      hintPc: "WASD move · mouse/Q camera · E/Space action · Shift dash · F jump · R gadget",
      hintTouch: "Left stick move · right side camera · Action, Dash, Jump, Gadget",
      hintPad: "Left stick move · right stick camera · A action · B dash · Y jump · X gadget",
      tipTitle: "How to play",
      tip1: "Follow the tall light beam — that is your current mission.",
      tip2: "The arrow and the top banner show the direction and what to do.",
      tip3: "Hold Action in the zone. Dash, jump, and gadget are on the buttons or keys.",
      tipDismiss: "Got it",
      beamDobro: "blue beam",
      beamZlo: "red beam",
      goTo: "Go to the {beam} ({dist} m) — {task} [{action}]",
      hold: "Hold {action} — {task}",
      taskVaultZlo: "Crack the vault",
      taskVaultDobro: "Stop the heist",
      taskVaultDobroWait: "Watch the vault until the Syndicate starts",
      taskBeaconZlo: "Arm the chaos beacon",
      taskBeaconDobro: "Disable the beacon",
      taskBeaconDobroWait: "Patrol until a threat appears",
      taskZone: "Hold the city zone",
      taskInterceptDobro: "Catch the courier",
      taskInterceptZlo: "Cover the courier",
      taskHunt: "Capture a Syndicate runner",
      taskFlee: "Escape the Wardens",
      objVault: "Vault",
      objBeacon: "Chaos beacon",
      objZone: "City zone",
      objIntercept: "Courier",
      feedStart: "Night watch begins. The city is awake.",
      feedEnd: "Round over.",
      feedRespawn: "{name} returns to the streets.",
      scoreVault: "vault cracked in {district}",
      scoreStopHeist: "heist stopped",
      scoreBeaconOn: "chaos beacon in {district}",
      scoreBeaconOff: "beacon disabled",
      scoreCourierCaught: "courier caught",
      scoreCourierGone: "courier escaped with the loot",
      scoreChaos: "chaos in {district}",
      scoreZone: "zone control",
      scoreCapture: "captured {name}",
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
