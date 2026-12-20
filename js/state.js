/* Game state, constants, and round setup. Future net/auth can wrap this module. */
(function (global) {
  "use strict";

  const WORLD = { w: 3600, h: 2700 };
  const ROUND_SECONDS = 240;
  const TEAMS = {
    dobro: {
      id: "dobro",
      name: "Dobro",
      squad: "Strážcovia",
      color: "#5ce1ff",
      accent: "#f4d27a",
      gadget: "Pulz",
      gadgetHint: "Omráči blízkych členov Syndikátu",
    },
    zlo: {
      id: "zlo",
      name: "Zlo",
      squad: "Syndikát",
      color: "#ff4d6d",
      accent: "#c084fc",
      gadget: "Dym",
      gadgetHint: "Dymová clona preruší prenasledovanie",
    },
  };

  const DISTRICTS = [
    { id: "priemysel", name: "Priemyselná zóna / Elektráreň", x: 0, y: 0, w: 1180, h: 980, tint: "#3a2a12" },
    { id: "centrum", name: "Centrum", x: 1180, y: 0, w: 1240, h: 1588, tint: "#14243a" },
    { id: "park", name: "Mestský park", x: 2420, y: 0, w: 1180, h: 820, tint: "#102418" },
    { id: "namestie", name: "Námestie", x: 2420, y: 820, w: 1180, h: 768, tint: "#1a2030" },
    { id: "policia", name: "Policajná stanica", x: 0, y: 980, w: 1180, h: 608, tint: "#102033" },
    { id: "pristav", name: "Prístav / Doky", x: 0, y: 1800, w: 2420, h: 900, tint: "#0d1c28" },
    { id: "nemocnica", name: "Nemocnica", x: 2420, y: 1800, w: 1180, h: 900, tint: "#1a2430" },
  ];

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function dist(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.hypot(dx, dy);
  }

  function districtAt(x, y) {
    if (y >= 1588 && y <= 1800) {
      return { id: "mosty", name: "Mosty nad riekou", x: 0, y: 1588, w: WORLD.w, h: 212 };
    }
    for (let i = 0; i < DISTRICTS.length; i++) {
      const d = DISTRICTS[i];
      if (x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) return d;
    }
    return DISTRICTS[1];
  }

  function createActor(opts) {
    return {
      id: opts.id,
      team: opts.team,
      isPlayer: !!opts.isPlayer,
      name: opts.name,
      x: opts.x,
      y: opts.y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      grounded: true,
      angle: opts.angle || 0,
      radius: 3.4,
      acting: false,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      dashCd: 0,
      jumpCd: 0,
      gadgetCd: 0,
      dashT: 0,
      jumpT: 0,
      stunT: 0,
      smokeT: 0,
      capture: 0,
      captured: false,
      respawnT: 0,
      interactT: 0,
      aiState: "patrol",
      aiTarget: null,
      aiTimer: 0,
      patrolI: opts.patrolI || 0,
      wanted: 0,
      scoreFlash: 0,
    };
  }

  function createState() {
    return {
      phase: "menu",
      time: 0,
      roundLeft: ROUND_SECONDS,
      playerTeam: "dobro",
      playerId: 1,
      score: { dobro: 0, zlo: 0 },
      actors: [],
      objectives: [],
      particles: [],
      smokes: [],
      pulses: [],
      feed: [],
      camera: { x: WORLD.w * 0.5, y: WORLD.h * 0.35, yaw: 0.2, pitch: 0.38, dist: 118, lookHold: 0 },
      attract: { x: 1800, y: 700, t: 0 },
      ping: null,
      nextObjId: 1,
      spawnTimer: 0,
      winner: null,
      muted: false,
      city: null,
    };
  }

  function pushFeed(state, text, tone) {
    state.feed.unshift({ text: text, tone: tone || "info", t: 4.2 });
    if (state.feed.length > 5) state.feed.pop();
  }

  function addScore(state, team, amount, reason) {
    state.score[team] += amount;
    const label = TEAMS[team].name;
    pushFeed(state, label + " +" + amount + " · " + reason, team);
  }

  global.DVZ = global.DVZ || {};
  global.DVZ.WORLD = WORLD;
  global.DVZ.ROUND_SECONDS = ROUND_SECONDS;
  global.DVZ.TEAMS = TEAMS;
  global.DVZ.DISTRICTS = DISTRICTS;
  global.DVZ.clamp = clamp;
  global.DVZ.dist = dist;
  global.DVZ.districtAt = districtAt;
  global.DVZ.createActor = createActor;
  global.DVZ.createState = createState;
  global.DVZ.pushFeed = pushFeed;
  global.DVZ.addScore = addScore;
})(window);
