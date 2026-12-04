/* How a Computer Thinks: thirteen wood-and-brass mechanisms drawn with three.js.
   Layout: helpers and materials, linkage maths, then SCENES[0..12] (one per step), then the player.
   update(t) for each scene is a pure function of scene time, so __seek(i, t) is deterministic. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const TAU = Math.PI * 2, PI = Math.PI;
const MONO = '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
const lerp = (a, b, f) => a + (b - a) * f;
const bitsOf = (v, n = 4) => v.toString(2).padStart(n, '0');
const bitAt = (v, i) => (v >> i) & 1;
function rng(seed){ return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const $ = id => document.getElementById(id);

/* ---------- renderer ---------- */
const cv = $('cv');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); }
catch (e) { $('err').style.display = 'flex'; throw e; }
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const world = new THREE.Scene();
const BG = new THREE.Color('#16130f');
world.background = BG;
world.fog = new THREE.Fog(BG, 11, 24);
const pmrem = new THREE.PMREMGenerator(renderer);
world.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
const camera = new THREE.PerspectiveCamera(36, 1.25, .1, 80);
const key = new THREE.DirectionalLight(0xffe4bd, 2.4);
key.position.set(4, 8, 5); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
key.shadow.bias = -.0004; key.shadow.normalBias = .02;
world.add(key);
world.add(new THREE.HemisphereLight(0xfff0d8, 0x2a1c10, .55));
const rim = new THREE.DirectionalLight(0x9fc4ff, .5); rim.position.set(-5, 4, -4); world.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x1c1813, roughness: .95 }));
floor.rotation.x = -PI / 2; floor.position.y = -.42; floor.receiveShadow = true; world.add(floor);

/* ---------- textures and materials ---------- */
function canvasTex(w, h, draw, repeat){
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat){ t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
function woodTex(base, grain){
  return canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    const r = rng(base.length * 97 + grain.length);
    for (let i = 0; i < 170; i++){
      const y0 = r() * h, a = 2 + r() * 7, f = .004 + r() * .01, ph = r() * TAU;
      x.strokeStyle = grain; x.globalAlpha = .06 + r() * .22; x.lineWidth = .6 + r() * 2.4;
      x.beginPath(); for (let px = 0; px <= w; px += 8){ const y = y0 + Math.sin(px * f + ph) * a + Math.sin(px * f * 3.1 + ph) * a * .3; px ? x.lineTo(px, y) : x.moveTo(px, y); } x.stroke();
    }
    x.globalAlpha = 1;
  }, true);
}
const MAT = {
  wood: new THREE.MeshStandardMaterial({ map: woodTex('#8e5f37', '#4e2f17'), roughness: .55 }),
  woodDark: new THREE.MeshStandardMaterial({ map: woodTex('#5b3b22', '#2c1a0c'), roughness: .6 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xd2aa58, metalness: .82, roughness: .3 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xaeb6bf, metalness: 1, roughness: .33 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x3b3d42, metalness: .75, roughness: .45 }),
  copper: new THREE.MeshStandardMaterial({ color: 0xb8713a, metalness: 1, roughness: .32 }),
  ivory: new THREE.MeshStandardMaterial({ color: 0xece2c8, roughness: .55 }),
  silicon: new THREE.MeshStandardMaterial({ color: 0x3a4658, metalness: .85, roughness: .2 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x24211d, roughness: .7 }),
};
function glowing(base){ const m = base.clone(); m.emissive = new THREE.Color(0xff9a2e); m.emissiveIntensity = 0; return m; }
function glow(m, v){ m.emissiveIntensity = v * .75; }

