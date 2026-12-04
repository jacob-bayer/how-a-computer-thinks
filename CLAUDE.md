# How a Computer Thinks

A 3D explainer page (Three.js, no build step): `index.html` is the markup, `style.css` the styles, `js/app.js` the whole machine. Thirteen steps go from a wooden digit wheel turned by a crank to Nvidia's Blackwell GPU.

This file holds what the code does not tell you. Read the code for the rest.

## What the owner is trying to do

The promise to the viewer is "you can watch a machine do it". Each idea in computing (a number, a carry, binary, adding, a decision, memory, a program) is shown as a wood-and-brass mechanism, and each step changes one thing from the step before. The look is inspired by Turing's Bombe in *The Imitation Game*.

That promise only holds if the machine is believable, so one rule sits above everything else:

**Nothing moves unless something visibly pushes it, and how it moves comes from what is pushing it.**

- A driven part takes its position from the geometry of the part driving it. It never has its own timer or tween.
- Parts that push each other touch. They do not float near each other or pass through each other.
- A falling part accelerates and lands hard. A sprung part snaps and settles with a short bounce. Plain ease-in-out is for hands only (a crank, a key press, a push rod).
- A glow is only a highlight on a part that is physically acting. It is never the explanation.

The original version broke this rule everywhere (the crank pin never touched its gear, the carry was a glowing pin, rigs sank through the bench), and that is what the owner meant by "it looks a bit unnatural". If a change makes something move without a cause, it is a regression even if it looks smooth.

## Standards

- Copy is plain and short, and leads with the point. No colon reveals, no "not X but Y", no stock lines, no em-dash asides.
- Captions are fact-checked. Do not change a claim without checking it: Pascal and Schickard; Zuse's Z1 (1938) and Z3 (1941); the Bombe (Turing with Welchman, 36 Enigma equivalents, 108 drums); the 26 × 33 mm reticle at 4× reduction; Blackwell's two reticle-limited dies, NV-HBI at 10 TB/s, 208B transistors.
- A caption or readout must never contradict what the machine shows. If you change a mechanism, reread its caption. (Steps 2 and 7 were reworded for this reason.)
- Most viewing is on a phone. Check at about 390 px wide. A part that needs a big screen to read does not count as explaining anything.
- `update(t)` is a pure function of scene time, so seeking is deterministic. "Time since the lever was released" has to be computed from the schedule, never stored.

## Looking at it

- `python3 -m http.server <port>` in the project folder. Port 8765 is often taken on the owner's machine.
- In the Claude desktop browser pane the canvas stays black after `window.__seek(i, t)`, because the pane throttles animation frames and the fade-in never runs. Define this once per page load and use it instead:

  ```js
  window.S=(i,t)=>{window.__seek(i,t);const c=document.getElementById('cv');c.style.transition='none';c.style.opacity='1';document.querySelectorAll('.fade').forEach(e=>e.classList.remove('fade'));document.getElementById('stage').scrollIntoView({block:'start'});return 'ok'};
  ```

- Still frames cannot tell you whether a motion feels right. Check several frames across each motion (before contact, mid-push, just after release), and say plainly that real-time feel is unverified unless a person watched it play.
- To check every step still runs: loop `__seek(i, t)` over all 13 steps at several times inside a try/catch, then read the console.
- `scripts/shoot.py` needs Python Playwright, which is not installed on the owner's machine.

## Conventions that are easy to get backwards

All shafts run along x. Getting a sign wrong here gives a machine that looks fine in a still and runs backwards.

- **Wheel direction.** Positive `rotation.x` moves the top of a wheel toward the viewer (+z), so digits roll down the front like an odometer. `setWheel(w, v)` sets `rotation.x = TAU * (v + .5) / N`.
- **Two angle conventions are in use.**
  - Pins on a wheel face use an angle from the top toward +z: `y = r cos a`, `z = r sin a`.
  - `slotWheel` shapes are extruded and then turned with `rotateY(PI/2)`, so a shape angle `q` lands at `y = sin q`, `z = -cos q`. Straight down is `-PI/2`. That is why its `phase` defaults to `-PI/2`.
- **A driver under a wheel turns the opposite way**, as meshed parts do. A pin disc's angle is `-TAU * (c - u0)`, where `c` is crank turns and `u0` is the phase at which the pin sits on the line between the two shafts.
- **Step 7's drum sits under the pin shaft**, so the crank pin meets the cross at the bottom of its circle: `PI - TAU * (c - .125)`.
- **Row order.** Index 0 is the ones wheel and sits at the largest x. Higher places are to the left.

## Why the mechanisms are the way they are

These were worked out from the geometry. Each one replaced a simpler idea that does not work, so do not "simplify" back.

