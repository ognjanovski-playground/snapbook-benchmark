/* ============================================================
   APEX RUSH MINI — vanilla JS / Canvas 2D arcade formula racer
   ============================================================ */
(() => {
'use strict';

/* ---------------- DOM ---------------- */
const $ = (id) => document.getElementById(id);
const canvas = $('game');
const ctx = canvas.getContext('2d');
const minimapCanvas = $('minimap');
const mctx = minimapCanvas.getContext('2d');

const hudEl = $('hud');
const hudPos = $('hud-pos');
const hudLap = $('hud-lap');
const hudSpeed = $('hud-speed');
const hudRaceTime = $('hud-race-time');
const hudLapTime = $('hud-lap-time');
const hudBestLap = $('hud-best-lap');
const leaderboardEl = $('leaderboard');
const countdownEl = $('countdown');
const countdownText = $('countdown-text');
const menuScreen = $('menu');
const pauseScreen = $('pause');
const resultsScreen = $('results');

/* ---------------- Utils ---------------- */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

function angleDiff(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function fmtTime(t) {
  if (t == null || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t % 1) * 1000);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0') + '.' + String(ms).padStart(3, '0');
}

// deterministic RNG for scenery layout
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- Audio (procedural engine + beeps) ---------------- */
const Sound = {
  ctx: null, master: null, osc1: null, osc2: null, engGain: null, filter: null,
  ready: false, muted: false,
  init() {
    if (this.ready) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);

      this.engGain = this.ctx.createGain();
      this.engGain.gain.value = 0;
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 600;
      this.osc1 = this.ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc2 = this.ctx.createOscillator();
      this.osc2.type = 'square';
      this.osc1.connect(this.filter);
      this.osc2.connect(this.filter);
      this.filter.connect(this.engGain);
      this.engGain.connect(this.master);
      this.osc1.start();
      this.osc2.start();
      this.ready = true;
    } catch (e) { this.ready = false; }
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  engine(speedFrac, active) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const f = 48 + speedFrac * 170;
    this.osc1.frequency.setTargetAtTime(f, t, 0.06);
    this.osc2.frequency.setTargetAtTime(f * 0.5 + 2.5, t, 0.06);
    this.filter.frequency.setTargetAtTime(350 + speedFrac * 1800, t, 0.06);
    const g = active && !this.muted ? 0.035 + speedFrac * 0.05 : 0;
    this.engGain.gain.setTargetAtTime(g, t, 0.09);
  },
  beep(freq, dur, vol) {
    if (!this.ready || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square';
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol || 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) { /* ignore */ }
  },
  toggleMute() { this.muted = !this.muted; }
};

/* ---------------- Track ---------------- */
const TRACK_WIDTH = 140;
const TOTAL_LAPS = 3;

// Control points of the circuit centreline (closed Catmull-Rom loop).
const CONTROL_POINTS = [
  [ 350, 1150], [ 800, 1185], [1300, 1140], [1700, 1000],
  [1820,  720], [1680,  470], [1430,  430], [1230,  300],
  [ 850,  250], [ 540,  300], [ 300,  540], [ 480,  680],
  [ 330,  850], [ 300, 1000]
];

const trackPts = (() => {
  const cps = CONTROL_POINTS;
  const n = cps.length;
  const SEG = 48;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p0 = cps[(i - 1 + n) % n], p1 = cps[i], p2 = cps[(i + 1) % n], p3 = cps[(i + 2) % n];
    for (let j = 0; j < SEG; j++) {
      const t = j / SEG, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      pts.push({ x, y });
    }
  }
  return pts;
})();

const TN = trackPts.length;

