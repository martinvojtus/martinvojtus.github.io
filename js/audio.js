/* Tiny WebAudio cues. Safe to fail silently if audio is blocked. */
(function (global) {
  "use strict";

  let ctx = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function tone(freq, dur, type, gain, slide) {
    const ac = ensure();
    if (!ac) return;
    if (ac.state === "suspended") {
      ac.resume().catch(function () {});
      if (ac.state === "suspended") return;
    }
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || "sine";
    o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, ac.currentTime + dur);
    g.gain.value = gain || 0.04;
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.connect(g);
    g.connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  }

  const AudioFX = {
    unlock: function () { ensure(); },
    dash: function (muted) { if (!muted) tone(220, 0.12, "sawtooth", 0.03, 90); },
    jump: function (muted) { if (!muted) tone(340, 0.14, "triangle", 0.035, 520); },
    gadget: function (muted) { if (!muted) tone(160, 0.22, "square", 0.03, 70); },
    capture: function (muted) { if (!muted) tone(520, 0.18, "sine", 0.04, 180); },
    score: function (muted) { if (!muted) tone(660, 0.12, "triangle", 0.035, 880); },
    start: function (muted) { if (!muted) { tone(180, 0.2, "sine", 0.04, 240); tone(360, 0.28, "triangle", 0.03, 480); } },
  };

  global.DVZ = global.DVZ || {};
  global.DVZ.AudioFX = AudioFX;
})(window);
