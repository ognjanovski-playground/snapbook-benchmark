/* probe: compare player (AI-controlled) vs AI lap speeds */
'use strict';
const fs = require('fs');
const path = require('path');
function makeCtx() {
  return new Proxy({}, { get(t, p) { if (!(p in t)) t[p] = () => ({}); return t[p]; }, set(t, p, v) { t[p] = v; return true; } });
}
const winL = {};
function makeEl(id) {
  const el = { id, style: {}, textContent: '', innerHTML: '', width: 300, height: 200, offsetWidth: 1,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, getContext() { return makeCtx(); }, appendChild() {} };
  return el;
}
const els = {};
global.document = { hidden: false, getElementById(id) { return els[id] ||= makeEl(id); }, createElement: () => makeEl('c'), addEventListener() {} };
global.window = { innerWidth: 1440, innerHeight: 900, devicePixelRatio: 1, addEventListener(t, f) { winL[t] = f; } };
global.Path2D = class { moveTo() {} lineTo() {} closePath() {} };
let rafCb = null;
global.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
global.setTimeout = () => 0;

eval(fs.readFileSync(path.join(__dirname, '..', 'game.js'), 'utf8'));
const A = global.window.__APEX;

let now = 0;
function step(ms) { now += ms; const cb = rafCb; rafCb = null; if (cb) cb(now); }
winL.keydown({ code: 'Enter', preventDefault() {} });
for (let i = 0; i < 260; i++) step(16.7); // countdown

const laps = { player: [], novak: [], storm: [], tanaka: [] };
let lastLaps = { player: 0, novak: 0, storm: 0, tanaka: 0 };
let frames = 0;
const speeds = { player: 0, novak: 0, storm: 0, tanaka: 0 };
const counts = { player: 0, novak: 0, storm: 0, tanaka: 0 };
while (frames < 6000 && A.state === 'RACING') {
  A.setForceInput(A.aiControl(A.player));
  step(16.7);
  frames++;
  const P = A.player, N = A.aiCars[0], S = A.aiCars[1], T = A.aiCars[2];
  speeds.player += P.speed; counts.player++;
  speeds.novak += N.speed; counts.novak++;
  speeds.storm += S.speed; counts.storm++;
  speeds.tanaka += T.speed; counts.tanaka++;
}
console.log('avg speed px/s:',
  'player', (speeds.player / counts.player).toFixed(0),
  '| novak', (speeds.novak / counts.novak).toFixed(0),
  '| storm', (speeds.storm / counts.storm).toFixed(0),
  '| tanaka', (speeds.tanaka / counts.tanaka).toFixed(0));
console.log('laps:', A.player.laps, A.aiCars.map(c => c.laps).join(','));
console.log('offroad frames player: sample speed max', Math.max(...[0]) );
console.log('final state', A.state, 'raceTime', A.raceTime.toFixed(1));
console.log('finish times:', A.cars.map(c => c.name + '=' + (c.finishTime ? c.finishTime.toFixed(1) : '-')).join(' '));
// extra probe: offroad time + on-track avg speed
const carsAll = A.cars;
const off = carsAll.map(() => 0);
const tot = carsAll.map(() => 0);
const onspd = carsAll.map(() => 0);
let fr = 0;
while (fr < 4000 && A.state === 'RACING') {
  A.setForceInput(A.aiControl(A.player));
  step(16.7);
  fr++;
  carsAll.forEach((c, i) => { tot[i]++; if (c.offroad) off[i]++; else onspd[i] += c.speed; });
}
console.log('offroad %:', carsAll.map((c, i) => c.name + ' ' + (100 * off[i] / tot[i]).toFixed(1) + '%').join(' | '));
console.log('on-track avg:', carsAll.map((c, i) => c.name + ' ' + (onspd[i] / Math.max(1, tot[i] - off[i])).toFixed(0)).join(' | '));
