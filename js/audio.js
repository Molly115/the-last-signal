/* Small generated tones with the Web Audio API (no sound files). */
'use strict';
const Sound = (() => {
  let ctx = null, master = null;
  function init() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = gameState.isMuted ? 0 : 1;
    master.connect(ctx.destination);
    [55, 82.5].forEach((f) => {          // quiet room hum
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f; g.gain.value = 0.018;
      o.connect(g); g.connect(master); o.start();
    });
  }
  function tone(freq, dur, type = 'sine', vol = 0.12, delay = 0, endFreq = null) {
    if (!ctx || gameState.isMuted) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
  }
  return {
    init,
    click: () => tone(520, 0.07, 'triangle', 0.08),
    success: () => [523, 659, 784].forEach((f, i) => tone(f, 0.3, 'sine', 0.12, i * 0.12)),
    error: () => tone(190, 0.25, 'triangle', 0.14, 0, 130),
    rise: () => tone(110, 2.6, 'sawtooth', 0.07, 0, 880),
    lock: (on) => { if (on) tone(880, 0.12, 'sine', 0.08); },
    setMuted(m) { gameState.isMuted = m; if (master) master.gain.value = m ? 0 : 1; }
  };
})();