// tangents, normals, curvature (smoothed) for AI + decorations
const trackTan = new Array(TN);
const trackNorm = new Array(TN);
const trackCurv = new Array(TN);
{
  for (let i = 0; i < TN; i++) {
    const a = trackPts[(i - 1 + TN) % TN];
    const b = trackPts[(i + 1) % TN];
    let tx = b.x - a.x, ty = b.y - a.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    trackTan[i] = { x: tx, y: ty };
    trackNorm[i] = { x: -ty, y: tx };
  }
  // raw turn angle per sample, then box-smooth
  const raw = new Array(TN);
  for (let i = 0; i < TN; i++) {
    const t1 = trackTan[i];
    const t2 = trackTan[(i + 1) % TN];
    raw[i] = Math.abs(angleDiff(Math.atan2(t1.y, t1.x), Math.atan2(t2.y, t2.x)));
  }
  const W = 8;
  for (let i = 0; i < TN; i++) {
    let sum = 0;
    for (let k = -W; k <= W; k++) sum += raw[(i + k + TN) % TN];
    trackCurv[i] = sum / (2 * W + 1);
  }
}

let trackLength = 0;
for (let i = 0; i < TN; i++) {
  const a = trackPts[i], b = trackPts[(i + 1) % TN];
  trackLength += Math.hypot(b.x - a.x, b.y - a.y);
}

// world-space Path2D of the centreline (built once)
const trackPath = new Path2D();
trackPath.moveTo(trackPts[0].x, trackPts[0].y);
for (let i = 1; i < TN; i++) trackPath.lineTo(trackPts[i].x, trackPts[i].y);
trackPath.closePath();

function nearestTrackIndex(x, y) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < TN; i++) {
    const p = trackPts[i];
    const dx = p.x - x, dy = p.y - y;
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bd) };
}

/* ---------------- Physics tuning ---------------- */
const MAX_SPEED = 560;          // px/s on asphalt
const OFFROAD_MAX = 210;        // px/s on grass
const ACCEL = 420;
const BRAKE = 640;
const DRAG = 0.45;             // proportional drag per second
const ROLL = 55;               // constant rolling resistance px/s^2
const STEER_RATE = 2.7;         // rad/s at low speed
const CURV_K = 95;             // AI cornering: curvature -> speed penalty
const KMH = 0.55;             // px/s -> displayed km/h

/* ---------------- Car ---------------- */
class Car {
  constructor(name, color, accent, isPlayer) {
    this.name = name;
    this.color = color;
    this.accent = accent;
    this.isPlayer = isPlayer;
    this.x = 0; this.y = 0; this.heading = 0;
    this.speed = 0;
    this.trackIdx = 0;
    this.progress = 0;
    this.prevProgress = 0;
    this.laps = 0;
    this.halfPassed = false;
    this.lapStart = 0;
    this.bestLap = null;
    this.finished = false;
    this.finishTime = null;
    this.offroad = false;
    this.hitTimer = 0;
    // AI parameters
    this.aiSpeedFactor = 1;
    this.aiOffset = 0;
    this.aiLookBase = 14;
    this.steerSmooth = 0;
  }

  placeOnGrid(slot) {
    // grid sits just before the start/finish line (index 0), staggered
    const idx = (TN - 16 - slot * 9 + TN) % TN;
    const p = trackPts[idx];
    const nrm = trackNorm[idx];
    const tan = trackTan[idx];
    const lateral = slot % 2 === 0 ? 30 : -30;
    this.x = p.x + nrm.x * lateral;
    this.y = p.y + nrm.y * lateral;
    this.heading = Math.atan2(tan.y, tan.x);
    this.speed = 0;
    this.trackIdx = idx;
    this.prevProgress = idx / TN;
    this.progress = idx / TN;
    this.laps = 0;
    this.halfPassed = false;
    this.lapStart = 0;
    this.bestLap = null;
    this.finished = false;
    this.finishTime = null;
    this.offroad = false;
    this.hitTimer = 0;
    this.steerSmooth = 0;
  }

