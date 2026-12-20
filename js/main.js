/* Boot, HUD, menus, and the main loop. */
import * as THREE from "../vendor/three.module.js";

window.THREE = THREE;

(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const canvas = document.getElementById("game");
  const state = DVZ.createState();
  state.city = DVZ.generateCity(0x51f15e);
  state.camera.x = 45;
  state.camera.y = 28;
  state.camera.yaw = 0.2;
  state.camera.pitch = 0.42;
  state.camera.dist = 28;

  const ui = {
    menu: document.getElementById("menu"),
    hud: document.getElementById("hud"),
    results: document.getElementById("results"),
    touch: document.getElementById("touch"),
    scoreD: document.getElementById("score-dobro"),
    scoreZ: document.getElementById("score-zlo"),
    timer: document.getElementById("timer"),
    hint: document.getElementById("hint"),
    hp: document.getElementById("hp"),
    shield: document.getElementById("shield"),
    resultTitle: document.getElementById("result-title"),
    resultBody: document.getElementById("result-body"),
    mute: document.getElementById("mute"),
    toast: document.getElementById("toast"),
    banner: document.getElementById("banner"),
    mapBtn: document.getElementById("map-btn"),
    mapClose: document.getElementById("map-close"),
    mapOverlay: document.getElementById("map-overlay"),
    worldUi: document.getElementById("world-ui"),
    flagBox: document.getElementById("flagbox"),
    flagD: document.getElementById("flag-dobro"),
    flagZ: document.getElementById("flag-zlo"),
    hitmarker: document.getElementById("hitmarker"),
    play: document.getElementById("play-btn"),
    lockReticle: document.getElementById("lock-reticle"),
    lockLine: document.getElementById("lock-line"),
    autoBtn: document.getElementById("btn-auto"),
  };

  let last = performance.now();
  let running = true;

  function t(key, vars) {
    return DVZ.I18n.t(key, vars);
  }

  function usingTouchUi() {
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    const fine = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
    if (coarse) return true;
    if (DVZ.Input.state.usingTouch && !fine) return true;
    if (window.innerWidth <= 820 && (navigator.maxTouchPoints || 0) > 0) return true;
    return false;
  }

  function showTouch() {
    const touchy = usingTouchUi();
    document.body.classList.toggle("touch-ui", touchy);
    ui.touch.classList.toggle("is-on", state.phase === "play" && touchy && !state.mapOpen);
    if (ui.hint) ui.hint.style.display = touchy ? "none" : "";
    if (DVZ.Input.setMouseLook) DVZ.Input.setMouseLook(state.phase === "play" && !touchy && !state.mapOpen);
  }

  function setMapOpen(open) {
    state.mapOpen = !!open;
    if (ui.mapOverlay) {
      ui.mapOverlay.classList.toggle("is-hidden", !state.mapOpen);
      ui.mapOverlay.setAttribute("aria-hidden", state.mapOpen ? "false" : "true");
    }
    showTouch();
  }

  function setPhase(phase) {
    state.phase = phase;
    ui.menu.classList.toggle("is-hidden", phase !== "menu");
    ui.hud.classList.toggle("is-hidden", phase !== "play");
    ui.results.classList.toggle("is-hidden", phase !== "results");
    if (phase !== "play") setMapOpen(false);
    if (phase === "play") state.camera.dist = 6.6;
    showTouch();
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
  }

  function flagClass(flag) {
    if (!flag) return "";
    if (flag.carrierId) return "is-taken";
    if (flag.dropped) return "is-dropped";
    return "";
  }

  function updateWorldUi() {
    if (!ui.worldUi) return;
    const bits = [];
    const player = DVZ.Sim.getPlayer(state);
    state.actors.forEach(function (a) {
      if (a.dead || a.isPlayer) return;
      const near = DVZ.dist(player, a) < 16;
      if (!(a.hurtT > 0 || near || a.hp < a.maxHp)) return;
      const scr = DVZ.Render.worldToScreen(a.x, a.y, (a.z || 0) + 2.15);
      if (!scr) return;
      bits.push(
        '<div class="ehp" style="left:' + scr.x + "px;top:" + scr.y + 'px"><i style="width:' +
        Math.max(0, (a.hp / a.maxHp) * 100) + '%"></i></div>'
      );
    });
    (state.pops || []).forEach(function (p) {
      const scr = DVZ.Render.worldToScreen(p.x, p.y, p.z || 2.2);
      if (!scr) return;
      const fade = Math.max(0, p.t / (p.life || 1.2));
      bits.push(
        '<div class="pop" style="left:' + scr.x + "px;top:" + (scr.y - (1 - fade) * 18) +
        "px;opacity:" + fade + '">' + p.text + "</div>"
      );
    });
    ui.worldUi.innerHTML = bits.join("");
  }

  function updateHud() {
    if (state.phase !== "play") return;
    const p = DVZ.Sim.getPlayer(state);
    ui.scoreD.textContent = String(state.score.dobro);
    ui.scoreZ.textContent = String(state.score.zlo);
    ui.timer.textContent = formatTime(state.roundLeft);
    ui.hp.style.transform = "scaleX(" + (p.hp / p.maxHp) + ")";
    ui.shield.style.transform = "scaleX(" + ((p.shield || 0) / p.maxShield) + ")";
    ui.hitmarker.classList.toggle("is-on", state.hitmarker > 0);
    updateLockHud();
    if (ui.autoBtn) ui.autoBtn.classList.toggle("is-on", !!DVZ.Input.state.autoFire);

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

    setMapOpen(state.mapOpen);

    let hint = t("hintPc");
    if (DVZ.Input.state.usingGamepad) hint = t("hintPad");
    else if (DVZ.Input.state.usingTouch) hint = t("hintTouch");
    ui.hint.textContent = hint;
    updateWorldUi();
  }

  function updateLockHud() {
    const reticle = ui.lockReticle;
    const line = ui.lockLine;
    if (!reticle || !line) return;
    const lock = state.lockId
      ? state.actors.find(function (a) { return a.id === state.lockId && !a.dead; })
      : null;
    if (!lock || state.phase !== "play") {
      reticle.classList.remove("is-on");
      line.classList.remove("is-on");
      return;
    }
    const scr = DVZ.Render.worldToScreen(lock.x, lock.y, (lock.z || 0) + 1.45);
    if (!scr) {
      reticle.classList.remove("is-on");
      line.classList.remove("is-on");
      return;
    }
    reticle.classList.add("is-on");
    reticle.style.left = scr.x + "px";
    reticle.style.top = scr.y + "px";
    const cx = window.innerWidth * 0.5;
    const cy = window.innerHeight * 0.48;
    const dx = scr.x - cx;
    const dy = scr.y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > 36) {
      line.classList.add("is-on");
      line.style.left = cx + "px";
      line.style.top = cy + "px";
      line.style.width = Math.max(0, dist - 28) + "px";
      line.style.transform = "rotate(" + Math.atan2(dy, dx) + "rad)";
    } else {
      line.classList.remove("is-on");
    }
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

    if (input.mapPressed && state.phase === "play") setMapOpen(!state.mapOpen);

    if (state.phase === "menu") {
      DVZ.Sim.attractStep(state, dt);
    } else if (state.phase === "play") {
      DVZ.Sim.step(state, input, dt);
      if (state.phase === "results") showResults();
      if (input.pausePressed) setPhase("menu");
    }

    DVZ.Render.draw(canvas, state);
    updateHud();
    showTouch();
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
    document.querySelectorAll(".lang-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        DVZ.I18n.setLang(btn.getAttribute("data-lang"));
        DVZ.AudioFX.click();
        refreshChrome();
      });
    });
    function toggleMap(e) {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (state.phase !== "play") return;
      DVZ.AudioFX.click();
      setMapOpen(!state.mapOpen);
    }
    if (ui.mapBtn) ui.mapBtn.addEventListener("pointerdown", toggleMap);
    if (ui.mapClose) {
      ui.mapClose.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        e.stopPropagation();
        DVZ.AudioFX.click();
        setMapOpen(false);
      });
    }
    if (ui.mapOverlay) {
      ui.mapOverlay.addEventListener("pointerdown", function (e) {
        if (e.target === ui.mapOverlay) setMapOpen(false);
      });
    }
    if (ui.autoBtn) {
      ui.autoBtn.addEventListener("pointerdown", function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (state.phase !== "play") return;
        DVZ.Input.toggleAutoFire();
        DVZ.AudioFX.click();
        ui.autoBtn.classList.toggle("is-on", !!DVZ.Input.state.autoFire);
      });
    }
    document.addEventListener("visibilitychange", function () {
      last = performance.now();
    });
  }

  DVZ.Input.init(canvas, document.body);
  bindUi();
  refreshChrome();
  setPhase("menu");
  requestAnimationFrame(frame);

  function idleInput() {
    return {
      moveX: 0, moveY: 0, lookX: 0, lookY: 0, looking: false,
      fire: false, dash: false, firePressed: false, dashPressed: false,
      mapPressed: false, pausePressed: false, usingTouch: false, usingGamepad: false,
      autoFire: false,
      pointer: { down: false, drag: false, x: 0, y: 0 },
    };
  }

  global.DVZ.state = state;
  global.DVZ.Debug = {
    snapshot: function () {
      if (state.phase !== "play") {
        return {
          phase: state.phase,
          lang: DVZ.I18n.getLang(),
          mode: state.selectedMode,
          team: state.selectedTeam,
          title: document.title,
          playLabel: document.querySelector("[data-i18n='play']") && document.querySelector("[data-i18n='play']").textContent,
        };
      }
      const p = DVZ.Sim.getPlayer(state);
      const ground = DVZ.supportHeight(state.city, p.x, p.y, p.z || 0);
      return {
        phase: state.phase,
        lang: DVZ.I18n.getLang(),
        mode: state.mode,
        x: p.x,
        y: p.y,
        z: p.z,
        hp: p.hp,
        shield: p.shield,
        dead: p.dead,
        carrying: p.carrying,
        ground: ground,
        soleY: DVZ.Render.playerSoleY(state),
        screen: DVZ.Render.playerScreen(state),
        yaw: state.camera.yaw,
        world: { w: DVZ.WORLD.w, h: DVZ.WORLD.h },
        muted: state.muted,
        score: { dobro: state.score.dobro, zlo: state.score.zlo },
        mapOpen: state.mapOpen,
        roundLeft: state.roundLeft,
        bolts: state.bolts.length,
        flags: state.flags,
        lockId: state.lockId,
        autoFire: !!DVZ.Input.state.autoFire,
        hitmarker: state.hitmarker,
        lockScreen: (function () {
          const lock = state.actors.find(function (a) { return a.id === state.lockId && !a.dead; });
          if (!lock) return null;
          return DVZ.Render.worldToScreen(lock.x, lock.y, (lock.z || 0) + 1.45);
        })(),
        enemies: state.actors.filter(function (a) { return a.team !== p.team && !a.dead; }).map(function (a) {
          return { id: a.id, x: a.x, y: a.y, z: a.z, hp: a.hp };
        }),
      };
    },
    start: function (team, mode) {
      state.selectedTeam = team || "dobro";
      state.selectedMode = mode || "ctf";
      DVZ.Sim.startRound(state, state.selectedTeam, state.selectedMode);
      setPhase("play");
      return global.DVZ.Debug.snapshot();
    },
    holdOthers: function () {
      state.actors.forEach(function (a) {
        if (a.isPlayer) return;
        a.x = a.team === "dobro" ? 8 : 82;
        a.y = 8 + (a.id % 4) * 2;
        a.vx = 0;
        a.vy = 0;
        a.fireCd = 99;
        a.holdT = 12;
      });
      return global.DVZ.Debug.snapshot();
    },
    teleport: function (x, y) {
      const p = DVZ.Sim.getPlayer(state);
      p.x = x;
      p.y = y;
      p.z = DVZ.supportHeight(state.city, x, y, 0);
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      return global.DVZ.Debug.snapshot();
    },
    grabEnemyFlag: function () {
      const p = DVZ.Sim.getPlayer(state);
      const enemy = p.team === "dobro" ? "zlo" : "dobro";
      const flag = state.flags[enemy];
      p.x = flag.homeX;
      p.y = flag.homeY;
      p.z = 0;
      DVZ.Sim.step(state, idleInput(), 1 / 60);
      return global.DVZ.Debug.snapshot();
    },
    placeEnemyNear: function () {
      const p = DVZ.Sim.getPlayer(state);
      const enemy = state.actors.find(function (a) { return a.team !== p.team && !a.dead; });
      if (!enemy) return global.DVZ.Debug.snapshot();
      enemy.x = p.x + Math.cos(p.angle) * 6.5;
      enemy.y = p.y + Math.sin(p.angle) * 6.5;
      enemy.z = p.z;
      enemy.vx = 0;
      enemy.vy = 0;
      enemy.hp = 100;
      enemy.shield = 0;
      enemy.holdT = 12;
      p.angle = Math.atan2(enemy.y - p.y, enemy.x - p.x);
      state.camera.yaw = Math.PI / 2 - p.angle;
      return { enemyHp: enemy.hp, snapshot: global.DVZ.Debug.snapshot() };
    },
    fireNow: function () {
      const p = DVZ.Sim.getPlayer(state);
      p.fireCd = 0;
      p.meleeCd = 0;
      DVZ.Sim.tryFire(state, p, p.angle);
      return global.DVZ.Debug.snapshot();
    },
    stepFire: function (frames, touchAim) {
      const input = idleInput();
      input.fire = true;
      input.usingTouch = !!touchAim;
      const n = frames || 40;
      for (let i = 0; i < n; i++) {
        DVZ.Sim.step(state, input, 1 / 60);
        input.firePressed = false;
      }
      return global.DVZ.Debug.snapshot();
    },
    stepLockFire: function (frames) {
      return global.DVZ.Debug.stepFire(frames, true);
    },
    stepMove: function (moveX, moveY, frames) {
      const input = idleInput();
      input.moveX = moveX;
      input.moveY = moveY;
      const n = frames || 30;
      for (let i = 0; i < n; i++) DVZ.Sim.step(state, input, 1 / 60);
      return global.DVZ.Debug.snapshot();
    },
    setMap: function (open) {
      setMapOpen(!!open);
      return { mapOpen: state.mapOpen };
    },
  };
})(window);