/* ---------- geometry helpers ---------- */
function mk(geo, mat, x = 0, y = 0, z = 0){ const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
const box = (w, h, d, mat, x, y, z) => mk(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
function rodX(len, r, mat, x, y, z){ const g = new THREE.CylinderGeometry(r, r, len, 28); g.rotateZ(PI / 2); return mk(g, mat, x, y, z); }
function rodY(len, r, mat, x, y, z){ return mk(new THREE.CylinderGeometry(r, r, len, 24), mat, x, y, z); }
function rodZ(len, r, mat, x, y, z){ const g = new THREE.CylinderGeometry(r, r, len, 24); g.rotateX(PI / 2); return mk(g, mat, x, y, z); }
function board(w, d){ const g = new THREE.Group(); g.add(box(w, .28, d, MAT.wood, 0, -.14, 0)); g.add(box(w + .1, .1, d + .1, MAT.woodDark, 0, -.33, 0)); return g; }
const post = (x, h, z = 0, d = .55) => box(.26, h + .12, d, MAT.woodDark, x, (h + .12) / 2, z);
const axle = (x0, x1, y, z = 0) => rodX(x1 - x0, .06, MAT.steel, (x0 + x1) / 2, y, z);

function wheelTex(labels, r, w){
  const N = labels.length, W = 1024, H = Math.max(48, Math.round(W * w / (TAU * r)));
  const len = Math.max(...labels.map(s => s.length));
  return canvasTex(W, H, (x) => {
    x.fillStyle = '#eee3c7'; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(110,70,30,.22)'; x.fillRect(0, 0, W, H * .07); x.fillRect(0, H * .93, W, H * .07);
    const cw = W / N; x.strokeStyle = 'rgba(90,60,30,.28)'; x.lineWidth = 2;
    for (let k = 0; k <= N; k++){ x.beginPath(); x.moveTo(k * cw, H * .1); x.lineTo(k * cw, H * .9); x.stroke(); }
    const fs = Math.min(cw * .7, H * .8 / (.62 * len));
    x.fillStyle = '#2a1f15'; x.font = `600 ${fs}px ${MONO}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    labels.forEach((s, k) => { x.save(); x.translate((k + .5) * cw, H / 2); x.rotate(PI / 2); x.fillText(s, 0, fs * .05); x.restore(); });
  });
}
function wheel(labels, r, w, rimMat = MAT.wood){
  const g = new THREE.CylinderGeometry(r, r, w, 72, 1); g.rotateZ(PI / 2);
  const side = new THREE.MeshStandardMaterial({ map: wheelTex(labels, r, w), roughness: .5 });
  const m = mk(g, [side, rimMat, rimMat]); m.userData.N = labels.length; m.userData.w = w;
  m.add(rodX(w + .06, Math.min(.16, r * .3), MAT.brass, 0, 0, 0)); return m;
}
const setWheel = (w, v) => { w.rotation.x = TAU * (v + .5) / w.userData.N; };
function frame(x0, x1, y, r, N){
  const g = new THREE.Group(), dy = r * Math.sin(PI / N) * 1.02, z = r * Math.cos(PI / N) + .05, xc = (x0 + x1) / 2;
  [dy, -dy].forEach(d => g.add(box(x1 - x0, .035, .05, MAT.brass, xc, y + d, z)));
  [x0, x1].forEach(x => g.add(box(.06, 2 * dy + .12, z - .2, MAT.woodDark, x, y, (z + .3) / 2)));
  return g;
}
function gear(teeth, ro, ri, th, mat = MAT.brass){
  const s = new THREE.Shape(), st = TAU / teeth;
  for (let i = 0; i < teeth; i++){
    const a = i * st, p = [[ri, a], [ro, a + st * .2], [ro, a + st * .5], [ri, a + st * .7]];
    p.forEach(([rr, aa], k) => { const px = Math.cos(aa) * rr, py = Math.sin(aa) * rr; (i === 0 && k === 0) ? s.moveTo(px, py) : s.lineTo(px, py); });
  }
  s.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 0, .07, 0, TAU, true); s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 6 });
  geo.translate(0, 0, -th / 2); geo.rotateY(PI / 2);
  return mk(geo, mat);
}
function crank(){
  const g = new THREE.Group();
  g.add(rodX(.16, .11, MAT.brass, 0, 0, 0));
  g.add(box(.08, .64, .14, MAT.brass, 0, .3, 0));
  g.add(rodX(.34, .065, MAT.woodDark, .2, .6, 0));
  return g;
}
function fadeIn(obj, v){ obj.visible = v > .001; obj.scale.setScalar(Math.max(.001, v)); }

/* ---------- overlay: labels and readout ---------- */
const labelsEl = $('labels'), roEl = $('ro'), bigEl = $('big');
let roCache = '', bigCache = '';
function readout(html){ if (html !== roCache){ roEl.innerHTML = html; roCache = html; } }
function big(html, on){ if (html !== bigCache){ bigEl.innerHTML = html; bigCache = html; } bigEl.style.opacity = on ? 1 : 0; }
function lab(sc, text, pos, opt = {}){
  const el = document.createElement('div'); el.className = 'lab' + (opt.big ? ' big' : ''); el.textContent = text; el.style.display = 'none';
  labelsEl.appendChild(el);
  const L = { el, pos: pos instanceof THREE.Vector3 ? pos : new THREE.Vector3(...pos), when: opt.when, hot: opt.hot, text: opt.text, obj: opt.obj };
  (sc.labels = sc.labels || []).push(L); return L;
}
const tmpV = new THREE.Vector3();
function placeLabels(sc, t){
  const W = cv.clientWidth, H = cv.clientHeight;
  for (const L of sc.labels || []){
    const show = L.when ? L.when(t) : true;
    if (!show){ L.el.style.display = 'none'; continue; }
    tmpV.copy(L.pos); if (L.obj) L.obj.localToWorld(tmpV);
    tmpV.project(camera);
    if (tmpV.z > 1){ L.el.style.display = 'none'; continue; }
    L.el.style.display = 'block';
    L.el.style.left = ((tmpV.x + 1) / 2 * W).toFixed(1) + 'px';
    L.el.style.top = ((1 - tmpV.y) / 2 * H).toFixed(1) + 'px';
    if (L.text){ const s = L.text(t); if (L.el.textContent !== s) L.el.textContent = s; }
    if (L.hot) L.el.classList.toggle('hot', !!L.hot(t));
  }
}
function hideLabels(sc){ for (const L of sc.labels || []) L.el.style.display = 'none'; }
const H_ = s => `<span class="hot">${s}</span>`, D_ = s => `<span class="dim">${s}</span>`;

/* ---------- linkages: a driven part takes its angle from the part that pushes it ---------- */
/* A hand on a crank speeds up, holds a pace and slows to a stop. trapInv gives the moment a phase was reached. */
const trap = (x, e = .15) => { x = clamp(x); const q = 2 * e * (1 - e); return x < e ? x * x / q : x > 1 - e ? 1 - (1 - x) * (1 - x) / q : (x - e / 2) / (1 - e); };
const trapInv = (y, e = .15) => { y = clamp(y); const q = 2 * e * (1 - e), a = e / (2 * (1 - e)); return y < a ? Math.sqrt(q * y) : y > 1 - a ? 1 - Math.sqrt(q * (1 - y)) : y * (1 - e) + e / 2; };
function cranking(t, t0, T, turns){ const e = Math.min(.25, .4 / turns); return { c: turns * trap((t - t0) / T, e), at: c => t0 + T * trapInv(c / turns, e) }; }
/* A sprung part let go at s = 0: it flies back to its stop and bounces twice. */
const settle = s => s <= 0 ? 1 : Math.exp(-s * 16) * Math.abs(Math.cos(s * 30));

/* One pin on a driver shaft, a slotted wheel with N slots on the shaft above, centres d apart. k is pin radius / d.
   k = sin(PI/N) is a Geneva drive: the pin enters the slot along the slot, so the wheel starts and stops gently.
   A larger k gives a shorter, harder kick. step() is how far through one step the wheel is at driver phase u,
   where u0 is the phase at which the pin sits on the line between the two shafts. */
function pinDrive(N, k){
  const b = PI / N; k = k || Math.sin(b);
  const lim = Math.asin(Math.min(1, Math.sin(b) / k)) - b;
  return { N, k, lim, R: Math.hypot(k * Math.sin(lim), 1 - k * Math.cos(lim)),
    step(u, u0 = .5){ const th = (u - u0) * TAU; return th <= -lim ? 0 : th >= lim ? 1 : .5 + Math.atan2(k * Math.sin(th), 1 - k * Math.cos(th)) / (TAU / N); } };
}
const GEN4 = pinDrive(4);
/* a disc with N radial slots; phase is the angle of the first slot, measured so that -PI/2 points straight down */
function slotWheel(N, R, rin, hw, th, phase = -PI / 2, mat = MAT.brass){
  const s = new THREE.Shape(), st = TAU / N, da = Math.asin(hw / R), n = Math.max(2, Math.round(28 / N));
  for (let j = 0; j < N; j++){
    const a = phase + j * st, c = Math.cos(a), sn = Math.sin(a), P = (r, o) => [r * c - o * sn, r * sn + o * c];
    [P(R * Math.cos(da), -hw), P(rin, -hw), P(rin, hw), P(R * Math.cos(da), hw)].forEach(([x, y], q) => (j === 0 && q === 0) ? s.moveTo(x, y) : s.lineTo(x, y));
    for (let q = 1; q < n; q++){ const aa = a + da + (st - 2 * da) * q / n; s.lineTo(R * Math.cos(aa), R * Math.sin(aa)); }
  }
  s.closePath();
  const hole = new THREE.Path(); hole.absarc(0, 0, .07, 0, TAU, true); s.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 6 });
  geo.translate(0, 0, -th / 2); geo.rotateY(PI / 2);
  return mk(geo, mat);
}
/* a disc on the driver shaft with one pin sticking out of its left face */
function pinDisc(a){
  const g = new THREE.Group();
  g.add(rodX(.05, a + .07, MAT.brass, 0, 0, 0)); g.add(rodX(.12, .1, MAT.brass, .03, 0, 0));
  g.add(rodX(.1, .04, MAT.steel, -.065, a, 0));
  return g;
}
/* Fit a slotted wheel to a digit wheel and hang a pin disc under it. The disc goes in the same group as the wheel. */
function drive(par, wm, o){
  const N = wm.userData.N, w = wm.userData.w, d = o.d, pd = pinDrive(N, o.k), a = pd.k * d;
  const star = slotWheel(N, pd.R * d, d - a - .045, .05, .05); star.position.x = w / 2 + .135; wm.add(star);
  wm.add(rodX(.11, .13, MAT.brass, w / 2 + .055, 0, 0));
  const disc = pinDisc(a); disc.position.set(wm.position.x + w / 2 + .215, wm.position.y - d, 0); par.add(disc);
  return { pd, a, disc, x: disc.position.x, yL: wm.position.y - d, count: c => Math.floor(c) + pd.step(c - Math.floor(c)) };
}
function crankShaft(par, x0, xEnd, y){ par.add(axle(x0, xEnd + .1, y)); const cr = crank(); cr.position.set(xEnd, y, 0); par.add(cr); return cr; }
/* two posts with a brass bearing wherever a shaft passes through */
function stand(g, xs, h, ys){ xs.forEach(x => { g.add(post(x, h)); ys.forEach(y => g.add(rodX(.3, .11, MAT.brass, x, y, 0))); }); }

/* ---------- a row of wheels on one shaft, with a carry lever in each gap ----------
   Each wheel has pins on its left face, one for every time its digits wrap. As the wheel wraps, a pin swings the
   lever hanging in the gap, and the lever's blade pushes a pin on the right face of the next wheel, one step.
   When the pin slips off the end of the blade a spring throws the lever back. `lag` is the slack before the pin
   meets the blade, so a run of carries ripples along the row instead of moving as one piece. */
const BIN = ['0', '1', '0', '1', '0', '1', '0', '1'];
const XS4 = [1.26, .42, -.42, -1.26];
function wheelRow(g, o){
  const { labels, r, w, xs, M, D } = o, N = labels.length, st = TAU / N, n = xs.length, lag = o.lag ?? .15;
  const rp = r - .06, gap = Math.abs(xs[0] - xs[1]) - w, dl = .06 / rp;
  const G = new THREE.Group(); G.position.y = o.y; g.add(G);
  const psi = a => Math.atan2(rp * Math.sin(a), D - rp * Math.cos(a));
  const aRest = psi((lag - .5) * st), aEnd = psi(.5 * st), L = Math.hypot(rp * Math.sin(st / 2), D - rp * Math.cos(st / 2)) + .04;
  const pinG = new THREE.CylinderGeometry(.035, .035, .09, 12); pinG.rotateZ(PI / 2);
  const ws = [], pins = [], levers = [];
  xs.forEach((x, i) => {
    const m = wheel(labels, r, w); m.position.x = x; G.add(m); ws.push(m);
    const pm = glowing(MAT.brass); pins.push(pm);
    if (i < n - 1 || o.txAll) for (let j = 0; j < N / M; j++){ const b = -dl + j * st * M; m.add(mk(pinG, pm, -w / 2 - .045, rp * Math.cos(b), rp * Math.sin(b))); }
    if (i > 0) for (let k = 0; k < N; k++){ const b = (lag - 1) * st + dl + k * st; m.add(mk(pinG, MAT.steel, w / 2 + .045, rp * Math.cos(b), rp * Math.sin(b))); }
    if (i < n - 1){
      const lm = glowing(MAT.brass), lv = new THREE.Group(); lv.position.set(x - w / 2 - gap / 2, D, 0);
      lv.add(box(gap - .05, L, .04, lm, 0, -L / 2, 0)); lv.add(rodX(gap - .02, .075, MAT.brass, 0, 0, 0));
      lv.m = lm; G.add(lv); levers.push(lv);
    }
  });
  const row = { G, ws, pins, levers, M, D, pushing: false,
    /* base: whole steps each wheel has taken. evs: strokes in progress or just finished, each { i: wheel struck,
       L: how many carries follow, p: 0..1 through the stroke, since: seconds since it ended }. */
    set(base, evs){
      const v = base.slice(), lev = levers.map(() => ({ a: aRest, hot: 0 }));
      for (const e of evs){
        let f = e.p;
        if (e.i > 0 && !e.quiet && f < 1) lev[e.i - 1].a += .12 * Math.sin(PI * seg(f, .7, 1));   // the next pin clicks past the blade
        for (let m = 0; m <= e.L && e.i + m < n; m++){
          const j = e.i + m; v[j] += f;
          if (m < e.L && j < n - 1){
            if (e.p >= 1) lev[j].a = aRest + (aEnd - aRest) * settle(e.since);
            else if (f > lag){ lev[j].a = psi((f - .5) * st); lev[j].hot = 1; }
          }
          f = clamp((f - lag) / (1 - lag));
        }
      }
      ws.forEach((m, j) => setWheel(m, v[j]));
      levers.forEach((lv, j) => { lv.rotation.x = -lev[j].a; glow(lv.m, lev[j].hot * .6); glow(pins[j], lev[j].hot); });
      row.pushing = lev.some(l => l.hot);
    } };
  return row;
}
/* a row counting up from `start` as its first wheel is cranked: this turn's stroke, plus the last one for the lever's bounce */
function counting(row, dr, run, t, start, total){
  const c = run.c, n = Math.min(total, Math.floor(c)), end = .5 + dr.pd.lim / TAU, evs = [];
  const chain = v => { let L = 0; while (L < row.ws.length - 1 && v % row.M === row.M - 1){ L++; v = Math.floor(v / row.M); } return L; };
  if (n >= 1) evs.push({ i: 0, L: chain(start + n - 1), p: 1, since: t - run.at(n - 1 + end) });
  if (n < total) evs.push({ i: 0, L: chain(start + n), p: dr.pd.step(c - n), since: 0 });
  const b = start + Math.max(0, n - 1);
  row.set(row.ws.map((_, j) => Math.floor(b / row.M ** j)), evs);
}
/* adding b to a row of binary wheels, one wheel at a time from the right: which wheels get struck, and the carries each sets off */
function planAdd(steps, b){
  const s = steps.slice(), evs = [], n = s.length;
  for (let i = 0; i < n; i++){ if (!bitAt(b, i)) continue; let L = 0, j = i; for (;;){ const was = s[j] & 1; s[j]++; if (!was || j === n - 1) break; j++; L++; } evs.push({ i, L }); }
  return { start: steps.slice(), evs, end: s };
}

/* =================================================================
   The thirteen steps
   ================================================================= */
const SCENES = [];
const DIG10 = '0123456789'.split('');

/* 1 */
SCENES.push({
  title: 'A number is a position',
  text: 'Start with a wooden wheel printed with the digits 0 to 9. Each turn of the crank swings a pin past a gear on the wheel’s shaft and pushes the wheel forward one digit. Where the wheel points is the number. After 9 it comes back around to 0, and the ten is lost.',
  dur: 12, cam: [[3.3, 2.5, 5.2], [.35, .95, 0]],
  build(g){
    g.add(board(3.6, 2.6)); stand(g, [-1.35, 1.35], 1.25, [1.25, .4]); g.add(axle(-1.6, 1.6, 1.25));
    this.w = wheel(DIG10, .9, .8); this.w.position.set(0, 1.25, 0); g.add(this.w);
    g.add(frame(-1.22, 1.22, 1.25, .9, 10));
    this.dr = drive(g, this.w, { d: .85 });
    this.cr = crankShaft(g, -1.6, 2.05, this.dr.yL);
    lab(this, 'crank', [.25, .82, 0], { obj: this.cr }); lab(this, 'pin', [.12, this.dr.a + .2, 0], { obj: this.dr.disc });
  },
  update(t){
    const c = cranking(t, .6, 10, 10).c;
    setWheel(this.w, this.dr.count(c));
    this.dr.disc.rotation.x = this.cr.rotation.x = -TAU * (c - .5);
    const turns = Math.round(c), rd = turns % 10;
    readout(`turns of the crank  ${turns}\nwheel reads        ${H_(rd)}\n${turns >= 10 ? D_('the ten is lost') : D_(' ')}`);
  }
});

/* 2 */
SCENES.push({
  title: 'Carrying the one',
  text: 'Add a second wheel for the tens. Once per lap, a pin on the ones wheel swings a lever, and the lever pushes the tens wheel forward one digit. So each time the ones roll from 9 back to 0, the tens move up one. The mechanical calculators of the 1600s, such as Schickard’s and Pascal’s, were built around this carry.',
  dur: 15, cam: [[3.2, 2.7, 5.5], [.3, 1.2, 0]],
  build(g){
    const yT = 1.2 + .98;
    g.add(board(3.5, 2.6)); stand(g, [-1.3, 1.3], yT, [1.2, .4, yT]); g.add(axle(-1.55, 1.5, 1.2)); g.add(rodX(2.7, .045, MAT.steel, 0, yT, 0));
    this.row = wheelRow(g, { labels: DIG10, r: .8, w: .62, xs: [.42, -.42], y: 1.2, M: 10, D: .98 });
    g.add(frame(-1.17, 1.17, 1.2, .8, 10));
    this.dr = drive(this.row.G, this.row.ws[0], { d: .8 });
    this.cr = crankShaft(g, -1.55, 2.0, .4);
    lab(this, 'tens', [-.42, 2.55, 0]); lab(this, 'ones', [.42, 2.55, 0]);
    lab(this, 'carry lever', [0, 2.95, 0], { when: () => this.row.pushing, hot: () => true });
  },
  update(t){
    const run = cranking(t, .6, 13, 13), c = run.c;
    counting(this.row, this.dr, run, t, 6, 13);
    this.dr.disc.rotation.x = this.cr.rotation.x = -TAU * (c - .5);
    const shown = String(6 + Math.round(c)).padStart(2, '0');
    readout(`wheels read  ${H_(shown)}\n${this.row.pushing ? H_('carry: tens +1') : D_('no carry')}`);
  }
});

/* 3 */
SCENES.push({
  title: 'Two digits instead of ten',
  text: 'Give each wheel only two digits, 0 and 1. Each wheel now carries every second time it turns, and the row counts in binary. When 0111 becomes 1000, a single turn of the crank sets off three carries in a row. Each wheel is worth twice the one to its right, so the places are 1, 2, 4 and 8.',
  dur: 16.5, cam: [[3.5, 2.9, 6.3], [.35, 1.05, 0]],
  build(g){
    const yT = 1.15 + .64;
    g.add(board(4.9, 2.4)); stand(g, [-1.85, 2.0], yT, [1.15, .65, yT]); g.add(axle(-2.05, 2.2, 1.15)); g.add(rodX(4.0, .045, MAT.steel, .075, yT, 0));
    this.row = wheelRow(g, { labels: BIN, r: .5, w: .44, xs: XS4, y: 1.15, M: 2, D: .64 });
    g.add(frame(-1.72, 1.87, 1.15, .5, 8));
    this.dr = drive(this.row.G, this.row.ws[0], { d: .5 });
    this.cr = crankShaft(g, -2.05, 2.65, .65);
    ['1', '2', '4', '8'].forEach((s, i) => lab(this, s, [XS4[i], 2.3, 0]));
  },
  update(t){
    const run = cranking(t, .6, 15 * .95, 15), c = run.c;
    counting(this.row, this.dr, run, t, 0, 15);
    this.dr.disc.rotation.x = this.cr.rotation.x = -TAU * (c - .5);
    const shown = Math.round(c);
    readout(`binary   ${H_(bitsOf(shown))}\ndecimal  ${shown}`);
  }
});

/* 4 */
const A4 = 5, B4 = 3, K4 = .473, U4 = i => .125 + .25 * i;
const PLAN4 = planAdd([0, 1, 2, 3].map(i => bitAt(A4, i)), B4);
SCENES.push({
  title: 'Adding',
  text: 'Put a row of keys in front of the wheels. A pressed key turns its wheel one step on the next crank, and any carry passes to the left. Set the wheels to 5 (0101), press the keys for 3 (0011), turn the crank once, and the wheels read 8 (1000).',
  dur: 10, cam: [[3.4, 3.2, 6.6], [.35, .9, .3]],
  build(g){
    const yT = 1.15 + .64, yL = 1.15 - .46;
    g.add(board(4.9, 3.0)); stand(g, [-1.85, 2.0], yT, [1.15, yL, yT]); g.add(axle(-2.05, 2.2, 1.15)); g.add(rodX(4.0, .045, MAT.steel, .075, yT, 0));
    this.row = wheelRow(g, { labels: BIN, r: .5, w: .44, xs: XS4, y: 1.15, M: 2, D: .64 });
    g.add(frame(-1.72, 1.87, 1.15, .5, 8));
    // every wheel gets its own pin on the crank shaft, a quarter turn apart, so one turn strikes the wheels one after another
    this.drs = this.row.ws.map(w => drive(this.row.G, w, { d: .46, k: K4 }));
    this.cr = crankShaft(g, -2.05, 2.65, yL);
    g.add(box(4.0, .14, .46, MAT.woodDark, .45, .07, 1.0)); g.add(box(4.0, .14, .2, MAT.woodDark, .45, .07, .2));
    // a key is a bar that slides back; the wedge on its far end shoves the pin disc sideways into line with its wheel
    this.keys = this.drs.map(dr => {
      const m = glowing(MAT.brass), k = new THREE.Group(); k.position.x = dr.x + .11;
      k.add(box(.09, .07, 1.3, MAT.brass, 0, .175, .55)); k.add(box(.3, .17, .26, m, 0, .27, 1.1));
      const wd = box(.03, .3, .32, MAT.brass, -.03, .36, 0); wd.rotation.y = -.229; k.add(wd);
      g.add(k); return { k, m };
    });
    ['1', '2', '4', '8'].forEach((s, i) => lab(this, s, [XS4[i], 2.3, 0]));
    lab(this, 'keys', [-1.7, .35, 1.2]);
  },
  update(t){
    const press = ease(seg(t, .8, 1.3)) * (1 - ease(seg(t, 7.2, 7.7)));
    const c = trap(seg(t, 1.8, 4.3), .2), at = u => 1.8 + 2.5 * trapInv(u, .2), pd = this.drs[0].pd, half = pd.lim / TAU;
    this.keys.forEach(({ k, m }, i) => {
      const b = bitAt(B4, i) * press, d = this.drs[i];
      k.position.z = -.3 * b; glow(m, b * .45);
      d.disc.position.x = d.x + .07 * (1 - b); d.disc.rotation.x = -TAU * (c - U4(i));
    });
    this.cr.rotation.x = -TAU * c;
    const evs = PLAN4.evs.map(e => ({ ...e, p: pd.step(c, U4(e.i)), since: t - at(U4(e.i) + half) }));
    this.row.set(PLAN4.start, evs);
    const done = evs.every(e => e.p >= 1);
    readout(done ? `  0101   (5)\n+ 0011   (3)\n= ${H_('1000   (8)')}` : `  0101   (5)\n+ 0011   (3)\n= ${D_('…')}`);
  }
});

/* ---------- motion helpers: drops, snaps ---------- */
// bounces after an impact at s = 0: the part leaves at speed v, is pulled back at g, and keeps e of its speed each time it lands
function rebound(s, v, g, e = .3){ for (let i = 0; i < 4 && s >= 0; i++){ const d = 2 * v / g; if (s < d) return v * s - g * s * s / 2; s -= d; v *= e; } return 0; }
// height above the floor, s seconds after being let go from height h: free fall, then small bounces
function dropY(s, h, g, e = .3){ if (h <= 0) return 0; if (s <= 0) return h; const T = Math.sqrt(2 * h / g); return s < T ? h - g * s * s / 2 : rebound(s - T, e * g * T, g, e); }
// a lever thrown by its spring: fraction of the way from centre to its stop, s seconds after it tips over.
// It starts slowly, accelerates (rate k), reaches the stop at s = T and bounces off it by about amp
function snapOver(s, T = .1, k = 30, amp = .08){
  if (s <= 0) return 0;
  if (s < T) return Math.sinh(k * s) / Math.sinh(k * T);
  const v = .28 * k / Math.tanh(k * T);
  return 1 - rebound(s - T, v, v * v / (2 * amp));
}
// inverse of ease(): how far through a slide a bar is when it has covered fraction f of its travel
const unease = f => f < .5 ? Math.sqrt(f / 2) : 1 - Math.sqrt((1 - f) / 2);
// coil spring along +y from 0 to 1; set scale.y to its length
function coilSpring(turns, r, wire, mat){
  const pts = [], n = Math.round(turns * 14);
  for (let i = 0; i <= n; i++){ const a = TAU * turns * i / n; pts.push(new THREE.Vector3(Math.cos(a) * r, i / n, Math.sin(a) * r)); }
  return mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, wire, 6), mat);
}

/* 5 */
const COMBOS = [[0, 0], [0, 1], [1, 0], [1, 1]];
function comboAt(T){ const k = clamp(Math.floor((T - .4) / 2.1), -1, 3); return { k, u: k < 0 ? 9 : T - .4 - k * 2.1 }; }
SCENES.push({
  title: 'Making a decision',
  text: 'A pin falls through two sliding bars, A and B, only when both of their slots sit under it. That is AND, the same rule as the carry in step 4. Swap the slots for bumps under a paddle and either bar can lift it, which is OR. Konrad Zuse’s Z1 (1938) did its logic with sliding plates like these.',
  dur: 18, cam: [[3.0, 3.1, 7.2], [.15, .95, 0]],
  build(g){
    // one long bench holds both rigs; the view slides along it from AND to OR
    const D = this.D = 8.6, bench = this.bench = new THREE.Group(); g.add(bench);
    const bd = board(6.4 + D, 2.4); bd.position.x = D / 2; bench.add(bd);
    // each bar ends in a push rod and knob that pokes out through the right post: pushed in is 1
    const knob = (b) => { b.add(rodX(.52, .045, MAT.steel, 2.14, 0, 0)); b.add(rodX(.14, .11, MAT.woodDark, 2.42, 0, 0)); };
    const A = this.andG = new THREE.Group(); bench.add(A);
    // a bar runs from -2.55 to 1.9 with a slot at its centre, joined across the slot by two thin rails
    const slotBar = (y) => { const b = new THREE.Group(); b.add(box(2.38, .2, .3, MAT.brass, -1.36, 0, 0)); b.add(box(1.73, .2, .3, MAT.brass, 1.035, 0, 0)); [-.125, .125].forEach(z => b.add(box(.36, .2, .05, MAT.brass, 0, 0, z))); knob(b); b.position.y = y; return b; };
    this.barA = slotBar(1.25); this.barB = slotBar(.85); A.add(this.barA, this.barB);
    [-2.1, 2.1].forEach(x => A.add(box(.26, 1.5, .5, MAT.woodDark, x, .75, 0)));
    A.add(box(.26, 1.55, .26, MAT.woodDark, 0, .775, -.6)); A.add(box(.12, .08, .6, MAT.woodDark, 0, 1.5, -.3));
    const ring = mk(new THREE.TorusGeometry(.13, .03, 12, 32), MAT.brass, 0, 1.5, 0); ring.rotation.x = PI / 2; A.add(ring);
    this.pinM = glowing(MAT.brass);
    this.pin = new THREE.Group(); this.pin.add(rodY(.98, .085, this.pinM, 0, .61, 0)); this.pin.add(mk(new THREE.SphereGeometry(.14, 24, 16), this.pinM, 0, 1.12, 0));
    const tip = new THREE.ConeGeometry(.085, .12, 24); tip.rotateX(PI); this.pin.add(mk(tip, this.pinM, 0, .06, 0)); A.add(this.pin);
    this.outM = glowing(MAT.brass); A.add(mk(new THREE.CylinderGeometry(.22, .22, .1, 32), this.outM, 0, .45, 0)); A.add(box(.5, .4, .5, MAT.woodDark, 0, .2, 0));
    const O = this.orG = new THREE.Group(); O.position.x = D; bench.add(O);
    // the bump is a ramp on both sides, so it can wedge under the paddle's edge and lift it
    const ramp = new THREE.Shape(); ramp.moveTo(-.22, 0); ramp.lineTo(.22, 0); ramp.lineTo(.08, .15); ramp.lineTo(-.08, .15); ramp.closePath();
    const rampG = new THREE.ExtrudeGeometry(ramp, { depth: .24, bevelEnabled: false }); rampG.translate(0, 0, -.12);
    const bumpBar = (z) => { const b = new THREE.Group(); b.add(box(4.45, .2, .26, MAT.brass, -.325, 0, 0)); b.add(mk(rampG, MAT.brass, 0, .1, 0)); knob(b); b.position.set(0, .85, z); return b; };
    this.orA = bumpBar(.2); this.orB = bumpBar(-.2); O.add(this.orA, this.orB);
    [-2.1, 2.1].forEach(x => O.add(box(.26, 1.1, .8, MAT.woodDark, x, .55, 0)));
    this.padM = glowing(MAT.brass);
    this.paddle = new THREE.Group(); this.paddle.add(box(.52, .06, .8, MAT.steel, 0, .03, 0)); this.paddle.add(rodY(.7, .05, MAT.steel, 0, .4, 0)); this.paddle.add(mk(new THREE.SphereGeometry(.13, 24, 16), this.padM, 0, .8, 0)); O.add(this.paddle);
    O.add(box(.1, 1.9, .1, MAT.woodDark, 0, .95, -.65)); O.add(box(.1, .06, .6, MAT.woodDark, 0, 1.75, -.38));
    lab(this, 'A', [2.42, .3, 0], { obj: this.barA, when: t => t < 8.45 }); lab(this, 'B', [2.42, -.3, 0], { obj: this.barB, when: t => t < 8.45 });
    lab(this, 'pin', [.45, 2.1, 0], { obj: A, when: t => t < 8.45 });
    lab(this, 'A', [2.42, -.3, .1], { obj: this.orA, when: t => t >= 9.25 }); lab(this, 'B', [2.42, .3, -.1], { obj: this.orB, when: t => t >= 9.25 });
    lab(this, 'paddle', [.6, 1.8, 0], { obj: O, when: t => t >= 9.25 });
  },
  update(t){
    const isOr = t >= 8.8;
    // the view slides along the bench from the AND rig to the OR rig
    this.bench.position.x = -this.D * ease(seg(t, 8.3, 9.4));
    this.andG.visible = t < 9.4; this.orG.visible = t > 8.3;
    // where a hand has pushed each bar by time T: pulled out to .5 is 0, pushed home is 1
    const bars = (T) => {
      const { k, u } = comboAt(T);
      const cur = k < 0 ? [0, 0] : COMBOS[k], prev = k <= 0 ? [0, 0] : COMBOS[k - 1];
      const f = k < 0 ? 1 : ease(seg(u, .25, .6));
      return { k, u, cur, prev, xa: lerp(prev[0] ? 0 : .5, cur[0] ? 0 : .5, f), xb: lerp(prev[1] ? 0 : .5, cur[1] ? 0 : .5, f) };
    };
    // AND: the pin stands on whatever is under its tip (bar A, bar B, or the cup)
    const a = bars(Math.min(t, 8.8));
    this.barA.position.x = a.xa; this.barB.position.x = a.xb;
    const rest = ([p, q]) => !p ? 1.35 : !q ? .95 : .5;
    const pr = rest(a.prev), nr = rest(a.cur), G = 16;
    let pinY = nr, uA = .85;                      // uA: when this row's answer is in
    if (a.k > 0 && nr < pr){
      // a slot edge slides out from under the tip when the bar is still .17 short of home; from then the pin is in free fall
      const u0 = .25 + .35 * unease(1 - .17 / .5);
      uA = u0 + Math.sqrt(2 * (pr - nr) / G);
      pinY = nr + dropY(a.u - u0, pr - nr, G);
    }
    this.pin.position.y = pinY;
    const out = a.cur[0] & a.cur[1] && a.u >= uA ? 1 : 0;
    glow(this.pinM, out); glow(this.outM, out);
    // OR: the paddle rests on the higher of the two ramps under its edges
    const o = bars(isOr ? t - 9.2 : -1);
    this.orA.position.x = o.xa; this.orB.position.x = o.xb;
    const lift = Math.max(...[o.xa, o.xb].map(x => .15 * clamp((.48 - Math.abs(x)) / .14)));
    this.paddle.position.y = .95 + lift;
    glow(this.padM, lift > .12 ? 1 : 0);
    const { k, u } = isOr ? o : a, uDone = isOr ? .85 : uA;
    const name = isOr ? 'OR ' : 'AND';
    const rows = COMBOS.map(([a, b], i) => {
      if (i > k || (i === k && u < uDone)) return D_(`${a}   ${b}    ·`);
      const o = isOr ? a | b : a & b, s = `${a}   ${b}    ${o}`;
      return i === k ? H_(s) : s;
    });
    readout(`${name}\nA   B   out\n${rows.join('\n')}`);
  }
});

/* 6 */
SCENES.push({
  title: 'Remembering',
  text: 'A lever with a spring catch stays wherever it was last pushed. A tap from set rocks it past the catch to 1, and it stays at 1 after the rod pulls back. A tap from reset returns it to 0. One lever holds one bit. A row of them is a register.',
  dur: 9.5, cam: [[2.1, 2.6, 6.0], [.1, 1.2, 0]],
  build(g){
    g.add(board(4.2, 2.0));
    // back plate carrying the pivot pin and the two stop pegs the lever rests against
    g.add(box(1.5, 1.8, .14, MAT.woodDark, 0, .9, -.12));
    g.add(rodZ(.4, .05, MAT.steel, 0, 1.2, .03));
    [-.282, .282].forEach(x => g.add(rodZ(.28, .04, MAT.steel, x, 1.6, .08)));
    this.lm = glowing(MAT.brass);
    this.lever = new THREE.Group(); this.lever.position.set(0, 1.2, .1);
    this.lever.add(box(.13, 1.3, .13, this.lm, 0, .65, 0)); this.lever.add(mk(new THREE.SphereGeometry(.15, 24, 16), this.lm, 0, 1.33, 0));
    this.lever.add(rodZ(.15, .1, MAT.brass, 0, 0, 0));
    // tail below the pivot: its rounded nose rides over the spring catch
    this.lever.add(box(.1, .4, .13, this.lm, 0, -.2, 0)); this.lever.add(rodZ(.13, .065, this.lm, 0, -.4, 0));
    g.add(this.lever);
    // spring catch: a wedge on a plunger, pushed up by a coil spring that stands on a guide block
    const wedge = new THREE.Shape(); wedge.moveTo(0, 0); wedge.lineTo(.23, -.23); wedge.lineTo(-.23, -.23); wedge.closePath();
    const wg = new THREE.ExtrudeGeometry(wedge, { depth: .13, bevelEnabled: false }); wg.translate(0, 0, -.065);
    this.catch = new THREE.Group(); this.catch.position.set(0, .9, .1);
    this.catch.add(mk(wg, MAT.steel)); this.catch.add(rodY(.4, .035, MAT.steel, 0, -.43, 0)); g.add(this.catch);
    g.add(box(.3, .3, .28, MAT.woodDark, 0, .15, .09));
    this.spring = coilSpring(4, .08, .014, MAT.steel); this.spring.position.set(0, .3, .1); g.add(this.spring);
    // push rods with a knob on the outer end; each group's origin is the rod tip
    const pushRod = (dir) => { const r = new THREE.Group(); r.add(rodX(1.4, .05, MAT.steel, -dir * .7, 0, 0)); r.add(rodX(.12, .1, MAT.woodDark, -dir * 1.4, 0, 0)); r.position.set(-dir * .85, 2.43, .1); g.add(r); return r; };
    this.setRod = pushRod(1); this.resRod = pushRod(-1);
    [-1.5, 1.5].forEach(x => g.add(box(.26, 2.55, .4, MAT.woodDark, x, 1.275, .1)));
    lab(this, 'set', [-.95, 2.12, .1], { hot: t => t >= 1.5 && t < 2.1 }); lab(this, 'reset', [.95, 2.12, .1], { hot: t => t >= 5.5 && t < 6.1 });
    lab(this, '0', [-.75, .25, .6]); lab(this, '1', [.75, .25, .6]);
  },
  update(t){
    const L = 1.33, TOP = Math.sin(.4) * L, PY = 1.2, RY = 2.43;   // lever top x at rest: ±TOP; pivot and rod heights
    // rod tip x, tau seconds into a tap from the left: it creeps in for .4 s, stops just past centre, then pulls back
    const tipAt = tau => tau < .45 ? -.85 + .8 * ease(seg(tau, 0, .4)) : -.05 - .8 * ease(seg(tau, .45, .6));
    // lever top x while the rod tip is touching the ball
    const ride = tip => { let x = tip + .13; for (let i = 0; i < 4; i++) x = tip + Math.sqrt(Math.max(0, .0225 - (PY + Math.sqrt(L * L - x * x) - RY) ** 2)); return x; };
    // the rod pushes the lever up to centre against the spring; from there the spring throws it to its stop
    const tc = .4 * unease((.85 - Math.sqrt(.0225 - (PY + L - RY) ** 2)) / .8);
    const v0 = (ride(tipAt(tc)) - ride(tipAt(tc - .004))) / .004, K = 22, Ts = Math.asinh(TOP * K / v0) / K;
    const push = tau => tau <= 0 ? -TOP : tau < tc ? Math.max(-TOP, ride(tipAt(tau))) : TOP * snapOver(tau - tc, Ts, K, .15);
    const x = t < 5.5 ? push(t - 1.5) : -push(t - 5.5);
    const th = Math.asin(clamp(x / L, -1, 1));
    this.lever.rotation.z = -th;
    const s = x > 0 ? 1 : 0;
    glow(this.lm, s ? .7 : 0);
    this.setRod.position.x = t >= 1.5 && t < 2.1 ? tipAt(t - 1.5) : -.85;
    this.resRod.position.x = t >= 5.5 && t < 6.1 ? -tipAt(t - 5.5) : .85;
    // the catch sits wherever the tail's nose lets it: pressed down as the nose crosses its peak, up again on either side
    const nx = Math.abs(.4 * Math.sin(th)), ny = PY - .4 * Math.cos(th);
    const ya = nx < .046 ? ny - Math.sqrt(.065 * .065 - nx * nx) : ny + nx - .065 * Math.SQRT2;
    this.catch.position.y = ya; this.spring.scale.y = ya - .53;
    const msg = t < 1.5 ? 'holding 0' : t < 2.1 ? 'set pushes' : t < 5.5 ? 'rod gone, still holding 1' : t < 6.1 ? 'reset pushes' : 'holding 0';
    readout(`stored  ${s ? H_('1') : '0'}\n${D_(msg)}`);
  }
});

/* 7 */
const K7 = .473, U7 = i => .3 + .175 * (i + .5), UC7 = .55, D7 = 3.4, S7 = .8;
const PROG = [{ name: 'CLEAR', pegs: [4] }, { name: 'ADD 5', pegs: [0, 2], add: 5 }, { name: 'ADD 3', pegs: [0, 1], add: 3 }, { name: 'ADD 6', pegs: [1, 2], add: 6 }];
const PLAN7 = (() => { let s = [0, 1, 2, 3].map(i => bitAt(6, i)), v = 6;
  return PROG.map(p => {
    const start = s.slice(), before = v; let evs;
    if (p.add){ const pl = planAdd(s, p.add); evs = pl.evs.map(e => ({ ...e, u: U7(e.i) })); s = pl.end; v += p.add; }
    else { evs = s.map((x, i) => x & 1 ? { i, L: 0, u: UC7, quiet: true } : null).filter(Boolean); s = s.map(x => x + (x & 1)); v = 0; }
    return { start, evs, before, after: v };
  }); })();
SCENES.push({
  title: 'Running a program',
  text: 'Pegs on a drum hold the program, as in a music box. Each row of pegs is one instruction. A peg lifts the follower above it, and a lifted follower lets the crank step its wheel, while the far-left track works the clear bar instead. Each turn of the crank fetches a row, decodes it, adds it in and leaves the result. That cycle is a processor, and the crank is its clock.',
  dur: 15, cam: [[4.0, 3.8, 8.2], [.2, 1.6, 0]],
  build(g){
    const yA = 2.5, yP = yA - .46 * S7, yT = yA + .64 * S7, yD = .95, d7 = yP - yD, a7 = d7 * GEN4.k;
    g.add(board(6.6, 3.0)); stand(g, [-2.2, 2.2], yT + .05, [yD, yP, yA]);
    g.add(axle(-2.45, 2.75, yD));
    const drumGeo = new THREE.CylinderGeometry(.55, .55, 3.6, 64); drumGeo.rotateZ(PI / 2);
    this.drum = mk(drumGeo, MAT.woodDark, 0, yD, 0); g.add(this.drum);
    // the wheels of step 4, smaller, with the pin shaft under them
    const row = this.row = wheelRow(g, { labels: BIN, r: .5, w: .44, xs: XS4, y: yA, M: 2, D: .64, txAll: true }), G = row.G;
    G.scale.setScalar(S7);
    G.add(axle(-2.9, 2.9, 0)); G.add(axle(-2.9, 3.42, -.46));
    this.drs = row.ws.map(w => drive(G, w, { d: .46, k: K7 }));
    const xc = this.xc = XS4[3] - .22 - .36;
    this.cd = pinDisc(this.drs[0].a); this.cd.position.set(xc, -.46, 0); G.add(this.cd);
    // clear: a rocker on the wheel shaft. The fifth pin strikes its tail and its comb knocks every 1 on to 0.
    this.clrM = glowing(MAT.brass);
    const cb = this.comb = new THREE.Group(), fy = -.117, xa = xc - .065; G.add(cb);
    cb.add(box(.05, .34, .1, this.clrM, xa, -.17, 0)); cb.add(rodX(.1, .11, this.clrM, xa, 0, 0));
    cb.add(box(.05, .06, .64, this.clrM, xa, fy, -.3));
    cb.add(rodX(XS4[0] - xa + .1, .035, this.clrM, (XS4[0] + xa) / 2 - .05, fy, -.62));
    row.ws.forEach(w => cb.add(box(.05, .05, .22, this.clrM, w.position.x - .265, fy, -.51)));
    // the carry levers hang from a bar the clear follower can lift
    this.top = rodX(3.6, .045, MAT.steel, -.2, .64, 0); G.add(this.top);
    // followers: a rod riding the drum, with a wedge on top that shoves its pin disc into line
    const fx = this.fx = [...this.drs.map(d => d.x), xc].map(x => (x + .07 + .05) * S7 + .02);
    const pegGeo = new THREE.CylinderGeometry(.07, .07, .2, 16);
    PROG.forEach((p, k) => { const th = PI / 2 + k * PI / 2; p.pegs.forEach(j => { const m = mk(pegGeo, MAT.brass, fx[j], (.55 + .07) * Math.sin(th), (.55 + .07) * Math.cos(th)); m.rotation.x = PI / 2 - th; this.drum.add(m); }); });
    this.fol = fx.map((x, j) => {
      const m = glowing(MAT.steel), f = new THREE.Group(); f.position.x = x;
      f.add(rodY(.42, .04, m, 0, yD + .55 + .21, 0));
      const wd = box(.03, .2, .16, MAT.brass, .01, yD + .55 + .46, 0); wd.rotation.z = -.36; f.add(wd);
      if (j === 4){ f.add(box(.5, .04, .3, MAT.steel, -.2, yD + .55 + .34, -.12)); f.add(rodY(yT - 1.84 + .15, .03, MAT.steel, -.42, (yT + 1.84 + .15) / 2, -.24)); f.add(box(.06, .06, .3, MAT.steel, -.42, yT + .15, -.12)); }
      g.add(f); return { f, m };
    });
    g.add(box(4.14, .05, .24, MAT.woodDark, 0, 1.68, 0));
    // the crank arm carries a pin that turns the drum a quarter turn at the start of each turn of the crank
    const cross = slotWheel(4, d7 * GEN4.R, d7 - a7 - .07, .065, .06, PI / 4); cross.position.x = 2.5; this.drum.add(cross);
    const cr = this.cr = new THREE.Group(); cr.position.set(2.64, yP, 0);
    cr.add(rodX(.16, .11, MAT.brass, 0, 0, 0)); cr.add(box(.07, a7 + .14, .14, MAT.brass, 0, a7 / 2, 0));
    cr.add(rodX(.2, .05, MAT.steel, -.1, a7, 0)); cr.add(rodX(.34, .065, MAT.woodDark, .2, a7, 0));
    g.add(cr);
    ['1', '2', '4', '8'].forEach((s, i) => lab(this, s, [XS4[i] * S7, yT + .42, 0]));
    lab(this, 'clear', [fx[4] - .5, 1.9, .5]);
    lab(this, 'drum', [-2.45, yD, .9]); lab(this, 'followers', [.3, 1.45, .75]);
    lab(this, 'crank', [.25, a7 + .22, 0], { obj: cr });
  },
  update(t){
    const k = clamp(Math.floor(t / D7), 0, 3), lt = t - k * D7, end = t >= 4 * D7;
    const c = trap(lt / 2.8, .15), at = u => k * D7 + 2.8 * trapInv(u, .15), pd = this.drs[0].pd, half = pd.lim / TAU;
    const alpha = (k - 1 + GEN4.step(c, .125)) * PI / 2;
    this.drum.rotation.x = alpha; this.cr.rotation.x = PI - TAU * (c - .125);
    // followers ride the pegs
    const lifts = this.fx.map((x, j) => {
      let lift = 0;
      PROG.forEach((p, q) => { if (!p.pegs.includes(j)) return; let d = (q * PI / 2 - alpha) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; lift = Math.max(lift, clamp(1 - Math.abs(d) / .45)); });
      lift = ease(lift); this.fol[j].f.position.y = .15 * lift; glow(this.fol[j].m, lift > .7 ? .8 : 0); return lift;
    });
    this.drs.forEach((d, i) => { d.disc.position.x = d.x + .07 * (1 - lifts[i]); d.disc.rotation.x = -TAU * (c - U7(i)); });
    this.cd.position.x = this.xc + .07 * (1 - lifts[4]); this.cd.rotation.x = -TAU * (c - UC7);
    const up = .64 + .19 * lifts[4]; this.top.position.y = up; this.row.levers.forEach(lv => lv.position.y = up);
    const P = PLAN7[k];
    this.row.set(P.start, P.evs.map(e => ({ ...e, p: pd.step(c, e.u), since: t - at(e.u + half) })));
    const clr = !PROG[k].add, q = clr ? pd.step(c, UC7) : 0;
    this.comb.rotation.x = -PI / 8 + PI / 4 * (q >= 1 ? settle(t - at(UC7 + half)) : q);
    glow(this.clrM, q > 0 && q < 1 ? 1 : 0);
    const stage = end ? -1 : c >= 1 ? 3 : c < .18 ? 0 : c < .3 ? 1 : 2;
    const val = end || stage === 3 ? P.after : P.before;
    const prog = PROG.map((p, q) => { const s = `${q}  ${p.name.padEnd(6)}`; return q === k && !end ? H_('▸ ' + s) : '  ' + s; }).join('\n');
    const stages = ['fetch', 'decode', 'execute', 'write'].map((s, q) => q === stage ? H_(s) : D_(s)).join(' ');
    readout(`${prog}\n\n${stages}\nwheels  ${bitsOf(val)} = ${H_(val)}`);
  }
});

/* 8 */
function drumFace(){
  return canvasTex(256, 256, (x, w) => {
    x.fillStyle = '#16120e'; x.fillRect(0, 0, w, w);
    x.fillStyle = '#e9dfc6'; x.beginPath(); x.arc(128, 128, 126, 0, TAU); x.fill();
    x.fillStyle = '#2a2018'; x.beginPath(); x.arc(128, 128, 64, 0, TAU); x.fill();
    x.fillStyle = '#b98f45'; x.beginPath(); x.arc(128, 128, 22, 0, TAU); x.fill();
    x.fillStyle = '#2a1f15'; x.font = `600 22px ${MONO}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let i = 0; i < 26; i++){ const a = i / 26 * TAU - PI / 2; x.save(); x.translate(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); x.rotate(a + PI / 2); x.fillText(String.fromCharCode(65 + i), 0, 0); x.restore(); }
  });
}
SCENES.push({
  title: 'Many machines at once', free: true,
  text: 'The Bombe that Alan Turing designed to break Enigma, with improvements by Gordon Welchman, carried 108 drums. They made up 36 copies of Enigma\u2019s rotors, all turning in lockstep, each testing the same guess against a different pair of letters. Now picture the drum from step 7 driving many rows of wheels at once, each fed different numbers. That is the idea behind a GPU.',
  dur: 12, cam: [[1.4, 2.3, 9.0], [0, 1.65, 0]],
  build(g){
    g.add(board(6.2, 1.8));
    g.add(box(5.6, 3.75, .9, MAT.woodDark, 0, 1.875, -.45));
    const face = new THREE.MeshStandardMaterial({ map: drumFace(), roughness: .45 });
    const geo = new THREE.CylinderGeometry(.19, .19, .14, 48); geo.rotateX(PI / 2);
    this.drums = [];
    for (let b = 0; b < 3; b++){
      g.add(box(5.4, .05, .06, MAT.brass, 0, 3.52 - b * 1.17, .04));
      for (let k = 0; k < 3; k++) for (let c = 0; c < 12; c++){
        const m = mk(geo, [MAT.dark, face, MAT.dark], -2.42 + c * .44, 3.25 - b * 1.17 - k * .37, .07);
        m.userData = { k, off: (c * 7 + b * 11 + k * 5) % 26 }; g.add(m); this.drums.push(m);
      }
    }
    g.add(box(5.4, .05, .06, MAT.brass, 0, .1, .04));
  },
  update(t){
    const s0 = t / .11, step = TAU / 26;
    const sm = x => Math.floor(x) + ease(seg(x % 1, 0, .5));
    this.drums.forEach(m => { const { k, off } = m.userData; const st = k === 0 ? sm(s0) : k === 1 ? sm(s0 / 26) : sm(s0 / 676); m.rotation.z = -(off + st) * step; });
    readout(t < 6 ? `108 drums\n36 copies of the Enigma rotors\n${H_('all turning together')}` : `one machine, one job  ${D_('≈ CPU core')}\nmany, in lockstep     ${H_('≈ GPU')}\n `);
  }
});

/* 9 */
const MA = [[2, 0, 1, 3], [1, 2, 0, 1], [0, 1, 3, 2], [3, 1, 1, 0]];
const MB = [[1, 0, 2, 1], [3, 1, 0, 2], [2, 2, 1, 0], [0, 1, 3, 1]];
const MC = MA.map(r => MB[0].map((_, j) => r.reduce((s, v, q) => s + v * MB[q][j], 0)));
const SEQ9 = [[0, 0, .6], [0, 1, 1.9], [0, 2, 3.2]];
const startOf9 = (i, j) => { const s = SEQ9.find(([a, b]) => a === i && b === j); return s ? [s[2], 1.1] : [4.8, 1.4]; };
SCENES.push({
  title: 'Why AI runs on GPUs',
  text: 'A neural network spends most of its time multiplying grids of numbers. Each answer is one row times one column, which means multiplying pairs and adding them up. No answer needs another one first, so each can get its own small unit. Working one cell at a time takes sixteen rounds here. Sixteen units side by side take one.',
  dur: 9, cam: [[.6, 2.4, 6.0], [0, .25, -.1]],
  build(g){
    g.add(board(4.4, 4.0));
    const DIG16 = Array.from({ length: 16 }, (_, i) => String(i));
    this.units = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++){
      const x = -1.5 + j * 1.0, z = -1.35 + i * .95, u = new THREE.Group(); u.position.set(x, 0, z);
      const pm = glowing(MAT.dark); u.add(box(.82, .04, .7, pm, 0, .02, 0));
      u.add(box(.12, .55, .3, MAT.woodDark, -.3, .3, 0)); u.add(box(.12, .55, .3, MAT.woodDark, .3, .3, 0));
      const w = wheel(DIG16, .25, .36); w.position.set(0, .5, 0); u.add(w);
      g.add(u);
      const unit = { w, pm, i, j }; this.units.push(unit);
      lab(this, '', [x, 1.02, z], { text: () => String(MC[i][j]), when: t => { const [s, d] = startOf9(i, j); return t > s + d; } });
    }
  },
  update(t){
    let done = 0;
    for (const u of this.units){
      const [s, d] = startOf9(u.i, u.j), f = seg(t, s, d + s);
      setWheel(u.w, (MC[u.i][u.j] + 32) * ease(f));
      glow(u.pm, f > 0 && f < 1 ? 1 : f >= 1 ? .35 : 0);
      if (f >= 1) done++;
    }
    readout(t < 4.8 ? `each cell = row × column\none cell at a time\ncells finished  ${H_(done)} of 16` : `each cell = row × column\n${H_('all units at once')}\ncells finished  ${H_(done)} of 16`);
  }
});