  update(dt, input) {
    // --- longitudinal ---
    const maxSpeed = this.offroad ? OFFROAD_MAX : MAX_SPEED;
    if (input.throttle > 0) {
      this.speed += ACCEL * input.throttle * (this.offroad ? 0.5 : 1) * dt;
    }
    if (input.brake > 0) this.speed -= BRAKE * input.brake * dt;

    // drag + rolling resistance
    this.speed -= this.speed * DRAG * dt;
    this.speed -= Math.min(Math.abs(this.speed), ROLL * (this.offroad ? 2.4 : 1) * dt);
    if (this.speed > maxSpeed) this.speed = Math.max(maxSpeed, this.speed - 900 * dt);
    if (this.speed < 0) this.speed = 0;

    // --- steering (speed dependent) ---
    const speedFrac = clamp(this.speed / MAX_SPEED, 0, 1.2);
    const grip = this.offroad ? 0.55 : 1;
    const highSpeedFade = 1 - 0.62 * clamp(speedFrac, 0, 1);
    const lowSpeedCut = clamp(this.speed / 70, 0.12, 1); // can't spin in place
    this.heading += input.steer * STEER_RATE * grip * highSpeedFade * lowSpeedCut * dt;

    // --- integrate ---
    this.x += Math.cos(this.heading) * this.speed * dt;
    this.y += Math.sin(this.heading) * this.speed * dt;

    // --- track relation ---
    const near = nearestTrackIndex(this.x, this.y);
    this.trackIdx = near.idx;
    this.offroad = near.dist > TRACK_WIDTH * 0.5 + 2;

    // soft wall: keep cars from leaving the venue
    const wallDist = TRACK_WIDTH * 0.5 + 34;
    if (near.dist > wallDist) {
      const p = trackPts[near.idx];
      const dx = this.x - p.x, dy = this.y - p.y;
      const d = near.dist || 1;
      this.x = p.x + (dx / d) * wallDist;
      this.y = p.y + (dy / d) * wallDist;
      if (this.speed > 60) this.hitTimer = 0.25;
      this.speed *= 0.55;
    }
    if (this.hitTimer > 0) this.hitTimer -= dt;

    // --- progress + lap detection (half-pass gate prevents double counts) ---
    const p = this.trackIdx / TN;
    if (!this.halfPassed && p > 0.4 && p < 0.65) this.halfPassed = true;
    if (this.prevProgress > 0.8 && p < 0.2 && this.halfPassed) {
      this.laps++;
      this.halfPassed = false;
      const now = raceTime;
      const lapTime = now - this.lapStart;
      this.lapStart = now;
      if (this.bestLap == null || lapTime < this.bestLap) this.bestLap = lapTime;
      if (this.laps >= TOTAL_LAPS && !this.finished) {
        this.finished = true;
        this.finishTime = now;
      }
    }
    this.prevProgress = p;
    this.progress = p;
  }
}

/* ---------------- AI driver ---------------- */
function upcomingCurvature(idx, samples) {
  let m = 0;
  for (let k = 0; k < samples; k++) {
    const c = trackCurv[(idx + k) % TN];
    if (c > m) m = c;
  }
  return m;
}

function aiControl(car) {
  const look = car.aiLookBase + Math.floor(car.speed / 26);
  const ti = (car.trackIdx + look) % TN;
  const tp = trackPts[ti];
  const nrm = trackNorm[ti];
  const tx = tp.x + nrm.x * car.aiOffset;
  const ty = tp.y + nrm.y * car.aiOffset;
  const desired = Math.atan2(ty - car.y, tx - car.x);
  const d = angleDiff(car.heading, desired);
  const steer = clamp(d * 2.4, -1, 1);

  const curv = upcomingCurvature(car.trackIdx, 26);
  const target = MAX_SPEED * car.aiSpeedFactor * clamp(1 - curv * CURV_K, 0.42, 1);

  let throttle = 1, brake = 0;
  if (car.speed > target * 1.03) {
    throttle = 0;
    brake = clamp((car.speed - target) / 130, 0, 1);
  } else if (car.speed < target * 0.88) {
    throttle = 1;
  } else {
    throttle = 0.35;
  }
  return { throttle, brake, steer };
}

