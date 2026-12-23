# THE LAST SIGNAL

A 2D mystery escape room in the abandoned ORION Research Facility. Built with HTML5, CSS, vanilla JavaScript, Canvas 2D, WebGL 1.0 and GLSL. No libraries, no backend.

## How to run
1. Unzip the folder.
2. Double-click `index.html` (Chrome, Edge or Firefox). Or open the folder in VS Code and choose "Open with Live Server".

## Controls
| Input | Action |
|---|---|
| Click / touch | Select objects and buttons |
| Drag | Move triangle vertices and the square module |
| Arrow keys (Shift = big step in the lab) | Move vertex / square module |
| 1, 2, 3 | Select vertex A, B, C |
| A / D | Rotate the triangle module |
| W / S | Scale the circle module |
| Enter / Esc | Confirm / close |
| H / P | Hint / pause |

## Solutions (spoilers, for the instructor)
1. **Archive:** CIRCLE, TRIANGLE, SQUARE. Then take the card from the cabinet and use it on the relay panel.
2. **Calibration Lab:** A=(0, 0.65), B=(-0.65, -0.5), C=(0.65, -0.5), tolerance 0.06. Press the Calibration Switch.
3. **Power Core:** tx=+0.20, ty=-0.10 (right x4, down x2); rotation 90 degrees (A x18); scale 1.5 (W x5). Activate the core.

Then return to the Control Room and open the exit.

## Course concepts demonstrated
- **Canvas 2D** (`canvasRenderer.js`): context, fill/stroke styles, paths, lines, rectangles, arcs, linear and radial gradients, text, shadows, save/restore with translate/rotate/scale, clipping (window, hologram, waveform), compositing (`destination-out` torch light, `lighter` hologram).
- **WebGL 1.0** (`webglRenderer.js`, `shaders.js`): context, vertex and fragment shaders, compile and link checks, vertex buffer, attribute, uniforms, TRIANGLES, TRIANGLE_FAN, LINES, LINE_LOOP.
- **Transformations:** translation, rotation and scaling in the vertex shader, driven by player input.
- **Animation:** `requestAnimationFrame` for the activation sequences (stops when finished or paused) and ambient room motion.
- **Interaction:** canvas hit-testing, pointer dragging, keyboard controls.

## Files
`index.html`, `css/style.css`, and in `js/`: `gameState`, `gameFlow`, `canvasRenderer`, `webglRenderer`, `shaders`, `puzzles`, `input`, `audio`, `main`.

## Differences from the brief
- Shaders are in `js/shaders.js` instead of separate `.glsl` files, because browsers block loading those files when `index.html` is double-clicked.
- The brief has the key card both revealed by the drawer and stored in the cabinet. Here the drawer releases the cabinet lock, the card appears in the cabinet, and "ARCHIVE RELAY RESTORED" shows when the card is inserted.
- Added for atmosphere: torch-style lighting that brightens with each relay, SIGNAL's waveform that clears up, powered cables, a night-sky window and drifting dust.
- Fonts use what is installed on the computer (Rajdhani if present, otherwise a fallback).
- Retry after "Signal Lost" refills the timer and keeps progress.
