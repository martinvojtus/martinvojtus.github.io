/* Game state, constants, and round setup. Future net/auth can wrap this module. */
(function (global) {
  "use strict";

  const WORLD = { w: 90, h: 56 };
  const ROUND_SECONDS = 180;
  const CTF_CAPTURES = 3;
  const TDM_KILLS = 20;
  const MOVE = {
    run: 7.4,
    sprint: 7.4,
    dash: 16.8,
    jump: 8.4,
    accel: 28,
    brake: 32,
    turn: 16,
    gravity: 26,
  };

  const TEAMS = {
    dobro: {
      id: "dobro",
      name: "Dobro",
      squad: "Strážcovia",
      color: "#5ce1ff",
      accent: "#f4d27a",
      bolt: 0x5ce1ff,
    },
    zlo: {
      id: "zlo",
      name: "Zlo",
      squad: "Syndikát",
      color: "#ff4d6d",
      accent: "#c084fc",
      bolt: 0xff4d8a,
    },
  };

  const DISTRICTS = [
    { id: "arena", name: "Aréna", x: 0, y: 0, w: WORLD.w, h: WORLD.h, tint: "#121820" },
  ];

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function dist(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.hypot(dx, dy);
  }

  function districtAt() {
    return DISTRICTS[0];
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
      firing: false,
      hp: 100,
      maxHp: 100,
      shield: 0,
      maxShield: 100,
      stamina: 100,
      dashCd: 0,
      fireCd: 0,
      meleeCd: 0,
      dashT: 0,
      jumpPadCd: 0,
      portalCd: 0,
      hurtT: 0,
      combatT: 0,
      spawnProtT: 0,
      speedT: 0,
      seeT: 0,
      dead: false,
      respawnT: 0,
      carrying: null,
      boostT: 0,
      holdT: 0,
      kills: 0,
      streak: 0,
      streakT: 0,
      aiState: "fight",
      aiTarget: null,
      aiTimer: 0,
      coverX: 0,
      coverY: 0,
      scoreFlash: 0,
      stepT: 0,
    };
  }

  function createFlag(team, x, y) {
    return {
      team: team,
      homeX: x,
      homeY: y,
      x: x,
      y: y,
      z: 0,
      carrierId: null,
      dropped: false,
      dropT: 0,
    };
  }

  function createState() {
    return {
      phase: "menu",
      time: 0,
      roundLeft: ROUND_SECONDS,
      mode: "ctf",
      selectedMode: "ctf",
      selectedTeam: "dobro",
      playerTeam: "dobro",
      playerId: 1,
      score: { dobro: 0, zlo: 0 },
      actors: [],
      flags: { dobro: null, zlo: null },
      pickups: [],
      bolts: [],
      particles: [],
      pops: [],
      feed: [],
      toast: null,
      banner: null,
      hitmarker: 0,
      shake: 0,
      camera: { x: WORLD.w * 0.5, y: WORLD.h * 0.5, yaw: 0.2, pitch: 0.18, dist: 18, lookHold: 0, arm: 7.6 },
      attract: { t: 0 },
      winner: null,
      muted: false,
      city: null,
      nextBoltId: 1,
      lockId: null,
      lockT: 0,
      reticleHot: false,
      autoFire: false,
      warpFlash: 0,
    };
  }

  function pushToast(state, text, tone) {
    state.toast = { text: text, tone: tone || "info", t: 1.35 };
  }

  function pushBanner(state, text, tone) {
    state.banner = { text: text, tone: tone || "info", t: 1.8 };
  }

  function pushFeed(state, text, tone) {
    pushToast(state, text, tone);
  }

  function addScore(state, team, amount, reason) {
    state.score[team] += amount;
    const I18n = global.DVZ.I18n;
    const label = I18n ? (team === "dobro" ? I18n.t("scoreDobro") : I18n.t("scoreZlo")) : TEAMS[team].name;
    pushToast(state, label + " +" + amount, team);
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
  global.DVZ.CTF_CAPTURES = CTF_CAPTURES;
  global.DVZ.TDM_KILLS = TDM_KILLS;
  global.DVZ.MOVE = MOVE;
  global.DVZ.TEAMS = TEAMS;
  global.DVZ.DISTRICTS = DISTRICTS;
  global.DVZ.clamp = clamp;
  global.DVZ.dist = dist;
  global.DVZ.districtAt = districtAt;
  global.DVZ.createActor = createActor;
  global.DVZ.createFlag = createFlag;
  global.DVZ.createState = createState;
  global.DVZ.pushFeed = pushFeed;
  global.DVZ.pushToast = pushToast;
  global.DVZ.pushBanner = pushBanner;
  global.DVZ.addScore = addScore;
  global.DVZ.cameraBasis = cameraBasis;
})(window);