/* ---------------- Scenery (precomputed, deterministic) ---------------- */
const scenery = (() => {
  const rng = mulberry32(1337);
  const trees = [];
  const stands = [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of trackPts) {
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
  }
  const M = 420;
  let guard = 0;
  while (trees.length < 170 && guard++ < 6000) {
    const x = minX - M + rng() * (maxX - minX + 2 * M);
    const y = minY - M + rng() * (maxY - minY + 2 * M);
    const near = nearestTrackIndex(x, y);
    if (near.dist > TRACK_WIDTH * 0.5 + 70) {
      trees.push({ x, y, r: 16 + rng() * 22, shade: rng() });
    }
  }
  // grandstands near the main straight (outer side)
  guard = 0;
  while (stands.length < 4 && guard++ < 4000) {
    const x = minX - 260 + rng() * (maxX - minX + 520);
    const y = minY - 260 + rng() * (maxY - minY + 520);
    const near = nearestTrackIndex(x, y);
    if (near.dist > TRACK_WIDTH * 0.5 + 130 && near.dist < TRACK_WIDTH * 0.5 + 330) {
      const tan = trackTan[near.idx];
      stands.push({ x, y, angle: Math.atan2(tan.y, tan.x), w: 190 + rng() * 120, h: 46, hue: rng() });
    }
  }
  return { trees, stands, minX, minY, maxX, maxY };
})();

// grass pattern tile
const grassPattern = (() => {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#1e7a2e';
  g.fillRect(0, 0, 128, 128);
  const rng = mulberry32(42);
  for (let i = 0; i < 260; i++) {
    const x = rng() * 128, y = rng() * 128;
    const v = rng();
    g.fillStyle = v < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.05)';
    g.fillRect(x, y, 2 + v * 3, 2 + v * 2);
  }
  // subtle mow stripes
  g.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < 128; y += 32) g.fillRect(0, y, 128, 16);
  return ctx.createPattern(c, 'repeat');
})();

/* ---------------- Minimap base (pre-rendered) ---------------- */
const MM_W = 220, MM_H = 160;
let mmT = { sc: 1, ox: 0, oy: 0 };
const mmBase = document.createElement('canvas');
mmBase.width = MM_W; mmBase.height = MM_H;
{
  const g = mmBase.getContext('2d');
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of trackPts) {
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
  }
  const pad = 16;
  const sc = Math.min((MM_W - pad * 2) / (maxX - minX), (MM_H - pad * 2) / (maxY - minY));
  const ox = (MM_W - (maxX - minX) * sc) / 2 - minX * sc;
  const oy = (MM_H - (maxY - minY) * sc) / 2 - minY * sc;
  g.translate(ox, oy);
  g.scale(sc, sc);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.lineWidth = TRACK_WIDTH + 26;
  g.stroke(trackPath);
  g.strokeStyle = '#2c2f36';
  g.lineWidth = TRACK_WIDTH;
  g.stroke(trackPath);
  g.setTransform(1, 0, 0, 1, 0, 0);
  // start line tick
  const p0 = trackPts[0];
  g.fillStyle = '#fff';
  g.fillRect(p0.x * sc + ox - 3, p0.y * sc + oy - 3, 6, 6);
  mmT = { sc, ox, oy };
}
function mmToWorld(x, y) {
  return { x: x * mmT.sc + mmT.ox, y: y * mmT.sc + mmT.oy };
}

/* ---------------- Game state ---------------- */
const player = new Car('YOU', '#e8112d', '#ffffff', true);
const aiCars = [
  new Car('V. STORM', '#2e86de', '#bcd8ff', false),
  new Car('R. NOVAK', '#27ae60', '#c8f5d4', false),
  new Car('K. TANAKA', '#f39c12', '#ffe2b0', false)
];
aiCars[0].aiSpeedFactor = 0.99; aiCars[0].aiOffset = -24; aiCars[0].aiLookBase = 15;
aiCars[1].aiSpeedFactor = 1.03; aiCars[1].aiOffset = 20;  aiCars[1].aiLookBase = 13;
aiCars[2].aiSpeedFactor = 0.955; aiCars[2].aiOffset = -4; aiCars[2].aiLookBase = 17;
const cars = [player, ...aiCars];

let state = 'MENU';          // MENU | COUNTDOWN | RACING | PAUSED | FINISHED
let resumeState = 'RACING';
let raceTime = 0;
let countdownT = 0;
let goPhase = false;
let goT = 0;
let lastCount = 99;
let standings = cars.slice();
let frameNow = 0;
let hudAcc = 0;

const view = { x: 0, y: 0, scale: 1 };
const cam = { x: 0, y: 0 };
const keys = Object.create(null);
let forceInput = null; // test hook: override player input
const particles = [];
const MAX_PARTICLES = 160;