- **The crank drive is a Geneva drive** (`pinDrive`). One pin enters a radial slot, and the wheel angle is `atan2(k sin th, 1 - k cos th)`. With `k = sin(PI/N)` the pin enters along the slot, so the wheel starts and stops at zero speed with no easing added.
- **A true Geneva stroke takes `1/2 - 1/N` of a crank turn.** For an 8-slot wheel that is 0.375, so four wheels cannot be struck one after another inside one turn. Steps 4 and 7 therefore use a larger `k` (0.473), which gives a 63° kick. Do not change `k` without recomputing how the strokes fit in the turn.
- **Strokes must not overlap.** A wheel cannot take a carry from its neighbour and a stroke from its own pin at the same moment. That is why the pins are staggered around the shaft and why `planAdd` works wheel by wheel from the right.
- **Step 7's turn is budgeted.** The drum's Maltese cross uses phase 0 to 0.25 (that is fixed by 4-slot geometry). Followers lift at the end of that. The four wheel strokes fill 0.30 to 1.0. The fetch, decode, execute and write labels follow those phases.
- **The carry is a sprung lever, not an odometer star.** An odometer pinion stays meshed with the upper wheel and blocks it from being stepped on its own, which an adder needs. The lever pushes one way only: a pin on the lower wheel swings it, its blade pushes a pin on the upper wheel, the pin slips off the blade tip and a spring throws it back.
- **Binary wheels carry 0 and 1 four times around (8 positions).** With 4 positions the step is 90° and the carry lever would need to be as big as the wheel.
- **`lag` is deliberate slack** between a pin and the blade. Without it a run of carries (0111 to 1000) moves as one rigid piece. With it the carries ripple, which the caption relies on. The upper wheel still finishes its full step, standing in for a detent pulling it home.
- **Lever bounce uses real time, not crank phase.** `trapInv` gives the moment a phase was reached. If you use phase, the lever freezes mid-bounce whenever the crank stops.
- **CLEAR lifts the carry levers.** Knocking a 1 forward to 0 would otherwise trigger a carry. The clear follower raises the lever bar, and a fifth pin strikes a rocker whose comb pushes the armed pins.
- **Pin positions encode state.** A wheel showing a wrap-ready digit rests with its pin just behind the blade ("armed"). After the carry the pin rests just past it. The pin offsets in `wheelRow` (`dl`, `lag`) keep pin, blade and pin from overlapping.
- **The gap between binary wheels is a stack of planes** and there is no spare room. From the left wheel's face outward: receiving pins (0 to 0.09), slotted wheel (0.11 to 0.16), pin disc (0.19 to 0.24 engaged, 0.07 further right when disengaged), the next wheel's carry pins (0.31 to 0.40). The carry blade spans the whole gap at the top, where none of the lower parts reach. Changing wheel width or spacing (`XS4`, `w`) breaks this.
- **Step 7 reuses the step 4 row at 0.8 scale** (`row.G.scale`). Inside that group, positions are in unscaled units. Followers, drum and crank are in world units.

## Known compromises

- Real-time feel has not been watched by a person. Speeds and bounce constants (`settle`, `snapOver`, drop times) were chosen from still frames.
- Step 4: a key's wedge shifts its pin disc by 0.07, which is too small to see on a phone. The key travel and the wheel stepping carry the idea.
- Step 7: the clear comb is behind the wheels and mostly hidden. What shows is the lever bar lifting and the wheels flipping.
- Step 5: in the 00, 01, 10, 11 order the pin never has to be lifted, so there is no ramp to cam it up. Another input order would need one.
- Step 6 on desktop: the readout box covers the set knob at rest.
- The reading bars on the binary wheels leave two rows of digits visible.

## Open ideas

- Step 8: show the GPU idea mechanically, with one program drum driving many rows of step 7 wheels fed different numbers. Keep the Bombe as history.
- A solid window plate instead of the two reading bars, so only one digit shows.
- A visible detent (a sprung roller dropping into the slotted wheel) so each step ends with a click.
- Drag to orbit the camera, without stealing page scroll on touch.

## How to approach a change here

Advice for any agent, written after doing the rework.

1. **Name the cause first.** Before animating a part, say what touches it and when. If you cannot, the mechanism is missing a piece, and a nicer easing curve will not fix it.
2. **Derive, then code.** Write the driven angle as a function of the driver's angle from the geometry. Check the two ends (start of contact, end of contact) by hand before running it.
3. **Check for collisions in the rest states, not only mid-motion.** The odometer carry looked right while moving and was only ruled out by asking where each pin sits when the wheels are at rest.
4. **Budget shared time and space.** When several things share one crank turn or one gap, add up the phases or widths before building.
5. **Keep one mechanism per idea and reuse it.** Step 4 is step 3 plus keys. Step 7 is step 4 plus a drum. A new part in a later step should be the thing that step is about.
6. **Report what you could not verify.**
