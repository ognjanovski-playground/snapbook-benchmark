# Apex Rush Mini

A compact top-down Formula-style arcade racer. You race three AI opponents over 3 laps of a twisty circuit. Everything is built with HTML5, CSS3, vanilla JavaScript and Canvas 2D: no libraries, no image or audio files, no network access.

## How to launch

- **Easiest:** double-click `index.html` to open it in a modern desktop browser (Chrome, Edge, Firefox or Safari).
- **Or use a local server:** run `python3 -m http.server 8000` in this folder, then open http://localhost:8000.

## Controls

| Action | Keys |
|---|---|
| Accelerate | W / ↑ |
| Brake / reverse | S / ↓ |
| Steer | A / D or ← / → |
| Pause / resume | P / Esc |
| Restart race | R |
| Engine sound on/off | M |
| Start from menu | Enter or the PLAY button |

## Features

- **Race flow:** main menu with a livery picker, then the starting grid (you start P4), a 3-2-1-GO countdown with start lights, a 3-lap race and the results screen. Restart and return to the menu work from the pause and results screens.
- **Circuit:** a closed Catmull-Rom spline resampled every 8 px. It has two long straights, a hairpin, an S-section and many other corners. It's drawn with grass and mowing stripes, a tyre-wall boundary, run-off areas, gravel traps on the outside of corners, textured asphalt and red/white kerbs placed automatically where the track curves. It also has white edge lines, grid boxes, a checkered start/finish line, a grandstand, a pit building, trees and tyre stacks.
- **Physics:** arcade-style driving with a fixed 120 Hz timestep. Each car has forward and sideways velocity. Sideways grip decays exponentially, so the car slides a little at high speed. Steering depends on speed. Braking can turn into reverse. Coasting and aero drag slow the car. Off the track, top speed and grip drop. The barriers deflect cars, and cars push each other apart with an impulse when they collide.
- **AI:** each AI car uses the same physics and gives the same kind of inputs as the player. It follows waypoints with a look-ahead and brakes according to a pre-computed speed profile (corner speed limit plus a braking pass backwards along the track). The three drivers have different skill levels and top speeds. Each prefers its own lane and moves over to avoid a car directly ahead.
- **Race management:** lap progress is tracked as a continuous distance along the track. A lap counts only when the car reaches a new lap index it hasn't reached before. Driving back and forth over the line never adds an extra lap, and the barriers block shortcuts. Positions come from finishing order first, then progress. All timers advance only inside the simulation step, so pausing really freezes them. The game also pauses itself if the window loses focus or the tab is hidden.
- **HUD:** shows speed in km/h with a bar, position, lap, current lap time, best lap, race time and a live leaderboard. The minimap shows the player as a large ringed marker. An OFF TRACK warning appears when you leave the asphalt.
- **Results:** final position, total time, best lap and the leaderboard, all from times actually recorded during the race. AI cars still on track when you finish are listed as "Running · Lap x/3". If one of them finishes while the results are open, the table updates with its real time.
- **Extras:** tyre marks that stay painted on the track, dust when you're off the track, car shadows, camera shake on hits, a camera that follows smoothly and looks ahead, a procedural engine sound and start beeps using the Web Audio API, and a choice of 4 player liveries.
- **Performance:** uses `requestAnimationFrame`. The static world is drawn once to an offscreen canvas, and each frame copies only the visible area. Particles come from a fixed reused pool. DOM writes for the HUD are throttled. The screen adapts to the device pixel ratio and window resizing, and world coordinates don't depend on screen size.

## Files

- `index.html`: page structure and UI overlays
- `style.css`: styles for the HUD, menus and results
- `game.js`: the whole game
- `README.md`: this file

## Known limitations

- There are no touch controls. Keyboard only.
- The AI is simple. It moves over when a car is directly ahead but doesn't plan overtakes or defend its position.
- A lap takes about 21–25 s, so a full race lasts roughly 1:05–1:20.
- Car-to-car collisions treat each car as a circle, not as its real shape.
- Lap progress moves in 8 px steps along the track. That's fine for counting laps and positions but not exact to the millisecond. Lap times use the 120 Hz simulation clock.
- AI difficulty was tuned against an automated driver, not a large group of human players, so it may feel easy or hard depending on your skill.
- `window.__apex` is a small debug and test hook (autopilot and fast-forward) left in on purpose.