/* ---------------- Input ---------------- */
window.addEventListener('keydown', (e) => {
  const c = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(c)) e.preventDefault();
  keys[c] = true;
  if (c === 'KeyM') { Sound.toggleMute(); return; }
  if (c === 'KeyR') { if (state !== 'MENU') startRace(); return; }
  if (c === 'KeyP' || c === 'Escape') { togglePause(); return; }
  if ((c === 'Enter' || c === 'Space') && state === 'MENU') { startRace(); }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'RACING') togglePause();
});

$('play-btn').addEventListener('click', startRace);
$('restart-btn').addEventListener('click', startRace);
$('menu-btn').addEventListener('click', backToMenu);

function playerInput() {
  if (forceInput) return forceInput;
  if (state !== 'RACING') return ZERO_INPUT;
  const up = keys.KeyW || keys.ArrowUp;
  const down = keys.KeyS || keys.ArrowDown;
  const left = keys.KeyA || keys.ArrowLeft;
  const right = keys.KeyD || keys.ArrowRight;
  return { throttle: up ? 1 : 0, brake: down ? 1 : 0, steer: (right ? 1 : 0) - (left ? 1 : 0) };
}
const ZERO_INPUT = { throttle: 0, brake: 0, steer: 0 };

/* ---------------- Race flow ---------------- */
function resetRace() {
  // grid: fastest AI on pole, player starts last
  const order = [aiCars[1], aiCars[0], aiCars[2], player];
  order.forEach((c, i) => c.placeOnGrid(i));
  raceTime = 0;
  particles.length = 0;
  standings = rankCars(cars);
  cam.x = player.x; cam.y = player.y;
  view.x = player.x; view.y = player.y;
}

function startRace() {
  Sound.init();
  Sound.resume();
  resetRace();
  menuScreen.classList.add('hidden');
  resultsScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  hudEl.classList.remove('hidden');
  state = 'COUNTDOWN';
  countdownT = 3.0;
  goPhase = false;
  goT = 0;
  lastCount = 99;
  showCountdown('3', false);
  Sound.beep(440, 0.15, 0.13);
  lastCount = 3;
  updateHUD(true);
}

function endRace() {
  state = 'FINISHED';
  standings = rankCars(cars);
  const pos = standings.indexOf(player) + 1;
  $('res-pos').textContent = 'P' + pos;
  $('res-total').textContent = fmtTime(player.finishTime);
  $('res-best').textContent = fmtTime(player.bestLap);
  const head = $('results-headline');
  if (pos === 1) { head.textContent = 'VICTORY!'; head.style.color = '#ffd166'; }
  else if (pos <= 3) { head.textContent = 'PODIUM FINISH'; head.style.color = '#f2f4f8'; }
  else { head.textContent = 'RACE COMPLETE'; head.style.color = '#f2f4f8'; }
  const tbody = $('res-table-body');
  tbody.textContent = '';
  standings.forEach((c, i) => {
    const tr = document.createElement('tr');
    if (c.isPlayer) tr.className = 'me';
    const info = c.finished ? fmtTime(c.finishTime) : 'LAP ' + Math.min(c.laps + 1, TOTAL_LAPS);
    tr.innerHTML = '<td class="rt-pos">P' + (i + 1) + '</td>' +
      '<td class="rt-name"><span class="lb-swatch" style="display:inline-block;background:' + c.color + ';margin-right:8px"></span>' + c.name + '</td>' +
      '<td class="rt-time">' + info + '</td>';
    tbody.appendChild(tr);
  });
  resultsScreen.classList.remove('hidden');
  Sound.beep(660, 0.18, 0.14);
  setTimeout(() => Sound.beep(880, 0.3, 0.14), 180);
}

function backToMenu() {
  state = 'MENU';
  resetRace();
  menuScreen.classList.remove('hidden');
  resultsScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  hudEl.classList.add('hidden');
  countdownEl.classList.add('hidden');
}

function togglePause() {
  if (state === 'RACING' || state === 'COUNTDOWN') {
    resumeState = state;
    state = 'PAUSED';
    pauseScreen.classList.remove('hidden');
  } else if (state === 'PAUSED') {
    state = resumeState;
    pauseScreen.classList.add('hidden');
  }
}

