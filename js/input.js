/* Unified keyboard, mouse, touch, and Gamepad API input. */
(function (global) {
  "use strict";

  const keys = Object.create(null);
  const pointer = { x: 0, y: 0, down: false, drag: false, lx: 0, ly: 0 };
  const look = { x: 0, y: 0, active: false, id: null, ox: 0, oy: 0 };
  const fireDrag = { active: false, id: null, ox: 0, oy: 0 };
  const mouseLook = { x: 0, y: 0 };
  const touch = {
    active: false,
    stickId: null,
    stickOx: 0,
    stickOy: 0,
    stickX: 0,
    stickY: 0,
    buttons: { fire: false, dash: false },
  };

  const state = {
    moveX: 0,
    moveY: 0,
    lookX: 0,
    lookY: 0,
    looking: false,
    fire: false,
    dash: false,
    firePressed: false,
    dashPressed: false,
    pausePressed: false,
    usingTouch: false,
    usingGamepad: false,
    autoFire: false,
    pointer: pointer,
  };

  let prev = { fire: false, dash: false, pause: false };
  let mouseEnabled = true;

  function isTypingTarget(el) {
    return el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA");
  }

  function bindKeyboard() {
    window.addEventListener("keydown", function (e) {
      if (isTypingTarget(e.target)) return;
      keys[e.code] = true;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.code) >= 0) {
        e.preventDefault();
      }
    });
    window.addEventListener("keyup", function (e) {
      keys[e.code] = false;
    });
    window.addEventListener("blur", function () {
      Object.keys(keys).forEach(function (k) { keys[k] = false; });
    });
  }

  function beginLook(id, x, y) {
    look.active = true;
    look.id = id;
    look.ox = x;
    look.oy = y;
    state.usingTouch = true;
  }

  function endLook(id) {
    if (look.id != null && id != null && look.id !== id) return;
    look.active = false;
    look.id = null;
  }

  function addLook(dx, dy) {
    if (Math.hypot(dx, dy) > 2) pointer.drag = true;
    look.x += dx;
    look.y += dy * 0.72;
  }

  function bindPointer(canvas) {
    canvas.addEventListener("pointermove", function (e) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    });
    canvas.addEventListener("pointerdown", function (e) {
      pointer.down = true;
      pointer.drag = false;
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.lx = e.clientX;
      pointer.ly = e.clientY;
      if (e.pointerType === "touch" && e.clientX > window.innerWidth * 0.42) {
        beginLook(e.pointerId, e.clientX, e.clientY);
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }
    });
    window.addEventListener("pointermove", function (e) {
      if (fireDrag.active && (fireDrag.id == null || e.pointerId === fireDrag.id)) {
        const dx = e.clientX - fireDrag.ox;
        const dy = e.clientY - fireDrag.oy;
        addLook(dx, dy);
        fireDrag.ox = e.clientX;
        fireDrag.oy = e.clientY;
        return;
      }
      if (look.active && (look.id == null || e.pointerId === look.id)) {
        const dx = e.clientX - look.ox;
        const dy = e.clientY - look.oy;
        addLook(dx, dy);
        look.ox = e.clientX;
        look.oy = e.clientY;
        return;
      }
      if (!state.usingTouch && e.pointerType !== "touch" && mouseEnabled) {
        mouseLook.x += e.movementX || 0;
        mouseLook.y += e.movementY || 0;
      }
    });
    window.addEventListener("pointerup", function (e) {
      if (fireDrag.active && (fireDrag.id == null || e.pointerId === fireDrag.id)) {
        fireDrag.active = false;
        fireDrag.id = null;
      }
      if (look.active && (look.id == null || e.pointerId === look.id)) endLook(e.pointerId);
      if (!look.active && !fireDrag.active) pointer.down = false;
    });
    window.addEventListener("pointercancel", function (e) {
      if (fireDrag.id == null || e.pointerId === fireDrag.id) {
        fireDrag.active = false;
        fireDrag.id = null;
      }
      endLook(e.pointerId);
      pointer.down = false;
    });
  }

  function bindTouch(root) {
    const stick = root.querySelector("#stick");
    const knob = root.querySelector("#stick-knob");
    const maxR = 46;

    function setKnob(dx, dy) {
      knob.style.transform = "translate(" + dx + "px," + dy + "px)";
    }

    function onStickStart(e) {
      const t = e.changedTouches[0];
      const rect = stick.getBoundingClientRect();
      touch.stickId = t.identifier;
      touch.stickOx = rect.left + rect.width / 2;
      touch.stickOy = rect.top + rect.height / 2;
      touch.active = true;
      state.usingTouch = true;
      e.preventDefault();
    }

    function onStickMove(e) {
      if (touch.stickId == null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier !== touch.stickId) continue;
        let dx = t.clientX - touch.stickOx;
        let dy = t.clientY - touch.stickOy;
        const len = Math.hypot(dx, dy) || 1;
        if (len > maxR) {
          dx = (dx / len) * maxR;
          dy = (dy / len) * maxR;
        }
        touch.stickX = dx / maxR;
        touch.stickY = dy / maxR;
        setKnob(dx, dy);
      }
      e.preventDefault();
    }

    function onStickEnd(e) {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touch.stickId) {
          touch.stickId = null;
          touch.stickX = 0;
          touch.stickY = 0;
          touch.active = false;
          setKnob(0, 0);
        }
      }
    }

    stick.addEventListener("touchstart", onStickStart, { passive: false });
    window.addEventListener("touchmove", onStickMove, { passive: false });
    window.addEventListener("touchend", onStickEnd);
    window.addEventListener("touchcancel", onStickEnd);

    function bindBtn(id, key) {
      const el = root.querySelector(id);
      if (!el) return;
      const down = function (e) {
        touch.buttons[key] = true;
        state.usingTouch = true;
        el.classList.add("is-down");
        if (key === "fire") {
          const src = e.changedTouches ? e.changedTouches[0] : e;
          fireDrag.active = true;
          fireDrag.id = e.pointerId != null ? e.pointerId : null;
          fireDrag.ox = src.clientX;
          fireDrag.oy = src.clientY;
        }
        if (e.cancelable) e.preventDefault();
      };
      const up = function (e) {
        touch.buttons[key] = false;
        el.classList.remove("is-down");
        if (key === "fire") {
          fireDrag.active = false;
          fireDrag.id = null;
        }
        if (e && e.cancelable) e.preventDefault();
      };
      el.addEventListener("pointerdown", function (e) {
        try { el.setPointerCapture(e.pointerId); } catch (err) {}
        down(e);
      });
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
      if (key !== "fire") el.addEventListener("pointerleave", up);
      el.addEventListener("touchstart", down, { passive: false });
      el.addEventListener("touchend", up, { passive: false });
      el.addEventListener("touchcancel", up, { passive: false });
    }

    bindBtn("#btn-fire", "fire");
    bindBtn("#btn-dash", "dash");

    document.addEventListener("touchmove", function (e) {
      if (state.usingTouch) e.preventDefault();
    }, { passive: false });
    document.addEventListener("gesturestart", function (e) { e.preventDefault(); });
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
    const rx = pad.axes[2] || 0;
    const ry = pad.axes[3] || 0;
    const dead = 0.18;
    const mx = Math.abs(ax) > dead ? ax : 0;
    const my = Math.abs(ay) > dead ? ay : 0;
    const lx = Math.abs(rx) > dead ? rx : 0;
    const ly = Math.abs(ry) > dead ? ry : 0;
    const btn = function (i) { return !!(pad.buttons[i] && pad.buttons[i].pressed); };
    const dpadX = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
    const dpadY = (btn(13) ? 1 : 0) - (btn(12) ? 1 : 0);
    return {
      moveX: mx || dpadX,
      moveY: my || dpadY,
      lookX: lx,
      lookY: ly,
      fire: btn(0) || btn(7),
      dash: btn(1),
      pause: btn(9),
      active: Math.abs(mx) + Math.abs(my) + dpadX + dpadY > 0 || btn(0) || btn(1) || btn(7),
    };
  }

  function poll() {
    let mx = 0;
    let my = 0;
    if (keys.KeyA || keys.ArrowLeft) mx -= 1;
    if (keys.KeyD || keys.ArrowRight) mx += 1;
    if (keys.KeyW || keys.ArrowUp) my -= 1;
    if (keys.KeyS || keys.ArrowDown) my += 1;
    if (touch.active) {
      mx = touch.stickX;
      my = touch.stickY;
    }

    const pad = readGamepad();
    if (pad && pad.active) {
      state.usingGamepad = true;
      mx = pad.moveX;
      my = pad.moveY;
    }

    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    const clickFire = !!(pointer.down && !pointer.drag && !state.usingTouch);
    const fire = !!(keys.Space || touch.buttons.fire || (pad && pad.fire) || clickFire);
    const dash = !!(keys.ShiftLeft || keys.ShiftRight || touch.buttons.dash || (pad && pad.dash));
    const pause = !!(keys.Escape || keys.KeyP || (pad && pad.pause));

    let lookX = look.x + mouseLook.x;
    let lookY = look.y + mouseLook.y;
    look.x = 0;
    look.y = 0;
    mouseLook.x = 0;
    mouseLook.y = 0;
    if (keys.KeyQ) lookX -= 8;
    if (keys.KeyE) lookX += 8;
    if (keys.KeyR) lookY -= 6;
    if (keys.KeyF) lookY += 6;
    if (pad) {
      lookX += pad.lookX * 14;
      lookY += pad.lookY * 10;
    }
    state.moveX = mx;
    state.moveY = my;
    state.lookX = lookX;
    state.lookY = lookY;
    state.looking = Math.abs(lookX) + Math.abs(lookY) > 0.2 || look.active || fireDrag.active;
    state.fire = fire;
    state.dash = dash;
    state.firePressed = fire && !prev.fire;
    state.dashPressed = dash && !prev.dash;
    state.pausePressed = pause && !prev.pause;
    prev = { fire: fire, dash: dash, pause: pause };
    return state;
  }

  function init(canvas, root) {
    bindKeyboard();
    bindPointer(canvas);
    bindTouch(root);
    if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) {
      state.usingTouch = true;
    }
    window.addEventListener("gamepadconnected", function () {
      state.usingGamepad = true;
    });
  }

  function setMouseLook(on) {
    mouseEnabled = !!on;
  }

  function setAutoFire(on) {
    state.autoFire = !!on;
    return state.autoFire;
  }

  function toggleAutoFire() {
    return setAutoFire(!state.autoFire);
  }

  global.DVZ = global.DVZ || {};
  global.DVZ.Input = {
    init: init,
    poll: poll,
    state: state,
    setMouseLook: setMouseLook,
    setAutoFire: setAutoFire,
    toggleAutoFire: toggleAutoFire,
  };
})(window);