/* 10 */
SCENES.push({
  title: 'From levers to transistors', free: true,
  text: 'Cranks are slow. Let an electromagnet flip the lever and you have a relay, the switch inside early electric computers such as Zuse\u2019s Z3 of 1941. Then take away the moving parts. A transistor is a switch made of silicon and flipped by a voltage. Each one is thousands of times smaller than the dot on this i, and it can switch billions of times a second.',
  dur: 12, cam: [[2.0, 2.3, 3.6], [.15, .75, 0]],
  build(g){
    this.relay = new THREE.Group(); g.add(this.relay);
    const R = this.relay;
    R.add(board(2.8, 1.6));
    R.add(box(.36, .5, .36, MAT.woodDark, -.15, .25, 0));
    this.lm = glowing(MAT.brass);
    this.lever = new THREE.Group(); this.lever.position.set(-.15, .52, 0);
    this.lever.add(box(.11, 1.0, .11, this.lm, 0, .5, 0)); this.lever.add(mk(new THREE.SphereGeometry(.11, 20, 14), this.lm, 0, 1.02, 0)); R.add(this.lever);
    this.cm = glowing(MAT.copper);
    const coil = new THREE.Group(); coil.position.set(.58, 1.25, 0);
    const cg = new THREE.CylinderGeometry(.22, .22, .5, 32); cg.rotateZ(PI / 2); coil.add(mk(cg, this.cm));
    for (let i = 0; i < 9; i++){ const tor = mk(new THREE.TorusGeometry(.225, .018, 8, 32), this.cm, -.22 + i * .055, 0, 0); tor.rotation.y = PI / 2; coil.add(tor); }
    coil.add(rodX(.62, .1, MAT.iron, -.05, 0, 0));
    R.add(coil); R.add(box(.3, 1.0, .3, MAT.woodDark, .66, .5, 0));
    // a post behind the lever carries its back stop and the return spring
    R.add(box(.14, 1.2, .2, MAT.woodDark, -1.0, .6, 0)); R.add(rodX(.63, .03, MAT.brass, -.615, .82, 0));
    this.spring = coilSpring(7, .05, .012, MAT.steel); this.spring.position.set(-.93, 1.05, 0); R.add(this.spring);
    this.die = new THREE.Group(); g.add(this.die);
    const dieTex = canvasTex(512, 512, (x, w) => { x.fillStyle = '#2b3646'; x.fillRect(0, 0, w, w); x.strokeStyle = 'rgba(160,190,220,.18)'; x.lineWidth = 1; for (let i = 0; i <= w; i += 16){ x.beginPath(); x.moveTo(i, 0); x.lineTo(i, w); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } });
    this.die.add(mk(new THREE.BoxGeometry(2.4, .1, 2.4), new THREE.MeshStandardMaterial({ map: dieTex, metalness: .7, roughness: .25 }), 0, .05, 0));
    const n = 22; this.cells = new THREE.InstancedMesh(new THREE.BoxGeometry(.075, .03, .075), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .4 }), n * n);
    const mtx = new THREE.Matrix4(); let q = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++){ mtx.makeTranslation(-1.05 + j * .1, .115, -1.05 + i * .1); this.cells.setMatrixAt(q, mtx); this.cells.setColorAt(q, new THREE.Color(0x2a3442)); q++; }
    this.die.add(this.cells); this.cn = n * n;
    this.cA = new THREE.Color(0xffb547); this.cD = new THREE.Color(0x323e4e);
    lab(this, 'coil', [.6, 1.65, 0], { when: t => t < 4.4, hot: t => this.on });
    lab(this, 'lever', [-.65, 1.3, 0], { when: t => t < 4.4 });
    lab(this, 'each square: one switch', [0, .45, 1.25], { when: t => t > 6.0 });
  },
  update(t){
    this.on = (t > .8 && t < 1.9) || (t > 2.6 && t < 3.7) ? 1 : 0;
    // q: how far the lever has swung from its back stop toward the iron core (they touch at .7 rad)
    const SW = .7; let q;
    if (this.on){
      // the magnet pulls harder as the gap closes, so the lever speeds up all the way in, hits the core and stops with a tiny bounce
      const s = t - (t > 2.6 ? 2.6 : .8), Tp = .14;
      q = s < Tp ? SW * Math.pow(s / Tp, 3) : SW - rebound(s - Tp, 2.2, 110);
    } else {
      // power off: the spring pulls it back with a steady force and it bounces on the stop
      q = dropY(t - (t >= 3.7 ? 3.7 : t >= 1.9 ? 1.9 : -9), SW, 55);
    }
    const rz = this.lever.rotation.z = .3 - q;
    // the spring stretches from its post to a point on the lever
    const dx = -.15 - .55 * Math.sin(rz) - .055 * Math.cos(rz) + .93, dy = .52 + .55 * Math.cos(rz) - .055 * Math.sin(rz) - 1.05;
    this.spring.scale.y = Math.hypot(dx, dy); this.spring.rotation.z = Math.atan2(dy, dx) - PI / 2;
    glow(this.lm, q > SW - .06 ? .6 : 0); glow(this.cm, this.on ? .55 : 0);
    const shrink = 1 - ease(seg(t, 4.4, 5.4));
    fadeIn(this.relay, shrink);
    this.relay.position.set(.15 * (1 - shrink), .7 * (1 - shrink), 0);
    const grow = ease(seg(t, 4.9, 5.9));
    fadeIn(this.die, grow); this.die.position.y = -.3 * (1 - grow);
    if (grow > 0){
      const n = 22, ph = t * 5;
      for (let q = 0; q < this.cn; q++){ const i = Math.floor(q / n), j = q % n; const v = Math.sin(j * .55 - ph) + Math.sin(i * .4 + ph * .7) + ((i * 7 + j * 13 + Math.floor(t * 4)) % 9 === 0 ? 1.5 : 0); this.cells.setColorAt(q, v > .9 ? this.cA : this.cD); }
      this.cells.instanceColor.needsUpdate = true;
    }
    readout(t < 4.4 ? `relay\n${D_('a magnet flips the lever')}\n${D_('tens of clicks a second')}` : t < 5.6 ? `${D_('shrinking…')}\n \n ` : `transistors\n${D_('no moving parts')}\n${H_('billions of flips a second')}`);
  }
});

