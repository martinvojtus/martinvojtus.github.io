/* Procedural Web Audio cues. Unlocks on the first tap/click for iOS Safari. */
(function (global) {
  "use strict";

  let ctx = null;
  let master = null;
  let humNodes = null;
  let muted = false;
  let unlocked = false;
  let lastStep = 0;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);
    return ctx;
  }

  function resume() {
    const ac = ensure();
    if (!ac) return Promise.resolve(null);
    if (ac.state === "suspended") {
      return ac.resume().then(function () { return ac; }).catch(function () { return ac; });
    }
    return Promise.resolve(ac);
  }

  function unlock() {
    const ac = ensure();
    if (!ac) return;
    resume().then(function (ready) {
      if (!ready) return;
      if (!unlocked) {
        const buf = ready.createBuffer(1, 1, ready.sampleRate);
        const src = ready.createBufferSource();
        src.buffer = buf;
        src.connect(master);
        src.start(0);
        unlocked = true;
      }
      startHum();
    });
  }

  function envGain(ac, peak, dur, attack) {
    const g = ac.createGain();
    const now = ac.currentTime;
    const a = attack == null ? 0.008 : attack;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), now + a);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    g.connect(master);
    return g;
  }

  function tone(freq, dur, type, gain, slide) {
    if (muted) return;
    resume().then(function (ac) {
      if (!ac || muted) return;
      const o = ac.createOscillator();
      const g = envGain(ac, gain || 0.04, dur, 0.006);
      o.type = type || "sine";
      o.frequency.setValueAtTime(freq, ac.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), ac.currentTime + dur);
      o.connect(g);
      o.start();
      o.stop(ac.currentTime + dur + 0.02);
    });
  }

  function noiseBurst(dur, gain, hpFreq, lpFreq) {
    if (muted) return;
    resume().then(function (ac) {
      if (!ac || muted) return;
      const n = Math.max(1, Math.floor(ac.sampleRate * dur));
      const buf = ac.createBuffer(1, n, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = ac.createBufferSource();
      src.buffer = buf;
      const hp = ac.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = hpFreq || 400;
      const lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = lpFreq || 2400;
      const g = envGain(ac, gain || 0.03, dur, 0.004);
      src.connect(hp);
      hp.connect(lp);
      lp.connect(g);
      src.start();
    });
  }

  function startHum() {
    if (humNodes || muted) return;
    resume().then(function (ac) {
      if (!ac || humNodes || muted) return;
      const oscA = ac.createOscillator();
      const oscB = ac.createOscillator();
      const filter = ac.createBiquadFilter();
      const g = ac.createGain();
      oscA.type = "sine";
      oscB.type = "triangle";
      oscA.frequency.value = 58;
      oscB.frequency.value = 87;
      filter.type = "lowpass";
      filter.frequency.value = 180;
      g.gain.value = 0.018;
      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(g);
      g.connect(master);
      oscA.start();
      oscB.start();
      humNodes = { oscA: oscA, oscB: oscB, g: g };
    });
  }

  function stopHum() {
    if (!humNodes) return;
    try { humNodes.oscA.stop(); } catch (e) {}
    try { humNodes.oscB.stop(); } catch (e) {}
    humNodes = null;
  }

  function setMuted(next) {
    muted = !!next;
    if (master) master.gain.value = muted ? 0 : 1;
    if (muted) stopHum();
    else if (unlocked) startHum();
  }

  const AudioFX = {
    unlock: unlock,
    setMuted: setMuted,
    isMuted: function () { return muted; },
    startHum: startHum,
    stopHum: stopHum,
    click: function () { tone(740, 0.06, "triangle", 0.03, 520); },
    dash: function () { noiseBurst(0.16, 0.045, 300, 1800); tone(180, 0.12, "sawtooth", 0.025, 80); },
    jump: function () { tone(320, 0.14, "triangle", 0.03, 540); noiseBurst(0.1, 0.02, 600, 2200); },
    gadget: function () { tone(150, 0.22, "square", 0.028, 70); tone(420, 0.18, "sine", 0.02, 180); },
    capture: function () { tone(520, 0.18, "sine", 0.035, 180); },
    punch: function () { noiseBurst(0.08, 0.05, 220, 1600); tone(140, 0.09, "square", 0.03, 70); },
    hit: function () { noiseBurst(0.1, 0.055, 180, 1200); tone(90, 0.12, "sawtooth", 0.028, 50); },
    ko: function () { tone(220, 0.16, "triangle", 0.04, 90); setTimeout(function () { tone(140, 0.2, "sine", 0.03, 70); }, 70); },
    grab: function () { tone(540, 0.1, "triangle", 0.028, 760); },
    score: function () {
      tone(660, 0.12, "triangle", 0.03, 880);
      setTimeout(function () { tone(880, 0.16, "sine", 0.028, 1180); }, 90);
    },
    complete: function () {
      tone(523, 0.14, "triangle", 0.03, 659);
      setTimeout(function () { tone(659, 0.16, "triangle", 0.03, 784); }, 110);
      setTimeout(function () { tone(784, 0.22, "sine", 0.032, 1046); }, 220);
    },
    start: function () {
      tone(180, 0.2, "sine", 0.035, 240);
      tone(360, 0.28, "triangle", 0.025, 480);
      startHum();
    },
    arrive: function () { tone(480, 0.12, "sine", 0.028, 720); },
    tick: function () { tone(640, 0.05, "square", 0.016, 640); },
    alert: function () { tone(880, 0.09, "square", 0.03, 440); },
    footstep: function (sprint) {
      const now = performance.now();
      if (now - lastStep < (sprint ? 240 : 320)) return;
      lastStep = now;
      noiseBurst(0.07, sprint ? 0.028 : 0.02, 180, sprint ? 1400 : 900);
    },
  };

  function bindUnlock() {
    const once = function () { unlock(); };
    window.addEventListener("pointerdown", once, { passive: true });
    window.addEventListener("touchstart", once, { passive: true });
    window.addEventListener("keydown", once);
    window.addEventListener("mousedown", once);
  }

  bindUnlock();

  global.DVZ = global.DVZ || {};
  global.DVZ.AudioFX = AudioFX;
})(window);
