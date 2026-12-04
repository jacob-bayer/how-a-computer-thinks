# How a Computer Thinks, in Wood and Brass

A 3D explainer that builds a computer out of wood-and-brass mechanisms you can watch working. In thirteen short steps it goes from a wooden counting wheel turned by a crank, through carrying, binary, adding, logic, memory and running a program, to how chips are printed and why Nvidia's Blackwell GPU is two dies acting as one.

**Live demo:** https://jacob-bayer.github.io/how-a-computer-thinks/

![Step 7, "Running a program": a pegged drum steps through CLEAR, ADD 5, ADD 3, ADD 6 and drives a row of binary wheels](docs/screenshot.png)

## The steps

1. A number is a position
2. Carrying the one
3. Two digits instead of ten
4. Adding
5. Making a decision
6. Remembering
7. Running a program
8. Many machines at once
9. Why AI runs on GPUs
10. From levers to transistors
11. Printing chips with light
12. Why bigger is riskier
13. Blackwell

## How it works

- **One rule:** nothing moves unless something visibly pushes it. Each driven part takes its position from the geometry of the part driving it: a Geneva drive turns the digit wheels, a sprung lever carries the one, and a Maltese cross steps the program drum. Falling parts accelerate and bounce. Nothing runs on its own timer.
- **Scenes:** `js/app.js` builds each step as a three.js scene, `SCENES[0..12]`, with an `update(t)` that is a pure function of scene time. Seeking is therefore deterministic. `window.__seek(step, seconds)` jumps to any moment, which the screenshot scripts use.
- **Rendering:** [three.js](https://threejs.org/) 0.160.0, loaded from a fixed-version CDN URL through an import map. Wood, paper and dial textures are drawn on canvases at load time, so there are no image assets.
- **Controls:** play/pause, previous/next, the step track, a tap on the machine to pause, and arrow keys and space on a keyboard. The layout is built for phones first.

## Files

| Path | What it holds |
|---|---|
| `index.html` | Page markup and the three.js import map |
| `style.css` | Styles |
| `js/app.js` | Materials, geometry helpers, linkage maths, the 13 scenes and the player |
| `scripts/` | Dev helpers: `make-test.sh` writes an offline `test.html`, `shoot.py` captures frames with Playwright and `sheet.py` tiles them into a contact sheet |
| `CLAUDE.md` | Design notes: the cause-and-effect rule, fact-checked captions, known compromises |

## Run it locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000/. It has to be served over HTTP, because browsers don't load ES modules from `file://`.

## Credits

Built with [Claude](https://claude.ai) (Anthropic). The look is inspired by Turing's Bombe as shown in *The Imitation Game*.

## License

MIT, see [LICENSE](LICENSE).
