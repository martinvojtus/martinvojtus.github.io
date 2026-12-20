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
      const oscC = ac.createOscillator();
      const filter = ac.createBiquadFilter();
      const lfo = ac.createOscillator();
      const lfoGain = ac.createGain();
      const g = ac.createGain();
      oscA.type = "sawtooth";
      oscB.type = "triangle";
      oscC.type = "sine";
      oscA.frequency.value = 46;
      oscB.frequency.value = 69;
      oscC.frequency.value = 92;
      filter.type = "lowpass";
      filter.frequency.value = 220;
      lfo.type = "sine";
      lfo.frequency.value = 0.08;
      lfoGain.gain.value = 40;
      g.gain.value = 0.016;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      oscA.connect(filter);
      oscB.connect(filter);
      oscC.connect(filter);
      filter.connect(g);
      g.connect(master);
      oscA.start();
      oscB.start();
      oscC.start();
      lfo.start();
      humNodes = { oscA: oscA, oscB: oscB, oscC: oscC, lfo: lfo, g: g };
    });
  }

  function stopHum() {
    if (!humNodes) return;
    try { humNodes.oscA.stop(); } catch (e) {}
    try { humNodes.oscB.stop(); } catch (e) {}
    try { humNodes.oscC.stop(); } catch (e) {}
    try { humNodes.lfo.stop(); } catch (e) {}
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
    dash: function () { noiseBurst(0.14, 0.05, 280, 1900); tone(210, 0.1, "sawtooth", 0.022, 90); },
    fire: function (team) {
      const base = team === "zlo" ? 280 : 420;
      tone(base, 0.09, "square", 0.028, base * 0.45);
      tone(base * 1.8, 0.06, "sawtooth", 0.016, base);
      noiseBurst(0.05, 0.02, 900, 3200);
    },
    spark: function () { tone(1640, 0.04, "square", 0.022, 720); noiseBurst(0.05, 0.028, 1800, 4200); },
    hit: function () { tone(980, 0.045, "square", 0.03, 420); noiseBurst(0.04, 0.025, 1400, 3800); },
    hitTick: function () { tone(1480, 0.035, "square", 0.034, 920); tone(1860, 0.028, "triangle", 0.02, 1240); },
    warp: function () {
      tone(220, 0.28, "sawtooth", 0.03, 880);
      tone(660, 0.22, "sine", 0.024, 180);
      noiseBurst(0.22, 0.045, 500, 2800);
    },
    boost: function () { tone(280, 0.16, "sawtooth", 0.026, 640); noiseBurst(0.12, 0.03, 600, 2200); },
    melee: function () { noiseBurst(0.1, 0.05, 200, 1600); tone(140, 0.12, "sawtooth", 0.03, 60); },
    ko: function () {
      noiseBurst(0.22, 0.06, 80, 1400);
      tone(180, 0.2, "sawtooth", 0.03, 50);
    },
    jumppad: function () {
      tone(160, 0.22, "sawtooth", 0.03, 720);
      noiseBurst(0.18, 0.04, 400, 2400);
    },
    pickup: function () {
      tone(660, 0.1, "triangle", 0.03, 990);
      setTimeout(function () { tone(990, 0.14, "sine", 0.026, 1320); }, 70);
    },
    flagStolen: function () {
      tone(880, 0.12, "square", 0.03, 440);
      setTimeout(function () { tone(660, 0.16, "square", 0.028, 330); }, 110);
    },
    flagCapture: function () {
      tone(523, 0.14, "triangle", 0.032, 659);
      setTimeout(function () { tone(659, 0.16, "triangle", 0.03, 784); }, 110);
      setTimeout(function () { tone(784, 0.24, "sine", 0.034, 1046); }, 220);
    },
    jump: function () { tone(320, 0.14, "triangle", 0.03, 540); },
    gadget: function () { tone(150, 0.22, "square", 0.028, 70); },
    capture: function () { tone(520, 0.18, "sine", 0.035, 180); },
    score: function () {
      tone(660, 0.12, "triangle", 0.03, 880);
      setTimeout(function () { tone(880, 0.16, "sine", 0.028, 1180); }, 90);
    },
    complete: function () { AudioFX.flagCapture(); },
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
      if (now - lastStep < (sprint ? 220 : 300)) return;
      lastStep = now;
      noiseBurst(0.06, sprint ? 0.026 : 0.018, 180, sprint ? 1400 : 900);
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