/* 11 */
const FIELDS = (() => { const R = 1.5, fw = .26, fh = .33, out = [], nx = 13, ny = 11;
  for (let j = 0; j < ny; j++){ const row = [];
    for (let i = 0; i < nx; i++){ const x = (i - nx / 2 + .5) * fw, z = (j - ny / 2 + .5) * fh; if (Math.hypot(x, z) < R - .17) row.push({ x, z }); }
    if (j % 2) row.reverse(); out.push(...row); }
  return out; })();
SCENES.push({
  title: 'Printing chips with light',
  text: 'Transistors are printed onto thin silicon wafers. A scanner projects the pattern from a plate called a reticle onto the wafer at a quarter of its size, then moves the wafer and repeats, one rectangle at a time. Each chip cut from the wafer is called a die. No ordinary die can be bigger than one exposure, about 26 × 33 mm. That is the reticle limit.',
  dur: 10, cam: [[3.5, 3.7, 5.8], [0, 1.5, 0]],
  build(g){
    g.add(box(4.2, .3, 3.6, MAT.iron, 0, .15, 0));
    this.wafer = new THREE.Group(); g.add(this.wafer);
    this.wafer.add(mk(new THREE.CylinderGeometry(1.5, 1.5, .03, 96), MAT.silicon, 0, .315, 0));
    const pat = canvasTex(64, 80, (x, w, h) => { x.fillStyle = '#c98a3a'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,230,180,.6)'; for (let i = 6; i < h - 4; i += 7) x.fillRect(5, i, w - 10, 2); });
    this.fields = new THREE.InstancedMesh(new THREE.BoxGeometry(.25, .008, .32), new THREE.MeshStandardMaterial({ map: pat, roughness: .35, metalness: .4, emissive: 0x7a4410, emissiveIntensity: .25 }), FIELDS.length);
    this.mtx = new THREE.Matrix4(); this.hide = new THREE.Matrix4().makeScale(0, 0, 0);
    FIELDS.forEach((f, k) => this.fields.setMatrixAt(k, this.hide));
    this.wafer.add(this.fields);
    g.add(rodY(1.0, .3, MAT.iron, 0, 2.55, 0)); g.add(rodY(.1, .34, MAT.brass, 0, 2.03, 0));
    g.add(box(1.04, .03, 1.32, new THREE.MeshStandardMaterial({ color: 0xc9d6e2, metalness: .2, roughness: .05, transparent: true, opacity: .7 }), 0, 3.15, 0));
    g.add(box(1.2, .35, 1.5, MAT.iron, 0, 3.5, 0));
    g.add(box(.2, 3.4, .2, MAT.iron, -1.85, 1.9, -1.4)); g.add(box(1.9, .12, .12, MAT.iron, -.95, 3.5, -1.4)); g.add(box(.12, .12, 1.4, MAT.iron, -.03, 3.5, -.7));
    const bg = new THREE.CylinderGeometry(.24, .1, 1.66, 4, 1, true); bg.rotateY(PI / 4);
    this.beamM = new THREE.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    g.add(new THREE.Mesh(bg, this.beamM)); g.children[g.children.length - 1].position.y = 1.15;
    lab(this, 'reticle', [.75, 3.15, 0]); lab(this, 'lens', [.6, 2.4, 0]); lab(this, 'wafer', [-1.2, .5, 1.2], { obj: null });
  },
  update(t){
    const per = .085, t0 = .6, k = clamp(Math.floor((t - t0) / per), -1, FIELDS.length - 1);
    const active = t > t0 && (t - t0) / per < FIELDS.length;
    const f = active ? ((t - t0) / per) % 1 : 1;
    const cur = FIELDS[Math.max(0, k)], prev = FIELDS[Math.max(0, k - 1)];
    const m = ease(seg(f, 0, .45));
    const px = k < 0 ? FIELDS[0].x : lerp(prev.x, cur.x, k ? m : 1), pz = k < 0 ? FIELDS[0].z : lerp(prev.z, cur.z, k ? m : 1);
    this.wafer.position.set(-px, 0, -pz);
    const flash = active && f > .5 ? Math.sin(PI * seg(f, .5, 1)) : 0;
    this.beamM.opacity = .1 + .55 * flash;
    const shown = active ? (f > .75 ? k + 1 : k) : (t > t0 ? FIELDS.length : 0);
    for (let q = 0; q < FIELDS.length; q++){
      if (q < shown){ this.mtx.makeTranslation(FIELDS[q].x, .335, FIELDS[q].z); this.fields.setMatrixAt(q, this.mtx); } else this.fields.setMatrixAt(q, this.hide);
    }
    this.fields.instanceMatrix.needsUpdate = true;
    readout(`exposures  ${H_(Math.max(0, shown))} of ${FIELDS.length}\n${D_('each one 26 × 33 mm, to scale')}\n${D_('wafer: 300 mm across')}`);
  }
});

/* 12 */
const DEFECTS = (() => { const r = rng(42), a = []; for (let i = 0; i < 36; i++){ const ang = r() * TAU, rad = 144 * Math.sqrt(r()); a.push([Math.cos(ang) * rad, Math.sin(ang) * rad]); } return a; })();
function dieGrid(wmm, hmm){ const out = [], lim = 148; for (let y = -Math.ceil(150 / hmm) * hmm; y < 150; y += hmm) for (let x = -Math.ceil(150 / wmm) * wmm; x < 150; x += wmm){ if ([[x, y], [x + wmm, y], [x, y + hmm], [x + wmm, y + hmm]].every(([a, b]) => Math.hypot(a, b) < lim)) out.push({ x, y, w: wmm, h: hmm }); } return out; }
SCENES.push({
  title: 'Why bigger is riskier',
  text: 'Every wafer picks up a few random flaws, and a flaw usually spoils the die it lands on. The same flaws fall on both wafers here. Small dies lose about one in ten. Dies at the reticle limit lose about four in ten. Big GPUs soften this by switching off damaged sections, but the loss is still why giant chips cost so much.',
  dur: 8, cam: [[0, 6.2, 4.4], [0, 0, .35]],
  build(g){
    g.add(box(6.6, .2, 3.6, MAT.iron, 0, -.1, 0));
    const S = 1.35 / 150;
    this.sets = [[-1.6, dieGrid(13, 16.5), 'small dies'], [1.6, dieGrid(26, 33), 'reticle-size dies']].map(([cx, dies, name]) => {
      g.add(mk(new THREE.CylinderGeometry(1.36, 1.36, .03, 96), MAT.silicon, cx, .015, 0));
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .35, metalness: .3 }), dies.length);
      const mtx = new THREE.Matrix4();
      dies.forEach((d, q) => { mtx.compose(new THREE.Vector3(cx + (d.x + d.w / 2) * S, .04, (d.y + d.h / 2) * S), new THREE.Quaternion(), new THREE.Vector3(d.w * S - .012, .012, d.h * S - .012)); im.setMatrixAt(q, mtx); });
      g.add(im);
      lab(this, name, [cx, .1, -1.6]);
      return { cx, dies, im, S };
    });
    this.good = new THREE.Color(0xc9923f); this.bad = new THREE.Color(0x4a1d1a);
    this.dots = DEFECTS.map(() => { const m = mk(new THREE.SphereGeometry(.035, 12, 8), new THREE.MeshStandardMaterial({ color: 0xff6a5c, emissive: 0xff3b2e, emissiveIntensity: 1.2 })); g.add(m); return m; });
    this.dots2 = DEFECTS.map(() => { const m = this.dots[0].clone(); g.add(m); return m; });
  },
  update(t){
    const T = k => .8 + k * .11;
    const landed = DEFECTS.filter((_, k) => t > T(k) + .25).length;
    const lines = [];
    this.sets.forEach(({ cx, dies, im, S }, w) => {
      let good = 0;
      dies.forEach((d, q) => {
        const hit = DEFECTS.slice(0, landed).some(([x, y]) => x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h);
        if (!hit) good++; im.setColorAt(q, hit ? this.bad : this.good);
      });
      im.instanceColor.needsUpdate = true;
      const dots = w ? this.dots2 : this.dots;
      DEFECTS.forEach(([x, y], k) => { const f = seg(t, T(k), T(k) + .25); dots[k].visible = f > 0; dots[k].position.set(cx + x * S * 150 / 144 * 144 / 150, .06 + 1.2 * (1 - f * f), y * S); });
      lines.push(`${w ? 'reticle-size' : 'small       '}  ${String(good).padStart(3)} of ${dies.length} good  ${H_(Math.round(100 * good / dies.length) + '%')}`);
    });
    readout(`flaws landed  ${landed} of ${DEFECTS.length}\n${lines.join('\n')}`);
  }
});