function showCountdown(txt, go) {
  countdownEl.classList.remove('hidden');
  countdownText.textContent = txt;
  countdownText.classList.toggle('go', !!go);
  countdownText.style.animation = 'none';
  void countdownText.offsetWidth; // restart CSS animation
  countdownText.style.animation = '';
}

/* ---------------- Rankings ---------------- */
function rankCars(list) {
  return list.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    const ea = a.laps + (a.progress > 0.5 ? a.progress - 1 : a.progress);
    const eb = b.laps + (b.progress > 0.5 ? b.progress - 1 : b.progress);
    return eb - ea;
  });
}

/* ---------------- Particles (dust) ---------------- */
function spawnDust(car) {
  if (particles.length >= MAX_PARTICLES) return;
  const bx = car.x - Math.cos(car.heading) * 16;
  const by = car.y - Math.sin(car.heading) * 16;
  particles.push({
    x: bx + (Math.random() - 0.5) * 14,
    y: by + (Math.random() - 0.5) * 14,
    vx: (Math.random() - 0.5) * 40 - Math.cos(car.heading) * 30,
    vy: (Math.random() - 0.5) * 40 - Math.sin(car.heading) * 30,
    life: 0.5 + Math.random() * 0.4,
    max: 0.9,
    r: 4 + Math.random() * 5
  });
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const f = Math.exp(-3 * dt);
    p.vx *= f; p.vy *= f;
  }
}

/* ---------------- Simulation ---------------- */
function separateCars() {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 30;
      if (d > 0.001 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        a.speed *= 0.96; b.speed *= 0.96;
      }
    }
  }
}

