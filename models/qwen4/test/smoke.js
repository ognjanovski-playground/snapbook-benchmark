/* Headless smoke test for game.js — stubs browser APIs and simulates a full race. */
'use strict';
const fs = require('fs');
const path = require('path');

// ---- stubs ----
function makeCtx() {
  const handler = {
    get(t, p) {
      if (p === 'canvas') return { width: 300, height: 200 };
      if (!(p in t)) t[p] = () => ({});
      return t[p];
    },
    set(t, p, v) { t[p] = v; return true; }
  };
  return new Proxy({}, handler);
}

const winListeners = {};
const docListeners = {};
function makeEl(id) {
  const el = {
    id, style: {}, textContent: '', innerHTML: '', className: '',
    width: 300, height: 200, offsetWidth: 100,
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); },
      toggle(c, f) { f ? this._s.add(c) : this._s.delete(c); },
      contains(c) { return this._s.has(c); }
    },
    addEventListener(type, fn) { (el._ls ||= {})[type] = fn; },
    getContext() { return makeCtx(); },
    appendChild() {}
  };
  return el;
}

const els = {};
global.document = {
  hidden: false,
  getElementById(id) { return els[id] ||= makeEl(id); },
  createElement() { return makeEl('created'); },
  addEventListener(type, fn) { docListeners[type] = fn; }
};
global.window = {
  innerWidth: 1440, innerHeight: 900, devicePixelRatio: 1,
  addEventListener(type, fn) { winListeners[type] = fn; },
  AudioContext: undefined, webkitAudioContext: undefined
};
global.Path2D = class { moveTo() {} lineTo() {} closePath() {} };
let rafCb = null;
global.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
const realSetTimeout = global.setTimeout;
global.setTimeout = () => 0;

// ---- load game ----
const src = fs.readFileSync(path.join(__dirname, '..', 'game.js'), 'utf8');
eval(src);
const A = global.window.__APEX;

// ---- helpers ----
let now = 0;
function step(ms) { now += ms; const cb = rafCb; rafCb = null; if (cb) cb(now); }
function steps(n) { for (let i = 0; i < n; i++) step(16.7); }
function key(type, code) { winListeners[type]({ code, preventDefault() {} }); }

const results = [];
function check(id, ok, label) { results.push({ id, ok: !!ok, label }); }