/* 13 */
SCENES.push({
  title: 'Blackwell', free: true,
  text: 'Nvidia wanted more transistors than one exposure can print, so Blackwell uses two dies, each as large as the reticle allows. A link called NV-HBI joins them at 10 terabytes per second, fast enough that software sees one GPU with 208 billion transistors. Each is a switch like the relay lever in step 10, with no moving parts.',
  dur: 14, cam: [[0, 5.2, 5.0], [0, 0, .1]],
  build(g){
    this.pkg = new THREE.Group(); g.add(this.pkg);
    const P = this.pkg;
    P.add(box(4.8, .12, 3.1, new THREE.MeshStandardMaterial({ color: 0x23282c, roughness: .6, metalness: .2 }), 0, .06, 0));
    const dieTex = canvasTex(256, 320, (x, w, h) => { x.fillStyle = '#2f3b4c'; x.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 260; i++){ x.fillStyle = `rgba(${150 + r() * 80},${170 + r() * 60},${200 + r() * 50},${.05 + r() * .12})`; x.fillRect(Math.floor(r() * 16) * 16, Math.floor(r() * 20) * 16, 15, 15); } x.strokeStyle = 'rgba(200,220,240,.12)'; for (let i = 0; i <= w; i += 16){ x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); } for (let i = 0; i <= h; i += 16){ x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); } });
    const dm = new THREE.MeshStandardMaterial({ map: dieTex, metalness: .75, roughness: .22 });
    this.d1 = box(1.4, .07, 1.78, dm, -.73, .155, 0); this.d2 = box(1.4, .07, 1.78, dm, .73, .155, 0); P.add(this.d1, this.d2);
    const hm = new THREE.MeshStandardMaterial({ color: 0x40464e, metalness: .6, roughness: .35 });
    [-2.0, 2.0].forEach(x => [-.72, -.24, .24, .72].forEach(z => P.add(box(.5, .2, .4, hm, x, .22, z))));
    this.parts = []; const r = rng(3);
    const pm = new THREE.MeshBasicMaterial({ color: 0xffc56a });
    for (let i = 0; i < 46; i++){ const m = new THREE.Mesh(new THREE.SphereGeometry(.022, 8, 6), pm); m.userData = { z: -.85 + r() * 1.7, ph: r(), dir: i % 2 ? 1 : -1, sp: .6 + r() * .6 }; P.add(m); this.parts.push(m); }
    const pts = [[-1.5, -.97], [1.5, -.97], [1.5, .97], [-1.5, .97]].map(([x, z]) => new THREE.Vector3(x, .2, z));
    this.outlineM = new THREE.LineBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0 });
    P.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), this.outlineM));
    // finale: the lever from step 6
    this.fin = new THREE.Group(); g.add(this.fin);
    this.fin.add(board(1.6, 1.0)); this.fin.add(box(.3, .5, .3, MAT.woodDark, 0, .25, 0));
    this.flm = glowing(MAT.brass);
    this.flev = new THREE.Group(); this.flev.position.set(0, .52, 0); this.flev.add(box(.09, .8, .09, this.flm, 0, .4, 0)); this.flev.add(mk(new THREE.SphereGeometry(.1, 20, 14), this.flm, 0, .82, 0)); this.fin.add(this.flev);
    lab(this, 'die 1', [-.73, .3, 0], { when: t => t < 8 }); lab(this, 'die 2', [.73, .3, 0], { when: t => t < 8 });
    lab(this, 'HBM memory', [-2.0, .4, -1.15], { when: t => t < 8 });
    lab(this, 'NV-HBI  10 TB/s', [0, .3, -1.2], { when: t => t > 2.2 && t < 8, hot: () => true });
  },
  update(t){
    const sl = 1 - ease(seg(t, .3, 1.9));
    this.d1.position.x = -.73 - .3 * sl; this.d2.position.x = .73 + .3 * sl;
    const br = ease(seg(t, 1.9, 2.5));
    this.parts.forEach(m => { const { z, ph, dir, sp } = m.userData; const f = ((t * sp + ph) % 1); m.position.set(dir * (-.22 + .44 * f), .2, z); m.visible = br > .05; m.scale.setScalar(br); });
    this.outlineM.opacity = ease(seg(t, 3.6, 4.3)) * .9;
    const out = ease(seg(t, 7.8, 8.8)), inn = ease(seg(t, 8.6, 9.6));
    fadeIn(this.pkg, 1 - out); fadeIn(this.fin, inn);
    this.fin.position.set(0, .2, .2); this.fin.scale.setScalar(Math.max(.001, inn * 1.1));
    // the lever snaps from stop to stop like the latch in step 6: slow off one stop, thrown across, a bounce on the other
    const HP = PI / 4.2, n = Math.floor((t - 8.6) / HP), go = n < 0 ? 0 : snapOver(t - 8.6 - n * HP, .16, 25, .07);
    const fz = n % 2 ? -.38 + .76 * go : .38 - .76 * go;
    this.flev.rotation.z = fz; glow(this.flm, fz < 0 ? .7 : 0);
    readout(t < 3.6 ? `two dies, each at the reticle limit\n${t > 2 ? H_('joined by NV-HBI: 10 TB/s') : ' '}\n ` : t < 8 ? `software sees ${H_('one GPU')}\n208 billion transistors\n8 stacks of HBM memory` : `${H_('208 billion')} switches\neach one flipping on and off\n `);
    big(`× 208,000,000,000<small>the switch from step 10, in silicon</small>`, t > 9.2);
  }
});

