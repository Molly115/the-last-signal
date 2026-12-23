/* The three puzzles. */
'use strict';
const Puzzles = (() => {
  let mode = null;            // 'calibration' | 'core'
  let selected = 'A', drag = null, rafId = null, anim = null, wasAligned = 0;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const round = (v) => Math.round(v * 1000) / 1000;

  /* ---------- Puzzle 1: symbol sequence ---------- */
  function renderSlots() {
    const chosen = gameState.archivePuzzle.selectedSymbols;
    $('slots').innerHTML = [0, 1, 2].map((i) => {
      const s = chosen[i];
      return `<div class="slot ${s ? 'full' : ''}">${s ? `<i class="${{ CIRCLE: 'ci', TRIANGLE: 'tr', SQUARE: 'sq' }[s]}"></i>${s}` : i + 1}</div>`;
    }).join('');
  }
  function pickSymbol(s) {
    const p = gameState.archivePuzzle, chosen = p.selectedSymbols;
    if (p.solved || chosen.includes(s) || chosen.length >= 3) return;   // repeats are ignored
    chosen.push(s); Sound.click(); setMsg(''); renderSlots();
  }
  function setMsg(text, cls = '') { $('archiveMsg').textContent = text; $('archiveMsg').className = 'status ' + cls; }
  function resetArchive() {
    if (gameState.archivePuzzle.solved) return;
    gameState.archivePuzzle.selectedSymbols = []; setMsg(''); renderSlots();
  }
  function checkArchivePuzzle() {
    const p = gameState.archivePuzzle;
    if (p.solved) return;
    if (p.selectedSymbols.length < 3) { setMsg('✕ Choose all three symbols first.', 'bad'); Sound.error(); return; }
    if (p.selectedSymbols.join() === SYMBOL_SOLUTION.join()) {
      p.solved = true;
      setMsg('✓ SEQUENCE ACCEPTED. Drawer releasing…', 'good');
      Game.flashSuccess(); Sound.success();
      later(() => Game.drawerOpened(), 900);
    } else {
      p.selectedSymbols = []; renderSlots();
      setMsg('✕ Not quite — check the clue again.', 'bad'); Sound.error();
    }
  }

  /* ---------- Puzzle 2: calibration ---------- */
  function calibrationStatus() {
    const p = gameState.calibrationPuzzle.points, out = {};
    for (const n of ['A', 'B', 'C']) out[n] = Math.hypot(p[n].x - CAL_TARGETS[n].x, p[n].y - CAL_TARGETS[n].y) <= CAL_TOLERANCE;
    return out;
  }
  function checkCalibrationPuzzle() { return Object.values(calibrationStatus()).every(Boolean); }
  function selectVertex(n) { selected = n; refresh(); }
  function setVertex(n, x, y) {
    if (gameState.calibrationPuzzle.solved) return;
    gameState.calibrationPuzzle.points[n] = { x: round(clamp(x, -0.95, 0.95)), y: round(clamp(y, -0.95, 0.95)) };
    refresh();
  }

  /* ---------- Puzzle 3: power core ---------- */
  function coreStatus() {
    const s = gameState.corePuzzle, e = 1e-6;
    const diff = Math.abs(((s.rotationDegrees - CORE_TARGET.rotation) % 360 + 540) % 360 - 180);
    return {
      position: Math.abs(s.translation.x - CORE_TARGET.x) <= 0.03 + e && Math.abs(s.translation.y - CORE_TARGET.y) <= 0.03 + e,
      rotation: diff <= 3 + e,
      scale: Math.abs(s.scale - CORE_TARGET.scale) <= 0.05 + e
    };
  }
  function checkCorePuzzle() { return Object.values(coreStatus()).every(Boolean); }
  function updateCoreTransform(action) {
    const s = gameState.corePuzzle;
    if (s.solved || anim) return;
    const tr = s.translation;
    if (action === 'left') tr.x -= 0.05;
    if (action === 'right') tr.x += 0.05;
    if (action === 'up') tr.y += 0.05;
    if (action === 'down') tr.y -= 0.05;
    tr.x = round(clamp(tr.x, -0.4, 0.4)); tr.y = round(clamp(tr.y, -0.3, 0.3));
    if (action === 'rotL') s.rotationDegrees = (s.rotationDegrees + 5) % 360;
    if (action === 'rotR') s.rotationDegrees = (s.rotationDegrees + 355) % 360;
    if (action === 'grow') s.scale = round(clamp(s.scale + 0.1, 0.5, 2));
    if (action === 'shrink') s.scale = round(clamp(s.scale - 0.1, 0.5, 2));
    refresh();
  }
  function action(a, big) {
    if (mode === 'core') { updateCoreTransform(a); return; }
    const p = gameState.calibrationPuzzle.points[selected], step = big ? 0.1 : 0.025;
    const d = { left: [-step, 0], right: [step, 0], up: [0, step], down: [0, -step] }[a];
    if (d) setVertex(selected, p.x + d[0], p.y + d[1]);
  }

  /* ---------- shared view ---------- */
  function refresh() {
    if (!mode) return;
    let items, ready, count;
    if (mode === 'calibration') {
      const ok = calibrationStatus(), solved = gameState.calibrationPuzzle.solved;
      Geo.drawCalibration(solved ? null : selected, ok);
      const p = gameState.calibrationPuzzle.points;
      items = ['A', 'B', 'C'].map((n) => [ok[n], `VERTEX ${n} (${p[n].x.toFixed(2)}, ${p[n].y.toFixed(2)}) ${ok[n] ? '✓ ALIGNED' : '· off target'}`]);
      ready = checkCalibrationPuzzle() && !solved; count = items.filter((i) => i[0]).length;
      document.querySelectorAll('.vertex').forEach((b) => b.classList.toggle('selected', b.dataset.vertex === selected));
    } else {
      const ok = coreStatus(), s = gameState.corePuzzle;
      Geo.drawCore(ok);
      items = [
        [ok.position, `POSITION tx ${s.translation.x.toFixed(2)} ty ${s.translation.y.toFixed(2)} ${ok.position ? '✓' : ''}`],
        [ok.rotation, `ROTATION ${s.rotationDegrees}° ${ok.rotation ? '✓' : ''}`],
        [ok.scale, `SCALE ×${s.scale.toFixed(2)} ${ok.scale ? '✓' : ''}`]
      ];
      ready = checkCorePuzzle() && !s.solved; count = items.filter((i) => i[0]).length;
    }
    $('glStatus').innerHTML = items.map(([on, txt]) => `<li class="${on ? 'ok' : ''}">${txt}</li>`).join('');
    $('btnGlSubmit').disabled = !ready || !!anim;
    if (count > wasAligned) Sound.lock(true);
    wasAligned = count;
  }

  function open(which) {
    mode = which; wasAligned = 3; drag = null;
    const cal = which === 'calibration';
    $('calControls').classList.toggle('hidden', !cal);
    $('coreControls').classList.toggle('hidden', cal);
    $('btnGlSubmit').textContent = cal ? 'Calibration Switch' : 'Activate Core';
    $('glHelp').innerHTML = (cal
      ? 'Drag each vertex <b>A, B, C</b> onto its matching circle on the dashed triangle. Or select one (keys 1–3) and use the <b>arrow keys</b> (hold Shift for big steps). Then press the Calibration Switch.'
      : 'Make each solid module match its <b>dashed outline</b>: move the square, turn the triangle’s pointer, resize the circle. When all three lock, activate the core.')
      + (Geo.available ? '' : '<br><b>WebGL is not available in this browser — showing a simplified Canvas 2D version.</b>');
    refresh();
    wasAligned = $('glStatus').querySelectorAll('.ok').length;
  }
  function reset() {
    if (mode === 'calibration' && !gameState.calibrationPuzzle.solved) { gameState.calibrationPuzzle.points = calStart(); selected = 'A'; }
    if (mode === 'core' && !gameState.corePuzzle.solved && !anim) gameState.corePuzzle = coreStart();
    wasAligned = 3; refresh();
  }

  /* requestAnimationFrame activation animation; stops when done or paused. */
  function frame(now) {
    if (!anim) return;
    if (anim.last !== null) anim.t += now - anim.last;
    anim.last = now;
    const p = Math.min(1, anim.t / anim.duration);
    if (anim.mode === 'core') Geo.drawCore(coreStatus(), p, p * p * 9);
    else Geo.drawCalibration(null, calibrationStatus(), p);
    if (p < 1) { rafId = requestAnimationFrame(frame); return; }
    const done = anim.done; anim = null; rafId = null; done();
  }
  function submit() {
    if (anim || !mode) return;
    const cal = mode === 'calibration';
    const puzzle = cal ? gameState.calibrationPuzzle : gameState.corePuzzle;
    if (puzzle.solved || !(cal ? checkCalibrationPuzzle() : checkCorePuzzle())) return;
    puzzle.solved = true;
    $('btnGlSubmit').disabled = true; $('btnClose').disabled = true;
    Game.pauseTimer();
    if (cal) Sound.success(); else Sound.rise();
    anim = { mode, t: 0, last: null, duration: reducedMotion ? 500 : cal ? 1200 : 2800, done: () => Game.puzzleAnimationDone(cal ? 'calibration' : 'powerCore') };
    rafId = requestAnimationFrame(frame);
  }
  function suspend() { if (rafId) cancelAnimationFrame(rafId); rafId = null; if (anim) anim.last = null; }
  function resume() { if (anim && !rafId) rafId = requestAnimationFrame(frame); }
  function close() { suspend(); anim = null; mode = null; drag = null; }

  /* ---------- pointer dragging ---------- */
  function toNDC(e) {
    const r = $('glLabels').getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 };
  }
  function pointerDown(e) {
    const q = toNDC(e);
    if (mode === 'calibration' && !gameState.calibrationPuzzle.solved) {
      const p = gameState.calibrationPuzzle.points;
      const n = ['A', 'B', 'C'].sort((a, b) => Math.hypot(p[a].x - q.x, p[a].y - q.y) - Math.hypot(p[b].x - q.x, p[b].y - q.y))[0];
      if (Math.hypot(p[n].x - q.x, p[n].y - q.y) > 0.16) return;
      drag = { n, dx: p[n].x - q.x, dy: p[n].y - q.y }; selectVertex(n);
    } else if (mode === 'core' && !gameState.corePuzzle.solved) {
      const tr = gameState.corePuzzle.translation;
      if (Math.abs(q.x - (-0.45 + tr.x)) > 0.17 || Math.abs(q.y - (0.45 + tr.y)) > 0.17) return;
      drag = { square: true, dx: tr.x - q.x, dy: tr.y - q.y };
    }
    if (drag) $('glLabels').setPointerCapture(e.pointerId);
  }
  function pointerMove(e) {
    if (!drag) return;
    const q = toNDC(e);
    if (drag.square) {
      gameState.corePuzzle.translation = { x: round(clamp(q.x + drag.dx, -0.4, 0.4)), y: round(clamp(q.y + drag.dy, -0.3, 0.3)) };
      refresh();
    } else setVertex(drag.n, q.x + drag.dx, q.y + drag.dy);
  }
  const pointerUp = () => { drag = null; };

  return {
    pickSymbol, renderSlots, resetArchive, checkArchivePuzzle, setMsg,
    checkCalibrationPuzzle, selectVertex, checkCorePuzzle, coreStatus, updateCoreTransform,
    action, open, reset, submit, suspend, resume, close, pointerDown, pointerMove, pointerUp,
    get mode() { return mode; }, get animating() { return !!anim; }
  };
})();
