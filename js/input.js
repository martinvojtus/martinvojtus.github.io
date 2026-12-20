/* 4-way D-pad, fire/dash buttons, keyboard, and gamepad. */
(function (global) {
  "use strict";

  const keys = Object.create(null);
  const dpad = {
    dir: null,
    pointerId: null,
    sliding: false,
  };
  const buttons = { fire: false, dash: false };
  const lastKeyDir = { dir: null };

  const state = {
    dir: null,
    fire: false,
    dash: false,
    firePressed: false,
    dashPressed: false,
    pausePressed: false,
    usingTouch: false,
    usingGamepad: false,
  };

  let prev = { fire: false, dash: false, pause: false };
  let dpadEl = null;

  function isTypingTarget(el) {
    return el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA");
  }

  function bindKeyboard() {
    window.addEventListener("keydown", function (e) {
      if (isTypingTarget(e.target)) return;
      keys[e.code] = true;
      if (e.code === "KeyW" || e.code === "ArrowUp") lastKeyDir.dir = "up";
      if (e.code === "KeyS" || e.code === "ArrowDown") lastKeyDir.dir = "down";
      if (e.code === "KeyA" || e.code === "ArrowLeft") lastKeyDir.dir = "left";
      if (e.code === "KeyD" || e.code === "ArrowRight") lastKeyDir.dir = "right";
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.code) >= 0) {
        e.preventDefault();
      }
    });
    window.addEventListener("keyup", function (e) {
      keys[e.code] = false;
    });
    window.addEventListener("blur", function () {
      Object.keys(keys).forEach(function (k) { keys[k] = false; });
      lastKeyDir.dir = null;
    });
  }

  function dirFromPoint(x, y) {
    if (!dpadEl) return null;
    const rect = dpadEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = x - cx;
    const dy = y - cy;
    if (Math.hypot(dx, dy) < 10) return dpad.dir;
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "left" : "right";
    return dy < 0 ? "up" : "down";
  }

  function setDpadDir(dir) {
    dpad.dir = dir;
    if (!dpadEl) return;
    dpadEl.querySelectorAll(".dbtn").forEach(function (btn) {
      btn.classList.toggle("is-on", btn.getAttribute("data-dir") === dir);
    });
  }

  function bindDpad() {
    dpadEl = document.getElementById("dpad");
    if (!dpadEl) return;

    function start(e) {
      dpad.pointerId = e.pointerId;
      dpad.sliding = true;
      state.usingTouch = true;
      setDpadDir(dirFromPoint(e.clientX, e.clientY) || e.target.getAttribute("data-dir"));
      try { dpadEl.setPointerCapture(e.pointerId); } catch (err) {}
      if (e.cancelable) e.preventDefault();
    }

    function move(e) {
      if (!dpad.sliding) return;
      if (dpad.pointerId != null && e.pointerId !== dpad.pointerId) return;
      setDpadDir(dirFromPoint(e.clientX, e.clientY));
      if (e.cancelable) e.preventDefault();
    }

    function end(e) {
      if (dpad.pointerId != null && e.pointerId !== dpad.pointerId) return;
      dpad.sliding = false;
      dpad.pointerId = null;
      setDpadDir(null);
    }

    dpadEl.addEventListener("pointerdown", start);
    dpadEl.addEventListener("pointermove", move);
    dpadEl.addEventListener("pointerup", end);
    dpadEl.addEventListener("pointercancel", end);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  }

  function bindBtn(id, key) {
    const el = document.getElementById(id);
    if (!el) return;
    const down = function (e) {
      buttons[key] = true;
      state.usingTouch = true;
      el.classList.add("is-down");
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      if (e.cancelable) e.preventDefault();
    };
    const up = function (e) {
      buttons[key] = false;
      el.classList.remove("is-down");
      if (e && e.cancelable) e.preventDefault();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", function (e) {
      if (e.pointerType === "mouse") up(e);
    });
  }

  function keyDir() {
    const up = keys.KeyW || keys.ArrowUp;
    const down = keys.KeyS || keys.ArrowDown;
    const left = keys.KeyA || keys.ArrowLeft;
    const right = keys.KeyD || keys.ArrowRight;
    const held = [];
    if (up) held.push("up");
    if (down) held.push("down");
    if (left) held.push("left");
    if (right) held.push("right");
    if (!held.length) {
      lastKeyDir.dir = null;
      return null;
    }
    if (lastKeyDir.dir && held.indexOf(lastKeyDir.dir) >= 0) return lastKeyDir.dir;
    return held[held.length - 1];
  }

  function readGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let pad = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i]) { pad = pads[i]; break; }
    }
    if (!pad) return null;
    const ax = pad.axes[0] || 0;
    const ay = pad.axes[1] || 0;
    const btn = function (i) { return !!(pad.buttons[i] && pad.buttons[i].pressed); };
    let dir = null;
    if (btn(12) || ay < -0.45) dir = "up";
    else if (btn(13) || ay > 0.45) dir = "down";
    else if (btn(14) || ax < -0.45) dir = "left";
    else if (btn(15) || ax > 0.45) dir = "right";
    return {
      dir: dir,
      fire: btn(0) || btn(7),
      dash: btn(1) || btn(5),
      pause: btn(9),
      active: !!dir || btn(0) || btn(1) || btn(7),
    };
  }

  function poll() {
    let dir = dpad.dir || keyDir();
    const pad = readGamepad();
    if (pad && pad.active) {
      state.usingGamepad = true;
      if (pad.dir) dir = pad.dir;
    }
    const fire = !!(keys.Space || keys.KeyJ || buttons.fire || (pad && pad.fire));
    const dash = !!(keys.ShiftLeft || keys.ShiftRight || keys.KeyK || buttons.dash || (pad && pad.dash));
    const pause = !!(keys.Escape || keys.KeyP || (pad && pad.pause));
    state.dir = dir;
    state.fire = fire;
    state.dash = dash;
    state.firePressed = fire && !prev.fire;
    state.dashPressed = dash && !prev.dash;
    state.pausePressed = pause && !prev.pause;
    prev = { fire: fire, dash: dash, pause: pause };
    return state;
  }

  function init() {
    bindKeyboard();
    bindDpad();
    bindBtn("btn-fire", "fire");
    bindBtn("btn-dash", "dash");
    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) {
      state.usingTouch = true;
    }
    window.addEventListener("gamepadconnected", function () {
      state.usingGamepad = true;
    });
    document.addEventListener("gesturestart", function (e) { e.preventDefault(); });
  }

  global.DVZ = global.DVZ || {};
  global.DVZ.Input = {
    init: init,
    poll: poll,
    state: state,
  };
})(window);
