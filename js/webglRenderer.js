/* WebGL 1.0 renderer for the Calibration Lab and Power Core puzzles.
   A 2D label canvas sits on top for text, and draws a fallback if WebGL is missing. */
'use strict';
const Geo = (() => {
  let gl = null, program = null, buffer = null, loc = {};
  const COLORS = {
    cyan: [0.208, 0.839, 0.816, 1], amber: [0.949, 0.722, 0.294, 1], ice: [0.85, 0.945, 0.937, 1],
    steel: [0.161, 0.255, 0.302, 1], fill: [0.208, 0.839, 0.816, 0.18], warm: [0.949, 0.722, 0.294, 0.18],
    guide: [0.208, 0.839, 0.816, 0.5]
  };
  const css = (c) => `rgba(${c[0] * 255 | 0},${c[1] * 255 | 0},${c[2] * 255 | 0},${c[3]})`;

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader));
      return null;
    }
    return shader;
  }

  function init() {
    gl = $('glCanvas').getContext('webgl');
    if (!gl) return false;
    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER), fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) { gl = null; return false; }
    program = gl.createProgram();
    gl.attachShader(program, vs); gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(program));
      gl = null; return false;
    }
    gl.useProgram(program);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    loc.position = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(loc.position);
    gl.vertexAttribPointer(loc.position, 2, gl.FLOAT, false, 0, 0);
    ['u_translation', 'u_rotation', 'u_scale', 'u_color', 'u_energy'].forEach((n) => { loc[n] = gl.getUniformLocation(program, n); });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }

  /* Draw one primitive. mode: 'TRIANGLES' | 'TRIANGLE_FAN' | 'LINES' | 'LINE_LOOP' */
  function draw(mode, pts, color, t = {}) {
    const tx = t.x || 0, ty = t.y || 0, rot = t.rot || 0, s = t.scale || 1;
    if (gl) {
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts.flat()), gl.DYNAMIC_DRAW);
      gl.uniform2f(loc.u_translation, tx, ty);
      gl.uniform1f(loc.u_rotation, rot);
      gl.uniform2f(loc.u_scale, s, s);
      gl.uniform4fv(loc.u_color, color);
      gl.drawArrays(gl[mode], 0, pts.length);
      return;
    }
    const c = $('glLabels').getContext('2d');       // Canvas 2D fallback
    const map = ([x, y]) => {
      const rx = x * s * Math.cos(rot) - y * s * Math.sin(rot) + tx;
      const ry = x * s * Math.sin(rot) + y * s * Math.cos(rot) + ty;
      return [(rx + 1) * 300, (1 - ry) * 300];
    };
    c.save(); c.strokeStyle = c.fillStyle = css(color); c.lineWidth = 2; c.beginPath();
    if (mode === 'LINES') {
      for (let i = 0; i + 1 < pts.length; i += 2) { c.moveTo(...map(pts[i])); c.lineTo(...map(pts[i + 1])); }
      c.stroke();
    } else {
      pts.forEach((p, i) => (i ? c.lineTo(...map(p)) : c.moveTo(...map(p))));
      c.closePath();
      if (mode === 'LINE_LOOP') c.stroke(); else c.fill();
    }
    c.restore();
  }

  const circle = (r, n = 48) => Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * 6.2832), r * Math.sin(i / n * 6.2832)]);
  function dashed(loop, pieces = 1) {
    const out = [];
    loop.forEach((a, i) => {
      const b = loop[(i + 1) % loop.length];
      for (let k = 0; k < pieces; k++) {
        const at = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
        out.push(at(k / pieces), at((k + 0.55) / pieces));
      }
    });
    return out;
  }
  const thick = (mode, pts, color, t = {}) => {     // lines 1px apart so they read clearly
    [-0.0035, 0, 0.0035].forEach((d) => draw(mode, pts, color, { ...t, x: (t.x || 0) + d, y: (t.y || 0) + d }));
  };

  function begin(energy) {
    const c = $('glLabels').getContext('2d');
    c.clearRect(0, 0, 600, 600);
    if (gl) {
      gl.viewport(0, 0, 600, 600);
      gl.clearColor(0.043, 0.09, 0.125, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(loc.u_energy, energy);
    }
    const grid = [];
    for (let i = -8; i <= 8; i++) grid.push([i / 8, -1], [i / 8, 1], [-1, i / 8], [1, i / 8]);
    draw('LINES', grid, [0.161, 0.255, 0.302, 0.45]);
    return c;
  }
  function label(c, text, x, y, color, size = 16) {
    c.save(); c.font = `bold ${size}px Consolas, monospace`; c.textAlign = 'center';
    c.fillStyle = color; c.shadowColor = '#000'; c.shadowBlur = 5;
    c.fillText(text, (x + 1) * 300, (1 - y) * 300);
    c.restore();
  }

  function drawCalibration(selected, aligned, energy = 0) {
    const c = begin(energy);
    const p = gameState.calibrationPuzzle.points, names = ['A', 'B', 'C'];
    const all = names.every((n) => aligned[n]);
    thick('LINES', dashed(names.map((n) => [CAL_TARGETS[n].x, CAL_TARGETS[n].y]), 16), COLORS.guide);
    const tri = names.map((n) => [p[n].x, p[n].y]);
    draw('TRIANGLES', tri, all ? COLORS.fill : COLORS.warm);
    thick('LINE_LOOP', tri, all ? COLORS.cyan : COLORS.amber);
    // signal receiver: lights only when every vertex is within tolerance
    const rc = all ? COLORS.cyan : COLORS.steel;
    if (all) draw('TRIANGLE_FAN', circle(0.14), COLORS.fill);
    [0.05, 0.09, 0.14].forEach((r) => thick('LINE_LOOP', circle(r), rc));
    if (all) thick('LINES', names.flatMap((n) => [[p[n].x, p[n].y], [0, 0]]), COLORS.fill);
    names.forEach((n) => {
      const t = CAL_TARGETS[n], col = aligned[n] ? COLORS.cyan : COLORS.amber;
      thick('LINE_LOOP', circle(CAL_TOLERANCE, 24), COLORS.guide, { x: t.x, y: t.y });
      draw('TRIANGLE_FAN', circle(0.035, 20), col, { x: p[n].x, y: p[n].y });
      if (selected === n) thick('LINE_LOOP', circle(0.075, 28), COLORS.ice, { x: p[n].x, y: p[n].y });
      label(c, aligned[n] ? n + ' ✓' : n, p[n].x, p[n].y + 0.1, css(col), 20);
    });
    label(c, all ? 'RECEIVER: SIGNAL LOCKED' : 'RECEIVER: NO SIGNAL', 0, -0.23, css(all ? COLORS.cyan : COLORS.amber), 15);
  }

  function drawCore(ok, energy = 0, spin = 0) {
    const c = begin(energy);
    const s = gameState.corePuzzle, rad = Math.PI / 180;
    const all = ok.position && ok.rotation && ok.scale;
    // central core and ring
    thick('LINE_LOOP', circle(0.22), all ? COLORS.cyan : COLORS.steel);
    thick('LINES', dashed(circle(0.28, 36)), COLORS.guide, { rot: spin });
    draw('TRIANGLE_FAN', circle(0.1 + energy * 0.1), all ? COLORS.cyan : COLORS.warm);
    const links = [[-0.45 + s.translation.x, 0.45 + s.translation.y], [0.5, 0.4], [0, -0.55]];
    thick('LINES', links.flatMap((q) => [q, [0, 0]]), all ? COLORS.guide : COLORS.steel);

    // module 1: square (translation)
    const sq = [[-0.13, -0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, 0.13]];
    const base = { x: -0.45, y: 0.45 };
    thick('LINES', dashed(sq, 5), COLORS.guide, { x: base.x + CORE_TARGET.x, y: base.y + CORE_TARGET.y });
    const m1 = { x: base.x + s.translation.x, y: base.y + s.translation.y };
    draw('TRIANGLE_FAN', sq, ok.position ? COLORS.fill : COLORS.warm, m1);
    thick('LINE_LOOP', sq, ok.position ? COLORS.cyan : COLORS.amber, m1);

    // module 2: triangle with pointer (rotation)
    const tr = [[0, 0.2], [-0.15, -0.11], [0.15, -0.11]];
    const goal = { x: 0.5, y: 0.4, rot: CORE_TARGET.rotation * rad };
    thick('LINES', dashed(tr, 5), COLORS.guide, goal);
    thick('LINES', dashed([[0, 0.2], [0, 0.32]], 3), COLORS.guide, goal);
    const m2 = { x: 0.5, y: 0.4, rot: s.rotationDegrees * rad };
    draw('TRIANGLES', tr, ok.rotation ? COLORS.fill : COLORS.warm, m2);
    thick('LINE_LOOP', tr, ok.rotation ? COLORS.cyan : COLORS.amber, m2);
    thick('LINES', [[0, 0], [0, 0.3]], COLORS.ice, m2);

    // module 3: circle (uniform scale)
    thick('LINES', dashed(circle(0.16 * CORE_TARGET.scale)), COLORS.guide, { x: 0, y: -0.55 });
    const m3 = { x: 0, y: -0.55, scale: s.scale };
    draw('TRIANGLE_FAN', circle(0.16), ok.scale ? COLORS.fill : COLORS.warm, m3);
    thick('LINE_LOOP', circle(0.16), ok.scale ? COLORS.cyan : COLORS.amber, m3);

    const tag = (on, name, x, y) => label(c, `${name}: ${on ? 'LOCKED ✓' : 'ADJUST'}`, x, y, on ? '#35D6D0' : '#F2B84B', 15);
    tag(ok.position, 'POSITION', -0.5, 0.8);
    tag(ok.rotation, 'ROTATION', 0.5, 0.8);
    tag(ok.scale, 'SCALE', 0, -0.93);
  }

  return { init, drawCalibration, drawCore, get available() { return !!gl; } };
})();
