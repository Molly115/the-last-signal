/* Central game state (brief 8.1) and fixed puzzle constants. */
'use strict';
const TOTAL_TIME = 720;
const SYMBOL_SOLUTION = ['CIRCLE', 'TRIANGLE', 'SQUARE'];
const CAL_TARGETS = { A: { x: 0, y: 0.65 }, B: { x: -0.65, y: -0.5 }, C: { x: 0.65, y: -0.5 } };
const CAL_TOLERANCE = 0.06;
const CORE_TARGET = { x: 0.20, y: -0.10, rotation: 90, scale: 1.5 };
const ROOM_NAMES = { control: 'CONTROL ROOM', archive: 'ARCHIVE ROOM', lab: 'CALIBRATION LAB', core: 'POWER CORE' };

function calStart() { return { A: { x: -0.45, y: 0.45 }, B: { x: -0.45, y: -0.25 }, C: { x: 0.45, y: -0.25 } }; }
function coreStart() { return { translation: { x: 0, y: 0 }, rotationDegrees: 0, scale: 1, solved: false }; }

function createState() {
  return {
    currentScreen: 'start',
    currentRoom: 'control',
    timeRemaining: TOTAL_TIME,
    timeElapsed: 0,
    hintsRemaining: 3,
    hintsSeen: {},
    inventory: [],
    relays: { archive: false, calibration: false, powerCore: false },
    archivePuzzle: { selectedSymbols: [], solved: false, cardTaken: false },
    calibrationPuzzle: { points: calStart(), solved: false },
    corePuzzle: coreStart(),
    isPaused: false,
    isMuted: false
  };
}
let gameState = createState();

const relayCount = () => Object.values(gameState.relays).filter(Boolean).length;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (id) => document.getElementById(id);

/* Tracked timeouts so that restarting never leaves old callbacks running. */
const pending = new Set();
function later(fn, ms) {
  const id = setTimeout(() => { pending.delete(id); fn(); }, ms);
  pending.add(id);
}
function clearPending() { pending.forEach(clearTimeout); pending.clear(); }
