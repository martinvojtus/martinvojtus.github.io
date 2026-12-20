/* Unified keyboard, mouse, touch, and Gamepad API input. */
(function (global) {
  "use strict";

  const keys = Object.create(null);
  const pointer = { x: 0, y: 0, down: false, drag: false, lx: 0, ly: 0 };
  const look = { x: 0, y: 0, active: false, id: null, ox: 0, oy: 0 };
  const touch = {
    active: false,
    stickId: null,
    stickOx: 0,
    stickOy: 0,
    stickX: 0,
    stickY: 0,
    buttons: { action: false, dash: false, jump: false, gadget: false },
  };

  const state = {
    moveX: 0,
    moveY: 0,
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
    usingGamepad: false,
    pointer: pointer,
  };

  let prev = { action: false, dash: false, jump: false, gadget: false, pause: false };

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
      if (e.pointerType !== "touch" || e.clientX > window.innerWidth * 0.42) {
        look.active = true;
        look.ox = e.clientX;
        look.oy = e.clientY;
      }
    });
    window.addEventListener("pointermove", function (e) {
      if (!look.active) return;
      const dx = e.clientX - look.ox;
      const dy = e.clientY - look.oy;
      if (Math.hypot(dx, dy) > 3) pointer.drag = true;
      look.x += dx;
      look.y += dy;
      look.ox = e.clientX;
      look.oy = e.clientY;
    });
    window.addEventListener("pointerup", function () {
      pointer.down = false;
      look.active = false;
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
      const down = function (e) {
        touch.buttons[key] = true;
        state.usingTouch = true;
        el.classList.add("is-down");
        e.preventDefault();
      };
      const up = function (e) {
        touch.buttons[key] = false;
        el.classList.remove("is-down");
        e.preventDefault();
      };
      el.addEventListener("touchstart", down, { passive: false });
      el.addEventListener("touchend", up, { passive: false });
      el.addEventListener("touchcancel", up, { passive: false });
      el.addEventListener("mousedown", down);
      el.addEventListener("mouseup", up);
      el.addEventListener("mouseleave", up);
    }

    bindBtn("#btn-action", "action");
    bindBtn("#btn-dash", "dash");
    bindBtn("#btn-jump", "jump");
    bindBtn("#btn-gadget", "gadget");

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
      action: btn(0),
      dash: btn(1) || btn(5) || btn(7),
      jump: btn(3),
      gadget: btn(2) || btn(4) || btn(6),
      pause: btn(9),
      active: Math.abs(mx) + Math.abs(my) + dpadX + dpadY > 0 || btn(0) || btn(1) || btn(2) || btn(3),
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

    const action = !!(keys.KeyE || keys.Space || touch.buttons.action || (pad && pad.action));
    const dash = !!(keys.ShiftLeft || keys.ShiftRight || touch.buttons.dash || (pad && pad.dash));
    const jump = !!(keys.KeyF || keys.ControlLeft || touch.buttons.jump || (pad && pad.jump));
    const gadget = !!(keys.KeyR || keys.KeyC || touch.buttons.gadget || (pad && pad.gadget));
    const pause = !!(keys.Escape || keys.KeyP || (pad && pad.pause));

    let lookX = look.x;
    let lookY = look.y;
    look.x = 0;
    look.y = 0;
    if (keys.KeyQ) lookX -= 8;
    if (keys.KeyC) lookX += 8;
    if (pad) {
      lookX += pad.lookX * 14;
      lookY += pad.lookY * 10;
    }
    state.moveX = mx;
    state.moveY = my;
    state.lookX = lookX;
    state.lookY = lookY;
    state.looking = Math.abs(lookX) + Math.abs(lookY) > 0.2 || look.active;
    state.action = action;
    state.dash = dash;
    state.jump = jump;
    state.gadget = gadget;
    state.actionPressed = action && !prev.action;
    state.dashPressed = dash && !prev.dash;
    state.jumpPressed = jump && !prev.jump;
    state.gadgetPressed = gadget && !prev.gadget;
    state.pausePressed = pause && !prev.pause;
    prev = { action: action, dash: dash, jump: jump, gadget: gadget, pause: pause };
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

  global.DVZ = global.DVZ || {};
  global.DVZ.Input = { init: init, poll: poll, state: state };
})(window);
