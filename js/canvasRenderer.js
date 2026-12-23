/* Canvas 2D room scenes. renderRoom() redraws the current room from game state. */
'use strict';
const Scene = (() => {
  const C = { space: '#0B1720', navy: '#142632', steel: '#29414D', cyan: '#35D6D0', ice: '#D9F1EF', amber: '#F2B84B', coral: '#E56B5F', grey: '#82949A' };
  let ctx, dark, darkCtx, t = 0;
  const view = { hover: null, focus: null, mouse: { x: 480, y: 270 }, drawerOpen: 0 };
  const stars = Array.from({ length: 60 }, (_, i) => [(i * 137.5) % 200, (i * 71.3) % 110, i % 7]);

  /* Clickable areas per room, in the 960x540 internal resolution. */
  const HOTSPOTS = {
    control: [
      { id: 'doorArchive', label: 'Archive door', x: 52, y: 180, w: 100, h: 240 },
      { id: 'doorLab', label: 'Calibration Lab door', x: 170, y: 180, w: 100, h: 240 },
      { id: 'doorCore', label: 'Power Core door', x: 288, y: 180, w: 100, h: 240 },
      { id: 'terminal', label: 'SIGNAL terminal', x: 420, y: 190, w: 230, h: 180 },
      { id: 'map', label: 'Facility map', x: 440, y: 46, w: 190, h: 118 },
      { id: 'emergency', label: 'Emergency panel', x: 682, y: 220, w: 82, h: 120 },
      { id: 'exit', label: 'Exit door', x: 796, y: 146, w: 130, h: 274 }
    ],
    archive: [
      { id: 'wallDisplay', label: 'Wall display', x: 300, y: 70, w: 300, h: 140 },
      { id: 'diagram', label: 'Pinned diagram', x: 640, y: 92, w: 110, h: 90 },
      { id: 'note', label: 'Maintenance note', x: 366, y: 312, w: 78, h: 44 },
      { id: 'drawer', label: 'Locked data drawer', x: 470, y: 372, w: 150, h: 76 },
      { id: 'cabinet', label: 'Archive cabinet', x: 70, y: 160, w: 150, h: 290 },
      { id: 'relayPanel', label: 'Relay panel', x: 800, y: 210, w: 100, h: 160 }
    ],
    lab: [
      { id: 'table', label: 'Projection table', x: 320, y: 260, w: 320, h: 190 },
      { id: 'receiver', label: 'Signal receiver', x: 720, y: 110, w: 160, h: 230 },
      { id: 'labNote', label: 'Lab whiteboard', x: 70, y: 100, w: 220, h: 150 },
      { id: 'calSwitch', label: 'Calibration switch', x: 732, y: 370, w: 130, h: 80 }
    ],
    core: [
      { id: 'powerCore', label: 'Central power core', x: 370, y: 130, w: 220, h: 230 },
      { id: 'coreNote', label: 'Maintenance plate', x: 70, y: 340, w: 170, h: 90 },
      { id: 'coreSwitch', label: 'Core activation switch', x: 730, y: 350, w: 150, h: 90 }
    ]
  };

  function init() {
    ctx = $('roomCanvas').getContext('2d');
    if (!ctx) { alert('Canvas 2D is not available in this browser.'); return; }
    dark = document.createElement('canvas'); dark.width = 960; dark.height = 540;
    darkCtx = dark.getContext('2d');
  }

  /* ---------- small drawing helpers ---------- */
  function box(x, y, w, h, fill, stroke = C.steel, lw = 1.5) {
    ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.beginPath(); ctx.rect(x, y, w, h); ctx.stroke();
  }
  function line(pts, color, lw = 1.5, close = false) {
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    if (close) ctx.closePath();
    ctx.stroke();
  }
  function text(str, x, y, color = C.ice, size = 13, align = 'center') {
    ctx.fillStyle = color; ctx.font = `${size}px Consolas, "Courier New", monospace`;
    ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
  }
  function glow(color, blur, fn) { ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = blur; fn(); ctx.restore(); }
  function dot(x, y, r, color, blur = 12) {
    glow(color, blur, () => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); });
  }
  function symbol(kind, x, y, r, color = C.ice, lw = 2) {
    ctx.strokeStyle = color; ctx.lineWidth = lw;
    if (kind === 'CIRCLE') { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); }
    else if (kind === 'TRIANGLE') line([[x, y - r], [x + r, y + r * 0.8], [x - r, y + r * 0.8]], color, lw, true);
    else ctx.strokeRect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  }

  function shell(wallTop, wallBottom) {
    const g = ctx.createLinearGradient(0, 0, 0, 420);
    g.addColorStop(0, wallTop); g.addColorStop(1, wallBottom);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 960, 420);
    for (let x = 0; x <= 960; x += 120) line([[x, 0], [x, 420]], 'rgba(41,65,77,.45)', 1);
    const f = ctx.createLinearGradient(0, 420, 0, 540);
    f.addColorStop(0, '#10202b'); f.addColorStop(1, '#070f15');
    ctx.fillStyle = f; ctx.fillRect(0, 420, 960, 120);
    for (let x = -480; x <= 1440; x += 120) line([[x, 540], [480 + (x - 480) * 0.6, 420]], 'rgba(41,65,77,.6)', 1);
    line([[0, 420], [960, 420]], C.steel, 2);
    for (let i = 0; i < 3; i++) line([[0, 14 + i * 9], [200 + i * 40, 14 + i * 9], [230 + i * 40, 24 + i * 9], [960, 24 + i * 9]], '#1b303d', 4);
  }

  /* Cable with light pulses travelling along it once powered. */
  function cable(pts, on) {
    line(pts, on ? 'rgba(53,214,208,.55)' : '#1d333f', 3);
    if (!on) return;
    ctx.save(); ctx.setLineDash([6, 34]); ctx.lineDashOffset = -t * 45;
    glow(C.cyan, 8, () => line(pts, C.ice, 3));
    ctx.restore();
  }

  /* SIGNAL's waveform: noisy when broken, clean when all relays agree. */
  function waveform(x, y, w, h) {
    const n = relayCount(), noise = (3 - n) / 3;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const pts = [];
    for (let i = 0; i <= w; i += 4) {
      const clean = Math.sin(i / 16 - t * 3) * h * 0.28;
      const mess = (Math.sin(i * 1.7 + t * 9) + Math.sin(i * 0.53 - t * 5)) * h * 0.14;
      pts.push([x + i, y + h / 2 + clean * (1 - noise * 0.8) + mess * noise]);
    }
    line(pts, n === 3 ? C.cyan : C.ice, 1.5);
    ctx.restore();
  }

  function door(x, y, w, h, num, name, unlocked, done) {
    box(x - 8, y - 8, w + 16, h + 8, C.navy);
    box(x, y, w, h, '#1a3140', done ? C.cyan : C.steel, 2);
    line([[x + w / 2, y + 40], [x + w / 2, y + h]], '#0B1720', 3);
    for (let i = 0; i < 4; i++) line([[x + 10, y + 120 + i * 22], [x + w - 10, y + 120 + i * 22]], C.steel, 1);
    text(num, x + w / 2, y + 68, C.ice, 34);
    text(name, x + w / 2, y + h - 20, C.grey, 12);
    dot(x + w / 2, y + 24, 7, done ? C.cyan : C.amber, done ? 18 : 6);
    text(done ? 'RESTORED' : unlocked ? 'OPEN' : 'LOCKED', x + w / 2, y + 100, done ? C.cyan : unlocked ? C.ice : C.amber, 12);
  }

  /* ---------- rooms ---------- */
  function drawControl() {
    shell('#0d1c27', '#16303d');
    const r = gameState.relays;
    // window: night sky and the facility dish
    ctx.save(); ctx.beginPath(); ctx.rect(70, 44, 300, 100); ctx.clip();
    ctx.fillStyle = '#050d14'; ctx.fillRect(70, 44, 300, 100);
    stars.forEach(([sx, sy, k]) => { ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t + k); ctx.fillStyle = C.ice; ctx.fillRect(70 + sx * 1.5, 44 + sy, 2, 2); });
    ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(290, 118); ctx.rotate(Math.sin(t * 0.25) * 0.35 - 0.4);
    line([[0, 0], [0, -34]], C.grey, 2);
    ctx.strokeStyle = C.grey; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -36, 30, 0.15, Math.PI - 0.15); ctx.stroke();
    ctx.restore();
    line([[270, 144], [290, 116], [310, 144]], C.steel, 3);
    for (let i = 1; i <= relayCount(); i++) { ctx.strokeStyle = `rgba(53,214,208,${0.7 - i * 0.15})`; ctx.beginPath(); ctx.arc(276, 74, 14 + ((t * 18 + i * 22) % 66), 3.4, 5.2); ctx.stroke(); }
    ctx.restore();
    box(70, 44, 300, 100, 'transparent', C.steel, 4); line([[220, 44], [220, 144]], C.steel, 3);

    cable([[102, 180], [102, 160], [405, 160], [405, 395], [682, 395], [700, 340]], r.archive);
    cable([[220, 180], [220, 166], [398, 166], [398, 404], [696, 404], [720, 340]], r.calibration);
    cable([[338, 180], [338, 172], [391, 172], [391, 413], [710, 413], [740, 340]], r.powerCore);

    door(52, 180, 100, 240, '01', 'ARCHIVE', true, r.archive);
    door(170, 180, 100, 240, '02', 'CAL. LAB', r.archive, r.calibration);
    door(288, 180, 100, 240, '03', 'CORE', r.calibration, r.powerCore);

    // wall map
    box(440, 46, 190, 118, C.space);
    text('FACILITY MAP', 535, 60, C.grey, 11);
    line([[535, 138], [535, 116], [475, 116], [475, 96]], C.steel); line([[535, 116], [535, 96]], C.steel); line([[535, 116], [595, 116], [595, 96]], C.steel);
    [[475, r.archive, '1'], [535, r.calibration, '2'], [595, r.powerCore, '3']].forEach(([x, on, n]) => { box(x - 22, 72, 44, 26, C.navy, on ? C.cyan : C.amber); text(n, x, 85, on ? C.cyan : C.amber); });
    box(505, 138, 60, 18, C.navy); text('YOU', 535, 147, C.ice, 10);

    // central terminal with slow pulsing glow
    box(420, 190, 230, 160, C.navy, C.steel, 3);
    const pulse = 8 + 6 * Math.sin(t * 1.6);
    glow(C.cyan, pulse, () => box(432, 202, 206, 136, '#08202a', C.cyan, 1));
    text('SIGNAL', 535, 220, C.cyan, 18);
    text(relayCount() === 3 ? 'ALL SYSTEMS AGREE' : 'CRITICAL POWER FAILURE', 535, 244, relayCount() === 3 ? C.cyan : C.amber, 13);
    waveform(442, 260, 186, 48);
    text(`RELAYS ${relayCount()}/3`, 535, 322, C.ice, 12);
    box(515, 350, 40, 34, C.steel); box(475, 384, 120, 36, C.navy);

    // emergency panel
    box(682, 220, 82, 120, C.navy, C.steel, 2);
    text('EMERG.', 723, 235, C.grey, 11);
    ['archive', 'calibration', 'powerCore'].forEach((k, i) => { dot(702, 262 + i * 27, 6, r[k] ? C.cyan : C.amber, r[k] ? 14 : 4); text(r[k] ? 'ON' : 'OFF', 738, 262 + i * 27, r[k] ? C.cyan : C.amber, 12); });

    // exit door
    const open = relayCount() === 3;
    box(786, 136, 150, 284, C.navy, C.steel, 2);
    box(796, 146, 130, 274, '#172a37', open ? C.cyan : C.steel, 3);
    for (let i = 0; i < 6; i++) line([[796 + i * 26, 400], [822 + i * 26, 374]], 'rgba(242,184,75,.35)', 8);
    text('EXIT', 861, 178, C.ice, 22);
    ctx.strokeStyle = open ? C.cyan : C.amber; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(861, 265, 17, Math.PI, open ? Math.PI * 1.8 : Math.PI * 2); ctx.stroke();
    glow(open ? C.cyan : C.amber, open ? 20 : 8, () => box(838, 265, 46, 36, open ? C.cyan : C.amber, open ? C.cyan : C.amber));
    text(open ? 'UNLOCKED' : 'SEALED', 861, 325, open ? C.cyan : C.amber, 13);
  }

  function drawArchive() {
    shell('#101a22', '#1d2c33');
    const a = gameState.archivePuzzle;
    // shelves of forgotten records
    for (let s = 0; s < 2; s++) {
      line([[660, 262 + s * 70], [780, 262 + s * 70]], C.steel, 4);
      for (let i = 0; i < 9; i++) box(664 + i * 12.5, 222 + s * 70 + (i % 3) * 5, 10, 38 - (i % 3) * 5, ['#24414c', '#3a3f3a', '#20333f'][(i + s) % 3]);
    }
    // wall display with damaged sequence line
    box(300, 70, 300, 140, C.navy, C.steel, 3);
    glow(C.cyan, 6, () => box(310, 80, 280, 120, '#08202a', C.cyan, 1));
    symbol('TRIANGLE', 370, 125, 26); symbol('SQUARE', 450, 125, 26); symbol('CIRCLE', 530, 125, 26);
    ctx.save(); ctx.setLineDash([22, 6, 4, 14]); line([[330, 178], [570, 178]], C.amber, 2); ctx.restore();
    if (Math.sin(t * 2.3) > 0.93) box(310, 140, 280, 3, 'rgba(217,241,239,.25)', 'transparent');
    text('SEQUENCE DATA DAMAGED', 450, 192, C.amber, 10);
    // pinned diagram: corners increase 0 -> 3 -> 4
    box(640, 92, 110, 90, '#d8cfb4', '#8d856d');
    dot(695, 98, 4, C.coral, 0);
    symbol('CIRCLE', 660, 128, 10, '#2b2a24'); symbol('TRIANGLE', 695, 130, 11, '#2b2a24'); symbol('SQUARE', 730, 128, 11, '#2b2a24');
    line([[672, 128], [682, 128]], '#2b2a24'); line([[708, 128], [718, 128]], '#2b2a24');
    text('0', 660, 162, '#2b2a24'); text('3', 695, 162, '#2b2a24'); text('4', 730, 162, '#2b2a24');
    // filing cabinet
    box(70, 160, 150, 290, '#233945', a.solved ? C.cyan : C.steel, 2);
    for (let i = 0; i < 4; i++) { box(80, 172 + i * 69, 130, 60, C.navy); box(125, 194 + i * 69, 40, 8, C.grey); }
    if (a.solved && !a.cardTaken) {
      box(80, 241, 130, 60, C.space, C.cyan);
      glow(C.cyan, 20, () => keycard(100, 250, 0.45));
    }
    dot(207, 166, 4, a.solved ? C.cyan : C.amber);
    // desk, lamp and note
    box(320, 360, 320, 14, '#3a342c', '#5a5042');
    box(332, 374, 16, 80, '#2b2721'); box(624, 374, 16, 80, '#2b2721');
    const lg = ctx.createRadialGradient(585, 340, 5, 560, 350, 170);
    lg.addColorStop(0, 'rgba(242,184,75,.32)'); lg.addColorStop(1, 'rgba(242,184,75,0)');
    ctx.fillStyle = lg; ctx.fillRect(390, 250, 340, 190);
    line([[610, 360], [620, 310], [592, 292]], C.grey, 4);
    ctx.fillStyle = C.amber; ctx.beginPath(); ctx.moveTo(596, 284); ctx.lineTo(562, 312); ctx.lineTo(600, 316); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(405, 344); ctx.rotate(-0.08);
    box(-34, -16, 68, 30, '#d8cfb4', '#8d856d');
    [-8, -2, 4].forEach((y) => line([[-26, y], [24, y]], '#6d6750', 1));
    ctx.restore();
    // drawer (slides open)
    const o = view.drawerOpen * 24;
    box(470, 374, 150, 74, C.space);
    box(470, 376 + o, 150, 58, '#343028', a.solved ? C.cyan : C.amber, 2);
    box(522, 396 + o, 46, 10, C.grey);
    text(a.solved ? 'RELEASED' : 'LOCKED', 545, 420 + o, a.solved ? C.cyan : C.amber, 11);
    // relay panel
    const on = gameState.relays.archive;
    box(800, 210, 100, 160, C.navy, on ? C.cyan : C.steel, 2);
    text('RELAY 01', 850, 228, C.grey, 12);
    dot(850, 262, 14, on ? C.cyan : C.amber, on ? 28 : 6);
    box(822, 310, 56, 10, C.space, C.grey);
    text(on ? 'ONLINE' : 'CARD SLOT', 850, 345, on ? C.cyan : C.ice, 11);
    cable([[850, 370], [850, 410], [960, 410]], on);
  }

  function keycard(x, y, s = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    box(0, 0, 200, 90, C.ice, C.cyan, 3); box(14, 18, 36, 28, C.amber, '#8a6a20');
    ctx.fillStyle = C.space; ctx.fillRect(0, 60, 200, 14);
    text('ORION · RELAY KEY', 125, 26, C.space, 13); text('ID AR-01', 125, 46, C.space, 13);
    ctx.restore();
  }

  function drawLab() {
    shell('#0f1f2a', '#1b3441');
    const on = gameState.relays.calibration;
    // whiteboard
    box(70, 100, 220, 150, '#c9d6d8', C.grey, 4);
    line([[180, 125], [125, 215], [235, 215]], '#29414D', 2, true);
    text('A', 180, 114, '#142632'); text('B', 112, 220, '#142632'); text('C', 248, 220, '#142632');
    text('MATCH THE OUTLINE', 180, 238, '#142632', 11);
    line([[95, 130], [130, 150], [118, 162], [150, 190]], 'rgba(20,38,50,.35)', 1);
    // holographic projection table
    box(330, 396, 300, 24, C.navy, C.steel, 2); box(420, 420, 120, 36, '#10202b');
    ctx.save();
    ctx.beginPath(); ctx.moveTo(345, 396); ctx.lineTo(320, 250); ctx.lineTo(640, 250); ctx.lineTo(615, 396); ctx.closePath(); ctx.clip();
    const g = ctx.createLinearGradient(0, 396, 0, 250);
    g.addColorStop(0, 'rgba(53,214,208,.35)'); g.addColorStop(1, 'rgba(53,214,208,0)');
    ctx.fillStyle = g; ctx.fillRect(320, 250, 320, 150);
    ctx.globalCompositeOperation = 'lighter';
    for (let y = 396 - ((t * 24) % 16); y > 250; y -= 16) line([[320, y], [640, y]], 'rgba(53,214,208,.14)', 1);
    ctx.translate(480, 325); ctx.scale(Math.cos(t * 0.7) * 0.5 + 0.7, 1);
    const sk = on ? 0 : 14;
    line([[sk, -50], [-60 - sk, 40], [60, 40 + sk]], on ? C.cyan : C.ice, 2, true);
    [[sk, -50], [-60 - sk, 40], [60, 40 + sk]].forEach(([x, y]) => dot(x, y, 4, on ? C.cyan : C.amber));
    ctx.restore();
    // receiver
    box(786, 230, 28, 110, C.navy);
    ctx.save(); ctx.translate(800, 185); ctx.rotate(on ? -0.3 : 0.45);
    ctx.strokeStyle = on ? C.cyan : C.grey; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 60, 0.5, 2.65); ctx.stroke();
    line([[0, 0], [0, 58]], C.grey, 3); dot(0, 0, 7, on ? C.cyan : C.amber, on ? 24 : 4);
    ctx.restore();
    if (on) for (let i = 0; i < 3; i++) { ctx.strokeStyle = `rgba(53,214,208,${0.6 - i * 0.18})`; ctx.beginPath(); ctx.arc(800, 185, 22 + ((t * 20 + i * 24) % 72), 3.3, 5.3); ctx.stroke(); }
    text(on ? 'RECEIVING' : 'NO SIGNAL', 800, 126, on ? C.cyan : C.amber, 12);
    // calibration switch
    box(732, 370, 130, 80, C.navy, on ? C.cyan : C.steel, 2);
    line([[797, 420], [on ? 825 : 769, 390]], C.grey, 8);
    dot(on ? 825 : 769, 390, 10, on ? C.cyan : C.amber);
    text('CALIBRATE · RELAY 02', 797, 438, on ? C.cyan : C.ice, 10);
    // broken cable and slow spark
    line([[600, 0], [610, 60], [590, 100], [605, 130]], '#223a47', 5);
    if (!on && Math.sin(t * 1.7) > 0.8) dot(605, 134, 3, C.amber, 16);
    cable([[797, 450], [797, 480], [960, 480]], on);
  }

  function drawCore() {
    shell('#0a151e', '#132733');
    const on = gameState.relays.powerCore, s = gameState.corePuzzle;
    [220, 180].forEach((r) => { ctx.strokeStyle = C.steel; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(480, 245, r, 0, Math.PI * 2); ctx.stroke(); });
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; line([[480 + 182 * Math.cos(a), 245 + 182 * Math.sin(a)], [480 + 218 * Math.cos(a), 245 + 218 * Math.sin(a)]], on ? 'rgba(53,214,208,.5)' : '#1d333f', 3); }
    const g = ctx.createRadialGradient(480, 245, 6, 480, 245, 130);
    g.addColorStop(0, on ? 'rgba(217,241,239,.95)' : 'rgba(242,184,75,.5)');
    g.addColorStop(0.35, on ? 'rgba(53,214,208,.55)' : 'rgba(242,184,75,.12)');
    g.addColorStop(1, 'rgba(53,214,208,0)');
    ctx.fillStyle = g; ctx.fillRect(330, 95, 300, 300);
    [95, 72, 48].forEach((r, i) => {
      ctx.save(); ctx.translate(480, 245); ctx.rotate(t * (on ? 0.8 : 0.12) * (i % 2 ? -1 : 1));
      ctx.strokeStyle = on ? C.cyan : C.grey; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 1.5); ctx.stroke();
      ctx.restore();
    });
    dot(480, 245, 24, on ? C.ice : C.amber, on ? 45 : 14);
    // three floating modules
    const bob = (k) => Math.sin(t * 1.3 + k * 2) * 7;
    const col = (ok) => (on || ok ? C.cyan : C.amber);
    const ok = Puzzles.coreStatus();
    symbol('SQUARE', 265 + s.translation.x * 40, 130 + bob(0) - s.translation.y * 40, 28, col(ok.position), 3);
    ctx.save(); ctx.translate(695, 130 + bob(1)); ctx.rotate(-s.rotationDegrees * Math.PI / 180); symbol('TRIANGLE', 0, 0, 32, col(ok.rotation), 3); ctx.restore();
    ctx.save(); ctx.translate(480, 420 + bob(2) * 0.5); ctx.scale(s.scale, s.scale); symbol('CIRCLE', 0, 0, 18, col(ok.scale), 2.5); ctx.restore();
    // maintenance plate
    box(70, 340, 170, 90, C.navy, '#5a5042', 2);
    ['POSITION.', 'FREQUENCY.', 'ALIGNMENT.'].forEach((w, i) => text(w, 155, 362 + i * 22, C.amber, 14));
    // activation switch
    box(730, 350, 150, 90, C.navy, on ? C.cyan : C.steel, 2);
    dot(805, 382, 18, on ? C.cyan : C.amber, on ? 26 : 8);
    text(on ? 'CORE ONLINE' : 'ACTIVATE · RELAY 03', 805, 422, on ? C.cyan : C.ice, 11);
  }

  /* Darkness with a torch that follows the pointer (compositing).
     Every restored relay brightens the whole facility. */
  function lighting() {
    const level = 0.36 - relayCount() * 0.11;
    if (level <= 0.06) return;
    darkCtx.globalCompositeOperation = 'source-over';
    darkCtx.clearRect(0, 0, 960, 540);
    darkCtx.fillStyle = `rgba(3,9,14,${level})`; darkCtx.fillRect(0, 0, 960, 540);
    darkCtx.globalCompositeOperation = 'destination-out';
    const m = view.mouse, g = darkCtx.createRadialGradient(m.x, m.y, 30, m.x, m.y, 210);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    darkCtx.fillStyle = g; darkCtx.fillRect(0, 0, 960, 540);
    ctx.drawImage(dark, 0, 0);
  }

  function markers() {
    HOTSPOTS[gameState.currentRoom].forEach((h, i) => {
      const active = view.hover === h.id || view.focus === h.id;
      // pulsing marker so players can see what is interactive
      const r = 3.5 + Math.sin(t * 3 + i) * 1.2;
      dot(h.x + h.w - 7, h.y + 7, r, 'rgba(217,241,239,.8)', 8);
      if (!active) return;
      glow(C.cyan, 14, () => {
        const L = 16;
        [[h.x, h.y, 1, 1], [h.x + h.w, h.y, -1, 1], [h.x, h.y + h.h, 1, -1], [h.x + h.w, h.y + h.h, -1, -1]]
          .forEach(([x, y, dx, dy]) => line([[x + dx * L, y], [x, y], [x, y + dy * L]], C.cyan, 2.5));
        ctx.strokeStyle = 'rgba(53,214,208,.5)'; ctx.lineWidth = 1; ctx.strokeRect(h.x, h.y, h.w, h.h);
      });
      const w = h.label.length * 8 + 20, x = Math.min(Math.max(h.x + h.w / 2, w / 2 + 4), 956 - w / 2), y = h.y > 60 ? h.y - 16 : h.y + h.h + 16;
      box(x - w / 2, y - 11, w, 22, C.space, C.cyan, 1); text(h.label, x, y, C.ice, 13);
    });
  }

  function renderRoom() {
    if (!ctx) return;
    ctx.clearRect(0, 0, 960, 540);
    ({ control: drawControl, archive: drawArchive, lab: drawLab, core: drawCore })[gameState.currentRoom]();
    if (!reducedMotion) {                       // drifting dust
      ctx.fillStyle = 'rgba(217,241,239,.22)';
      for (let i = 0; i < 28; i++) ctx.fillRect((i * 97 + Math.sin(t * 0.4 + i) * 25 + 960) % 960, (i * 53 + t * (5 + i % 4)) % 540, 2, 2);
    }
    lighting();
    markers();
    const v = ctx.createRadialGradient(480, 270, 260, 480, 270, 600);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(2,8,12,.6)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, 960, 540);
  }

  /* Emblem and radiating signal on the opening screen. */
  function renderStart() {
    const c = $('startCanvas').getContext('2d');
    const g = c.createRadialGradient(600, 190, 10, 600, 300, 700);
    g.addColorStop(0, '#173645'); g.addColorStop(1, '#0B1720');
    c.fillStyle = g; c.fillRect(0, 0, 1200, 675);
    stars.forEach(([x, y, k]) => { c.globalAlpha = 0.25 + 0.25 * Math.sin(t * 0.8 + k); c.fillStyle = C.ice; c.fillRect(x * 6, y * 6, 2, 2); });
    c.globalAlpha = 1;
    for (let i = 0; i < 6; i++) {
      const r = 60 + ((t * 30 + i * 90) % 540);
      c.strokeStyle = `rgba(53,214,208,${0.35 * (1 - r / 600)})`; c.lineWidth = 1.5; c.beginPath(); c.arc(600, 180, r, 0, Math.PI * 2); c.stroke();
    }
    c.save(); c.translate(600, 180); c.shadowColor = C.cyan; c.shadowBlur = 18; c.strokeStyle = C.cyan; c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, 58, 0, Math.PI * 2); c.stroke();
    c.save(); c.rotate(t * 0.3); c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.571; c[i ? 'lineTo' : 'moveTo'](44 * Math.cos(a), 44 * Math.sin(a)); } c.closePath(); c.stroke(); c.restore();
    c.beginPath(); c.arc(0, 0, 9, 0, Math.PI * 2); c.fillStyle = C.ice; c.fill();
    c.shadowBlur = 0; c.font = '16px Consolas, monospace'; c.textAlign = 'center'; c.fillStyle = C.grey; c.fillText('O  R  I  O  N', 0, 92);
    c.restore();
  }

  /* Exit door opening with a restrained light, p from 0 to 1. */
  function renderEnd(p) {
    const c = $('endCanvas').getContext('2d');
    c.fillStyle = C.space; c.fillRect(0, 0, 960, 540);
    const g = c.createRadialGradient(480, 270, 20, 480, 270, 80 + p * 420);
    g.addColorStop(0, `rgba(217,241,239,${0.85 * p})`); g.addColorStop(0.3, `rgba(53,214,208,${0.4 * p})`); g.addColorStop(1, 'rgba(53,214,208,0)');
    c.fillStyle = g; c.fillRect(0, 0, 960, 540);
    const slide = p * 160;
    [-1, 1].forEach((d) => {
      const x = (d < 0 ? 300 : 480) + d * slide;
      c.fillStyle = C.navy; c.fillRect(x, 60, 180, 420);
      c.strokeStyle = C.cyan; c.lineWidth = 2; c.strokeRect(x, 60, 180, 420);
    });
    c.strokeStyle = C.steel; c.lineWidth = 16; c.strokeRect(132, 52, 696, 436);
  }

  return {
    init, renderRoom, renderStart, renderEnd, keycard, HOTSPOTS, view,
    tick(dt) { t += dt; },
    hit: (x, y) => HOTSPOTS[gameState.currentRoom].find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h),
    drawCardInto(canvas) { const keep = ctx; ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, canvas.width, canvas.height); glow(C.cyan, 18, () => keycard(60, 25, 1)); ctx = keep; }
  };
})();
const renderRoom = () => Scene.renderRoom();
