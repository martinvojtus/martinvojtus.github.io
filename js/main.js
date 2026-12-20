/* Boot, HUD, menus, and the main loop. */
import * as THREE from "../vendor/three.module.js";

window.THREE = THREE;

(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const canvas = document.getElementById("game");
  const state = DVZ.createState();
  state.city = DVZ.generateCity(0x51f15e);
  state.camera.x = 1190;
  state.camera.y = 340;
  state.camera.yaw = 0.2;
  state.camera.pitch = 0.72;
  state.camera.dist = 280;

  const ui = {
    menu: document.getElementById("menu"),
    hud: document.getElementById("hud"),
    results: document.getElementById("results"),
    touch: document.getElementById("touch"),
    scoreD: document.getElementById("score-dobro"),
    scoreZ: document.getElementById("score-zlo"),
    timer: document.getElementById("timer"),
    hint: document.getElementById("hint"),
    objective: document.getElementById("objective"),
    stamina: document.getElementById("stamina"),
    hp: document.getElementById("hp"),
    resultTitle: document.getElementById("result-title"),
    resultBody: document.getElementById("result-body"),
    mute: document.getElementById("mute"),
    tips: document.getElementById("tips"),
    toast: document.getElementById("toast"),
    capture: document.getElementById("capture"),
    captureRing: document.querySelector(".capture-ring"),
    captureLabel: document.getElementById("capture-label"),
    grab: document.getElementById("btn-grab"),
    mapBtn: document.getElementById("map-btn"),
    mapClose: document.getElementById("map-close"),
    mapOverlay: document.getElementById("map-overlay"),
    worldUi: document.getElementById("world-ui"),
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
    if (ui.tips) ui.tips.classList.toggle("is-hidden", !(phase === "play" && state.tipOpen));
    if (phase !== "play") setMapOpen(false);
    if (phase === "play") state.camera.dist = 8.8;
    showTouch();
  }

  function start(team) {
    DVZ.AudioFX.unlock();
    DVZ.AudioFX.click();
    DVZ.Sim.startRound(state, team);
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
  }

  function objectiveLine() {
    const p = DVZ.Sim.getPlayer(state);
    const obj = DVZ.Sim.pickActiveObjective(state);
    const beam = state.playerTeam === "zlo" ? t("beamZlo") : t("beamDobro");
    if (!obj) return beam + " 0 m";
    const dist = Math.round(DVZ.dist(p, obj));
    return t("goTo", { beam: beam, dist: dist });
  }

  function updateWorldUi() {
    if (!ui.worldUi) return;
    const bits = [];
    const player = DVZ.Sim.getPlayer(state);
    state.actors.forEach(function (a) {
      if (a.captured || a.isPlayer) return;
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
    ui.stamina.style.transform = "scaleX(" + (p.stamina / 100) + ")";
    ui.hp.style.transform = "scaleX(" + (p.hp / p.maxHp) + ")";
    ui.objective.textContent = objectiveLine();
    ui.objective.classList.toggle("is-zlo", state.playerTeam === "zlo");

    if (state.toast) {
      ui.toast.textContent = state.toast.text;
      ui.toast.className = "toast is-on tone-" + (state.toast.tone || "info");
      ui.toast.style.opacity = String(Math.min(1, state.toast.t / 0.25));
    } else {
      ui.toast.className = "toast";
      ui.toast.textContent = "";
    }

    if (state.capturing) {
      ui.capture.classList.remove("is-hidden");
      const deg = Math.round(state.capturing.progress * 360);
      const color = state.playerTeam === "zlo" ? "#ff4d6d" : "#5ce1ff";
      ui.captureRing.style.background = "conic-gradient(" + color + " " + deg + "deg, rgba(255,255,255,0.08) 0deg)";
      ui.captureLabel.textContent = state.capturing.label;
      const scr = DVZ.Render.playerScreen(state);
      if (scr) {
        ui.capture.style.left = scr.x + "px";
        ui.capture.style.top = Math.max(72, scr.y - 78) + "px";
      }
    } else {
      ui.capture.classList.add("is-hidden");
    }

    if (ui.grab) ui.grab.classList.toggle("is-hidden", !state.inBeam);
    if (ui.tips) ui.tips.classList.toggle("is-hidden", !state.tipOpen || state.mapOpen);
    setMapOpen(state.mapOpen);

    let hint = t("hintPc");
    if (DVZ.Input.state.usingGamepad) hint = t("hintPad");
    ui.hint.textContent = hint;
    updateWorldUi();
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
    showTouch();
    requestAnimationFrame(frame);
  }

  function bindUi() {
    document.getElementById("pick-dobro").addEventListener("click", function () { start("dobro"); });
    document.getElementById("pick-zlo").addEventListener("click", function () { start("zlo"); });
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
    const dismiss = document.getElementById("tip-dismiss");
    if (dismiss) {
      dismiss.addEventListener("click", function () {
        state.tipOpen = false;
        DVZ.AudioFX.click();
        if (ui.tips) ui.tips.classList.add("is-hidden");
      });
    }
    function toggleMap(e) {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (state.phase !== "play") return;
      DVZ.AudioFX.click();
      setMapOpen(!state.mapOpen);
    }
    if (ui.mapBtn) {
      ui.mapBtn.addEventListener("pointerdown", toggleMap);
    }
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
        if (e.target === ui.mapOverlay) {
          setMapOpen(false);
        }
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

  global.DVZ.state = state;
  global.DVZ.Debug = {
    snapshot: function () {
      if (state.phase !== "play") {
        return { phase: state.phase, lang: DVZ.I18n.getLang() };
      }
      const p = DVZ.Sim.getPlayer(state);
      const ground = DVZ.groundHeight(state.city, p.x, p.y);
      const obj = DVZ.Sim.pickActiveObjective(state);
      return {
        phase: state.phase,
        lang: DVZ.I18n.getLang(),
        x: p.x,
        y: p.y,
        z: p.z,
        hp: p.hp,
        ground: ground,
        soleY: DVZ.Render.playerSoleY(state),
        screen: DVZ.Render.playerScreen(state),
        yaw: state.camera.yaw,
        speed: Math.hypot(p.vx, p.vy),
        run: DVZ.MOVE.run,
        sprint: DVZ.MOVE.sprint,
        world: { w: DVZ.WORLD.w, h: DVZ.WORLD.h },
        areaRatio: (DVZ.WORLD.w * DVZ.WORLD.h) / (3600 * 2700),
        objective: document.getElementById("objective") && document.getElementById("objective").textContent,
        beaconCount: state.objectives.length,
        activeObjId: state.activeObjId,
        muted: state.muted,
        score: { dobro: state.score.dobro, zlo: state.score.zlo },
        mapOpen: state.mapOpen,
        inBeam: state.inBeam,
        capturing: state.capturing,
        roundLeft: state.roundLeft,
        obj: obj ? { id: obj.id, x: obj.x, y: obj.y, r: obj.r, progress: obj.progress } : null,
        enemies: state.actors.filter(function (a) { return a.team !== p.team && !a.captured; }).map(function (a) {
          return { id: a.id, x: a.x, y: a.y, hp: a.hp };
        }),
      };
    },
    basis: DVZ.cameraBasis,
    teleportToBeam: function () {
      const p = DVZ.Sim.getPlayer(state);
      const obj = DVZ.Sim.pickActiveObjective(state);
      if (!obj) return global.DVZ.Debug.snapshot();
      p.x = obj.x;
      p.y = obj.y;
      p.vx = 0;
      p.vy = 0;
      return global.DVZ.Debug.snapshot();
    },
    placeEnemyNear: function () {
      const p = DVZ.Sim.getPlayer(state);
      const enemy = state.actors.find(function (a) { return a.team !== p.team && !a.captured; });
      if (!enemy) return global.DVZ.Debug.snapshot();
      enemy.x = p.x + Math.cos(p.angle) * 1.6;
      enemy.y = p.y + Math.sin(p.angle) * 1.6;
      enemy.vx = 0;
      enemy.vy = 0;
      enemy.stunT = 0;
      return { enemyHp: enemy.hp, snapshot: global.DVZ.Debug.snapshot() };
    },
    hitNow: function () {
      const p = DVZ.Sim.getPlayer(state);
      p.hitCd = 0;
      DVZ.Sim.tryHit(state, p);
      return global.DVZ.Debug.snapshot();
    },
    holdOthers: function () {
      const p = DVZ.Sim.getPlayer(state);
      state.actors.forEach(function (a) {
        if (a.isPlayer) return;
        a.x = 18 + (a.id % 4) * 8;
        a.y = 18;
        a.vx = 0;
        a.vy = 0;
        a.stunT = 8;
      });
      return { player: { x: p.x, y: p.y }, enemies: state.actors.filter(function (a) { return a.team !== p.team; }).length };
    },
    stepMove: function (moveX, moveY, frames) {
      const input = {
        moveX: moveX,
        moveY: moveY,
        lookX: 0,
        lookY: 0,
        looking: false,
        action: false,
        hit: false,
        dash: false,
        grab: false,
        jump: false,
        gadget: false,
        actionPressed: false,
        hitPressed: false,
        dashPressed: false,
        grabPressed: false,
        jumpPressed: false,
        gadgetPressed: false,
        mapPressed: false,
        pausePressed: false,
        usingTouch: false,
        pointer: { down: false, drag: false, x: 0, y: 0 },
      };
      const n = frames || 30;
      for (let i = 0; i < n; i++) DVZ.Sim.step(state, input, 1 / 60);
      return global.DVZ.Debug.snapshot();
    },
    stepIdle: function (frames) {
      return global.DVZ.Debug.stepMove(0, 0, frames);
    },
  };
})(window);
