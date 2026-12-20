/* Boot, HUD, menus, and the main loop. */
import * as THREE from "../vendor/three.module.js";

window.THREE = THREE;

(function (global) {
  "use strict";

  const DVZ = global.DVZ;
  const canvas = document.getElementById("game");
  const state = DVZ.createState();
  state.city = DVZ.generateCity(0x51f15e);
  state.camera.x = 1760;
  state.camera.y = 620;
  state.camera.yaw = 0.2;
  state.camera.pitch = 0.72;
  state.camera.dist = 460;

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
    dash: document.getElementById("cd-dash"),
    jump: document.getElementById("cd-jump"),
    gadget: document.getElementById("cd-gadget"),
    gadgetName: document.getElementById("gadget-name"),
    stamina: document.getElementById("stamina"),
    resultTitle: document.getElementById("result-title"),
    resultBody: document.getElementById("result-body"),
  };

  let last = performance.now();
  let running = true;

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
    if (phase === "play") state.camera.dist = 118;
    showTouch();
  }

  function start(team) {
    DVZ.AudioFX.unlock();
    DVZ.Sim.startRound(state, team);
    ui.gadgetName.textContent = DVZ.TEAMS[team].gadget;
    setPhase("play");
  }

  function formatTime(sec) {
    const s = Math.ceil(sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function updateHud() {
    if (state.phase !== "play") return;
    const p = DVZ.Sim.getPlayer(state);
    const d = DVZ.districtAt(p.x, p.y);
    ui.scoreD.textContent = String(state.score.dobro);
    ui.scoreZ.textContent = String(state.score.zlo);
    ui.timer.textContent = formatTime(state.roundLeft);
    ui.district.textContent = d.name;
    ui.stamina.style.transform = "scaleX(" + (p.stamina / 100) + ")";
    ui.dash.textContent = p.dashCd > 0 ? p.dashCd.toFixed(1) : "Shift";
    ui.jump.textContent = p.jumpCd > 0 ? p.jumpCd.toFixed(1) : "F";
    ui.gadget.textContent = p.gadgetCd > 0 ? p.gadgetCd.toFixed(1) : "R";
    ui.feed.innerHTML = state.feed.map(function (f) {
      return '<div class="feed-item tone-' + f.tone + '">' + f.text + "</div>";
    }).join("");

    let hint = "WASD pohyb · myš/Q/E kamera · E/Space akcia · Shift šprint · F skok · R gadget";
    if (DVZ.Input.state.usingTouch) hint = "Ľavý joystick · pravá strana kamera · Akcia, Šprint, Skok, Gadget";
    if (DVZ.Input.state.usingGamepad) hint = "Ľavá páčka pohyb · pravá kamera · A akcia · B šprint · Y skok · X gadget";
    const near = nearestObjective(p);
    if (near) hint = near.name + " · " + near.district + " · drž Akciu";
    ui.hint.textContent = hint;
  }

  function nearestObjective(p) {
    let best = null;
    let bd = 70;
    state.objectives.forEach(function (o) {
      const d = DVZ.dist(p, o);
      if (d < bd) {
        bd = d;
        best = o;
      }
    });
    return best;
  }

  function showResults() {
    const you = state.playerTeam;
    let title = "Remíza nad mestom";
    if (state.winner === you) title = "Tvoja strana ovládla noc";
    else if (state.winner !== "draw") title = "Mesto padlo do cudzích rúk";
    ui.resultTitle.textContent = title;
    ui.resultBody.textContent =
      "Dobro " + state.score.dobro + "  ·  Zlo " + state.score.zlo +
      "  ·  hral si za " + DVZ.TEAMS[you].squad;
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
    document.getElementById("again").addEventListener("click", function () { setPhase("menu"); });
    document.getElementById("mute").addEventListener("click", function () {
      state.muted = !state.muted;
      this.textContent = state.muted ? "Zvuk vyp." : "Zvuk zap.";
    });
    document.addEventListener("visibilitychange", function () {
      last = performance.now();
    });
  }

  DVZ.Input.init(canvas, document.body);
  bindUi();
  setPhase("menu");
  requestAnimationFrame(frame);

  global.DVZ.state = state;
})(window);