function updateCamera(dt) {
  const lookahead = Math.min(player.speed * 0.32, 150);
  const tx = player.x + Math.cos(player.heading) * lookahead;
  const ty = player.y + Math.sin(player.heading) * lookahead;
  const k = 1 - Math.exp(-6 * dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  view.x = cam.x; view.y = cam.y;
}

function update(dt) {
  if (state === 'COUNTDOWN') {
    countdownT -= dt;
    if (countdownT > 0) {
      const shown = Math.ceil(countdownT);
      if (shown !== lastCount) {
        lastCount = shown;
        showCountdown(String(shown), false);
        Sound.beep(440, 0.15, 0.13);
      }
    } else if (!goPhase) {
      goPhase = true;
      goT = 0.85;
      showCountdown('GO!', true);
      Sound.beep(880, 0.35, 0.16);
    }
    if (goPhase) {
      goT -= dt;
      if (goT <= 0) {
        state = 'RACING';
        raceTime = 0;
        countdownEl.classList.add('hidden');
        cars.forEach((c) => { c.lapStart = 0; });
      }
    }
  } else if (state === 'RACING') {
    raceTime += dt;
    player.update(dt, playerInput());
    for (const c of aiCars) c.update(dt, aiControl(c));
    separateCars();

    if (player.offroad && player.speed > 70) spawnDust(player);
    for (const c of aiCars) if (c.offroad && c.speed > 90 && Math.random() < 0.4) spawnDust(c);
    updateParticles(dt);
    updateCamera(dt);
    standings = rankCars(cars);

    if (player.finished) endRace();
  }

  // engine sound
  if (state === 'RACING') {
    Sound.engine(clamp(player.speed / MAX_SPEED, 0, 1.1), true);
  } else if (state === 'COUNTDOWN') {
    Sound.engine(0.05 + 0.03 * Math.sin(frameNow * 0.012), true);
  } else {
    Sound.engine(0, false);
  }

  // HUD text at ~10Hz
  hudAcc += dt;
  if (hudAcc >= 0.1) { hudAcc = 0; updateHUD(false); }
}

/* ---------------- HUD ---------------- */
function updateHUD(force) {
  if (state === 'MENU') return;
  const pos = standings.indexOf(player) + 1;
  hudPos.textContent = String(pos);
  hudLap.textContent = String(Math.min(player.laps + 1, TOTAL_LAPS));
  hudSpeed.textContent = String(Math.round(player.speed * KMH));
  hudRaceTime.textContent = fmtTime(raceTime);
  hudLapTime.textContent = fmtTime(Math.max(0, raceTime - player.lapStart));
  hudBestLap.textContent = fmtTime(player.bestLap);

  let html = '';
  standings.forEach((c, i) => {
    const info = c.finished ? fmtTime(c.finishTime) : 'L' + Math.min(c.laps + 1, TOTAL_LAPS);
    html += '<li' + (c.isPlayer ? ' class="me"' : '') + '>' +
      '<span class="lb-pos">P' + (i + 1) + '</span>' +
      '<span class="lb-swatch" style="background:' + c.color + '"></span>' +
      '<span class="lb-name">' + c.name + '</span>' +
      '<span class="lb-info">' + info + '</span></li>';
  });
  leaderboardEl.innerHTML = html;
}

/* ---------------- Rendering ---------------- */
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function drawCar(c) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.heading);

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(1, 4, 27, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  if (c.hitTimer > 0) ctx.globalAlpha = 0.55;

  // wheels
  ctx.fillStyle = '#141414';
  ctx.fillRect(9, -14.5, 9, 5.5);   // front left
  ctx.fillRect(9, 9, 9, 5.5);       // front right
  ctx.fillRect(-20, -15.5, 11, 6.5); // rear left
  ctx.fillRect(-20, 9, 11, 6.5);    // rear right
  ctx.fillStyle = '#3a3a3a';
  ctx.fillRect(12, -13.5, 3, 3.5);
  ctx.fillRect(12, 10, 3, 3.5);
  ctx.fillRect(-17, -14.5, 3, 4.5);
  ctx.fillRect(-17, 10, 3, 4.5);

  // rear wing
  ctx.fillStyle = shade(c.color, -70);
  ctx.fillRect(-27, -13, 7, 26);
  ctx.fillStyle = c.accent;
  ctx.fillRect(-28, -15, 4, 4);
  ctx.fillRect(-28, 11, 4, 4);

  // body
  ctx.fillStyle = c.color;
  ctx.beginPath();
  ctx.moveTo(27, 0);
  ctx.quadraticCurveTo(18, -4.5, 10, -5.5);
  ctx.lineTo(-4, -8);
  ctx.lineTo(-18, -7);
  ctx.lineTo(-23, -4);
  ctx.lineTo(-23, 4);
  ctx.lineTo(-18, 7);
  ctx.lineTo(-4, 8);
  ctx.lineTo(10, 5.5);
  ctx.quadraticCurveTo(18, 4.5, 27, 0);
  ctx.closePath();
  ctx.fill();
  if (c.isPlayer) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // centre stripe
  ctx.fillStyle = c.accent;
  ctx.fillRect(-22, -2, 44, 4);

  // front wing
  ctx.fillStyle = shade(c.color, -70);
  ctx.fillRect(22, -15, 5, 30);
  ctx.fillStyle = c.accent;
  ctx.fillRect(22, -16.5, 5, 3.5);
  ctx.fillRect(22, 13, 5, 3.5);

  // cockpit + halo
  ctx.fillStyle = '#0c0d10';
  ctx.beginPath();
  ctx.ellipse(-1, 0, 6.5, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,34,0.95)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(-1, 0, 8.2, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  // helmet
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.arc(-1.5, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawStartLine() {
  const p = trackPts[0];
  const t = trackTan[0];
  const angle = Math.atan2(t.y, t.x);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  const cell = TRACK_WIDTH / 10;
  for (let r = 0; r < 2; r++) {
    for (let col = 0; col < 10; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#f5f5f5' : '#141414';
      ctx.fillRect((r - 1) * cell, (col - 5) * cell, cell, cell);
    }
  }
  // grid boxes
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2.5;
  for (let s = 0; s < 4; s++) {
    const idx = (TN - 16 - s * 9 + TN) % TN;
    const gp = trackPts[idx];
    const gt = trackTan[idx];
    ctx.save();
    ctx.translate(gp.x - p.x, gp.y - p.y);
    ctx.rotate(Math.atan2(gt.y, gt.x) - angle);
    ctx.strokeRect(-22, -14, 44, 28);
    ctx.restore();
  }
  ctx.restore();
}

function drawScenery(x0, y0, x1, y1) {
  // grandstands
  for (const s of scenery.stands) {
    if (s.x < x0 - 200 || s.x > x1 + 200 || s.y < y0 - 120 || s.y > y1 + 120) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-s.w / 2 + 5, -s.h / 2 + 6, s.w, s.h);
    ctx.fillStyle = '#1b1e26';
    ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
    const stripeColors = s.hue < 0.5 ? ['#e10600', '#f5f5f5'] : ['#2e86de', '#f5f5f5'];
    const n = Math.floor(s.w / 16);
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = stripeColors[i % 2];
      ctx.fillRect(-s.w / 2 + i * 16, -s.h / 2 + 5, 14, s.h - 10);
    }
    ctx.restore();
  }
  // trees
  for (const t of scenery.trees) {
    if (t.x < x0 || t.x > x1 || t.y < y0 || t.y > y1) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(t.x + 5, t.y + 6, t.r, t.r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.shade < 0.5 ? '#14591f' : '#1a6b26';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles() {
  for (const p of particles) {
    const a = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = 'rgba(150,128,84,' + (a * 0.4).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (1 + (1 - a) * 1.6), 0, Math.PI * 2);
    ctx.fill();
  }
}

function render() {
  const w = canvas.width / dpr;
  const h = canvas.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // grass backdrop
  ctx.fillStyle = '#1e7a2e';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(view.scale, view.scale);
  ctx.translate(-view.x, -view.y);

  const vw = w / view.scale, vh = h / view.scale;
  const x0 = view.x - vw / 2 - 60, y0 = view.y - vh / 2 - 60;
  const x1 = view.x + vw / 2 + 60, y1 = view.y + vh / 2 + 60;

  // grass texture
  ctx.fillStyle = grassPattern;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

  // track: kerbs -> white edge line -> asphalt
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.setLineDash([26, 26]);
  ctx.lineDashOffset = 0;
  ctx.strokeStyle = '#c40000';
  ctx.lineWidth = TRACK_WIDTH + 36;
  ctx.stroke(trackPath);
  ctx.lineDashOffset = 26;
  ctx.strokeStyle = '#f0f0f0';
  ctx.stroke(trackPath);
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;

  ctx.strokeStyle = '#f5f5f5';
  ctx.lineWidth = TRACK_WIDTH - 10;
  ctx.stroke(trackPath);

  ctx.strokeStyle = '#33353c';
  ctx.lineWidth = TRACK_WIDTH - 18;
  ctx.stroke(trackPath);

  drawStartLine();
  drawScenery(x0, y0, x1, y1);

  // cars: AI first, player on top
  for (const c of aiCars) drawCar(c);
  drawCar(player);

  drawParticles();
  ctx.restore();

  drawMinimap();
}

function drawMinimap() {
  mctx.clearRect(0, 0, MM_W, MM_H);
  mctx.drawImage(mmBase, 0, 0);
  for (const c of cars) {
    const m = mmToWorld(c.x, c.y);
    mctx.beginPath();
    mctx.arc(m.x, m.y, c.isPlayer ? 4.5 : 3.2, 0, Math.PI * 2);
    mctx.fillStyle = c.color;
    mctx.fill();
    if (c.isPlayer) {
      mctx.lineWidth = 1.6;
      mctx.strokeStyle = '#ffffff';
      mctx.stroke();
    }
  }
}

/* ---------------- Resize & main loop ---------------- */
let dpr = 1;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth, h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  view.scale = clamp(Math.min(w / 1250, h / 760), 0.7, 1.6);
}
window.addEventListener('resize', resize);
resize();

resetRace();

// Debug/test hook (harmless in browser; used by test/smoke.js)
try {
  window.__APEX = {
    get state() { return state; },
    get raceTime() { return raceTime; },
    get standings() { return standings; },
    player, aiCars, cars, trackPts, TN, TRACK_WIDTH,
    aiControl,
    setForceInput(v) { forceInput = v; },
    startRace, togglePause, backToMenu
  };
} catch (e) { /* ignore */ }

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  frameNow = now;
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.05) dt = 0.05;
  if (dt < 0) dt = 0;
  update(dt);
  render();
}
requestAnimationFrame(frame);

})();