/* ---------- player ---------- */
const root = new THREE.Group(); world.add(root);
const track = $('track');
SCENES.forEach((s, i) => { const b = document.createElement('button'); b.className = 'seg'; b.setAttribute('aria-label', `Step ${i + 1}: ${s.title}`); b.innerHTML = '<i><b></b></i>'; b.onclick = () => go(i); track.appendChild(b); });
const fills = [...track.querySelectorAll('b')], segs = [...track.querySelectorAll('.seg')];
const LEN = SCENES.map(s => Math.max(s.dur, s.text.split(' ').length * .3 + 2));
let idx = 0, t = 0, playing = true, last = null;

function ensure(s){ if (!s.g){ s.g = new THREE.Group(); s.build(s.g); root.add(s.g); } }
function resize(){
  const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
function setText(){
  const s = SCENES[idx];
  $('num').textContent = `${String(idx + 1).padStart(2, '0')} / ${SCENES.length}`;
  $('title').textContent = s.title; $('cap').textContent = s.text;
  for (const el of [$('title'), $('cap')]){ el.classList.remove('fade'); void el.offsetWidth; el.classList.add('fade'); }
  segs.forEach((b, i) => i === idx ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
}
function go(i){
  const n = clamp(i, 0, SCENES.length - 1);
  SCENES.forEach(s => { if (s.g) s.g.visible = false; hideLabels(s); });
  idx = n; t = 0; ensure(SCENES[idx]); SCENES[idx].g.visible = true;
  big('', false); readout('');
  cv.style.transition = 'none'; cv.style.opacity = '0'; void cv.offsetWidth; cv.style.transition = ''; requestAnimationFrame(() => { cv.style.opacity = '1'; });
  setText(); setBtn();
}
function setBtn(){
  const ended = idx === SCENES.length - 1 && t >= LEN[idx];
  $('playLabel').textContent = playing ? 'Pause' : ended ? 'Replay' : 'Play';
  $('play').setAttribute('aria-label', $('playLabel').textContent);
  $('playIcon').innerHTML = playing ? '<path d="M4 2h3v12H4zM9 2h3v12H9z"/>' : '<path d="M4 2l10 6-10 6z"/>';
  $('pz').classList.toggle('on', !playing && !ended);
}
function toggle(){
  if (!playing && idx === SCENES.length - 1 && t >= LEN[idx]){ playing = true; go(0); return; }
  playing = !playing; setBtn();
}
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
function render(){
  const s = SCENES[idx];
  const st = s.free ? t : Math.min(t, s.dur);
  s.update(st);
  const [p, q] = s.cam;
  camTgt.set(...q); camPos.set(...p).sub(camTgt);
  camPos.applyAxisAngle(new THREE.Vector3(0, 1, 0), .07 * Math.sin(t * .22));
  camera.position.copy(camTgt).add(camPos); camera.lookAt(camTgt);
  renderer.render(world, camera);
  placeLabels(s, st);
}
function tick(ts){
  if (last == null) last = ts;
  const dt = Math.min(.05, (ts - last) / 1000); last = ts;
  if (playing){
    t += dt;
    if (t >= LEN[idx]){
      if (idx < SCENES.length - 1) go(idx + 1);
      else { t = LEN[idx]; playing = false; setBtn(); }
    }
  }
  render();
  fills.forEach((f, i) => f.style.width = (i < idx ? 100 : i > idx ? 0 : 100 * Math.min(1, t / LEN[idx])) + '%');
  requestAnimationFrame(tick);
}
$('prev').onclick = () => go(t > 1.5 ? idx : idx - 1);
$('next').onclick = () => { if (idx < SCENES.length - 1) go(idx + 1); };
$('play').onclick = toggle;
$('stage').onclick = toggle;
document.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
  if (e.key === 'ArrowRight'){ if (idx < SCENES.length - 1) go(idx + 1); e.preventDefault(); }
  else if (e.key === 'ArrowLeft'){ go(t > 1.5 ? idx : idx - 1); e.preventDefault(); }
  else if (e.key === ' '){ toggle(); e.preventDefault(); }
});
new ResizeObserver(resize).observe(cv);
window.__seek = (i, tm) => { playing = false; go(i); t = tm; setBtn(); resize(); render(); };

try { await Promise.race([document.fonts.load(`600 80px ${MONO}`), new Promise(r => setTimeout(r, 1500))]); } catch (e) {}
resize(); go(0); requestAnimationFrame(tick);
