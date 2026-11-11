# How a Computer Thinks

A single-page 3D explainer, built with Three.js. In 13 small steps it goes from a wooden digit wheel turned by a crank to Nvidia's Blackwell GPU. Each step changes one thing from the step before. The visual style is a wood-and-brass machine you can watch turn, inspired by Turing's Bombe in *The Imitation Game*.

## Files

- `index.html`: the whole app (HTML, CSS, JS module). Three.js 0.160.0 loads from jsDelivr through an import map. Fonts come from Google Fonts (Archivo, IBM Plex Mono, Source Serif 4).
- `legacy-2d/index.html`: the earlier flat 2D canvas version, with 14 steps and a schematic style. It's kept for reference only.
- `scripts/make-test.sh`: writes `test.html`, a copy that loads three from `node_modules` and skips Google Fonts, so it can render offline.
- `scripts/shoot.py`: Playwright screenshots of chosen steps and times. Run it as `python3 scripts/shoot.py '{"0":[1.5,6],"6":[3]}' [viewportWidth]`. The keys are 0-based step indexes. It writes to `shots/`.
- `scripts/sheet.py`: builds a contact sheet. Run it as `python3 scripts/sheet.py out.png shots/*.png`.

## Run

```
npm install            # only needed for test.html / screenshots
npm run serve          # http://localhost:8765/index.html (pick another port if 8765 is taken)
npm run test-page      # then open /test.html offline
```

For headless WebGL, launch Chromium with `--use-angle=swiftshader --enable-unsafe-swiftshader`. The render loop keeps the main thread busy, so Playwright's `wait_for_function` can time out. Poll with `page.evaluate` instead (shoot.py already does).

## Architecture (inside index.html)

- `SCENES` is an array of `{ title, text, dur, cam: [[pos],[target]], free?, build(g), update(t) }`.
  - `build` runs lazily the first time a step is shown, and adds meshes to its own `THREE.Group`.
  - `update(t)` is a **pure function of scene time**. It sets every rotation and position from `t`, so seeking (`window.__seek(i, t)`) is deterministic. Keep it that way.
  - Time is clamped to `dur`, so a step holds its last frame while the caption is read. Steps marked `free: true` (8, 10, 13) receive raw time because they keep moving.
- The player shows each step for `LEN[i] = max(dur, words × 0.3 + 2)` seconds, then advances.
- Overlay:
  - `lab(scene, text, [x,y,z], {when, hot, text, obj})` adds HTML labels projected from 3D.
  - `readout(html)` fills the info box. It sits top-left on desktop and below the canvas on phones.
  - `big()` is the closing headline.
- Helpers:
  - Shapes: `box`, `rodX/Y/Z`, `board`, `post`, `axle`, `crank`, `gear`.
  - Wheels: `wheel(labels, r, w)` and `setWheel(w, v)`. The digit texture is drawn rotated, so digits read upright at the front and roll downward like an odometer.
  - Linkages (the rule: a driven part takes its angle from the part that pushes it, never from its own tween):
    - `pinDrive(N, k)` is one pin on the crank shaft entering a slot in an N-slot wheel. `step(u, u0)` gives the wheel's progress through one step at crank phase `u`. The default `k` is a true Geneva drive (gentle start and stop). A larger `k` is a shorter kick, used where four pins must strike in turn within one crank turn (steps 4 and 7).
    - `drive(parent, wheel, {d, k})` fits the slotted wheel and hangs a `pinDisc` under it. `crankShaft()` adds the shaft and crank.
    - `wheelRow()` builds wheels on one shaft with a carry lever in each gap. A pin on a wheel swings the lever as the wheel wraps, the lever's blade pushes a pin on the next wheel, and a spring throws the lever back (`settle`). `row.set(base, strokes)` positions everything. `lag` is the slack that makes a run of carries ripple.
    - `counting()` drives a row from a crank (steps 2, 3). `planAdd()` works out which wheels are struck and which carries follow (steps 4, 7).
    - `cranking()` / `trap()` / `trapInv()` model a hand on the crank: speed up, hold a pace, slow to a stop.
  - `glowing()` / `glow()` set emissive highlights for active parts.
- Materials are in `MAT`: wood, woodDark, brass, steel, iron, copper, silicon.

## Steps

1. Digit wheel and crank
2. Carry to a tens wheel
3. Binary wheels counting to 15
4. Keys add 5 + 3 with a ripple carry (each key wedges a pin disc into line with its wheel)
5. AND with slotted bars and a pin, then OR with bumps and a paddle (Zuse Z1)
6. Spring-catch lever as a 1-bit latch
7. Program drum with pegs and followers running CLEAR / ADD 5 / ADD 3 / ADD 6. One crank turn per instruction: the crank arm's pin turns the drum a quarter turn through a Maltese cross, lifted followers wedge pin discs into line, and the pins strike the wheels in turn
8. The Bombe's 108 drums, as the GPU idea
9. A 4×4 grid of units doing a matrix multiply
10. Relay, then shrink to a silicon die
11. Lithography step-and-repeat on a 300 mm wafer, with 26×33 mm fields drawn to scale
12. Yield of small dies vs reticle-size dies under the same defects
13. Blackwell: two dies, NV-HBI at 10 TB/s, 208B transistors, closing on the switch × 208 billion

## Standards the owner cares about

- Lead with the point. The copy should be plain and short, with no AI-sounding phrasing: no colon reveals, no "not X but Y", no stock lines, no em-dash asides.
- Captions must be accurate. Every claim has been checked: Pascal and Schickard, Zuse's Z1 (1938) and Z3 (1941), the Bombe (Turing with Welchman, 36 Enigma equivalents, 108 drums), the 26×33 mm reticle at 4× reduction, Blackwell's two reticle-limited dies, NV-HBI at 10 TB/s and 208B transistors.
- Mechanisms should be physically plausible, and readouts must never contradict what the machine shows. Nothing moves unless something visibly pushes it: parts that push each other touch, falling parts accelerate, sprung parts snap and settle. Plain ease-in-out is for hands only.
- It must work on a phone (most viewing happens there). Check at a 390 px width.

## Open ideas, not done yet

- Step 8: show the GPU idea mechanically, with one program drum driving many rows of step-7 wheels fed different numbers. Keep the Bombe as historical context.
- Steps 1–2: a solid window plate instead of two thin bars, so only one digit is visible.
- Labels for moving parts ("crank", "wafer") should track the part.
- Optional: drag to orbit the camera, without stealing page scroll on touch.
