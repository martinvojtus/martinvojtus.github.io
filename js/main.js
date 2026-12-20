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
    district: document.getElementById("district"),
    feed: document.getElementById("feed"),
    hint: document.getElementById("hint"),
    objective: document.getElementById("objective"),
    dash: document.getElementById("cd-dash"),
    jump: document.getElementById("cd-jump"),
    gadget: document.getElementById("cd-gadget"),
    gadgetName: document.getElementById("gadget-name"),
    stamina: document.getElementById("stamina"),
    resultTitle: document.getElementById("result-title"),
    resultBody: document.getElementById("result-body"),
    mute: document.getElementById("mute"),
    tips: document.getElementById("tips"),
  };

  let last = performance.now();
  let running = true;

  function t(key, vars) {
    return DVZ.I18n.t(key, vars);
  }

  function showTouch() {
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    const narrow = window.innerWidth <= 820;
    const touchy = coarse || narrow || DVZ.Input.state.usingTouch || navigator.maxTouchPoints > 0;
    ui.touch.classList.toggle("is-on", state.phase === "play" && touchy);
  }

  function setPhase(phase) {
    state.phase = phase;
    ui.menu.classList.toggle("is-hidden", phase !== "menu");
    ui.hud.classList.toggle("is-hidden", phase !== "play");
    ui.results.classList.toggle("is-hidden", phase !== "results");
    if (ui.tips) ui.tips.classList.toggle("is-hidden", !(phase === "play" && state.tipOpen));
    if (phase === "play") state.camera.dist = 8.8;
    showTouch();
  }

  function start(team) {
    DVZ.AudioFX.unlock();
    DVZ.AudioFX.click();
    DVZ.Sim.startRound(state, team);
    ui.gadgetName.textContent = team === "dobro" ? t("gadgetDobro") : t("gadgetZlo");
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
    if (state.phase === "play") {
      ui.gadgetName.textContent = state.playerTeam === "dobro" ? t("gadgetDobro") : t("gadgetZlo");
    }
  }

  function objectiveLine() {
    const p = DVZ.Sim.getPlayer(state);
    const obj = DVZ.Sim.pickActiveObjective(state);
    if (!obj) return t("taskZone");
    const dist = Math.round(DVZ.dist(p, obj));
    const beam = state.playerTeam === "zlo" ? t("beamZlo") : t("beamDobro");
    const task = DVZ.Sim.objectiveTask(state, obj);
    if (dist <= obj.r + 4) return t("hold", { action: t("action"), task: task });
    return t("goTo", { beam: beam, dist: dist, task: task, action: t("action") });
  }

  function updateHud() {
    if (state.phase !== "play") return;
    const p = DVZ.Sim.getPlayer(state);
    const d = DVZ.districtAt(p.x, p.y);
    ui.scoreD.textContent = String(state.score.dobro);
    ui.scoreZ.textContent = String(state.score.zlo);
    ui.timer.textContent = formatTime(state.roundLeft);
    ui.district.textContent = DVZ.I18n.districtName(d.id);
    ui.stamina.style.transform = "scaleX(" + (p.stamina / 100) + ")";
    ui.dash.textContent = p.dashCd > 0 ? p.dashCd.toFixed(1) : "Shift";
    ui.jump.textContent = p.jumpCd > 0 ? p.jumpCd.toFixed(1) : "F";
    ui.gadget.textContent = p.gadgetCd > 0 ? p.gadgetCd.toFixed(1) : "R";
    ui.feed.innerHTML = state.feed.map(function (f) {
      return '<div class="feed-item tone-' + f.tone + '">' + f.text + "</div>";
    }).join("");
    ui.objective.textContent = objectiveLine();

    let hint = t("hintPc");
    if (DVZ.Input.state.usingTouch) hint = t("hintTouch");
    if (DVZ.Input.state.usingGamepad) hint = t("hintPad");
    ui.hint.textContent = hint;
    if (ui.tips) ui.tips.classList.toggle("is-hidden", !state.tipOpen);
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

    if (input.pointer.down && !input.pointer.drag && state.phase === "play") {
      const hit = DVZ.Render.minimapHit(state, input.pointer.x, input.pointer.y);
      if (hit) state.ping = { x: hit.x, y: hit.y, t: 2.4 };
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
      return {
        phase: state.phase,
        lang: DVZ.I18n.getLang(),
        x: p.x,
        y: p.y,
        z: p.z,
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
      };
    },
    basis: DVZ.cameraBasis,
    stepMove: function (moveX, moveY, frames) {
      const input = {
        moveX: moveX,
        moveY: moveY,
        lookX: 0,
        lookY: 0,
        looking: false,
        action: false,
        dash: false,
        jump: false,
        gadget: false,
        actionPressed: false,
        dashPressed: false,
        jumpPressed: false,
        gadgetPressed: false,
        pausePressed: false,
        usingTouch: false,
        pointer: { down: false, drag: false, x: 0, y: 0 },
      };
      const n = frames || 30;
      for (let i = 0; i < n; i++) DVZ.Sim.step(state, input, 1 / 60);
      return global.DVZ.Debug.snapshot();
    },
  };
})(window);
