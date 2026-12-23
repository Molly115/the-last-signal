/* Story progression, HUD, inventory, hints, timer, pause and screens. */
'use strict';
const Game = (() => {
  let timerId = null, started = false, view = null /* open overlay */, infoDone = null, lastFocus = null, toastId = null;

  const CLUES = {
    directive: { name: 'Maintenance directive', html: '<div class="paper">“Position. Frequency. Alignment.<br>The signal returns when all three agree.”</div>' },
    note: { name: 'Maintenance note', html: '<div class="paper">“Begin with the shape that has no corners.<br>End with the shape that holds the signal.”</div>' },
    display: { name: 'Wall display symbols', html: '<p>The display shows three symbols: <b>TRIANGLE, SQUARE, CIRCLE</b>. The line that should give their order is damaged.</p>' },
    diagram: { name: 'Corner diagram', html: '<div class="paper">○ → △ → □<br>Under each shape someone counted its corners: 0 → 3 → 4</div>' },
    keycard: { name: 'Relay key card AR-01', card: true, html: '<canvas width="320" height="140" aria-label="Relay key card AR-01"></canvas><p>Fits the card slot of Relay 01 in the Archive.</p>' },
    outline: { name: 'Lab whiteboard', html: '<p>A sketch of a triangle: A at the top, B bottom-left, C bottom-right. “MATCH THE OUTLINE. All three, or the receiver stays dark.”</p>' }
  };

  const HOTSPOT_ROOMS = { doorArchive: 'archive', doorLab: 'lab', doorCore: 'core' };

  /* ---------- messages ---------- */
  function toast(msg, cls = '') {
    const el = $('toast');
    el.textContent = msg; el.className = 'show ' + cls;
    clearTimeout(toastId);
    toastId = setTimeout(() => { el.className = cls; }, cls === 'hint' ? 8000 : 3800);
  }
  function showInfo(title, html, button = 'Continue', done = null) {
    lastFocus = document.activeElement;
    $('infoTitle').textContent = title; $('infoText').innerHTML = html; $('btnInfoOk').textContent = button;
    infoDone = done; $('info').classList.remove('hidden'); syncInert(); $('btnInfoOk').focus();
  }
  function closeInfo() {
    $('info').classList.add('hidden'); syncInert();
    const f = infoDone; infoDone = null;
    if (f) f(); else if (lastFocus) lastFocus.focus();
  }
  function syncInert() {
    const hidden = (id) => $(id).classList.contains('hidden');
    const top = !hidden('info') ? 'info' : !hidden('pauseMenu') ? 'pauseMenu' : !hidden('overlay') ? 'overlay' : null;
    ['startScreen', 'gameScreen', 'endScreen', 'overlay', 'pauseMenu', 'info'].forEach((id) => { $(id).inert = !!top && id !== top; });
  }
  const HOW_TO = `<div class="terminal">Explore: click or tap objects (Tab + Enter works too).
Collect clues and click them in the Evidence tray to re-read.
Restore three power relays, then open the exit. You have 12 minutes.

Drag: move points and the square module
Arrow keys: move geometry
A / D: rotate    W / S: scale
Enter: confirm   Esc: close
H: hint (3 per run)   P: pause</div>`;

  /* ---------- screens ---------- */
  function showScreen(name) {
    gameState.currentScreen = name;
    ['start', 'game', 'end'].forEach((s) => $(s + 'Screen').classList.toggle('hidden', s !== (name === 'lost' ? 'game' : name)));
    window.scrollTo(0, 0);
  }
  function startGame() {
    const muted = gameState.isMuted;
    stopEverything();
    gameState = createState(); gameState.isMuted = muted;
    showScreen('game'); loadRoom('control'); renderInventory();
    showInfo('SIGNAL', `<div class="terminal">&gt; AUTOMATED DISTRESS ALERT ACKNOWLEDGED.
&gt; Technician… you are awake.
&gt; CRITICAL POWER FAILURE. Facility sealed.
&gt; Three subsystems must be recalibrated.
&gt; Read my terminal. Look closely. I will help if I can.</div>`, 'Look around', () => {
      started = true; startTimer(); toast('Hover over the room to search it. Start with the SIGNAL terminal.');
    });
  }
  function stopEverything() {
    pauseTimer(); clearPending(); Puzzles.close(); started = false; view = null; infoDone = null;
    ['overlay', 'pauseMenu', 'info'].forEach((id) => $(id).classList.add('hidden'));
    $('btnClose').disabled = false; $('toast').className = ''; Scene.view.drawerOpen = 0;
    syncInert();
  }

  /* ---------- timer ---------- */
  function startTimer() {
    pauseTimer();                                   // never two intervals at once
    if (!started || gameState.currentScreen !== 'game' || gameState.isPaused) return;
    timerId = setInterval(() => {
      gameState.timeRemaining--; gameState.timeElapsed++;
      renderHUD();
      if (gameState.timeRemaining <= 0) signalLost();
    }, 1000);
  }
  function pauseTimer() { clearInterval(timerId); timerId = null; }

  function signalLost() {
    pauseTimer(); clearPending(); Puzzles.close(); closeModal(); gameState.currentScreen = 'lost';
    Sound.error();
    showInfo('SIGNAL LOST', '<p>The emergency reserve ran out.<br>Your clues, key card and restored relays are kept.</p>', 'Retry', () => {
      gameState.timeRemaining = TOTAL_TIME; gameState.currentScreen = 'game';
      restartRoom(); startTimer();
    });
  }

  /* ---------- pause ---------- */
  function pause() {
    if (gameState.currentScreen !== 'game' || !started || gameState.isPaused) return;
    gameState.isPaused = true; pauseTimer(); Puzzles.suspend();
    lastFocus = document.activeElement;
    $('pauseMenu').classList.remove('hidden'); syncInert(); $('btnResume').focus();
  }
  function resume() {
    gameState.isPaused = false; $('pauseMenu').classList.add('hidden'); syncInert();
    if (!Puzzles.animating) startTimer();
    Puzzles.resume();
    if (lastFocus) lastFocus.focus();
  }
  function restartRoom() {
    closeModal();
    const room = gameState.currentRoom;
    if (room === 'archive' && !gameState.archivePuzzle.solved) gameState.archivePuzzle.selectedSymbols = [];
    if (room === 'lab' && !gameState.calibrationPuzzle.solved) gameState.calibrationPuzzle.points = calStart();
    if (room === 'core' && !gameState.corePuzzle.solved) gameState.corePuzzle = coreStart();
    loadRoom(room);
  }

  /* ---------- rooms and HUD ---------- */
  function loadRoom(roomId) {
    gameState.currentRoom = roomId;
    Scene.view.hover = Scene.view.focus = null;
    Scene.view.drawerOpen = gameState.archivePuzzle.solved ? 1 : 0;
    const layer = $('hotspots');
    layer.innerHTML = '';
    Scene.HOTSPOTS[roomId].forEach((h) => {          // real buttons for keyboard users
      const b = document.createElement('button');
      b.textContent = h.label; b.dataset.id = h.id; b.setAttribute('aria-label', h.label);
      Object.assign(b.style, { left: h.x / 9.6 + '%', top: h.y / 5.4 + '%', width: h.w / 9.6 + '%', height: h.h / 5.4 + '%' });
      b.addEventListener('focus', () => { Scene.view.focus = h.id; Scene.view.mouse = { x: h.x + h.w / 2, y: h.y + h.h / 2 }; renderRoom(); });
      b.addEventListener('blur', () => { Scene.view.focus = null; renderRoom(); });
      b.addEventListener('click', () => openInspection(h.id));
      layer.appendChild(b);
    });
    $('btnBack').disabled = roomId === 'control';
    renderHUD(); renderRoom();
  }
  function objectiveText() {
    const g = gameState, a = g.archivePuzzle, room = g.currentRoom;
    if (relayCount() === 3) return room === 'control' ? 'All relays restored — open the exit door.' : 'Return to the Control Room and leave through the exit.';
    if (!g.relays.archive) {
      if (room !== 'archive') return 'Enter the Archive (door 01) and find the first relay key.';
      if (!a.solved) return 'Find the symbol order and unlock the data drawer.';
      return a.cardTaken ? 'Insert the key card into the relay panel.' : 'Take the key card from the archive cabinet.';
    }
    if (!g.relays.calibration) return room === 'lab' ? 'Align the projected triangle with its target outline.' : 'Restore the second relay in the Calibration Lab (door 02).';
    return room === 'core' ? 'Align position, rotation and scale, then activate the core.' : 'Restore the final relay in the Power Core (door 03).';
  }
  function renderHUD() {
    const t = Math.max(0, gameState.timeRemaining);
    $('timer').textContent = `${String(t / 60 | 0).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
    $('timer').classList.toggle('low', t <= 60);
    $('roomName').textContent = ROOM_NAMES[gameState.currentRoom];
    $('relays').innerHTML = `RELAYS ${relayCount()}/3 ` + Object.values(gameState.relays).map((on, i) => `<span class="${on ? 'on' : ''}">${i + 1} ${on ? 'ON' : 'OFF'}</span>`).join('');
    $('objective').textContent = objectiveText();
    $('btnHint').textContent = `Hint (${gameState.hintsRemaining}) [H]`;
  }

  /* ---------- inventory ---------- */
  function updateInventory(id) {
    if (gameState.inventory.includes(id)) return;
    gameState.inventory.push(id); renderInventory();
  }
  function renderInventory() {
    const box = $('inventory');
    box.innerHTML = gameState.inventory.length ? '' : '<p class="muted">Nothing collected yet.</p>';
    gameState.inventory.forEach((id) => {
      const b = document.createElement('button');
      b.className = 'btn'; b.textContent = CLUES[id].name;
      b.addEventListener('click', () => showClue(id));
      box.appendChild(b);
    });
  }

  /* ---------- overlay ---------- */
  function openModal(kind, title, wide = false) {
    if (!view) lastFocus = document.activeElement;
    view = kind;
    $('modalTitle').textContent = title;
    $('modal').className = wide ? 'wide' : '';
    $('inspectBody').classList.toggle('hidden', kind !== 'inspect');
    $('archiveBody').classList.toggle('hidden', kind !== 'archive');
    $('glBody').classList.toggle('hidden', kind !== 'gl');
    $('btnClose').disabled = false;
    $('overlay').classList.remove('hidden'); syncInert(); $('btnClose').focus();
  }
  function closeModal() {
    if (!view) return;
    Puzzles.close(); view = null;
    $('overlay').classList.add('hidden'); syncInert(); renderHUD(); renderRoom();
    if (lastFocus && lastFocus.isConnected) lastFocus.focus();
  }
  function inspect(title, html) { openModal('inspect', title); $('inspectBody').innerHTML = html; }
  function showClue(id) {
    inspect(CLUES[id].name, CLUES[id].html);
    if (CLUES[id].card) Scene.drawCardInto($('inspectBody').querySelector('canvas'));
  }
  function collect(id) { updateInventory(id); showClue(id); }
  function flashSuccess() {
    const m = $('modal');
    m.classList.remove('success'); void m.offsetWidth; m.classList.add('success');
  }

  function signalMessage() {
    const n = relayCount();
    return [
      '> CRITICAL POWER FAILURE.\n> Emergency circuit: OFFLINE.\n> Relay 01 is in the ARCHIVE. Maintenance recorded the order there.',
      '> Relay 01 … I can feel it.\n> My projector in the CALIBRATION LAB is misaligned.\n> Show me the shape again.',
      '> Two voices agree. One is still missing.\n> The POWER CORE will not hold unless its modules are aligned.',
      '> All three agree.\n> …Thank you, technician.\n> The exit is yours.'
    ][n];
  }

  function openInspection(id) {
    const g = gameState, a = g.archivePuzzle;
    Sound.click();
    if (HOTSPOT_ROOMS[id]) {
      const room = HOTSPOT_ROOMS[id];
      if ((room === 'lab' && !g.relays.archive) || (room === 'core' && !g.relays.calibration)) {
        Sound.error(); toast(`✕ Door locked — restore relay ${room === 'lab' ? '01' : '02'} first.`, 'bad'); return;
      }
      loadRoom(room);
      toast(`Entering the ${ROOM_NAMES[room]}…`);
      return;
    }
    switch (id) {
      case 'terminal':
        updateInventory('directive');
        inspect('SIGNAL TERMINAL', `<div class="terminal">${signalMessage()}\n\n&gt; OBJECTIVE: ${objectiveText()}</div><p>A handwritten note is taped to the monitor:</p>${CLUES.directive.html}`);
        break;
      case 'map':
        inspect('FACILITY MAP', `<div class="terminal">CONTROL ROOM (you wake here)
 01 ARCHIVE ........ ${g.relays.archive ? 'RESTORED' : 'OFFLINE'}
 02 CALIBRATION LAB  ${g.relays.calibration ? 'RESTORED' : 'OFFLINE'}
 03 POWER CORE ..... ${g.relays.powerCore ? 'RESTORED' : 'OFFLINE'}
 EXIT .............. ${relayCount() === 3 ? 'UNLOCKED' : 'SEALED'}</div>`);
        break;
      case 'emergency':
        inspect('EMERGENCY PANEL', `<div class="terminal">POWER STATUS: ${relayCount() * 33 + (relayCount() === 3 ? 1 : 0)}%\nRELAYS ONLINE: ${relayCount()} of 3\n${relayCount() === 3 ? 'Emergency circuit restored.' : 'Emergency circuit incomplete.'}</div>`);
        break;
      case 'exit':
        if (relayCount() === 3) showEnding(); else { Sound.error(); toast('✕ The amber lock holds. All three relays are needed.', 'bad'); }
        break;
      case 'wallDisplay': collect('display'); break;
      case 'note': collect('note'); break;
      case 'diagram': collect('diagram'); break;
      case 'drawer':
        if (a.solved) { toast('The drawer is open. Its release lever has unlocked the cabinet.'); break; }
        openModal('archive', 'LOCKED DATA DRAWER'); Puzzles.setMsg(''); Puzzles.renderSlots();
        break;
      case 'cabinet':
        if (!a.solved) toast('✕ The cabinet is locked. Its release is inside the desk drawer.', 'bad');
        else if (!a.cardTaken) { a.cardTaken = true; Sound.success(); collect('keycard'); renderHUD(); }
        else inspect('ARCHIVE CABINET', '<p>Old maintenance files. The key card slot is empty now.</p>');
        break;
      case 'relayPanel':
        if (g.relays.archive) toast('Relay 01 is online.');
        else if (!a.cardTaken) { Sound.error(); toast('✕ A card slot. You need a relay key card.', 'bad'); }
        else completeRelay('archive');
        break;
      case 'labNote': collect('outline'); break;
      case 'table':
      case 'receiver':
      case 'calSwitch':
        if (id === 'receiver' && !g.relays.calibration) { inspect('SIGNAL RECEIVER', '<p>Dark. It will light only when all three points of the projection sit on the target outline. Try the projection table.</p>'); break; }
        openModal('gl', 'CALIBRATION LAB · THE SHAPE OF THE SIGNAL', true); Puzzles.open('calibration');
        break;
      case 'powerCore':
      case 'coreSwitch':
        openModal('gl', 'POWER CORE · THE FINAL ALIGNMENT', true); Puzzles.open('core');
        break;
      case 'coreNote':
        inspect('MAINTENANCE PLATE', `${CLUES.directive.html}<p>Scratched underneath: “Each module has a ghost outline. Make the solid shape and its ghost agree.”</p>`);
        break;
    }
  }

  function drawerOpened() {
    closeModal();
    const step = () => {
      Scene.view.drawerOpen = Math.min(1, Scene.view.drawerOpen + 0.08); renderRoom();
      if (Scene.view.drawerOpen < 1) later(step, 30);
    };
    step(); renderHUD();
    toast('The drawer slides open — a release lever unlocks the cabinet. A key card glints inside.');
  }

  function completeRelay(relayId) {
    if (gameState.relays[relayId]) return;
    gameState.relays[relayId] = true;
    Sound.success(); renderHUD(); renderRoom();
    toast({ archive: '✓ ARCHIVE RELAY RESTORED', calibration: '✓ Calibration successful. LAB RELAY RESTORED', powerCore: '✓ POWER CORE RESTORED — the exit is unlocked' }[relayId]);
  }
  function puzzleAnimationDone(relayId) {
    closeModal(); completeRelay(relayId); startTimer();
    later(() => {
      if (view || gameState.currentScreen !== 'game') return;
      inspect('SIGNAL', `<div class="terminal">${signalMessage()}</div>`);
    }, 1400);
  }

  /* ---------- hints ---------- */
  function currentHint() {
    const g = gameState, a = g.archivePuzzle, room = g.currentRoom;
    if (relayCount() === 3) return ['exit', 'The heavy door in the Control Room has stopped glowing amber.'];
    if (!g.relays.archive) {
      if (room !== 'archive') return ['goArchive', 'Door 01 is already open. The records are inside.'];
      if (!a.solved) return ['sequence', 'Count corners. The note starts with a shape that has none; the pinned diagram agrees.'];
      return a.cardTaken ? ['slot', 'The panel on the right wall has a slot that fits your card.'] : ['card', 'Something in the tall cabinet is no longer locked.'];
    }
    if (!g.relays.calibration) return room !== 'lab' ? ['goLab', 'Door 02 has power now.'] : ['calibrate', 'Move one vertex at a time into its small circle. A tick appears when it is close enough.'];
    if (room !== 'core') return ['goCore', 'Door 03 has power now.'];
    const ok = Puzzles.coreStatus();
    if (!ok.position) return ['position', 'The square belongs a little to the right and a little lower — follow its dashed ghost.'];
    if (!ok.rotation) return ['rotation', 'Turn the triangle left until its pointer lies flat, like the dashed one.'];
    if (!ok.scale) return ['scale', 'The circle is too small. Grow it until it covers the dashed ring.'];
    return ['activate', 'Everything agrees. Press Activate Core.'];
  }
  function showHint() {
    if (gameState.currentScreen !== 'game' || gameState.isPaused || !started) return;
    const [key, msg] = currentHint();
    if (!gameState.hintsSeen[key]) {                 // re-reading a hint is free
      if (gameState.hintsRemaining <= 0) { toast('✕ No hints left. Re-read your evidence.', 'bad'); return; }
      gameState.hintsRemaining--; gameState.hintsSeen[key] = true; renderHUD();
    }
    toast('HINT: ' + msg, 'hint');
  }

  function showEnding() {
    if (relayCount() < 3) return;
    stopEverything(); showScreen('end'); Sound.success();
    const s = gameState.timeElapsed;
    $('endStats').textContent = `Completion time: ${s / 60 | 0}m ${s % 60}s · Hints used: ${3 - gameState.hintsRemaining} of 3`;
    let p = reducedMotion ? 1 : 0;
    const step = () => { Scene.renderEnd(p); if (p < 1) { p = Math.min(1, p + 0.015); later(step, 30); } };
    step(); $('btnEndRestart').focus();
  }

  return {
    startGame, loadRoom, renderHUD, openInspection, updateInventory, completeRelay, showHint, startTimer, pauseTimer, showEnding,
    pause, resume, restartRoom, closeModal, closeInfo, showInfo, toast, flashSuccess, drawerOpened, puzzleAnimationDone, HOW_TO,
    get view() { return view; }
  };
})();
