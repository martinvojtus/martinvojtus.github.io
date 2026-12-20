/* Game state, constants, and round setup. Future net/auth can wrap this module. */
(function (global) {
  "use strict";

  const COLS = 15;
  const ROWS = 21;
  const WORLD = { w: COLS, h: ROWS };
  const ROUND_SECONDS = 180;
  const CTF_CAPTURES = 3;
  const TDM_KILLS = 15;
  const TEAM_SIZE = 3;
  const MOVE = {
    run: 4.6,
    dash: 11.4,
    snap: 9.5,
  };

  const DIRS = {
    up: { dx: 0, dy: -1, name: "up" },
    down: { dx: 0, dy: 1, name: "down" },
    left: { dx: -1, dy: 0, name: "left" },
    right: { dx: 1, dy: 0, name: "right" },
  };

  const TEAMS = {
    dobro: {
      id: "dobro",
      name: "Dobro",
      squad: "Strážcovia",
      color: "#5ce1ff",
      accent: "#f4d27a",
    },
    zlo: {
      id: "zlo",
      name: "Zlo",
      squad: "Syndikát",
      color: "#ff4d6d",
      accent: "#c084fc",
    },
  };

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function createActor(opts) {
    return {
      id: opts.id,
      team: opts.team,
      isPlayer: !!opts.isPlayer,
      name: opts.name,
      x: opts.x,
      y: opts.y,
      vx: 0,
      vy: 0,
      facing: opts.facing || "down",
      radius: 0.32,
      hp: 100,
      maxHp: 100,
      shield: 0,
      maxShield: 100,
      dashCd: 0,
      fireCd: 0,
      dashT: 0,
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
      aiPath: [],
      aiTimer: 0,
      firing: false,
    };
  }

  function createFlag(team, x, y) {
    return {
      team: team,
      homeX: x,
      homeY: y,
      x: x,
      y: y,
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
      toast: null,
      banner: null,
      hitmarker: 0,
      shake: 0,
      winner: null,
      muted: false,
      maze: null,
      nextBoltId: 1,
      warpFlash: 0,
      showDeck: false,
    };
  }

  function pushToast(state, text, tone) {
    state.toast = { text: text, tone: tone || "info", t: 1.35 };
  }

  function pushBanner(state, text, tone) {
    state.banner = { text: text, tone: tone || "info", t: 1.8 };
  }

  function addScore(state, team, amount) {
    state.score[team] += amount;
    const I18n = global.DVZ.I18n;
    const label = I18n ? (team === "dobro" ? I18n.t("scoreDobro") : I18n.t("scoreZlo")) : TEAMS[team].name;
    pushToast(state, label + " +" + amount, team);
  }

  global.DVZ = global.DVZ || {};
  global.DVZ.COLS = COLS;
  global.DVZ.ROWS = ROWS;
  global.DVZ.WORLD = WORLD;
  global.DVZ.ROUND_SECONDS = ROUND_SECONDS;
  global.DVZ.CTF_CAPTURES = CTF_CAPTURES;
  global.DVZ.TDM_KILLS = TDM_KILLS;
  global.DVZ.TEAM_SIZE = TEAM_SIZE;
  global.DVZ.MOVE = MOVE;
  global.DVZ.DIRS = DIRS;
  global.DVZ.TEAMS = TEAMS;
  global.DVZ.clamp = clamp;
  global.DVZ.dist = dist;
  global.DVZ.createActor = createActor;
  global.DVZ.createFlag = createFlag;
  global.DVZ.createState = createState;
  global.DVZ.pushToast = pushToast;
  global.DVZ.pushBanner = pushBanner;
  global.DVZ.addScore = addScore;
})(window);
