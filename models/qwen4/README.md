# APEX RUSH MINI

A compact, top-down, arcade Formula-style racing game for the browser.
Built with **plain HTML5 / CSS3 / vanilla JavaScript / Canvas 2D only** — no frameworks,
no external libraries, no image or audio assets, no network dependencies.
Everything (track, cars, grass, kerbs, HUD, sound) is generated procedurally at runtime.

## Launch

Open `index.html` in any modern desktop browser (double-click works — no server needed),
or serve the folder locally:

```bash
# any of these work
python3 -m http.server 8000     # then visit http://localhost:8000
npx serve .
```

## Goal

Beat three AI rivals over **3 laps** of a closed-loop circuit with six-plus corners,
two straights and a tight hairpin complex.

## Controls

| Action | Key |
|---|---|
| Accelerate | `W` / `↑` |
| Brake | `S` / `↓` |
| Steer left / right | `A` `D` / `←` `→` |
| Pause / resume | `P` / `Esc` |
| Restart race | `R` |
| Mute / unmute sound | `M` |
| Start race from menu | `Enter` / `Space` or the button |

## Features

- **Arcade car physics**: acceleration, braking, drag, inertia, speed-dependent steering,
  reduced grip and top speed off the asphalt, soft-wall collision response and car-to-car bumping.
- **Three AI opponents** with different top speeds, racing-line offsets and look-ahead distances;
  they brake for corners using pre-computed track curvature, complete laps and appear on the
  leaderboard and minimap.
- **Full race management**: main menu → staggered starting grid → 3-2-1-GO countdown
  (input locked until GO) → 3-lap race → results screen → instant restart.
- **Race management details**: lap detection gated by a mid-track checkpoint so a finish-line
  crossing can never double-count; per-lap and total race timing; live position ranking;
  pause freezes simulation *and* timers; restart resets every piece of state.
- **Procedural visuals**: Catmull-Rom circuit with red/white kerbs, white edge lines,
  checkered start line, grid boxes, mown-grass texture, trees, striped grandstands,
  Formula-style cars (front/rear wings, wheels, cockpit, halo, team colours),
  car shadows, dust particles when off-road, smooth follow camera with speed look-ahead.
- **HUD**: speed in km/h, position, lap counter, lap/race/best-lap timers,
  live leaderboard and a minimap with all four cars.
- **Procedural audio** (Web Audio API): engine tone pitched by speed, countdown beeps. `M` mutes.
- **Performance**: single `requestAnimationFrame` loop, delta-time movement, pre-built
  `Path2D` track, pre-rendered grass pattern / minimap / scenery layout (seeded RNG),
  no per-frame object churn in hot paths, resize-aware canvas with device-pixel-ratio support.

## Project layout

```
index.html      page shell, HUD and screen markup
style.css       motorsport-styled menu / HUD / results UI
game.js         the whole game (track, physics, AI, rendering, audio)
test/smoke.js   headless logic test: simulates a full race in Node (26 checks)
test/*.html     browser harnesses used for automated visual verification
```

Run the headless logic test with:

```bash
node test/smoke.js
```

It verifies menu → countdown → racing → laps → finish → results → restart → pause/resume
and track-geometry sanity without a browser.

## Known limitations / honest notes

- Driving model is deliberately arcade (speed scalar + heading), not a tyre simulation;
  there is no reverse gear and no drifting mechanic.
- AI uses fixed waypoints only — no overtaking logic, no defensive driving, no rubber-banding
  beyond per-car top speeds.
- Car-to-car collision is a simple circle separation push, not a physical impulse model.
- Audio requires a user gesture (browser autoplay policy): sound starts after the first
  click/keypress, as designed.
- The track is one fixed circuit; no track editor or multiple layouts.
- Verified headlessly (logic + canvas pixel sampling + headless Chrome screenshots).
  Feel/tuning was validated by simulation, not by long human play sessions.