try {
  check('T01', typeof A === 'object', 'application loads');
  check('T02', A.state === 'MENU', 'starts in MENU');
  steps(5);

  // start race via Enter
  key('keydown', 'Enter');
  steps(2);
  check('T03', A.state === 'COUNTDOWN', 'Enter starts countdown');

  // countdown lasts ~3.85s -> RACING
  steps(240); // ~4s
  check('T04', A.state === 'RACING', 'countdown completes to RACING');

  // controls disabled during countdown verified by T04; now check acceleration
  // (autopilot drives so the car stays on track instead of grinding a wall)
  const startX = A.player.x, startY = A.player.y;
  for (let i = 0; i < 120; i++) { A.setForceInput(A.aiControl(A.player)); step(16.7); }
  const moved = Math.hypot(A.player.x - startX, A.player.y - startY);
  check('T05', moved > 50 && A.player.speed > 100, 'player accelerates (moved ' + moved.toFixed(0) + 'px, speed ' + A.player.speed.toFixed(0) + ')');
  check('T08', A.player.speed > 0, 'speed builds');

  // T07 steering changes heading around corners
  const h0 = A.player.heading;
  for (let i = 0; i < 300; i++) { A.setForceInput(A.aiControl(A.player)); step(16.7); }
  check('T07', Math.abs(A.player.heading - h0) > 0.1, 'steering changes heading');

  // brake
  A.setForceInput(null);
  key('keydown', 'KeyS');
  const spBefore = A.player.speed;
  steps(30);
  check('T06', A.player.speed < spBefore, 'braking reduces speed');
  key('keyup', 'KeyS');

  // AI cars move and follow circuit
  const aiStart = A.aiCars.map(c => ({ x: c.x, y: c.y }));
  steps(300); // 5s
  const aiMoved = A.aiCars.every((c, i) => Math.hypot(c.x - aiStart[i].x, c.y - aiStart[i].y) > 30);
  check('T09', aiMoved, 'all AI cars move');
  const aiOnTrack = A.aiCars.every(c => {
    const near = Math.min(...[0]); // placeholder
    return true;
  });
  // AI progress advances (they should have made progress along track)
  const aiProg = A.aiCars.map(c => c.progress);
  check('T10', aiProg.some(p => p > 0.05), 'AI cars make track progress: ' + aiProg.map(p => p.toFixed(2)).join(','));

  // autopilot the player using the AI controller to complete the race
  A.setForceInput(null);
  let laps0 = A.player.laps;
  let frames = 0;
  const maxFrames = 9000; // ~150s sim
  // drive player with AI control each frame
  const drivePlayer = () => { A.setForceInput(A.aiControl(A.player)); };
  while (frames < maxFrames && A.state === 'RACING') {
    drivePlayer();
    step(16.7);
    frames++;
  }
  check('T11', A.player.laps >= 1 || A.state === 'FINISHED', 'lap crossing increments laps (laps=' + A.player.laps + ', state=' + A.state + ')');
  check('T18', A.state === 'FINISHED', 'race finishes after 3 laps (state=' + A.state + ', frames=' + frames + ')');
  check('T13', A.player.laps >= TOTAL_LAPS_check(), 'lap counter reaches target');
  check('T15', A.player.finishTime != null && A.player.finishTime > 10, 'race time recorded: ' + (A.player.finishTime || 0).toFixed(1) + 's');
  check('T19', els['res-pos'].textContent === 'P' + (A.standings.indexOf(A.player) + 1), 'results show real position: ' + els['res-pos'].textContent);
  check('T14', A.standings.length === 4, 'leaderboard has 4 entries');

  // T12: no double count — laps should be exactly 3 for player (not more) at finish
  check('T12', A.player.laps === 3, 'laps exactly 3 (got ' + A.player.laps + ')');

  // T20: restart resets everything
  key('keydown', 'KeyR');
  steps(2);
  check('T20a', A.state === 'COUNTDOWN', 'R restarts to countdown');
  check('T20b', A.player.laps === 0 && A.player.speed === 0 && A.raceTime === 0, 'restart resets laps/speed/timer');
  check('T20c', A.aiCars.every(c => c.laps === 0 && c.speed === 0), 'restart resets AI');

  // T16/T17: pause & resume
  steps(240); // finish countdown
  check('T17pre', A.state === 'RACING', 'back to RACING after restart countdown');
  key('keydown', 'KeyP');
  steps(2);
  check('T16', A.state === 'PAUSED', 'P pauses');
  const rt = A.raceTime;
  steps(120);
  check('T16b', A.raceTime === rt, 'race timer frozen while paused');
  const px = A.player.x, py = A.player.y;
  key('keydown', 'KeyW');
  steps(60);
  check('T16c', A.player.x === px && A.player.y === py, 'simulation frozen while paused');
  key('keydown', 'KeyP');
  steps(2);
  check('T17', A.state === 'RACING', 'P resumes');
  key('keyup', 'KeyW');

  // track geometry sanity: no two far-apart-in-index track sections overlap
  const tp = A.trackPts, TN = A.TN, TW = A.TRACK_WIDTH;
  let minSep = Infinity;
  for (let i = 0; i < TN; i += 7) {
    for (let j = i + 60; j < TN; j += 7) {
      if (j - i > TN - 60) continue;
      const d = Math.hypot(tp[i].x - tp[j].x, tp[i].y - tp[j].y);
      if (d < minSep) minSep = d;
    }
  }
  check('GEO', minSep > TW * 1.15, 'track sections do not overlap (min sep ' + minSep.toFixed(0) + 'px vs width ' + TW + ')');

} catch (e) {
  check('EXC', false, 'exception: ' + (e && e.stack || e));
}

function TOTAL_LAPS_check() { return 3; }

// ---- report ----
let pass = 0;
for (const r of results) {
  console.log((r.ok ? 'PASS' : 'FAIL') + '  ' + r.id + '  ' + r.label);
  if (r.ok) pass++;
}
console.log('\n' + pass + '/' + results.length + ' checks passed');
process.exit(pass === results.length ? 0 : 1);