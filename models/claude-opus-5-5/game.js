/* Apex Rush Mini — vanilla JS + Canvas 2D top-down racer */
(() => {
  'use strict';

  // ===================================================================
  // CONSTANTS
  // ===================================================================
  const WORLD_W = 3800, WORLD_H = 2750;
  const TRACK_W = 170, HALF = TRACK_W / 2;
  const WALL = HALF + 125;          // barrier distance from centerline
  const SP = 8;                     // track sample spacing (px)
  const LAPS = 3;
  const STEP = 1 / 120;             // fixed physics step
  const CAR_R = 21;                 // collision radius
  const KMH = 0.36;                 // px/s -> km/h
  const Y_OFF = 120;

  // Circuit control points (closed loop, start/finish line at index 0)
  const CTRL = [
    [1500, 2150], [2300, 2150], [2900, 2100], [3250, 1850], [3300, 1500],
    [3100, 1250], [2750, 1200], [2500, 1400], [2200, 1550], [1900, 1450],
    [1800, 1150], [1950, 850], [2400, 700], [3000, 650], [3250, 450],
    [3050, 250], [2600, 300], [1600, 350], [900, 400], [550, 650],
    [500, 1100], [700, 1450], [450, 1750], [380, 2000], [600, 2150]
  ].map(p => [p[0], p[1] + Y_OFF]);

  const PLAYER_COLORS = ['#ffd400', '#ff8000', '#00d2be', '#e040fb'];
  const AI_DEFS = [
    { name: 'K. VANCE',  color: '#e10600', accent: '#ffffff', skill: 0.915, vmax: 870 },
    { name: 'L. MORENO', color: '#1e5bff', accent: '#ffd400', skill: 0.94, vmax: 885 },
    { name: 'T. HALE',   color: '#00a86b', accent: '#ffffff', skill: 0.885, vmax: 850 }
  ];

  // ===================================================================
  // DOM
  // ===================================================================
  const $ = id => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const mini = $('minimap');
  const mctx = mini.getContext('2d');
  const ui = {
    hud: $('hud'), menu: $('menu'), pause: $('pause'), results: $('results'),
    countdown: $('countdown'), countText: $('countText'), lights: document.querySelectorAll('.light'),
    pos: $('hudPos'), lap: $('hudLap'), lapTime: $('hudLapTime'), best: $('hudBest'), race: $('hudRace'),
    speed: $('hudSpeed'), speedFill: $('speedFill'), board: $('board'), offTrack: $('offTrack'),
    resPos: $('resPos'), resPosText: $('resPosText'), resTotal: $('resTotal'), resBest: $('resBest'), resTable: $('resTable')
  };

  // ===================================================================
  // UTILS
  // ===================================================================
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const wrapAng = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  function mulberry(seed) {
    return () => {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function fmtTime(t) {
    if (t == null || !isFinite(t)) return '--:--.---';
    const m = Math.floor(t / 60), s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3);
  }

  // ===================================================================
  // TRACK GEOMETRY
  // ===================================================================
  const track = (() => {
    // dense Catmull-Rom
    const dense = [];
    const n = CTRL.length;
    for (let i = 0; i < n; i++) {
      const p0 = CTRL[(i - 1 + n) % n], p1 = CTRL[i], p2 = CTRL[(i + 1) % n], p3 = CTRL[(i + 2) % n];
      for (let s = 0; s < 60; s++) {
        const t = s / 60, t2 = t * t, t3 = t2 * t;
        dense.push([
          0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
        ]);
      }
    }
    // resample at uniform spacing
    const pts = [dense[0].slice()];
    let carry = 0;
    for (let i = 0; i < dense.length; i++) {
      const a = dense[i], b = dense[(i + 1) % dense.length];
      const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let d = SP - carry;
      while (d <= seg) {
        const t = d / seg;
        pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        d += SP;
      }
      carry = seg - (d - SP);
    }
    if (Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]) < SP * 0.5) pts.pop();
    const N = pts.length;
    const x = new Float32Array(N), y = new Float32Array(N), nx = new Float32Array(N), ny = new Float32Array(N);
    const head = new Float32Array(N), dth = new Float32Array(N), curv = new Float32Array(N), vprof = new Float32Array(N);
    for (let i = 0; i < N; i++) { x[i] = pts[i][0]; y[i] = pts[i][1]; }
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, k = (i - 1 + N) % N;
      const dx = x[j] - x[k], dy = y[j] - y[k], l = Math.hypot(dx, dy) || 1;
      nx[i] = -dy / l; ny[i] = dx / l;          // points to the car's right
      head[i] = Math.atan2(dy, dx);
    }
    for (let i = 0; i < N; i++) dth[i] = wrapAng(head[(i + 1) % N] - head[i]);
    for (let i = 0; i < N; i++) {             // smoothed curvature (rad per sample)
      let s = 0;
      for (let k = -7; k <= 7; k++) s += dth[(i + k + N) % N];
      curv[i] = s / 15;
    }
    // AI speed profile: corner limit + backward braking pass
    const A = 760, B = 760;
    for (let i = 0; i < N; i++) {
      const R = SP / Math.max(Math.abs(curv[i]), 1e-4);
      vprof[i] = Math.min(940, Math.sqrt(A * R));
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = N - 1; i >= 0; i--) {
        const nxt = vprof[(i + 1) % N];
        vprof[i] = Math.min(vprof[i], Math.sqrt(nxt * nxt + 2 * B * SP));
      }
    }
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (let i = 0; i < N; i++) { minX = Math.min(minX, x[i]); maxX = Math.max(maxX, x[i]); minY = Math.min(minY, y[i]); maxY = Math.max(maxY, y[i]); }
    return { N, x, y, nx, ny, head, curv, vprof, minX, minY, maxX, maxY };
  })();

  // nearest sample around a hint index
  const near = { idx: 0, lat: 0, d2: 0 };
  function nearest(px, py, hint, win) {
    const N = track.N;
    let best = hint, bd = Infinity;
    for (let k = -win; k <= win; k++) {
      const i = (hint + k + N) % N;
      const dx = px - track.x[i], dy = py - track.y[i];
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    near.idx = best; near.d2 = bd;
    near.lat = (px - track.x[best]) * track.nx[best] + (py - track.y[best]) * track.ny[best];
    return near;
  }
  function nearestGlobal(px, py) { return nearest(px, py, 0, Math.floor(track.N / 2)); }
  function distToTrack(px, py) { nearestGlobal(px, py); return Math.sqrt(near.d2); }

  function tracePath(c, offset) {
    c.beginPath();
    for (let i = 0; i <= track.N; i++) {
      const j = i % track.N;
      const px = track.x[j] + track.nx[j] * offset, py = track.y[j] + track.ny[j] * offset;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath();
  }

  // ===================================================================
  // WORLD PRE-RENDER (static layers, skid marks are painted on top)
  // ===================================================================
  const world = document.createElement('canvas');
  world.width = WORLD_W; world.height = WORLD_H;
  const wctx = world.getContext('2d');

  function buildWorld() {
    const c = wctx, rnd = mulberry(1337), N = track.N;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.lineJoin = 'round'; c.lineCap = 'butt';
    // 1. Grass with mowing stripes
    c.fillStyle = '#3f8a35'; c.fillRect(0, 0, WORLD_W, WORLD_H);
    c.save(); c.translate(WORLD_W / 2, WORLD_H / 2); c.rotate(-0.5);
    c.fillStyle = 'rgba(255,255,255,0.045)';
    for (let i = -3000; i < 3000; i += 160) c.fillRect(i, -3000, 80, 6000);
    c.restore();
    // 2. Grass details
    for (let i = 0; i < 9000; i++) {
      const gx = rnd() * WORLD_W, gy = rnd() * WORLD_H;
      c.fillStyle = rnd() < 0.5 ? 'rgba(20,60,15,0.35)' : 'rgba(150,200,90,0.22)';
      c.fillRect(gx, gy, 2 + rnd() * 3, 2 + rnd() * 3);
    }
    // 3. Outer boundary: tyre wall band + run-off
    tracePath(c, 0);
    c.strokeStyle = '#1b1e22'; c.lineWidth = WALL * 2 + 18; c.stroke();
    c.strokeStyle = '#f2f2f2'; c.lineWidth = WALL * 2 + 12; c.stroke();
    c.setLineDash([26, 26]); c.strokeStyle = '#d61a1a'; c.stroke(); c.setLineDash([]);
    c.strokeStyle = '#479a3c'; c.lineWidth = WALL * 2; c.stroke();
    // gravel traps on corner exteriors
    c.fillStyle = '#cdb98a';
    for (let i = 0; i < N; i++) {
      const cv = track.curv[i];
      if (Math.abs(cv) < 0.017) continue;
      const side = cv < 0 ? 1 : -1, j = (i + 1) % N;
      const o1 = HALF + 16, o2 = Math.min(WALL - 12, HALF + 16 + Math.abs(cv) * 4500);
      c.beginPath();
      c.moveTo(track.x[i] + track.nx[i] * o1 * side, track.y[i] + track.ny[i] * o1 * side);
      c.lineTo(track.x[j] + track.nx[j] * o1 * side, track.y[j] + track.ny[j] * o1 * side);
      c.lineTo(track.x[j] + track.nx[j] * o2 * side, track.y[j] + track.ny[j] * o2 * side);
      c.lineTo(track.x[i] + track.nx[i] * o2 * side, track.y[i] + track.ny[i] * o2 * side);
      c.closePath(); c.fill();
    }
    // 4. Asphalt
    tracePath(c, 0);
    c.strokeStyle = '#2a2c30'; c.lineWidth = TRACK_W + 8; c.stroke();
    c.strokeStyle = '#3b3e43'; c.lineWidth = TRACK_W; c.stroke();
    for (let i = 0; i < N; i++) {          // asphalt grain
      for (let k = 0; k < 7; k++) {
        const o = (rnd() - 0.5) * TRACK_W * 0.95;
        c.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.05)';
        c.fillRect(track.x[i] + track.nx[i] * o + rnd() * 6, track.y[i] + track.ny[i] * o + rnd() * 6, 2, 2);
      }
    }
    // racing line rubber
    c.strokeStyle = 'rgba(0,0,0,0.12)'; c.lineWidth = 40; tracePath(c, 0); c.stroke();
    // 5. Kerbs on corners
    for (let i = 0; i < N; i++) {
      if (Math.abs(track.curv[i]) < 0.016) continue;
      const j = (i + 1) % N;
      c.fillStyle = (Math.floor(i / 2) % 2) ? '#e8e8e8' : '#d11a1a';
      for (const side of [-1, 1]) {
        const a = HALF - 6, b = HALF + 12;
        c.beginPath();
        c.moveTo(track.x[i] + track.nx[i] * a * side, track.y[i] + track.ny[i] * a * side);
        c.lineTo(track.x[j] + track.nx[j] * a * side, track.y[j] + track.ny[j] * a * side);
        c.lineTo(track.x[j] + track.nx[j] * b * side, track.y[j] + track.ny[j] * b * side);
        c.lineTo(track.x[i] + track.nx[i] * b * side, track.y[i] + track.ny[i] * b * side);
        c.closePath(); c.fill();
      }
    }
    // 6. White edge lines
    c.strokeStyle = '#f4f4f4'; c.lineWidth = 3;
    tracePath(c, HALF - 9); c.stroke();
    tracePath(c, -(HALF - 9)); c.stroke();
    // grid boxes
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 3;
    for (let k = 0; k < 4; k++) {
      const g = gridSlot(k);
      const hx = Math.cos(g.a), hy = Math.sin(g.a);
      const lx = -hy, ly = hx;
      c.beginPath();
      c.moveTo(g.x + hx * 34 + lx * 22, g.y + hy * 34 + ly * 22);
      c.lineTo(g.x + hx * 34 - lx * 22, g.y + hy * 34 - ly * 22);
      c.moveTo(g.x + hx * 34 + lx * 22, g.y + hy * 34 + ly * 22);
      c.lineTo(g.x + hx * 20 + lx * 22, g.y + hy * 20 + ly * 22);
      c.moveTo(g.x + hx * 34 - lx * 22, g.y + hy * 34 - ly * 22);
      c.lineTo(g.x + hx * 20 - lx * 22, g.y + hy * 20 - ly * 22);
      c.stroke();
    }
    // 7. Start / finish line (checkered)
    {
      const i = 0, hx = Math.cos(track.head[i]), hy = Math.sin(track.head[i]);
      const sq = 10, rows = Math.ceil(TRACK_W / sq);
      c.save(); c.translate(track.x[i], track.y[i]); c.rotate(track.head[i]);
      for (let r = 0; r < rows; r++) for (let col = 0; col < 3; col++) {
        c.fillStyle = (r + col) % 2 ? '#111' : '#fff';
        c.fillRect(-15 + col * sq, -HALF + r * sq, sq, Math.min(sq, HALF - (-HALF + r * sq)));
      }
      c.restore();
      void hx; void hy;
    }
    // 8. Decorations
    drawDecorations(c, rnd);
  }

  function rectClear(x0, y0, w, h, margin) {
    const pts = [[x0, y0], [x0 + w, y0], [x0, y0 + h], [x0 + w, y0 + h], [x0 + w / 2, y0 + h / 2], [x0 + w / 2, y0], [x0 + w / 2, y0 + h], [x0, y0 + h / 2], [x0 + w, y0 + h / 2]];
    for (const p of pts) if (distToTrack(p[0], p[1]) < margin) return false;
    return x0 > 0 && y0 > 0 && x0 + w < WORLD_W && y0 + h < WORLD_H;
  }

  function drawDecorations(c, rnd) {
    // Main grandstand (outside the main straight)
    const gx = 950, gy = 2150 + Y_OFF + WALL + 30, gw = 1250, gh = 110;
    if (rectClear(gx, gy, gw, gh, WALL + 10)) {
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(gx + 10, gy + 12, gw, gh);
      c.fillStyle = '#5b6068'; c.fillRect(gx, gy, gw, gh);
      const seatCols = ['#c8102e', '#1d428a', '#e9e9e9', '#f2a900'];
      for (let r = 0; r < 6; r++) {
        for (let s = 0; s < gw / 8; s++) {
          c.fillStyle = rnd() < 0.55 ? seatCols[(rnd() * 4) | 0] : '#8a8f97';
          c.fillRect(gx + 4 + s * 8, gy + 8 + r * 15, 5, 9);
        }
      }
      c.fillStyle = '#2a2d33'; c.fillRect(gx - 6, gy - 8, gw + 12, 10);
      c.fillStyle = '#fff'; c.font = 'bold italic 54px Arial'; c.textAlign = 'center';
      c.save(); c.globalAlpha = 0.9;
      c.fillStyle = '#e10600'; c.fillRect(gx + gw / 2 - 260, gy + gh + 14, 520, 60);
      c.fillStyle = '#fff'; c.fillText('APEX RUSH', gx + gw / 2, gy + gh + 64);
      c.restore();
    }
    // Pit building (inside the main straight)
    const px = 1050, ph = 90, py = 2150 + Y_OFF - WALL - 40 - ph, pw = 1050;
    if (rectClear(px, py, pw, ph, WALL + 5)) {
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(px + 10, py + 12, pw, ph);
      c.fillStyle = '#d9dce1'; c.fillRect(px, py, pw, ph);
      c.fillStyle = '#9aa1ab';
      for (let i = 0; i < 10; i++) c.fillRect(px + 12 + i * 103, py + ph - 34, 88, 28);
      c.fillStyle = '#e10600'; c.fillRect(px, py, pw, 10);
      c.fillStyle = '#20242a'; c.fillRect(px + pw / 2 - 90, py + 18, 180, 34);
      c.fillStyle = '#fff'; c.font = 'bold 22px Arial'; c.textAlign = 'center'; c.fillText('PIT', px + pw / 2, py + 43);
    }
    // Trees
    let placed = 0;
    for (let t = 0; t < 2500 && placed < 170; t++) {
      const tx = 40 + rnd() * (WORLD_W - 80), ty = 40 + rnd() * (WORLD_H - 80);
      if (distToTrack(tx, ty) < WALL + 45) continue;
      if (tx > gx - 40 && tx < gx + gw + 40 && ty > gy - 40 && ty < gy + gh + 120) continue;
      if (tx > px - 40 && tx < px + pw + 40 && ty > py - 40 && ty < py + ph + 40) continue;
      const r = 16 + rnd() * 18;
      c.fillStyle = 'rgba(0,0,0,0.28)';
      c.beginPath(); c.arc(tx + r * 0.45, ty + r * 0.55, r, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#1f5a1d'; c.beginPath(); c.arc(tx, ty, r, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#2d7a2a'; c.beginPath(); c.arc(tx - r * 0.2, ty - r * 0.2, r * 0.72, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#3f9a3a'; c.beginPath(); c.arc(tx - r * 0.35, ty - r * 0.35, r * 0.38, 0, Math.PI * 2); c.fill();
      placed++;
    }
    // Tyre stacks at corner exteriors
    for (let i = 0; i < track.N; i += 6) {
      const cv = track.curv[i];
      if (Math.abs(cv) < 0.02 || rnd() < 0.4) continue;
      const side = cv < 0 ? 1 : -1, o = WALL + 16;
      const sx = track.x[i] + track.nx[i] * o * side, sy = track.y[i] + track.ny[i] * o * side;
      if (distToTrack(sx, sy) < WALL + 8) continue;
      c.fillStyle = '#111'; c.beginPath(); c.arc(sx, sy, 7, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#333'; c.beginPath(); c.arc(sx, sy, 3, 0, Math.PI * 2); c.fill();
    }
  }

  // ===================================================================
  // MINIMAP pre-render
  // ===================================================================
  const miniBg = document.createElement('canvas');
  miniBg.width = mini.width; miniBg.height = mini.height;
  const MM = (() => {
    const pad = 12;
    const s = Math.min((mini.width - pad * 2) / (track.maxX - track.minX), (mini.height - pad * 2) / (track.maxY - track.minY));
    const ox = (mini.width - (track.maxX - track.minX) * s) / 2 - track.minX * s;
    const oy = (mini.height - (track.maxY - track.minY) * s) / 2 - track.minY * s;
    return { s, ox, oy };
  })();
  function buildMinimap() {
    const c = miniBg.getContext('2d');
    c.clearRect(0, 0, miniBg.width, miniBg.height);
    c.save(); c.translate(MM.ox, MM.oy); c.scale(MM.s, MM.s);
    c.lineJoin = 'round';
    tracePath(c, 0); c.strokeStyle = '#555b63'; c.lineWidth = 9 / MM.s; c.stroke();
    tracePath(c, 0); c.strokeStyle = '#c9ced5'; c.lineWidth = 2.5 / MM.s; c.stroke();
    const hx = track.nx[0] * HALF * 1.6, hy = track.ny[0] * HALF * 1.6;
    c.beginPath(); c.moveTo(track.x[0] - hx, track.y[0] - hy); c.lineTo(track.x[0] + hx, track.y[0] + hy);
    c.strokeStyle = '#e10600'; c.lineWidth = 3 / MM.s; c.stroke();
    c.restore();
  }

  // ===================================================================
  // CARS
  // ===================================================================
  function gridSlot(k) {
    const back = Math.round((70 + 62 * k) / SP);
    const i = (track.N - back) % track.N;
    const side = k % 2 === 0 ? -1 : 1;
    return { i, x: track.x[i] + track.nx[i] * 38 * side, y: track.y[i] + track.ny[i] * 38 * side, a: track.head[i], back };
  }

  function makeCar(name, color, accent, isPlayer, def) {
    return {
      name, color, accent, isPlayer,
      skill: def ? def.skill : 1, vmax: def ? def.vmax : 920,
      x: 0, y: 0, angle: 0, vx: 0, vy: 0, steer: 0, speed: 0, lat: 0,
      idx: 0, prog: 0, maxLap: -1, lapStart: 0, laps: [], best: null,
      finished: false, finishTime: null, finishOrder: 0, off: false,
      laneBase: 0, lane: 0, wobble: Math.random() * 10,
      input: { throttle: 0, brake: 0, steer: 0 },
      skid: false, rlx: 0, rly: 0, rrx: 0, rry: 0
    };
  }

  const player = makeCar('YOU', PLAYER_COLORS[0], '#111', true, null);
  const ais = AI_DEFS.map(d => makeCar(d.name, d.color, d.accent, false, d));
  const cars = [ais[0], ais[1], ais[2], player];  // grid order: player starts P4
  const order = cars.slice();
  ais[0].laneBase = -28; ais[1].laneBase = 0; ais[2].laneBase = 28;

  function placeOnGrid() {
    cars.forEach((car, k) => {
      const g = gridSlot(k);
      car.x = g.x; car.y = g.y; car.angle = g.a;
      car.vx = car.vy = car.steer = car.speed = 0;
      car.idx = g.i; car.prog = -g.back; car.maxLap = -1;
      car.lapStart = 0; car.laps = []; car.best = null;
      car.finished = false; car.finishTime = null; car.finishOrder = 0; car.off = false;
      car.lane = car.laneBase; car.input.throttle = car.input.brake = car.input.steer = 0;
      car.skid = false; car.rlx = car.rrx = car.x; car.rly = car.rry = car.y;
    });
  }

  // ===================================================================
  // INPUT
  // ===================================================================
  const keys = Object.create(null);
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) { keys[k] = true; return; }
    keys[k] = true;
    if (k === 'p' || k === 'escape') togglePause();
    else if (k === 'r') { if (state !== 'menu') startRace(); }
    else if (k === 'm') { audio.muted = !audio.muted; }
    else if (k === 'enter' && state === 'menu') startRace();
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (state === 'racing' || state === 'countdown') togglePause(); });

  function readPlayerInput(inp) {
    inp.throttle = (keys['w'] || keys['arrowup']) ? 1 : 0;
    inp.brake = (keys['s'] || keys['arrowdown']) ? 1 : 0;
    inp.steer = ((keys['d'] || keys['arrowright']) ? 1 : 0) - ((keys['a'] || keys['arrowleft']) ? 1 : 0);
  }

  // ===================================================================
  // PHYSICS
  // ===================================================================
  function physics(car, dt) {
    const inp = car.input;
    const ca = Math.cos(car.angle), sa = Math.sin(car.angle);
    let vF = car.vx * ca + car.vy * sa;
    let vL = -car.vx * sa + car.vy * ca;

    nearest(car.x, car.y, car.idx, 26);
    const lat = near.lat;
    car.off = Math.abs(lat) > HALF + 10;
    const maxSpd = car.off ? 360 : car.vmax;
    const grip = car.off ? 0.4 : 1;

    // longitudinal
    if (inp.throttle && vF < maxSpd) vF += 640 * (1 - Math.max(0, vF) / (maxSpd * 1.05)) * dt;
    if (inp.brake) {
      if (vF > 10) vF -= 1150 * dt;
      else if (vF > -200) vF -= 320 * dt;
    }
    if (!inp.throttle && !(inp.brake && vF <= 10)) {
      const drag = (90 + Math.abs(vF) * 0.22) * dt;
      vF = Math.abs(vF) <= drag ? 0 : vF - Math.sign(vF) * drag;
    }
    if (vF > maxSpd) vF -= (vF - maxSpd) * 2.2 * dt;          // off-track bleed
    vF -= vF * 0.04 * dt;                                       // aero drag

    // lateral grip (lose some at very high speed)
    const gk = (car.isPlayer ? 9 : 10) * grip * (1 - 0.35 * clamp(Math.abs(vF) / 950, 0, 1));
    const oldVL = vL;
    vL *= Math.exp(-gk * dt);
    car.skid = Math.abs(oldVL) > 95 || (inp.brake && vF > 450) || (car.off && Math.abs(vF) > 120);

    // steering (speed dependent)
    car.steer += (inp.steer - car.steer) * Math.min(1, dt * (car.isPlayer ? 9 : 12));
    const sf = clamp(Math.abs(vF) / 170, 0, 1) * (1 - 0.45 * clamp(Math.abs(vF) / 950, 0, 1));
    const turn = car.steer * 2.65 * sf * (vF >= 0 ? 1 : -1) * (car.off ? 0.8 : 1);

    car.vx = vF * ca - vL * sa;
    car.vy = vF * sa + vL * ca;
    car.angle = wrapAng(car.angle + turn * dt);
    car.x += car.vx * dt; car.y += car.vy * dt;
    car.speed = vF;

    // barrier collision
    nearest(car.x, car.y, near.idx, 4);
    const lat2 = near.lat;
    if (Math.abs(lat2) > WALL - 14) {
      const s = Math.sign(lat2), i = near.idx;
      const nX = track.nx[i] * s, nY = track.ny[i] * s;
      const pen = Math.abs(lat2) - (WALL - 14);
      car.x -= nX * pen; car.y -= nY * pen;
      const vn = car.vx * nX + car.vy * nY;
      if (vn > 0) { car.vx -= 1.5 * vn * nX; car.vy -= 1.5 * vn * nY; car.vx *= 0.75; car.vy *= 0.75; shake = Math.min(12, shake + vn * 0.02); }
    }
    car.x = clamp(car.x, 10, WORLD_W - 10); car.y = clamp(car.y, 10, WORLD_H - 10);
    car.lat = near.lat;
  }

  function collideCars() {
    for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
      const A = cars[a], B = cars[b];
      const dx = B.x - A.x, dy = B.y - A.y, d2 = dx * dx + dy * dy, md = CAR_R * 2;
      if (d2 >= md * md || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), nX = dx / d, nY = dy / d, pen = (md - d) / 2;
      A.x -= nX * pen; A.y -= nY * pen; B.x += nX * pen; B.y += nY * pen;
      const rv = (B.vx - A.vx) * nX + (B.vy - A.vy) * nY;
      if (rv < 0) {
        const j = -(1.3) * rv / 2;
        A.vx -= j * nX; A.vy -= j * nY; B.vx += j * nX; B.vy += j * nY;
        if (A.isPlayer || B.isPlayer) shake = Math.min(10, shake - rv * 0.03);
      }
    }
  }

  // ===================================================================
  // AI
  // ===================================================================
  function aiDrive(car, dt, simTime) {
    const N = track.N, inp = car.input;
    const v = Math.max(0, car.speed);
    // avoid cars ahead: shift lane
    let targetLane = car.laneBase + Math.sin(simTime * 0.4 + car.wobble) * 14;
    const ca = Math.cos(car.angle), sa = Math.sin(car.angle);
    for (const o of cars) {
      if (o === car) continue;
      const dx = o.x - car.x, dy = o.y - car.y;
      const fwd = dx * ca + dy * sa, side = -dx * sa + dy * ca;
      if (fwd > 0 && fwd < 150 && Math.abs(side) < 40) {
        targetLane = o.lat + (o.lat > 0 ? -55 : 55);
      }
    }
    targetLane = clamp(targetLane, -HALF + 25, HALF - 25);
    car.lane += (targetLane - car.lane) * Math.min(1, dt * 1.6);

    const look = Math.round(10 + v * 0.028);
    const ti = (car.idx + look) % N;
    const tx = track.x[ti] + track.nx[ti] * car.lane, ty = track.y[ti] + track.ny[ti] * car.lane;
    const want = Math.atan2(ty - car.y, tx - car.x);
    const diff = wrapAng(want - car.angle);
    inp.steer = clamp(diff * 3.2, -1, 1);

    // target speed from profile, looking a bit ahead
    let vt = Infinity;
    for (let k = 0; k <= 6; k += 2) vt = Math.min(vt, track.vprof[(car.idx + k) % N]);
    vt = Math.min(vt * car.skill, car.vmax);
    if (Math.abs(diff) > 0.5) vt = Math.min(vt, 300);
    inp.throttle = v < vt - 8 ? 1 : 0;
    inp.brake = v > vt + 25 ? 1 : 0;
  }

  // ===================================================================
  // RACE STATE
  // ===================================================================
  let state = 'menu';            // menu | countdown | racing | finished | paused
  let prevState = 'menu';
  let countT = 0, raceTime = 0, simTime = 0, finishCount = 0;
  let playerResult = null;
  let autopilot = false;         // test hook
  let shake = 0;
  const cam = { x: track.x[0], y: track.y[0] };

  function startRace() {
    buildWorld();
    placeOnGrid();
    state = 'countdown'; countT = 0; raceTime = 0; simTime = 0; finishCount = 0; playerResult = null; shake = 0;
    cam.x = player.x; cam.y = player.y;
    particles.forEach(p => { p.life = 0; });
    ui.menu.classList.add('hidden'); ui.pause.classList.add('hidden'); ui.results.classList.add('hidden');
    ui.hud.classList.remove('hidden'); ui.countdown.classList.remove('hidden');
    lastCount = -1;
    audio.init();
    updateHud(true);
  }

  function togglePause() {
    if (state === 'racing' || state === 'countdown') {
      prevState = state; state = 'paused'; ui.pause.classList.remove('hidden');
    } else if (state === 'paused') {
      state = prevState; ui.pause.classList.add('hidden');
    }
  }

  function toMenu() {
    state = 'menu';
    ui.pause.classList.add('hidden'); ui.results.classList.add('hidden'); ui.hud.classList.add('hidden');
    ui.countdown.classList.add('hidden'); ui.menu.classList.remove('hidden');
  }

  let lastCount = -1;
  function updateCountdown(dt) {
    countT += dt;
    const step = Math.floor(countT);
    if (step !== lastCount) {
      lastCount = step;
      ui.lights.forEach((l, i) => { l.classList.toggle('on', step < 3 && i <= step); l.classList.toggle('go', step >= 3); });
      ui.countText.textContent = step < 3 ? String(3 - step) : 'GO!';
      ui.countText.classList.remove('pop'); void ui.countText.offsetWidth; ui.countText.classList.add('pop');
      audio.beep(step < 3 ? 440 : 880);
    }
    if (countT >= 3) { state = 'racing'; }
  }

  function updateProgress(car) {
    const N = track.N;
    nearest(car.x, car.y, car.idx, 26);
    let d = near.idx - car.idx;
    if (d > N / 2) d -= N; else if (d < -N / 2) d += N;
    car.prog += d; car.idx = near.idx;
    const lapIdx = Math.floor(car.prog / N);
    if (lapIdx > car.maxLap) {           // new crossing of the start/finish line
      car.maxLap = lapIdx;
      if (lapIdx >= 1 && !car.finished) {
        const lt = raceTime - car.lapStart;
        car.laps.push(lt); car.lapStart = raceTime;
        if (car.best == null || lt < car.best) car.best = lt;
        if (lapIdx >= LAPS) {
          car.finished = true; car.finishTime = raceTime; car.finishOrder = ++finishCount;
          if (car.isPlayer) onPlayerFinish();
        }
      }
    }
  }

  function rankCars() {
    order.sort((a, b) => {
      if (a.finished && b.finished) return a.finishOrder - b.finishOrder;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.prog - a.prog;
    });
  }

  function onPlayerFinish() {
    rankCars();
    playerResult = { pos: order.indexOf(player) + 1, total: player.finishTime, best: player.best };
    state = 'finished';
    setTimeout(() => { if (state === 'finished') showResults(); }, 1200);
  }

  function showResults() {
    ui.results.classList.remove('hidden');
    const p = playerResult.pos;
    ui.resPos.textContent = 'P' + p;
    ui.resPosText.textContent = p === 1 ? 'WINNER' : p === 2 ? 'SECOND PLACE' : p === 3 ? 'THIRD PLACE' : 'FOURTH PLACE';
    ui.resTotal.textContent = fmtTime(playerResult.total);
    ui.resBest.textContent = fmtTime(playerResult.best);
    renderResultTable();
  }

  function renderResultTable() {
    rankCars();
    let html = '';
    order.forEach((c, i) => {
      const lapNow = Math.min(LAPS, Math.max(1, c.maxLap + 1));
      const time = c.finished ? fmtTime(c.finishTime) : 'Running · Lap ' + lapNow + '/' + LAPS;
      html += '<tr class="' + (c.isPlayer ? 'me' : '') + '"><td>' + (i + 1) + '</td><td><span class="sw" style="background:' + c.color + '"></span>' + c.name +
        '</td><td class="mono">' + time + '</td><td class="mono">' + fmtTime(c.best) + '</td></tr>';
    });
    ui.resTable.innerHTML = html;
  }

  // ===================================================================
  // SIMULATION STEP
  // ===================================================================
  function step(dt) {
    if (state === 'countdown') { updateCountdown(dt); return; }
    if (state !== 'racing' && state !== 'finished') return;
    simTime += dt;
    if (state === 'racing') raceTime += dt;

    for (const car of cars) {
      if (car.isPlayer && !autopilot && state === 'racing') readPlayerInput(car.input);
      else aiDrive(car, dt, simTime);   // AI, or player cool-down lap after finishing
      if (car.isPlayer && state === 'finished') { car.input.throttle = car.speed < 300 ? 1 : 0; }
    }
    for (const car of cars) physics(car, dt);
    collideCars();
    for (const car of cars) {
      updateProgress(car);
      emitEffects(car, dt);
    }
    rankCars();
  }

  // ===================================================================
  // EFFECTS: skid marks (painted into world canvas) + dust particles
  // ===================================================================
  const particles = [];
  for (let i = 0; i < 220; i++) particles.push({ x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, r: 1 });
  let pIdx = 0;
  function emitEffects(car, dt) {
    const ca = Math.cos(car.angle), sa = Math.sin(car.angle);
    const rlx = car.x - ca * 18 + sa * 13, rly = car.y - sa * 18 - ca * 13;
    const rrx = car.x - ca * 18 - sa * 13, rry = car.y - sa * 18 + ca * 13;
    if (car.skid && Math.abs(car.speed) > 60) {
      wctx.strokeStyle = car.off ? 'rgba(70,50,20,0.20)' : 'rgba(10,10,10,0.22)';
      wctx.lineWidth = 6; wctx.lineCap = 'round';
      wctx.beginPath();
      wctx.moveTo(car.rlx, car.rly); wctx.lineTo(rlx, rly);
      wctx.moveTo(car.rrx, car.rry); wctx.lineTo(rrx, rry);
      wctx.stroke();
    }
    car.rlx = rlx; car.rly = rly; car.rrx = rrx; car.rry = rry;
    if (car.off && Math.abs(car.speed) > 80 && Math.random() < dt * 40) {
      const p = particles[pIdx = (pIdx + 1) % particles.length];
      p.x = car.x - ca * 22 + (Math.random() - 0.5) * 20; p.y = car.y - sa * 22 + (Math.random() - 0.5) * 20;
      p.vx = -ca * car.speed * 0.15 + (Math.random() - 0.5) * 40; p.vy = -sa * car.speed * 0.15 + (Math.random() - 0.5) * 40;
      p.life = p.max = 0.6 + Math.random() * 0.5; p.r = 6 + Math.random() * 8;
    }
  }
  function updateParticles(dt) {
    for (const p of particles) {
      if (p.life <= 0) continue;
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.r += dt * 18;
    }
  }

  // ===================================================================
  // RENDERING
  // ===================================================================
  let vw = 0, vh = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth; vh = window.innerHeight;
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    canvas.style.width = vw + 'px'; canvas.style.height = vh + 'px';
  }
  window.addEventListener('resize', resize);

  function drawCar(c, car) {
    c.save();
    c.translate(car.x, car.y);
    c.rotate(car.angle);
    // shadow
    c.fillStyle = 'rgba(0,0,0,0.32)';
    c.beginPath(); c.ellipse(5, 6, 31, 15, 0, 0, Math.PI * 2); c.fill();
    if (car.isPlayer) {                       // player halo marker
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(0, 0, 40, 26, 0, 0, Math.PI * 2); c.stroke();
    }
    // wheels
    c.fillStyle = '#121212';
    c.fillRect(-25, -18, 15, 9); c.fillRect(-25, 9, 15, 9);           // rear
    const fs = car.steer * 0.35;
    for (const s of [-1, 1]) {
      c.save(); c.translate(17, s * 13.5); c.rotate(fs);
      c.fillRect(-6.5, -4, 13, 8); c.restore();
    }
    // suspension arms
    c.strokeStyle = '#222'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(17, -10); c.lineTo(10, -4); c.moveTo(17, 10); c.lineTo(10, 4);
    c.moveTo(-17, -10); c.lineTo(-12, -6); c.moveTo(-17, 10); c.lineTo(-12, 6); c.stroke();
    // rear wing
    c.fillStyle = '#1a1a1a'; c.fillRect(-31, -14, 6, 28);
    c.fillStyle = car.color; c.fillRect(-32, -15, 8, 3); c.fillRect(-32, 12, 8, 3);
    // body
    c.fillStyle = car.color;
    c.beginPath();
    c.moveTo(31, 0);
    c.lineTo(24, -2.5); c.lineTo(10, -4); c.lineTo(4, -6);
    c.lineTo(0, -10.5); c.lineTo(-14, -10.5); c.lineTo(-20, -6); c.lineTo(-26, -4);
    c.lineTo(-26, 4); c.lineTo(-20, 6); c.lineTo(-14, 10.5); c.lineTo(0, 10.5);
    c.lineTo(4, 6); c.lineTo(10, 4); c.lineTo(24, 2.5);
    c.closePath(); c.fill();
    // livery stripe
    c.fillStyle = car.accent;
    c.fillRect(-24, -1.2, 46, 2.4);
    // sidepod shading
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.fillRect(-14, 6.5, 14, 4); c.fillRect(-14, -10.5, 14, 4);
    // front wing
    c.fillStyle = '#1a1a1a'; c.fillRect(25, -16, 5, 32);
    c.fillStyle = car.color; c.fillRect(24, -17, 7, 3); c.fillRect(24, 14, 7, 3);
    // cockpit + helmet + halo
    c.fillStyle = '#0d0d0d';
    c.beginPath(); c.ellipse(-2, 0, 7, 4.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = car.isPlayer ? '#ffffff' : car.accent;
    c.beginPath(); c.arc(-3, 0, 3.2, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#2b2b2b'; c.lineWidth = 1.6;
    c.beginPath(); c.arc(-2, 0, 6, -1.2, 1.2); c.stroke();
    c.restore();
  }

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#3f8a35'; ctx.fillRect(0, 0, vw, vh);
    let sx = 0, sy = 0;
    if (shake > 0.2) { sx = (Math.random() - 0.5) * shake; sy = (Math.random() - 0.5) * shake; }
    const vx0 = cam.x - vw / 2 + sx, vy0 = cam.y - vh / 2 + sy;
    // static world (layers 1-8) — only the visible region
    const srcX = Math.max(0, vx0), srcY = Math.max(0, vy0);
    const srcW = Math.min(WORLD_W, vx0 + vw) - srcX, srcH = Math.min(WORLD_H, vy0 + vh) - srcY;
    if (srcW > 0 && srcH > 0) ctx.drawImage(world, srcX, srcY, srcW, srcH, srcX - vx0, srcY - vy0, srcW, srcH);
    ctx.translate(-vx0, -vy0);
    // 9. cars (player drawn last = on top)
    for (const car of cars) if (!car.isPlayer) drawCar(ctx, car);
    drawCar(ctx, player);
    // 10. effects
    for (const p of particles) {
      if (p.life <= 0) continue;
      ctx.globalAlpha = (p.life / p.max) * 0.45;
      ctx.fillStyle = '#b9a173';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function renderMinimap() {
    mctx.clearRect(0, 0, mini.width, mini.height);
    mctx.drawImage(miniBg, 0, 0);
    for (let k = cars.length - 1; k >= 0; k--) {
      const car = cars[k];
      const mx = MM.ox + car.x * MM.s, my = MM.oy + car.y * MM.s;
      mctx.beginPath();
      if (car.isPlayer) {
        mctx.arc(mx, my, 6, 0, Math.PI * 2); mctx.fillStyle = '#fff'; mctx.fill();
        mctx.beginPath(); mctx.arc(mx, my, 4, 0, Math.PI * 2); mctx.fillStyle = car.color; mctx.fill();
      } else {
        mctx.arc(mx, my, 3.6, 0, Math.PI * 2); mctx.fillStyle = car.color; mctx.fill();
        mctx.lineWidth = 1; mctx.strokeStyle = '#000'; mctx.stroke();
      }
    }
  }

  // HUD (throttled DOM writes)
  let hudT = 0, lastBoardKey = '';
  function updateHud(force) {
    const kmh = Math.round(Math.abs(player.speed) * KMH);
    ui.speed.textContent = kmh;
    ui.speedFill.style.width = clamp(kmh / 330 * 100, 0, 100) + '%';
    ui.offTrack.classList.toggle('hidden', !(player.off && state === 'racing'));
    if (!force && hudT < 0.066) return;
    hudT = 0;
    const pos = order.indexOf(player) + 1;
    ui.pos.innerHTML = pos + '<small>/4</small>';
    ui.lap.innerHTML = Math.min(LAPS, Math.max(1, player.maxLap + 1)) + '<small>/' + LAPS + '</small>';
    const lapT = player.finished ? (player.laps[player.laps.length - 1] || 0) : raceTime - player.lapStart;
    ui.lapTime.textContent = fmtTime(lapT);
    ui.best.textContent = fmtTime(player.best);
    ui.race.textContent = fmtTime(player.finished ? player.finishTime : raceTime);
    let key = '';
    for (const c of order) key += c.name + (c.finished ? 'F' : Math.max(1, Math.min(LAPS, c.maxLap + 1)));
    if (key !== lastBoardKey || force) {
      lastBoardKey = key;
      let html = '';
      order.forEach((c, i) => {
        const tag = c.finished ? 'FIN' : 'L' + Math.max(1, Math.min(LAPS, c.maxLap + 1));
        html += '<li class="' + (c.isPlayer ? 'me' : '') + '"><span class="p">' + (i + 1) + '</span><span class="sw" style="background:' + c.color + '"></span><span class="n">' + c.name + '</span><span class="g">' + tag + '</span></li>';
      });
      ui.board.innerHTML = html;
    }
  }

  // ===================================================================
  // AUDIO (procedural engine, Web Audio API)
  // ===================================================================
  const audio = {
    ac: null, osc: null, osc2: null, gain: null, filter: null, muted: false,
    init() {
      if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ac = new AC();
        this.osc = this.ac.createOscillator(); this.osc.type = 'sawtooth';
        this.osc2 = this.ac.createOscillator(); this.osc2.type = 'square';
        this.filter = this.ac.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 900;
        this.gain = this.ac.createGain(); this.gain.gain.value = 0;
        const g2 = this.ac.createGain(); g2.gain.value = 0.3;
        this.osc.connect(this.filter); this.osc2.connect(g2); g2.connect(this.filter);
        this.filter.connect(this.gain); this.gain.connect(this.ac.destination);
        this.osc.start(); this.osc2.start();
      } catch (e) { this.ac = null; }
    },
    update() {
      if (!this.ac) return;
      const active = (state === 'racing' || state === 'countdown' || state === 'finished') && !this.muted;
      const v = Math.abs(player.speed);
      const gearPos = (v % 190) / 190;
      const f = 55 + gearPos * 90 + v * 0.08 + (player.input.throttle ? 8 : 0);
      const t = this.ac.currentTime;
      this.osc.frequency.setTargetAtTime(f, t, 0.03);
      this.osc2.frequency.setTargetAtTime(f * 0.5, t, 0.03);
      this.gain.gain.setTargetAtTime(active ? 0.045 + (player.input.throttle ? 0.02 : 0) : 0, t, 0.05);
    },
    beep(freq) {
      if (!this.ac || this.muted) return;
      const o = this.ac.createOscillator(), g = this.ac.createGain(), t = this.ac.currentTime;
      o.frequency.value = freq; o.type = 'sine';
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g); g.connect(this.ac.destination); o.start(t); o.stop(t + 0.36);
    }
  };

  // ===================================================================
  // MAIN LOOP
  // ===================================================================
  let last = performance.now(), acc = 0, resultsT = 0;
  function frame(now) {
    let dt = (now - last) / 1000; last = now;
    if (dt > 0.05) dt = 0.05;
    if (state !== 'paused' && state !== 'menu') {
      acc += dt;
      while (acc >= STEP) { step(STEP); acc -= STEP; }
      updateParticles(dt);
      hideCountdownLater();
      shake *= Math.exp(-dt * 8);
    }
    // camera: smooth follow with slight look-ahead
    const lx = player.x + player.vx * 0.18, ly = player.y + player.vy * 0.18;
    const k = 1 - Math.exp(-dt * 6);
    cam.x += (lx - cam.x) * k; cam.y += (ly - cam.y) * k;
    render();
    if (state !== 'menu') {
      renderMinimap();
      hudT += dt; updateHud(false);
    }
    if (state === 'finished' && !ui.results.classList.contains('hidden')) {
      resultsT += dt;
      if (resultsT > 0.5) { resultsT = 0; renderResultTable(); }
    }
    audio.update();
    requestAnimationFrame(frame);
  }
  function hideCountdownLater() {
    // keep "GO!" visible for one second after the start, then hide
    if (state === 'racing' && raceTime > 1) ui.countdown.classList.add('hidden');
  }

  // ===================================================================
  // MENU WIRING
  // ===================================================================
  const colorsEl = $('colors');
  PLAYER_COLORS.forEach((col, i) => {
    const b = document.createElement('button');
    b.style.background = col; b.title = 'Livery ' + (i + 1);
    if (i === 0) b.classList.add('sel');
    b.addEventListener('click', () => {
      player.color = col;
      colorsEl.querySelectorAll('button').forEach(x => x.classList.remove('sel'));
      b.classList.add('sel');
    });
    colorsEl.appendChild(b);
  });
  $('playBtn').addEventListener('click', startRace);
  $('resumeBtn').addEventListener('click', togglePause);
  $('pauseRestartBtn').addEventListener('click', startRace);
  $('restartBtn').addEventListener('click', startRace);
  $('menuBtn').addEventListener('click', toMenu);
  $('resMenuBtn').addEventListener('click', toMenu);
  document.addEventListener('visibilitychange', () => { if (document.hidden && (state === 'racing' || state === 'countdown')) togglePause(); });

  // ===================================================================
  // BOOT
  // ===================================================================
  resize();
  buildWorld();
  buildMinimap();
  placeOnGrid();
  cam.x = track.x[0] - 300; cam.y = track.y[0] - 150;
  requestAnimationFrame(frame);

  // Test/debug hook (used for automated testing; harmless in normal play)
  window.__apex = {
    get state() { return state; }, get raceTime() { return raceTime; },
    player, cars, order, track,
    setAutopilot(v) { autopilot = !!v; },
    fastForward(sec) { const n = Math.round(sec / STEP); for (let i = 0; i < n; i++) step(STEP); },
    results: () => playerResult
  };
})();
