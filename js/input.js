/* Mouse, touch and keyboard input. */
'use strict';
function canvasPoint(e) {
  const r = $('roomCanvas').getBoundingClientRect();
  return { x: (e.clientX - r.left) * 960 / r.width, y: (e.clientY - r.top) * 540 / r.height };
}
function handleCanvasClick(event) {
  const p = canvasPoint(event);
  Scene.view.mouse = p;
  const h = Scene.hit(p.x, p.y);
  if (h) Game.openInspection(h.id); else renderRoom();
}
function bindInput() {
  const on = (id, fn) => $(id).addEventListener('click', fn);
  const room = $('roomCanvas');
  room.addEventListener('click', handleCanvasClick);
  room.addEventListener('pointermove', (e) => {
    const p = canvasPoint(e), h = Scene.hit(p.x, p.y);
    Scene.view.mouse = p; Scene.view.hover = h ? h.id : null;
    room.style.cursor = h ? 'pointer' : 'default';
    renderRoom();
  });

  on('btnStart', () => { Sound.init(); Game.startGame(); });
  on('btnHow', () => Game.showInfo('HOW TO PLAY', Game.HOW_TO, 'Close'));
  on('btnCredits', () => Game.showInfo('CREDITS', '<p>THE LAST SIGNAL<br>Created for Interactive Devices.<br>Canvas 2D, WebGL 1.0 and Web Audio — all art and sound generated in code.</p>', 'Close'));
  on('btnPauseHow', () => Game.showInfo('HOW TO PLAY', Game.HOW_TO, 'Close'));
  on('btnInfoOk', Game.closeInfo);
  on('btnPause', Game.pause);
  on('btnModalPause', Game.pause);
  on('btnResume', Game.resume);
  on('btnRestartRoom', () => { Game.resume(); if (!Puzzles.animating) Game.restartRoom(); });
  on('btnRestartGame', Game.startGame);
  on('btnMute', () => { Sound.setMuted(!gameState.isMuted); $('btnMute').textContent = gameState.isMuted ? 'Unmute Sound' : 'Mute Sound'; });
  on('btnClose', Game.closeModal);
  on('btnHint', Game.showHint);
  on('btnBack', () => Game.loadRoom('control'));
  on('btnEndRestart', Game.startGame);

  document.querySelectorAll('[data-symbol]').forEach((b) => b.addEventListener('click', () => Puzzles.pickSymbol(b.dataset.symbol)));
  on('btnSeqReset', Puzzles.resetArchive);
  on('btnSeqConfirm', Puzzles.checkArchivePuzzle);
  document.querySelectorAll('[data-vertex]').forEach((b) => b.addEventListener('click', () => Puzzles.selectVertex(b.dataset.vertex)));
  document.querySelectorAll('[data-action]').forEach((b) => b.addEventListener('click', (e) => Puzzles.action(b.dataset.action, e.shiftKey)));
  on('btnGlReset', Puzzles.reset);
  on('btnGlSubmit', Puzzles.submit);
  const gl = $('glLabels');
  gl.addEventListener('pointerdown', Puzzles.pointerDown);
  gl.addEventListener('pointermove', Puzzles.pointerMove);
  gl.addEventListener('pointerup', Puzzles.pointerUp);
  gl.addEventListener('pointercancel', Puzzles.pointerUp);

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!$('info').classList.contains('hidden')) return;        // dialog button handles Enter
    if (gameState.isPaused) { if (key === 'Escape' || key === 'p') Game.resume(); return; }
    if (gameState.currentScreen !== 'game') return;
    if (key === 'p') { Game.pause(); return; }
    if (key === 'h') { Game.showHint(); return; }
    if (key === 'Escape') { if (!Puzzles.animating) Game.closeModal(); return; }
    if (Game.view === 'archive' && key === 'Enter' && gameState.archivePuzzle.selectedSymbols.length === 3) {
      e.preventDefault(); Puzzles.checkArchivePuzzle(); return;
    }
    if (Game.view !== 'gl') return;
    const arrows = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    const core = { a: 'rotL', d: 'rotR', w: 'grow', s: 'shrink' };
    if (arrows[key]) { e.preventDefault(); Puzzles.action(arrows[key], e.shiftKey); }
    else if (Puzzles.mode === 'core' && core[key]) Puzzles.action(core[key]);
    else if (Puzzles.mode === 'calibration' && ['1', '2', '3'].includes(key)) Puzzles.selectVertex('ABC'[key - 1]);
    else if (key === 'Enter' && e.target.tagName !== 'BUTTON') Puzzles.submit();
  });

  // Leaving the tab pauses the game.
  document.addEventListener('visibilitychange', () => { if (document.hidden) Game.pause(); });
}
