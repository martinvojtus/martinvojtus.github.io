/* Game state, constants, and round setup. Future net/auth can wrap this module. */
(function (global) {
  "use strict";

  const WORLD = { w: 2520, h: 1890 };
  const ROUND_SECONDS = 180;
  const SIDEWALK_HEIGHT = 0.18;
  const BRIDGE_HEIGHT = 0.22;
  const MOVE = {
    run: 6.2,
    sprint: 9.6,
    dash: 12.4,
    jump: 8.4,
    smoke: 7.1,
    accel: 18,
    brake: 24,
    turn: 14,
  };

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
    { id: "priemysel", name: "Priemyselná zóna / Elektráreň", x: 0, y: 0, w: 826, h: 686, tint: "#3a2a12" },
    { id: "centrum", name: "Centrum", x: 826, y: 0, w: 868, h: 1000, tint: "#14243a" },
    { id: "park", name: "Mestský park", x: 1694, y: 0, w: 826, h: 574, tint: "#102418" },
    { id: "namestie", name: "Námestie", x: 1694, y: 574, w: 826, h: 426, tint: "#1a2030" },
    { id: "policia", name: "Policajná stanica", x: 0, y: 686, w: 826, h: 314, tint: "#102033" },
    { id: "pristav", name: "Prístav / Doky", x: 0, y: 1140, w: 1694, h: 750, tint: "#0d1c28" },
    { id: "nemocnica", name: "Nemocnica", x: 1694, y: 1140, w: 826, h: 750, tint: "#1a2430" },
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
    if (y >= 1000 && y <= 1140) {
      return { id: "mosty", name: "Mosty nad riekou", x: 0, y: 1000, w: WORLD.w, h: 140 };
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
      radius: 0.42,
      acting: false,
      hp: 100,
      maxHp: 100,
      stamina: 100,
      dashCd: 0,
      jumpCd: 0,
      gadgetCd: 0,
      hitCd: 0,
      hitT: 0,
      dashT: 0,
      jumpT: 0,
      stunT: 0,
      smokeT: 0,
      capture: 0,
      captured: false,
      respawnT: 0,
      interactT: 0,
      combatT: 0,
      hurtT: 0,
      aiState: "patrol",
      aiTarget: null,
      aiTimer: 0,
      patrolI: opts.patrolI || 0,
      wanted: 0,
      scoreFlash: 0,
      stepT: 0,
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
      hits: [],
      pops: [],
      feed: [],
      toast: null,
      camera: { x: WORLD.w * 0.5, y: WORLD.h * 0.35, yaw: 0.2, pitch: 0.38, dist: 86, lookHold: 0 },
      attract: { x: 1260, y: 480, t: 0 },
      ping: null,
      nextObjId: 1,
      spawnTimer: 0,
      winner: null,
      muted: false,
      city: null,
      tipT: 0,
      tipOpen: false,
      activeObjId: null,
      nearObjId: null,
      alerted: false,
      mapOpen: false,
      capturing: null,
      inBeam: false,
    };
  }

  function pushToast(state, text, tone) {
    state.toast = { text: text, tone: tone || "info", t: 1.2 };
  }

  function pushFeed(state, text, tone) {
    pushToast(state, text, tone);
  }

  function addScore(state, team, amount, reason) {
    state.score[team] += amount;
    const playerTeam = state.playerTeam;
    if (team === playerTeam) {
      pushToast(state, "+" + amount, team);
    } else {
      pushToast(state, (team === "dobro" ? "Dobro" : "Zlo") + " +" + amount, team);
    }
    void reason;
  }

  function cameraBasis(yaw) {
    const fx = Math.sin(yaw);
    const fy = Math.cos(yaw);
    return {
      fx: fx,
      fy: fy,
      rx: -Math.cos(yaw),
      ry: Math.sin(yaw),
    };
  }

  global.DVZ = global.DVZ || {};
  global.DVZ.WORLD = WORLD;
  global.DVZ.ROUND_SECONDS = ROUND_SECONDS;
  global.DVZ.SIDEWALK_HEIGHT = SIDEWALK_HEIGHT;
  global.DVZ.BRIDGE_HEIGHT = BRIDGE_HEIGHT;
  global.DVZ.MOVE = MOVE;
  global.DVZ.TEAMS = TEAMS;
  global.DVZ.DISTRICTS = DISTRICTS;
  global.DVZ.clamp = clamp;
  global.DVZ.dist = dist;
  global.DVZ.districtAt = districtAt;
  global.DVZ.createActor = createActor;
  global.DVZ.createState = createState;
  global.DVZ.pushFeed = pushFeed;
  global.DVZ.pushToast = pushToast;
  global.DVZ.addScore = addScore;
  global.DVZ.cameraBasis = cameraBasis;
})(window);
