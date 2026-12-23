/* Entry point and the light ambient animation loop for the Canvas 2D scenes. */
'use strict';
(function main() {
  Scene.init();
  if (!Geo.init()) console.warn('WebGL unavailable: using the Canvas 2D fallback.');
  bindInput();
  Scene.renderStart();

  let last = performance.now();
  function ambient(now) {
    requestAnimationFrame(ambient);
    const dt = (now - last) / 1000;
    if (reducedMotion || dt < 1 / 30) return;
    last = now;
    // Nothing moves while paused, on Signal Lost, or behind a dialog.
    if (gameState.isPaused || gameState.currentScreen === 'lost') return;
    Scene.tick(Math.min(dt, 0.1));
    if (gameState.currentScreen === 'start') Scene.renderStart();
    else if (gameState.currentScreen === 'game' && !Game.view) Scene.renderRoom();
  }
  requestAnimationFrame(ambient);
})();
