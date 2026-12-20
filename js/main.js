/* Boot, HUD, menus, and the main loop. */
(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const canvas = document.getElementById("game");
  const state = DVZ.createState();
  state.maze = DVZ.generateMaze();

  const ui = {
    menu: document.getElementById("menu"),
    hud: document.getElementById("hud"),
    results: document.getElementById("results"),
    controls: document.getElementById("controls"),
    scoreD: document.getElementById("score-dobro"),
    scoreZ: document.getElementById("score-zlo"),
    timer: document.getElementById("timer"),
    hp: document.getElementById("hp"),
    shield: document.getElementById("shield"),
    resultTitle: document.getElementById("result-title"),
    resultBody: document.getElementById("result-body"),
    mute: document.getElementById("mute"),
    toast: document.getElementById("toast"),
    banner: document.getElementById("banner"),
    flagBox: document.getElementById("flagbox"),
    flagD: document.getElementById("flag-dobro"),
    flagZ: document.getElementById("flag-zlo"),
    play: document.getElementById("play-btn"),
    modeBadge: document.getElementById("mode-badge"),
    dashRing: document.getElementById("dash-ring"),
    warp: document.getElementById("warp-flash"),
    menuBtn: document.getElementById("menu-btn"),
    deckToggle: document.getElementById("deck-toggle"),
  };

  let last = performance.now();
  let running = true;

  function t(key, vars) {
    return DVZ.I18n.t(key, vars);
  }

  function desktopUi() {
    const wide = window.innerWidth >= 900;
    const fine = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
    return wide || fine;
  }

  function applyChrome() {
    const desk = desktopUi();
    document.body.classList.toggle("desktop-ui", desk);
    document.body.classList.toggle("show-deck", desk && state.showDeck);
    document.body.classList.toggle("menu-open", state.phase !== "play");
  }

  function setPhase(phase) {
    state.phase = phase;
    ui.menu.classList.toggle("is-hidden", phase !== "menu");
    ui.results.classList.toggle("is-hidden", phase !== "results");
    applyChrome();
  }

  function refreshMenuChoices() {
    document.querySelectorAll("#mode-row .choice").forEach(function (btn) {
      btn.classList.toggle("is-on", btn.getAttribute("data-mode") === state.selectedMode);
    });
    document.querySelectorAll("#team-row .choice").forEach(function (btn) {
      btn.classList.toggle("is-on", btn.getAttribute("data-team") === state.selectedTeam);
    });
  }

  function start() {
    DVZ.AudioFX.unlock();
    DVZ.AudioFX.click();
    DVZ.Sim.startRound(state, state.selectedTeam, state.selectedMode);
    setPhase("play");
  }

  function formatTime(sec) {
    const s = Math.ceil(sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function refreshChrome() {
    DVZ.I18n.applyDom();
    ui.mute.textContent = state.muted ? "🔇" : "🔊";
    ui.mute.setAttribute("aria-label", t("muteAria"));
    refreshMenuChoices();
    ui.modeBadge.setAttribute("data-i18n", state.selectedMode === "tdm" || state.mode === "tdm" ? "modeTdmShort" : "modeCtfShort");
    ui.modeBadge.textContent = t(ui.modeBadge.getAttribute("data-i18n"));
  }

  function flagClass(flag) {
    if (!flag) return "";
    if (flag.carrierId) return "is-taken";
    if (flag.dropped) return "is-dropped";
    return "";
  }

  function updateHud() {
    if (state.phase !== "play") return;
    const p = DVZ.Sim.getPlayer(state);
    ui.scoreD.textContent = String(state.score.dobro);
    ui.scoreZ.textContent = String(state.score.zlo);
    ui.timer.textContent = formatTime(state.roundLeft);
    ui.hp.style.transform = "scaleX(" + (p.hp / p.maxHp) + ")";
    ui.shield.style.transform = "scaleX(" + ((p.shield || 0) / p.maxShield) + ")";
    ui.modeBadge.textContent = t(state.mode === "tdm" ? "modeTdmShort" : "modeCtfShort");

    if (state.mode === "ctf") {
      ui.flagBox.classList.remove("is-hidden");
      ui.flagD.className = "flag-ico dobro " + flagClass(state.flags.dobro);
      ui.flagZ.className = "flag-ico zlo " + flagClass(state.flags.zlo);
    } else {
      ui.flagBox.classList.add("is-hidden");
    }

    if (state.toast) {
      ui.toast.textContent = state.toast.text;
      ui.toast.className = "toast is-on tone-" + (state.toast.tone || "info");
      ui.toast.style.opacity = String(Math.min(1, state.toast.t / 0.25));
    } else {
      ui.toast.className = "toast";
      ui.toast.textContent = "";
    }

    if (state.banner) {
      ui.banner.textContent = state.banner.text;
      ui.banner.className = "banner is-on tone-" + (state.banner.tone || "info");
    } else {
      ui.banner.className = "banner";
      ui.banner.textContent = "";
    }

    ui.warp.classList.toggle("is-on", state.warpFlash > 0);
    const cd = p.dashCd > 0 ? 1 - p.dashCd / 1.25 : 1;
    if (ui.dashRing) ui.dashRing.style.setProperty("--cd", String(Math.max(0, Math.min(1, cd))));
  }

  function showResults() {
    const you = state.playerTeam;
    let title = t("winDraw");
    if (state.winner === you) title = t("winYou");
    else if (state.winner !== "draw") title = t("winThem");
    ui.resultTitle.textContent = title;
    ui.resultBody.textContent = t("resultBody", {
      d: state.score.dobro,
      z: state.score.zlo,
      squad: you === "dobro" ? t("dobroSquad") : t("zloSquad"),
    });
    setPhase("results");
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const input = DVZ.Input.poll();

    if (state.phase === "menu") {
      DVZ.Sim.attractStep(state, dt);
    } else if (state.phase === "play") {
      DVZ.Sim.step(state, input, dt);
      if (state.phase === "results") showResults();
      if (input.pausePressed) setPhase("menu");
    }

    DVZ.Render.draw(canvas, state);
    updateHud();
    applyChrome();
    requestAnimationFrame(frame);
  }

  function bindUi() {
    document.querySelectorAll("#mode-row .choice").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.selectedMode = btn.getAttribute("data-mode") === "tdm" ? "tdm" : "ctf";
        DVZ.AudioFX.click();
        refreshMenuChoices();
      });
    });
    document.querySelectorAll("#team-row .choice").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.selectedTeam = btn.getAttribute("data-team") === "zlo" ? "zlo" : "dobro";
        DVZ.AudioFX.click();
        refreshMenuChoices();
      });
    });
    ui.play.addEventListener("click", start);
    document.getElementById("again").addEventListener("click", function () {
      DVZ.AudioFX.click();
      setPhase("menu");
    });
    ui.mute.addEventListener("click", function () {
      state.muted = !state.muted;
      DVZ.AudioFX.setMuted(state.muted);
      DVZ.AudioFX.click();
      refreshChrome();
    });
    ui.menuBtn.addEventListener("click", function () {
      DVZ.AudioFX.click();
      setPhase("menu");
    });
    ui.deckToggle.addEventListener("click", function () {
      state.showDeck = !state.showDeck;
      applyChrome();
    });
    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        DVZ.I18n.setLang(btn.getAttribute("data-lang"));
        DVZ.AudioFX.click();
        refreshChrome();
      });
    });
    window.addEventListener("resize", function () {
      DVZ.Render.resize(canvas);
      applyChrome();
    });
    document.addEventListener("visibilitychange", function () {
      last = performance.now();
    });
  }

  DVZ.Input.init();
  bindUi();
  refreshChrome();
  setPhase("menu");
  requestAnimationFrame(frame);

  function idleInput() {
    return {
      dir: null, fire: false, dash: false, firePressed: false, dashPressed: false,
      pausePressed: false, usingTouch: false,
    };
  }

  function rectsOverlap(a, b) {
    return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
  }

  global.DVZ.state = state;
  global.DVZ.Debug = {
    snapshot: function () {
      const layout = DVZ.Render.layout();
      const controlsVisible = getComputedStyle(ui.controls).display !== "none";
      const canvasBox = layout.canvas;
      const controlBox = layout.controls;
      const p = state.phase === "play" ? DVZ.Sim.getPlayer(state) : null;
      return {
        phase: state.phase,
        lang: DVZ.I18n.getLang(),
        mode: state.phase === "play" ? state.mode : state.selectedMode,
        team: state.phase === "play" ? state.playerTeam : state.selectedTeam,
        title: document.title,
        three: typeof global.THREE !== "undefined",
        canvas: { x: canvasBox.x, y: canvasBox.y, w: canvasBox.width, h: canvasBox.height, top: canvasBox.top, bottom: canvasBox.bottom },
        controls: { x: controlBox.x, y: controlBox.y, w: controlBox.width, h: controlBox.height, top: controlBox.top, bottom: controlBox.bottom, visible: controlsVisible },
        hud: { bottom: layout.hud.bottom, h: layout.hud.height },
        overlap: controlsVisible ? rectsOverlap(canvasBox, controlBox) : false,
        canvasBelowHud: canvasBox.top + 0.5 >= layout.hud.bottom,
        maze: state.maze ? { cols: state.maze.cols, rows: state.maze.rows, portals: state.maze.portals.length } : null,
        player: p ? { x: p.x, y: p.y, facing: p.facing, hp: p.hp, vx: p.vx, vy: p.vy, dead: p.dead, portalCd: p.portalCd } : null,
        bolts: (state.bolts || []).map(function (b) { return { x: b.x, y: b.y, vx: b.vx, vy: b.vy }; }),
        score: { dobro: state.score.dobro, zlo: state.score.zlo },
        icons: {
          favicon: !!document.querySelector('link[rel="icon"][href="favicon.png"]'),
          apple: !!document.querySelector('link[rel="apple-touch-icon"]'),
          emblem: !!document.querySelector("img.menu-emblem"),
        },
      };
    },
    start: function (team, mode) {
      state.selectedTeam = team || "dobro";
      state.selectedMode = mode || "ctf";
      DVZ.Sim.startRound(state, state.selectedTeam, state.selectedMode);
      setPhase("play");
      DVZ.Render.draw(canvas, state);
      return global.DVZ.Debug.snapshot();
    },
    holdOthers: function () {
      state.actors.forEach(function (a) {
        if (a.isPlayer) return;
        a.holdT = 30;
        a.fireCd = 99;
      });
      return global.DVZ.Debug.snapshot();
    },
    place: function (x, y, facing) {
      const p = DVZ.Sim.getPlayer(state);
      p.x = x;
      p.y = y;
      if (facing) p.facing = facing;
      p.vx = 0;
      p.vy = 0;
      p.portalCd = 0;
      return global.DVZ.Debug.snapshot();
    },
    stepMove: function (dir, frames) {
      const input = idleInput();
      input.dir = dir;
      const n = frames || 20;
      for (let i = 0; i < n; i++) DVZ.Sim.step(state, input, 1 / 60);
      return global.DVZ.Debug.snapshot();
    },
    fireNow: function () {
      const p = DVZ.Sim.getPlayer(state);
      p.fireCd = 0;
      DVZ.Sim.tryFire(state, p);
      return global.DVZ.Debug.snapshot();
    },
    stepIdle: function (frames) {
      const input = idleInput();
      const n = frames || 20;
      for (let i = 0; i < n; i++) DVZ.Sim.step(state, input, 1 / 60);
      return global.DVZ.Debug.snapshot();
    },
    traceShot: function (x, y, facing, frames) {
      const p = DVZ.Sim.getPlayer(state);
      p.x = x;
      p.y = y;
      p.facing = facing;
      p.fireCd = 0;
      state.bolts = [];
      DVZ.Sim.tryFire(state, p);
      const start = state.bolts[0] ? { x: state.bolts[0].x, y: state.bolts[0].y, vx: state.bolts[0].vx, vy: state.bolts[0].vy } : null;
      let lastBolt = start;
      let maxTravel = 0;
      const n = frames || 50;
      const input = idleInput();
      for (let i = 0; i < n; i++) {
        DVZ.Sim.step(state, input, 1 / 60);
        if (state.bolts[0]) {
          lastBolt = { x: state.bolts[0].x, y: state.bolts[0].y, vx: state.bolts[0].vx, vy: state.bolts[0].vy };
          if (start) maxTravel = Math.max(maxTravel, Math.hypot(lastBolt.x - start.x, lastBolt.y - start.y));
        }
      }
      return {
        start: start,
        lastBolt: lastBolt,
        remaining: state.bolts.length,
        maxTravel: maxTravel,
        facing: p.facing,
      };
    },
    warpFrom: function (label) {
      const portal = state.maze.portals.find(function (p) { return p.label === label; });
      const dest = DVZ.portalById(state.maze, portal.pair);
      const p = DVZ.Sim.getPlayer(state);
      p.portalCd = 0;
      p.x = portal.x;
      p.y = portal.y;
      DVZ.Sim.tryPortal(state, p);
      return {
        label: label,
        from: { x: portal.x, y: portal.y },
        dest: { x: dest.x, y: dest.y },
        player: { x: p.x, y: p.y, portalCd: p.portalCd },
      };
    },
    mazeInfo: function () {
      return {
        cols: state.maze.cols,
        rows: state.maze.rows,
        portals: state.maze.portals.map(function (p) {
          return { id: p.id, pair: p.pair, label: p.label, x: p.x, y: p.y };
        }),
        solids: state.maze.grid.flat().filter(function (t) { return t === DVZ.SOLID; }).length,
        grates: state.maze.grid.flat().filter(function (t) { return t === DVZ.GRATE; }).length,
      };
    },
  };
})(window);
