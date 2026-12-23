import * as THREE from 'three';
import * as M from './models.js';
import * as A from './audio.js';
import * as W from './wild.js';
import * as B from './build.js';
const { mat, add, ball, pill, block } = M;
const $ = id => document.getElementById(id);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a), pickOne = a => a[(Math.random() * a.length) | 0];
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;

// ─── Stage ───────────────────────────────────────────────────
const TABLET = /Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && matchMedia('(pointer: coarse)').matches);
M.setDetail(!TABLET);
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.35, 150);
const hemi = new THREE.HemisphereLight(0xffffff, 0x9fc48a, 1.7);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.1);
sun.position.set(-7, 15, 9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
scene.add(hemi, sun, sun.target);

/** Little pictures of the models, used on buttons. They have their own small canvas so the game never flickers. */
const snapper = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); snapper.setPixelRatio(1); let snapW = 0;
const snapS = new THREE.Scene(), snapC = new THREE.PerspectiveCamera(30, 1, 0.1, 60); { snapS.add(new THREE.HemisphereLight(0xffffff, 0xd8c8b8, 2.4)); const d = new THREE.DirectionalLight(0xffffff, 1.7); d.position.set(-2, 4, 5); snapS.add(d); }
function snap(obj, look, dist, w = 200, up = 0.12, side = 0.25) {
  snapS.add(obj); snapC.position.set(look.x + dist * side, look.y + dist * up, look.z + dist); snapC.lookAt(look);
  if (w !== snapW) { snapper.setSize(w, w, false); snapW = w; } snapper.render(snapS, snapC);
  const url = snapper.domElement.toDataURL(); M.free(obj); return url;
}
// Pictures are drawn one per frame, so opening a page of them never freezes a slow tablet.
const snapQ = []; const later = (img, make) => { snapQ.push([img, make]); };
/** Quality steps down by itself if the tablet is struggling: 0 = everything, 3 = lightest. */
let quality = TABLET ? 1 : 0; const deco = [];
function setQuality(q) { quality = q; const sh = q < 1; if (renderer.shadowMap.enabled !== sh) { renderer.shadowMap.enabled = sh; sun.castShadow = sh; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); } for (const d of deco) d.visible = q < 3; if (scene.fog) { scene.fog.near = q < 2 ? 26 : 18; scene.fog.far = q < 2 ? 78 : 46; } resize(); }
let slowT = 0, frames = 0;
function watchSpeed(ms) { // average over about two seconds of play
  if (ms > 250) { slowT = frames = 0; return; } slowT += ms; if (++frames < 90) return; const avg = slowT / frames; slowT = frames = 0; if (avg > 24 && quality < 3) setQuality(quality + 1);
}
let portrait = false;
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, [2, 1.5, 1, 0.75][quality])); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; portrait = camera.aspect < 1; camera.updateProjectionMatrix();
}

// ─── The island ──────────────────────────────────────────────
const R = 16.5, world = new THREE.Group(); scene.add(world);
const solid = []; // round things you walk around: [x, z, r]
const lamps = [], movable = []; // movable: things that step aside when they would block a close-up
const still = new THREE.Group(), blobs = []; world.add(still); // everything in here never moves, and is merged into one piece
const put = (o, x, z, ry = 0, r = 0, home = still) => { o.position.set(x, 0, z); o.rotation.y = ry; home.add(o); if (r) { solid.push([x, z, r]); blobs.push([x, z, r * 1.25]); } return o; };
const blobMat = new THREE.MeshBasicMaterial({ color: 0x2c5a34, transparent: true, opacity: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), blobGeo = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
const polar = (deg, r) => { const a = deg * Math.PI / 180; return [Math.sin(a) * r, -Math.cos(a) * r]; };
const PLOTS = [-27, 27, -52, 52, -77, 77].map(d => { const [x, z] = polar(d, 11.3); return { x, z, ry: Math.atan2(-x, -z) }; });
const GARDEN = V(-8, 0, 5.2), SHOP = V(8, 0, 5.2), POND = V(-2.6, 0, 11.2), LAWN = V(2.2, 0, 5), BELLS = V(0, 0, -3.6), PLAZA = V(0, 0, 0.6);
const BUSHES = [[-4.6, -3.6, 'red', 0xe2402e, 'like a strawberry'], [4.7, -3.8, 'yellow', 0xffd02e, 'like the sun'], [6.6, 0.4, 'blue', 0x3f7fe8, 'like the sky'], [-6.2, 0.6, 'white', 0xffffff, 'like snow'], [4.2, 10, 'orange', 0xff8a1e, 'like a carrot']].map(([x, z, name, col, like]) => { const g = put(M.bake(M.bush(col)), x, z, rnd(-0.3, 0.3), 0.85, world); movable.push(g); return { g, x, z, name, like, p: V(x, 0, z) }; });
put(M.cottage(), 0, -11.4, 0, 2.1);
// stepping-stone paths from the middle to every place
{
  const spots = [], go = (x, z, stop) => { const d = Math.hypot(x, z - 0.6); for (let k = 1.9; k < d - stop; k += 0.86) spots.push([x * k / d + rnd(-0.13, 0.13), 0.6 + (z - 0.6) * k / d + rnd(-0.13, 0.13), rnd(0.3, 0.42)]); };
  go(0, -11, 1.8); go(GARDEN.x, GARDEN.z, 2.2); go(SHOP.x, SHOP.z, 2.2); go(POND.x, POND.z, 2.3); for (const p of PLOTS) go(p.x, p.z, 2.4);
  for (let r = 0.75; r < 2; r += 0.55) for (let i = 0; i < r * 9; i++) { const a = i / Math.floor(r * 9 + 0.99) * 6.283 + r; spots.push([Math.cos(a) * r, 0.6 + Math.sin(a) * r, 0.24]); }
  for (let i = spots.length - 1; i >= 0; i--) if (spots.some(([x, z, r], j) => j < i && Math.hypot(x - spots[i][0], z - spots[i][1]) < (r + spots[i][2]) * 0.94)) spots.splice(i, 1); // stones never overlap, so they never flicker
  const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.08, 0.09, TABLET ? 8 : 12), new THREE.MeshLambertMaterial({ }), spots.length), o = new THREE.Object3D();
  spots.forEach(([x, z, r], i) => { o.position.set(x, 0.02 + (i % 5) * 0.004, z); o.rotation.y = rnd(0, 6); o.scale.set(r, 1, r * rnd(0.8, 1)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color(pickOne([0xf4e6c8, 0xe9d6b2, 0xf9efd8, 0xdccbae]))); });
  im.receiveShadow = true; world.add(im);
}
const wild = W.makeWild({ scene, low: TABLET, solid, movable, blobMat, blobGeo }), floor = W.floor;
const appleTrees = [];
const farFromThings = (x, z, m) => Math.hypot(x, z - 0.6) > 2.6 && [GARDEN, SHOP, POND].every(p => Math.hypot(x - p.x, z - p.z) > 2.6 + m) && PLOTS.every(p => Math.hypot(x - p.x, z - p.z) > 2.3 + m) && BUSHES.every(p => Math.hypot(x - p.x, z - p.z) > 1 + m);
// flowers and grass tufts
{
  const cols = [0xffffff, 0xffd34d, 0x7fa8f5, 0xe2604a, 0xb79af0, 0xff9a3d], pts = [];
  for (let i = 0; i < 900 && pts.length < (TABLET ? 130 : 230); i++) { const a = rnd(0, 6.283), r = Math.sqrt(Math.random()) * (R - 0.7), x = Math.cos(a) * r, z = Math.sin(a) * r; if (farFromThings(x, z, -0.4)) pts.push([x, z]); }
  const o = new THREE.Object3D(), im = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, n); world.add(q); return q; };
  const petal = im(new THREE.SphereGeometry(1, 5, 2), new THREE.MeshLambertMaterial({ }), pts.length * 5), eye = im(new THREE.SphereGeometry(0.045, 5, 3), mat(0xffb52e), pts.length), stem = im(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 3, 1, true), mat(0x4fa35a), pts.length);
  deco.push(petal, eye, stem);
  pts.forEach(([x, z], i) => { const c = new THREE.Color(cols[i % 6]); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.position.set(x, 0.1, z); o.updateMatrix(); stem.setMatrixAt(i, o.matrix); o.position.y = 0.215; o.updateMatrix(); eye.setMatrixAt(i, o.matrix);
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; o.position.set(x + Math.cos(a) * 0.062, 0.2, z + Math.sin(a) * 0.062); o.scale.set(0.05, 0.025, 0.05); o.updateMatrix(); petal.setMatrixAt(i * 5 + k, o.matrix); petal.setColorAt(i * 5 + k, c); } });
}
{ // trees round the edge, with a few lanterns
  const cols = [0x5cba66, 0x3fa77a, 0xf2b63c, 0x7cc860, 0xfff0dd, 0x4db08a, 0xee8f45];
  [-14, 14, -40, 40, -64, 64, -90, 90, -106, 106, -146, 128, 150].forEach((d, i) => { const [x, z] = polar(d, Math.abs(d) > 120 ? 14.2 : 14.6); const s = rnd(0.95, 1.15), apple = [2, 3, 6, 9, 10, 12].includes(i), t = put(M.tree(apple ? 0x5cba66 : cols[i % 7], s), x, z, rnd(0, 6), 0.6); if (apple) { M.apples(t); appleTrees.push({ p: V(x, 0, z), s }); } });
  [[-2.7, -1.5, 0], [2.7, -1.5, Math.PI], [-2.9, 3, 0], [2.9, 3, Math.PI], [-5.6, 7.4, 0], [5.6, 7.4, Math.PI], [-2.6, -8.4, 0], [2.6, -8.4, Math.PI]].forEach(([x, z, r], i) => { const l = put(M.bake(M.lantern([0xff8f4a, 0xffd34d, 0x6cc4c4, 0xffd34d][i % 4])), x, z, r + Math.PI, 0.3, world); lamps.push(l.userData.glow); movable.push(l); });
}
// Luna's garden: three beds
const FOODS = { berry: 'strawberries', carrot: 'carrots', fish: 'fish' };
function foodModel(k) {
  const g = new THREE.Group();
  if (k === 'berry') { ball(g, 0xe0382e, 0.15, 0, 0, 0, 1, 1.2, 1); add(g, new THREE.ConeGeometry(0.12, 0.17, 14), 0xe0382e, 0, -0.13, 0).rotation.x = Math.PI; for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.06 - i * 0.022; ball(g, 0xffe08a, 0.014, Math.cos(a) * 0.145, y, Math.sin(a) * 0.145); } for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; ball(g, 0x4fa84f, 0.06, Math.cos(a) * 0.07, 0.17, Math.sin(a) * 0.07, 1.2, 0.35, 0.8).rotation.y = -a; } }
  if (k === 'carrot') { const c = add(g, new THREE.ConeGeometry(0.11, 0.42, 16), 0xff8b2c, 0, -0.06, 0); c.rotation.x = Math.PI; for (const y of [0.05, -0.04, -0.12]) { const t = add(g, new THREE.TorusGeometry(0.085 + y * 0.22, 0.008, 5, 16), 0xe0701a, 0, y, 0); t.rotation.x = Math.PI / 2; } for (const a of [-0.45, 0, 0.45]) { const l = pill(g, 0x57b85e, 0.028, 0.18, a * 0.2, 0.26, 0); l.rotation.z = -a; } }
  if (k === 'fish') { ball(g, 0x4aa3df, 0.15, 0, 0, 0, 0.6, 0.85, 1.35); ball(g, 0xd9f0fb, 0.12, 0, -0.045, 0.02, 0.6, 0.65, 1.35); const t = add(g, new THREE.ConeGeometry(0.12, 0.17, 4), 0x2f82c4, 0, 0, -0.25); t.rotation.x = Math.PI / 2; t.scale.x = 0.3; for (const s of [-1, 1]) { ball(g, 0xffffff, 0.034, s * 0.075, 0.035, 0.1); ball(g, 0x2a1a28, 0.02, s * 0.098, 0.035, 0.112); } }
  return M.bake(g);
}
const beds = {};
['berry', 'carrot', 'fish'].forEach((k, i) => {
  const g = put(new THREE.Group(), GARDEN.x - 0.6 + (i - 1) * 0.35, GARDEN.z + (i - 1) * 2.1, 0.35, 0.95);
  if (k === 'fish') {
    add(g, new THREE.CylinderGeometry(0.66, 0.54, 0.62, 26), 0xb07a4a, 0, 0.31, 0); for (const y of [0.14, 0.5]) { const t = add(g, new THREE.TorusGeometry(0.6 + y * 0.1, 0.035, 8, 30), 0x7d8f9c, 0, y, 0); t.rotation.x = Math.PI / 2; }
    add(g, new THREE.CylinderGeometry(0.6, 0.6, 0.04, 26), 0x7fd3ee, 0, 0.64, 0);
  } else {
    block(g, 0xb07a4a, 1.7, 0.3, 1.25, 0, 0.15, 0, 0.08); block(g, 0x7a5138, 1.5, 0.1, 1.05, 0, 0.29, 0, 0.05);
    for (const x of [-0.5, 0, 0.5]) for (let q = 0; q < 5; q++) { const a = q / 5 * 6.283; ball(g, q % 2 ? 0x57b85e : 0x6cc86a, 0.15, x + Math.cos(a) * 0.13, 0.42, Math.sin(a) * 0.13, 1, 0.7, 1); }
  }
  const live = new THREE.Group(); live.position.copy(g.position); live.rotation.copy(g.rotation); world.add(live);
  const items = [-0.5, 0, 0.5].map((x, n) => { const f = foodModel(k); f.position.set(k === 'fish' ? x * 0.55 : x, k === 'berry' ? 0.6 : k === 'carrot' ? 0.56 : 0.72, k === 'fish' ? (n % 2) * 0.25 - 0.1 : 0.12); if (k === 'fish') f.rotation.y = n * 1.2 - 1; f.scale.setScalar(1.25); f.userData.home = f.position.clone(); live.add(f); return f; });
  beds[k] = { g, items, p: V(g.position.x, 0, g.position.z) };
});
{ // Milo's building shed: a workbench and a tidy crate
  const g = put(new THREE.Group(), SHOP.x + 0.5, SHOP.z, -0.9, 1.5);
  for (const [x, z] of [[-1.3, -0.8], [1.3, -0.8], [-1.3, 0.8], [1.3, 0.8]]) pill(g, 0x9a6a48, 0.08, 1.9, x, 1, z);
  for (let i = 0; i < 6; i++) { const s = block(g, i % 2 ? 0x4c9fe8 : 0xfffaf2, 0.53, 0.12, 2.1, -1.32 + i * 0.53, 2.12 + (i % 2) * 0.01, 0, 0.05); s.rotation.x = 0.1; }
  block(g, 0xc89058, 1.9, 0.14, 0.8, 0, 0.78, -0.2, 0.05); for (const x of [-0.75, 0.75]) block(g, 0xa8713f, 0.16, 0.72, 0.6, x, 0.36, -0.2, 0.04);
  pill(g, 0x9a6a48, 0.035, 0.34, -0.3, 0.92, -0.1).rotation.set(Math.PI / 2, 0, 0.7); block(g, 0x7d8f9c, 0.24, 0.11, 0.11, -0.42, 0.93, 0.02, 0.03);
  block(g, 0xffc531, 0.55, 0.16, 0.24, 0.45, 0.92, -0.2, 0.05); block(g, 0xe2604a, 0.5, 0.34, 0.34, 1.05, 0.2, 0.95, 0.05); pill(g, 0x7a3a2c, 0.03, 0.2, 1.05, 0.44, 0.95).rotation.z = Math.PI / 2;
}
{ // pond with reeds, lilies and a wash tub
  const g = put(new THREE.Group(), POND.x, POND.z, 0, 0);
  const w = add(g, new THREE.CylinderGeometry(1.75, 1.75, 0.06, 40), 0x63c8e6, -0.9, 0.02, 0.5); w.scale.z = 0.72; w.castShadow = false; solid.push([POND.x - 0.9, POND.z + 0.5, 1.6]);
  for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283; ball(g, [0xc9c3bb, 0xb5b0ac, 0xdcd6cc][i % 3], rnd(0.17, 0.25), -0.9 + Math.cos(a) * 1.8, 0.05, 0.5 + Math.sin(a) * 1.3, 1.2, 0.7, 1); }
  for (const [x, z] of [[-1.6, 0.3], [-0.5, 0.9]]) { ball(g, 0x4fae63, 0.24, x, 0.06, z, 1, 0.12, 1); ball(g, 0xffffff, 0.09, x, 0.12, z, 1, 0.7, 1); ball(g, 0xffd34d, 0.04, x, 0.18, z); }
  for (let i = 0; i < 6; i++) { pill(g, 0x4a9a58, 0.02, 0.7, -2.5 + i * 0.12, 0.4, -0.2 + (i % 3) * 0.13); if (i % 2) pill(g, 0x8a5a3e, 0.045, 0.14, -2.5 + i * 0.12, 0.85, -0.2 + (i % 3) * 0.13); }
}
const tub = new THREE.Group(); { add(tub, new THREE.CylinderGeometry(0.72, 0.6, 0.34, 28, 1, true), new THREE.MeshLambertMaterial({ color: 0xd9a066, side: 2 }), 0, 0.17, 0); const t = add(tub, new THREE.TorusGeometry(0.72, 0.05, 8, 30), 0xb07a4a, 0, 0.34, 0); t.rotation.x = Math.PI / 2; add(tub, new THREE.CylinderGeometry(0.66, 0.66, 0.02, 26), 0x9fe0f2, 0, 0.2, 0); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; ball(tub, 0xffffff, rnd(0.09, 0.15), Math.cos(a) * 0.55, 0.26, Math.sin(a) * 0.55); } put(tub, POND.x + 1.75, POND.z - 0.6); solid.push([POND.x + 1.75, POND.z - 0.6, 0.8]); }
const TUB = V(POND.x + 1.75, 0, POND.z - 0.6);
// five bells on a wooden arch
const bells = [];
{
  const g = put(new THREE.Group(), BELLS.x, BELLS.z), live = put(new THREE.Group(), BELLS.x, BELLS.z, 0, 0, world);
  for (const x of [-1.75, 1.75]) { pill(g, 0x8a4a34, 0.09, 1.6, x, 0.85, 0); solid.push([BELLS.x + x, BELLS.z, 0.35]); }
  block(g, 0xa8573c, 4.3, 0.15, 0.22, 0, 1.78, 0, 0.07); block(g, 0x8a4a34, 3.7, 0.1, 0.16, 0, 1.55, 0, 0.04);
  [0xe2604a, 0xffc531, 0x57b85e, 0x4c9fe8, 0x8a5fd6].forEach((c, i) => {
    const v = new THREE.Group(); v.position.set(-1.28 + i * 0.64, 1.5, 0); live.add(v); const m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0 });
    pill(v, 0xf4e6c8, 0.012, 0.16, 0, -0.08, 0); const s = 1.1 - i * 0.07; add(v, new THREE.SphereGeometry(0.17 * s, 20, 12, 0, 7, 0, Math.PI / 2), m, 0, -0.33, 0); add(v, new THREE.CylinderGeometry(0.17 * s, 0.24 * s, 0.24 * s, 22), m, 0, -0.33 - 0.12 * s, 0); ball(v, 0x6b4a3a, 0.05, 0, -0.62 * s, 0); M.bake(v);
    bells.push({ v, m, i, swing: 0 });
  });
}

M.bake(still); still.traverse(o => { o.castShadow = false; });
{ const im = new THREE.InstancedMesh(blobGeo, blobMat, blobs.length), o = new THREE.Object3D(); blobs.forEach(([x, z, r], i) => { o.position.set(x + 0.18, 0.012 + i * 0.0004, z - 0.1); o.scale.set(r, 1, r * 0.85); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.renderOrder = 1; world.add(im); }

// ─── Moon, stars and time of day ─────────────────────────────
function drawMoon(c, x, y, r, open, blink = 0) {
  c.save(); c.translate(x, y);
  const g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.2, 0, 0, r); g.addColorStop(0, '#fffbe6'); g.addColorStop(1, '#ffe08c');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.fillStyle = 'rgba(238,190,92,.35)'; for (const [a, b, q] of [[-0.62, -0.42, 0.15], [0.6, -0.55, 0.11], [0.68, 0.38, 0.13], [-0.45, 0.66, 0.1], [0.05, -0.76, 0.08]]) { c.beginPath(); c.arc(a * r, b * r, q * r, 0, 7); c.fill(); }
  const k = clamp(open * (1 - blink), 0, 1);
  for (const s of [-1, 1]) {
    c.save(); c.translate(s * r * 0.34, -r * 0.02); const w = r * 0.21, h = w * 1.2;
    if (k > 0.04) {
      c.beginPath(); c.ellipse(0, 0, w, h, 0, 0, 7); c.fillStyle = '#fff'; c.fill(); c.clip();
      c.fillStyle = '#4c78d8'; c.beginPath(); c.arc(0, h * 0.08, w * 0.76, 0, 7); c.fill(); c.fillStyle = '#35233f'; c.beginPath(); c.arc(0, h * 0.08, w * 0.45, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(w * 0.26, -h * 0.16, w * 0.22, 0, 7); c.fill();
      c.fillStyle = '#ffd673'; c.fillRect(-w * 1.2, -h * 1.1, w * 2.4, h * 2.1 * (1 - k)); c.strokeStyle = '#8a5a3e'; c.lineWidth = r * 0.04; c.beginPath(); c.moveTo(-w * 1.1, -h * 1.1 + h * 2.1 * (1 - k)); c.lineTo(w * 1.1, -h * 1.1 + h * 2.1 * (1 - k)); c.stroke();
    } else { c.strokeStyle = '#8a5a3e'; c.lineWidth = r * 0.055; c.lineCap = 'round'; c.beginPath(); c.arc(0, -h * 0.25, w * 0.95, 0.35, Math.PI - 0.35); c.stroke(); }
    c.restore();
    c.fillStyle = 'rgba(240,140,96,.5)'; c.beginPath(); c.ellipse(s * r * 0.58, r * 0.3, r * 0.13, r * 0.085, 0, 0, 7); c.fill();
  }
  c.strokeStyle = '#8a5a3e'; c.lineWidth = r * 0.045; c.lineCap = 'round'; c.beginPath(); c.arc(0, r * 0.26, r * (0.1 + open * 0.08), 0.25, Math.PI - 0.25); c.stroke();
  c.restore();
}
const moonCv = document.createElement('canvas'); moonCv.width = moonCv.height = 512; const moonTex = new THREE.CanvasTexture(moonCv); moonTex.colorSpace = THREE.SRGBColorSpace;
const moonS = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, transparent: true, fog: false, depthWrite: false, depthTest: false })); moonS.renderOrder = -5; void 0; moonS.scale.set(11, 11, 1); moonS.position.set(0, 19, -40); scene.add(moonS);
let moonOpen = 0, moonShown = -1;
function paintMoon(force) {
  const blink = night > 0.5 && (clock % 5 > 4.86) ? 1 : 0, key = Math.round(moonOpen * 200) + blink * 1000;
  if (key === moonShown && !force) return; moonShown = key;
  const c = moonCv.getContext('2d'); c.clearRect(0, 0, 512, 512); const h = c.createRadialGradient(256, 256, 170, 256, 256, 256); h.addColorStop(0, 'rgba(255,236,170,.65)'); h.addColorStop(1, 'rgba(255,236,170,0)'); c.fillStyle = h; c.fillRect(0, 0, 512, 512); drawMoon(c, 256, 256, 188, moonOpen, blink); moonTex.needsUpdate = true;
  const u = $('moon').getContext('2d'); u.clearRect(0, 0, 248, 300); u.save(); u.shadowColor = 'rgba(74,47,94,.25)'; u.shadowOffsetY = 5; drawMoon(u, 124, 104, 94, moonOpen, blink); u.restore();
  for (let i = 0; i < 6; i++) { const lit = i < Math.min(6, save.pets.length), a = Math.PI * (0.86 - i * 0.144), x = 124 + Math.cos(a) * 128 * 0.92, y = 158 + Math.sin(a) * 118; u.beginPath(); for (let k = 0; k < 10; k++) { const b = k / 10 * 6.283 - Math.PI / 2, q = k % 2 ? 9 : 19; u.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); } u.closePath(); u.lineJoin = 'round'; u.lineWidth = 7; u.strokeStyle = lit ? '#f2a51e' : 'rgba(74,47,94,.28)'; u.stroke(); u.fillStyle = lit ? '#ffd84f' : '#fffaf2'; u.fill(); }
}
const starPts = (() => { const p = []; for (let i = 0; i < 260; i++) { const a = rnd(-1.5, 1.5), h = rnd(2, 46); p.push(Math.sin(a) * 70, h, -Math.cos(a) * 70); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const q = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff6d0, size: 3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false })); scene.add(q); return q; })();
const flies = (() => { const g = new THREE.BufferGeometry(), p = new Float32Array(50 * 3); for (let i = 0; i < 50; i++) p.set([rnd(-13, 13), rnd(0.4, 2.4), rnd(-13, 11)], i * 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const q = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffe98a, size: 9, sizeAttenuation: false, map: (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'), r = x.createRadialGradient(16, 16, 1, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.3, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(cv); })(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(q); return q; })();
const clouds = [...Array(6)].map((_, i) => { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, fog: false, emissive: 0xffffff, emissiveIntensity: 0.25 }); for (const [x, y, r] of [[0, 0, 1.4], [-1.4, -0.3, 1], [1.4, -0.25, 1.05], [0.6, 0.5, 1]]) { const b = M.leaf(g, m, r, x, y, 0, 1.15, 0.75, 0.7); b.castShadow = false; } g.position.set(-42 + i * 17, 17 + (i * 37 % 9), -66 - (i % 3) * 6); g.scale.setScalar(1.9); scene.add(g); g.userData.m = m; return g; });
scene.background = new THREE.Color(); scene.fog = new THREE.Fog(0xffffff, 26, 78);
let dim = 0, dimTo = 0; const DAY = new THREE.Color(0xaee3f5), NIGHT = new THREE.Color(0x2b2f6b); let night = 0, nightTo = 0;
const CAVEGLOW = new THREE.Color(0xa99cff); function light(dt) {
  night += clamp(nightTo - night, -dt * 0.5, dt * 0.5); const n = night;
  scene.background.lerpColors(DAY, NIGHT, n); scene.fog.color.copy(scene.background); dim += clamp(dimTo - dim, -dt * 1.6, dt * 1.6);
  hemi.intensity = lerp(1.7, 0.75, n); hemi.color.setRGB(lerp(1, 0.62, n), lerp(1, 0.68, n), 1); sun.intensity = lerp(2.1, 0.7, n); sun.color.setRGB(1, lerp(0.92, 0.86, n), lerp(0.82, 1, n)); if (n > 0.5) sun.color.setRGB(0.7, 0.78, 1); if (dim > 0) { hemi.intensity *= 1 - dim * 0.5; sun.intensity *= 1 - dim * 0.8; hemi.color.lerp(CAVEGLOW, dim * 0.7); }
  for (const m of lamps) m.emissiveIntensity = lerp(0.12, 1.25, n); starPts.material.opacity = n; flies.material.opacity = n * (0.6 + Math.sin(clock * 3) * 0.3);
  moonS.material.opacity = lerp(0.0, 1, n); for (const c of clouds) c.userData.m.opacity = 0.95 - n * 0.8;
}

// ─── Hearts, stars and bubbles ───────────────────────────────
const bits = [], bitGeo = { star: M.starGeo(0.13), bubble: new THREE.SphereGeometry(0.1, 12, 10), dust: new THREE.SphereGeometry(0.09, 8, 6) };
{ const h = new THREE.Shape(); h.moveTo(0, -0.13); h.bezierCurveTo(-0.24, 0.03, -0.13, 0.19, 0, 0.08); h.bezierCurveTo(0.13, 0.19, 0.24, 0.03, 0, -0.13); bitGeo.heart = new THREE.ExtrudeGeometry(h, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }); }
const bitCol = { star: [0xffd34d, 0xffb52e, 0xfff0a0], heart: [0xe2604a, 0xff9a3d, 0xf4745e], bubble: [0xe8fbff, 0xffffff, 0xbfeaf7], dust: [0xf4e6c8, 0xe9d6b2] };
function burst(kind, p, n = 8, sp = 1) {
  for (let i = 0; i < n && bits.length < 90; i++) { const m = new THREE.Mesh(bitGeo[kind], mat(pickOne(bitCol[kind]), 0.35)); m.position.set(p.x + rnd(-0.25, 0.25) * sp, p.y + rnd(-0.1, 0.3), p.z + rnd(-0.1, 0.25) * sp); m.userData = { v: V(rnd(-1, 1) * sp, rnd(1.1, 2.4), rnd(-0.6, 0.9) * sp), t: 0, life: rnd(0.9, 1.6), g: kind === 'dust' ? 5 : kind === 'star' ? 2 : 0.3, s: rnd(0.8, 1.35) }; scene.add(m); bits.push(m); }
}
function moveBits(dt) { for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i], u = b.userData; u.t += dt; u.v.y -= u.g * dt; b.position.addScaledVector(u.v, dt); b.lookAt(camera.position); b.scale.setScalar(u.s * Math.min(1, u.t * 8) * clamp((u.life - u.t) * 3, 0.001, 1)); if (u.t > u.life) { scene.remove(b); bits.splice(i, 1); } } }

// ─── Everyone who walks about ────────────────────────────────
const actors = [];
class Actor {
  constructor(g, x, z, o = {}) { Object.assign(this, { g, speed: 3.4, r: 0.35, to: null, path: 0, hop: 0, wave: 0, work: 0, joy: 0, sleep: false, still: 0, blink: rnd(1, 5), eyes: 1, ph: rnd(0, 6), home: null, yaw: 0 }, o); g.position.set(x, 0, z); this.gy = floor(x, z); scene.add(g); actors.push(this); this.blob = new THREE.Mesh(blobGeo, blobMat); this.blob.scale.set(0.42, 1, 0.36); this.blob.renderOrder = 2; scene.add(this.blob); }
  get p() { return this.g.position; }
  go(x, z, o = {}) { this.to = { x, z, stop: o.stop ?? 0.08, ghost: o.ghost, free: o.free, climb: o.climb, t: 0, best: 1e9 }; return until(() => !this.to); }
  stop() { this.to = null; }
  face(p) { this.yawTo = Math.atan2(p.x - this.p.x, p.z - this.p.z); }
  at(x, z) { this.gy = floor(x, z); this.g.position.set(x, this.gy, z); this.to = null; }
  remove() { M.free(this.g); scene.remove(this.blob); actors.splice(actors.indexOf(this), 1); }
  update(dt) {
    const p = this.p, u = this.g.userData; let moving = false; const ox0 = p.x, oz0 = p.z;
    const sd = this.type ? -1.15 : 1.25, bk = this.type ? 0.35 : -0.35; // pets walk on her left, Foxley on her right, never in front of her
    if (this.follow && !this.to) { const q = this.follow.p, d = Math.hypot(q.x + sd - p.x, q.z + bk - p.z); if (d > 0.7) this.to = { x: q.x + sd, z: q.z + bk, stop: 0.15, t: 0, best: 1e9, chase: true }; }
    if (this.to) {
      const t = this.to; if (t.chase) { if (this.follow) { t.x = this.follow.p.x + sd; t.z = this.follow.p.z + bk; } }
      const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz);
      if (d < t.best - 0.05) { t.best = d; t.t = 0; } else t.t += dt;
      if (d <= t.stop || t.t > (t.free ? 0.5 : 4)) { this.to = null; if (t.t > 4 && !t.chase && !t.free) { p.x = t.x - dx / d * Math.min(d, t.stop); p.z = t.z - dz / d * Math.min(d, t.stop); } }
      else {
        const sp = this.speed * (t.chase && d > 4 ? 1.7 : 1) * (this.deep > 0.12 ? 0.72 : 1), st = Math.min(sp * dt, d - t.stop * 0.9); p.x += dx / d * st; p.z += dz / d * st; moving = true; this.yawTo = Math.atan2(dx, dz);
        if (!t.ghost && t.t < 1.2) for (const [x, z, r] of solid) { const ox = p.x - x, oz = p.z - z, q = Math.hypot(ox, oz) || 0.01, m = r + this.r * 0.7; if (q < m) { if (Math.hypot(t.x - x, t.z - z) < m) { this.to = null; break; } const cr = Math.sign(ox * dz - oz * dx) || 1, k = st * 0.9; p.x = x + ox / q * m - oz / q * k * cr; p.z = z + oz / q * m + ox / q * k * cr; } }
        shore(p); if (this.main && !t.climb && floor(p.x, p.z) - floor(ox0, oz0) > Math.hypot(p.x - ox0, p.z - oz0) * 2.6 + 0.02) { p.x = ox0; p.z = oz0; } // too steep to climb
      }
    }
    if (this.yawTo !== undefined) { let a = this.yawTo - this.g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); this.g.rotation.y += a * Math.min(1, dt * 10); }
    const f = floor(p.x, p.z); this.gy = Math.abs(f - this.gy) > 3 ? f : lerp(this.gy, f, Math.min(1, dt * 16)); this.deep = moving || this.deep === undefined ? W.wet(p.x, p.z) : this.deep;
    if (moving && this.deep > 0.12 && (this.wetT = (this.wetT || 0) - dt) < 0) { this.wetT = 0.32; burst('bubble', V(p.x, this.gy + this.deep, p.z), 3, 0.5); if (this.main) A.sfx.splash(); }
    this.blob.visible = quality > 0 && this.g.visible && !(this.deep > 0.05); this.blob.position.set(p.x, this.gy + 0.075, p.z); if (p.x * p.x + p.z * p.z > 256) this.blob.rotation.set(Math.atan((floor(p.x, p.z + 0.3) - f) / -0.3) * -1, 0, Math.atan((floor(p.x + 0.3, p.z) - f) / 0.3)); else this.blob.rotation.set(0, 0, 0);
    // legs, arms, tails and blinking
    const spd = moving ? this.speed : 0; this.path += spd * dt * (u.arms ? 2.6 : 4.2); const sw = Math.sin(this.path * 2) * (moving ? 0.75 : 0);
    if (moving && this.main && Math.floor(this.path * 2 / Math.PI) !== this.stepN) { this.stepN = Math.floor(this.path * 2 / Math.PI); A.sfx.step(); }
    u.legs?.forEach((l, i) => { l.rotation.x = lerp(l.rotation.x, (i === 0 || i === 3 ? 1 : -1) * sw, Math.min(1, dt * 18)); });
    this.hop = Math.max(0, this.hop - dt); this.joy = Math.max(0, this.joy - dt);
    const jump = this.hop > 0 || this.joy > 0 ? Math.abs(Math.sin((this.hop + this.joy) * 7.5)) * 0.32 : 0;
    p.y = this.gy + (this.lift || 0) + jump + (this.boing > 0 ? Math.sin((1 - this.boing / 0.9) * Math.PI) * 2.3 : 0); if (this.boing > 0) this.boing -= dt; p.y += (moving ? Math.abs(Math.sin(this.path * 2)) * 0.05 : 0);
    const br = Math.sin(clock * 2.2 + this.ph) * 0.012, sc = this.scale || (u.arms ? 1 : 1.12); this.g.scale.set(sc * (1 - br), sc * (1 + br) * (this.sleep ? 0.86 : 1), sc * (1 - br));
    if (u.arms) {
      const [l, r] = u.arms; l.rotation.x = -sw * 0.8; r.rotation.x = sw * 0.8; l.rotation.z = -0.35; r.rotation.z = 0.35;
      if (this.wave > 0) { this.wave -= dt; r.rotation.z = 2.5 + Math.sin(clock * 11) * 0.35; r.rotation.x = 0; }
      if (this.work > 0) { this.work -= dt; r.rotation.x = -1.5 + Math.sin(clock * 17) * 0.75; r.rotation.z = 0.1; }
      if (this.basket?.visible && !this.work) { l.rotation.x = -0.75; l.rotation.z = -0.2; }
    }
    if (u.tail) { const w = Math.sin(clock * (this.joy > 0 || this.happy ? 15 : 3.4) + this.ph) * (this.joy > 0 || this.happy ? 0.6 : 0.22); u.tail.rotation.z = w; }
    if (u.head) { u.head.rotation.z = lerp(u.head.rotation.z, this.tilt || Math.sin(clock * 0.7 + this.ph) * 0.05, dt * 6); u.head.rotation.x = lerp(u.head.rotation.x, this.nod || 0, dt * 8); }
    this.blink -= dt; if (this.blink < -0.13) this.blink = rnd(2, 5.5); const eo = this.sleep || this.happy ? 0.1 : this.blink < 0 ? 0.12 : 1; this.eyes = lerp(this.eyes, eo, Math.min(1, dt * 26)); u.head?.userData.eyes?.forEach(e => { e.scale.y = this.eyes; });
    if (this.sleep && Math.random() < dt * 0.35) burst('star', V(p.x, p.y + 1, p.z), 1, 0.3);
    if (this.stay && !this.to && !busyPets.has(this) && (this.still -= dt) < 0) { this.still = rnd(3, 8); if (!this.sleep) { const s = this.stay; this.go(s.x + rnd(-0.7, 0.7), s.z + rnd(-0.4, 0.5), { ghost: true }); } }
  }
}
const shore = p => { const e = Math.hypot(p.x, p.z), m = W.coast(Math.atan2(p.x, -p.z)) - 2.4; if (e > m) { p.x *= m / e; p.z *= m / e; } return p; };
const busyPets = new Set();
const until = fn => new Promise(r => waits.push([fn, r])); const waits = [];
let clock = 0; const sleep = s => { const t = clock + s; return until(() => clock >= t); };

// ─── Saving ──────────────────────────────────────────────────
const KEY = 'apple_tree_island_v1', MAXP = 6;
const fresh = () => ({ hero: { style: (Math.random() * 7) | 0, hair: (Math.random() * 7) | 0, skin: (Math.random() * 6) | 0, eyes: 0, outfit: (Math.random() * 6) | 0 }, name: '', met: false, day: 0, pets: [], album: {}, won: [], build: [], stars: [], places: [] });
const book = { slots: [] }; try { const d = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(d?.slots)) book.slots = d.slots.map(x => ({ ...fresh(), ...x })); } catch {}
let slot = -1, save = fresh();
const store = () => { if (slot < 0) return; book.slots[slot] = save; try { localStorage.setItem(KEY, JSON.stringify(book)); } catch {} };
/** Prizes for quests. b = a new color, h = a hat, anything else is a thing to build with. */
const PRIZES = ['swing', 'b:7', 'tent', 'h:crown', 'slide', 'b:8', 'fountain', 'telescope', 'b:9', 'windmill', 'h:party', 'rainbow', 'duck', 'b:10', 'arch', 'snowman', 'h:star', 'bench', 'b:11', 'flag'];
const COLORNAMES = ['Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Cream', 'Purple', 'Mint', 'Brown', 'Pink', 'Black'];
const has = k => save.won.includes(k);
const myBricks = () => M.BRICKS.map((c, i) => [c, i]).filter(([, i]) => i < 7 || has('b:' + i));
const myHats = () => Object.keys(M.HATS).filter(k => !PRIZES.includes('h:' + k) || has('h:' + k));

// ─── Talking: one line at a time, read out loud ──────────────
const faces = {}; let hero, foxley, luna, milo, otto;
let line = null;
/** text can be [what the bubble says, what the voice says]: a recorded voice cannot know the names she makes up. */
function show(who, text) {
  let voice = text; if (Array.isArray(text)) [text, voice] = text; line = { who, text, voice }; const s = $('say'); s.querySelector('img').src = faces[who]; s.querySelector('b').textContent = { foxley: 'Foxley', luna: 'Luna', milo: 'Milo', otto: 'Otto' }[who]; s.querySelector('p').textContent = text;
  s.classList.remove('pop'); void s.offsetWidth; s.classList.add('on', 'pop'); A.speak(who, voice);
  const a = { foxley, luna, milo, otto }[who]; if (a) { a.hop = 0.42; if (hero) a.face(hero.p); }
}
const hush = () => { $('say').classList.remove('on'); line = null; };
/** Say something, then carry on by itself (a tap skips ahead). */
async function tell(who, text) {
  show(who, text); const t0 = clock, min = 1.3 + line.text.length * 0.045; skip = false;
  await until(() => skip || (clock - t0 > min && !A.talking()) || clock - t0 > min + 6); skip = false;
}
let skip = false, idle = 0;
$('say').onclick = () => { if (task) { if (line) A.speak(line.who, line.voice); } else skip = true; };

// ─── One thing to do ─────────────────────────────────────────
let task = null, acting = false;
/** targets: { p, h: hand height, near: how close to walk, run, wrong } — finishes when every right one is done. */
function ask(who, text, targets, need = targets.filter(t => !t.wrong).length, hint = save.day < 1 ? 0 : save.day < 3 ? 2.5 : 6) {
  if (text) show(who, text); idle = still4 = 0;
  return new Promise((res, rej) => { task = { targets, need, done: 0, res, rej, hint }; });
}
let still4 = 0; // seconds since she last did something: the pointing hand waits longer as she gets better
async function use(t) {
  if (acting || t.used) return; acting = true; idle = still4 = 0; const mine = task;
  strolling = null; const p = t.p; if (t.near !== undefined) { const d = Math.hypot(hero.p.x - p.x, hero.p.z - p.z); if (d > 9) for (const q of W.route(hero.p, p).slice(0, -1)) await hero.go(q.x, q.z, { stop: 0.6, climb: true }); if (d > t.near + 0.1) await hero.go(p.x, p.z, { stop: t.near, climb: true }); hero.face(p); await sleep(0.08); }
  if (t.wrong) { A.sfx.oops(); await t.run?.(); acting = false; return; }
  t.used = true; await t.run?.(); acting = false; mine.done++;
  if (mine.done >= mine.need && task === mine) { task = null; mine.res(); }
}
const ray = new THREE.Raycaster(), tmp = V(0, 0, 0);
/** Where on the land did she tap? Hills count. */
function tapGround(x, y) {
  ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera); const o = ray.ray.origin, d = ray.ray.direction; let a = 0;
  for (let t = 1; t < 70; t += 0.45) { const px = o.x + d.x * t, pz = o.z + d.z * t, py = o.y + d.y * t; if (py < Math.max(floor(px, pz), -0.95)) { let b = t; for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (o.y + d.y * m < Math.max(floor(o.x + d.x * m, o.z + d.z * m), -0.95)) b = m; else a = m; } return V(o.x + d.x * b, 0, o.z + d.z * b); } a = t; }
  return null;
}
const project = (p, h) => { tmp.set(p.x, (p.y || 0) + h, p.z).project(camera); return [(tmp.x + 1) / 2 * innerWidth, (1 - tmp.y) / 2 * innerHeight, tmp.z < 1]; };
/** Screen spot for the pointing hand. Off-screen places get a spot at the edge, in the right direction. */
function handSpot(t0) {
  const [x, y, ok] = project(t0.p, t0.h ?? 1), t = { p: cam.shot ? t0.p : nextStop(t0.p) }; if (cam.shot || (ok && x > 0 && x < innerWidth && y > 0 && y < innerHeight * 0.76)) return [x, y, 0];
  const dx = t.p.x - hero.p.x, dz = t.p.z - hero.p.z, l = Math.hypot(dx, dz) || 1, cx = innerWidth / 2, cy = innerHeight * 0.46, k = Math.min((cx - 80) / Math.abs(dx / l || 1e-4), (innerHeight * 0.26) / Math.abs(dz / l || 1e-4));
  return [cx + dx / l * k, cy + dz / l * k, Math.atan2(dz, dx) - Math.PI / 2, true];
}
let stops = null; // the way to somewhere far off, worked out again a few times a second
function nextStop(p) { if (!stops || stops.p !== p && Math.hypot(stops.x - p.x, stops.z - p.z) > 0.5 || clock - stops.t > 0.4 || clock < stops.t) stops = { x: p.x, z: p.z, p, t: clock, way: W.route(hero.p, p) }; return stops.way.find(q => Math.hypot(q.x - hero.p.x, q.z - hero.p.z) > 2.2) || p; }
const isFar = p => Math.hypot(p.x - hero.p.x, p.z - hero.p.z) > 9 && W.route(hero.p, p).length > 1;
let handXY = null; // where the hand is right now if it points off screen
let rub = null; // set while stroking or washing: fn(x, y, distance)
let down = null, last = null;
$('c').addEventListener('pointerdown', e => {
  A.start(); if (build.on) { buildDown(e); return; } down = last = [e.clientX, e.clientY]; if (rub) { rub(e.clientX, e.clientY, 0, true); return; }
  if (!playing) { if (!$('title').classList.contains('hide')) { hero.hop = 0.42; hero.wave = 1.2; A.sfx.pick(2); } return; }
  const x = e.clientX, y = e.clientY, lim = Math.max(84, Math.min(innerWidth, innerHeight) * 0.14);
  if (task) {
    let best = null, bd = lim; for (const t of task.targets) { if (t.used) continue; const [a, b, ok] = project(t.p, (t.h ?? 1) * 0.55); const d = Math.hypot(a - x, b - y); if (ok && d < bd) { bd = d; best = t; } }
    if (!best && handXY && Math.hypot(handXY[0] - x, handXY[1] - y) < 95) { if (!isFar(handXY[2].p)) best = handXY[2]; else { stroll(handXY[2].p); return; } }
    if (best) { use(best); return; }
    if (task.any) { const q = tapGround(x, y); if (q) task.any(q); return; }
  }
  if (locked) { if (line && !task) skip = true; return; }
  let who = null, wd = 58; for (const a of actors) if (a !== hero) { const [px, py, ok] = project(a.p, 0.5); const d = Math.hypot(px - x, py - y); if (ok && d < wd) { wd = d; who = a; } }
  if (who) { react(who); return; }
  if (poke(x, y)) return; if (!acting) { walkTo(x, y, true); hold = [x, y, 0.25]; }
});
/** Walk to a spot on the screen. Keep a finger down to keep walking. */
let hold = null; function walkTo(x, y, puff) { strolling = null; const q = tapGround(x, y); if (!q) return; shore(q); if (Math.hypot(q.x - hero.p.x, q.z - hero.p.z) < 0.25) return; hero.go(q.x, q.z, { free: true }); if (puff) burst('dust', V(q.x, floor(q.x, q.z) + 0.05, q.z), 3, 0.4); }
/** Things out in the wild that do something when you tap them. */
function poke(x, y) {
  const hit = (list, h, lim) => { let b = null, bd = lim; for (const q of list) { if (Math.hypot(q.p.x - hero.p.x, q.p.z - hero.p.z) > 16) continue; const [a, c, ok] = project(q.p, h * (q.s || 1)), d = Math.hypot(a - x, c - y); if (ok && d < bd) { bd = d; b = q; } } return b; };
  const st = hit(wild.stones.filter(q => !q.got), 0.8, 60); if (st) { hero.go(st.p.x, st.p.z, { free: true }); return true; }
  const pl = hit(signs.filter(Boolean), 0.8, 60); if (pl && !active) { doQuest(houseQuest(pl.i), nextPrizes(1)[0]); return true; }
  const m = hit(wild.shrooms, 0.9, 80); if (m) { bounce(m); return true; }
  const c = hit(wild.crystals, 0.7, 60); if (c) { c.t = 1; A.sfx.bell([1, 3, 4, 6, 8, 9][c.i]); burst('star', V(c.p.x, c.p.y + 1.4, c.p.z), 4, 0.5); return true; }
  const d = hit(wild.ducks, 0.4, 56); if (d) { d.hop = 0.7; A.sfx.splash(); A.sfx.pick(3); burst('bubble', V(d.p.x, 0.2, d.p.z), 5, 0.8); return true; }
  const t = hit(allApples, 1.7, 84); if (t) { dropApple(t); return true; }
  return false;
}
/** Tap an apple tree and an apple falls. The nearest pet eats it. */
const allApples = appleTrees.concat(wild.apples); let apples = 0; async function dropApple(t) {
  if (apples > 5) return; apples++; const g = M.bake(M.apple()), a = rnd(-0.9, 0.9), x = t.p.x + a, z = t.p.z + rnd(0.9, 1.4), y = floor(x, z) + 0.13; scene.add(g); g.position.set(x, y + 1.7, z); g.userData.rest = V(x, y, z); falling.push({ o: g, v: 0, d: 0 }); A.sfx.pick((Math.random() * 5) | 0); burst('dust', V(x, y + 1.9, z), 4, 0.6); await sleep(1);
  const pet = actors.filter(q => q.type && !busyPets.has(q) && !q.sleep && Math.hypot(q.p.x - x, q.p.z - z) < 7).sort((q, w) => Math.hypot(q.p.x - x, q.p.z - z) - Math.hypot(w.p.x - x, w.p.z - z))[0]; if (pet && !task?.any && !locked) { await pet.go(x, z, { stop: 0.6, ghost: true }); A.sfx.munch(); pet.joy = 0.84; burst('heart', above(pet), 4, 0.6); } else await sleep(5); M.free(g); apples--;
}
let bouncing = false; async function bounce(m) { if (bouncing || acting) return; bouncing = true; if (Math.hypot(m.p.x - hero.p.x, m.p.z - hero.p.z) > 2) await hero.go(m.p.x, m.p.z + 0.2, { free: true, stop: 1.3 * m.s }); if (Math.hypot(m.p.x - hero.p.x, m.p.z - hero.p.z) < 3) { m.t = 1; hero.boing = 0.9; hero.joy = 0; A.sfx.pick(0); A.sfx.pick(5); burst('star', V(m.p.x, m.p.y + 1.6 * m.s, m.p.z), 7, 1); await sleep(0.9); } bouncing = false; }
addEventListener('pointermove', e => { if (build.on) { buildMove(e); return; } if (hold) { hold[0] = e.clientX; hold[1] = e.clientY; } if (rub && last) { const d = Math.hypot(e.clientX - last[0], e.clientY - last[1]); last = [e.clientX, e.clientY]; rub(e.clientX, e.clientY, d, false); } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (build.on) { buildUp(e, n === 'pointercancel'); return; } last = hold = null; A.purr(0); });
/** Follow the path for a little way, then let her look around and choose. */
async function stroll(p) { if (acting) return; const way = W.route(hero.p, p).slice(0, 4), mine = strolling = {}; for (const q of way.slice(0, -1).length ? way : way) { if (strolling !== mine) return; await hero.go(q.x, q.z, { free: true, stop: 0.5 }); if (strolling === mine && Math.hypot(q.x - hero.p.x, q.z - hero.p.z) > 1.4) await hero.go(q.x, q.z, { stop: 0.5, ghost: true, climb: true }); } }
let strolling = null;
function react(a) { a.joy = 0.84; a.face(hero.p); if (a.type) { A.voice(a.type); burst('heart', above(a), 4, 0.6); if (a.name && !a.stay?.none) sign(a.name); } else { a.wave = 1.3; A.sfx.pick((Math.random() * 6) | 0); } }
const held = {}; addEventListener('keydown', e => { if (typing) { typing(e); return; } held[e.key.toLowerCase()] = true; if (e.key === ' ' && playing && !e.repeat && document.activeElement?.tagName !== 'BUTTON') { if (task && !rub) { const t = task.targets.find(t => !t.used && !t.wrong); if (t) use(t); } else if (line) skip = true; } }); addEventListener('keyup', e => { held[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { hold = null; for (const k in held) held[k] = false; });

/** Three big pictures; resolves with the one she taps. */
function choose(items) {
  return new Promise(res => { const el = $('pick'); el.replaceChildren(); el.classList.toggle('many', items.length > 3); locked = true;
    items.forEach((it, i) => { const b = document.createElement('button'); b.type = 'button'; const im = document.createElement('img'); if (it.make) later(im, it.make); else im.src = it.img; im.alt = it.label; b.append(im); if (it.name) { const t = document.createElement('span'); t.textContent = it.name; b.append(t); } b.onclick = () => { A.sfx.pick(i + 1); el.classList.add('hide'); locked = false; res(it); }; el.append(b); }); el.classList.remove('hide'); });
}
let locked = false, playing = false;

// ─── Camera ──────────────────────────────────────────────────
const cam = { p: V(0, 6, 12), l: V(0, 1, 0), shot: null, zoom: 1 };
function shot(p, l, fast) { cam.shot = p ? [p, l] : null; if (fast && p) { cam.p.copy(p); cam.l.copy(l); } }
/** Get down low and close to something. */
function closeUp(p, dist = 3, h = 0.65, yaw = 0) { h += floor(p.x, p.z); const k = portrait ? 1.3 : 1; const cx = p.x + Math.sin(yaw) * dist * k, cz = p.z + Math.cos(yaw) * dist * k; shot(V(cx, Math.max(h + 0.75 * k, floor(cx, cz) + 0.6), cz), V(p.x, h - (portrait ? 0.15 : 0.12), p.z)); }
/** Pick the clearest side to film from: nothing solid between the camera and the pet. */
const pathD = (x, z, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return [Math.hypot(a.x + dx * t - x, a.z + dz * t - z), t]; };
function clearSide(p) {
  let best = 0, bs = -1e9; const walls = solid.filter(([x, z]) => !movable.some(m => Math.hypot(m.position.x - x, m.position.z - z) < 0.1)).concat(homes.filter(Boolean).map(h => [h.g.position.x, h.g.position.z, 1.6]));
  for (const y of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6]) { const c = { x: p.x + Math.sin(y) * 3.8, z: p.z + Math.cos(y) * 3.8 }; let sc = -Math.abs(y) * 0.5; for (const [x, z, r] of walls) { const [d] = pathD(x, z, p, c); if (d < r + 0.45) sc -= 3 * (r + 0.45 - d) + 1; } if (sc > bs) { bs = sc; best = y; } }
  // helpers move to the back so everyone can see
  let n = 0; for (const a of actors) if (a !== hero && a !== friend && Math.hypot(a.p.x - p.x, a.p.z - p.z) < 4.2 && !a.stay) { a.follow = null; const w = (n++ % 2 ? -1 : 1) * 1.9, b = -1.3 - n * 0.2; a.go(p.x + Math.cos(best) * w + Math.sin(best) * b, p.z - Math.sin(best) * w + Math.cos(best) * b, { ghost: true }).then(() => a.face(cam.p)); }
  return best;
}
/** Hero stands beside the pet, dx to the side as the camera sees it. */
const beside = (p, yaw, dx, dz) => hero.go(p.x + Math.cos(yaw) * dx + Math.sin(yaw) * dz, p.z - Math.sin(yaw) * dx + Math.cos(yaw) * dz, { ghost: true });
/** High enough to see over any hill between the camera and her. */
function camHeight(hx, hz, gy, back, up) {
  const top = up + 7; for (const d of [0.5, 0.9, 1.4, 2, 2.8, 3.8, 5, 6.5, 8, 10, 12]) { if (d > back + 0.5) break; const q = Math.min(1, d / back), x = lerp(hx, camX, q), lift = d < 3 ? 0.12 : 0.6; up = Math.max(up, gy + 0.55 + (Math.max(floor(x, hz + d), -0.95) + lift - gy - 0.55) / q); }
  return Math.min(up, Math.max(top, floor(camX, hz + back) + 0.9));
}
function moveCam(dt) {
  if (build.on) buildCam();
  let a, b; if (cam.shot) [a, b] = cam.shot; else { const k = (portrait ? 1.32 : 1) * cam.zoom; const hx = hero.p.x, hz = hero.p.z, gy = hero.gy, in2 = dimTo > 0, back = in2 ? 6.6 : 9.2 * k; camX = hx * (Math.hypot(hx, hz) < 16 ? 0.94 : lerp(0.94, 1, clamp((Math.hypot(hx, hz) - 16) / 6, 0, 1)));
    const up = camHeight(hx, hz, gy, back, gy + (in2 ? 5.6 : 5.7 * k)); camUp = lerp(camUp ?? up, up, 1 - Math.exp(-dt * 3)); a = tmp2.set(camX, camUp, hz + back); b = tmp3.set(camX, gy + 0.75, hz - 0.9); }
  const s = 1 - Math.exp(-dt * (cam.shot ? 3 : 4)); cam.p.lerp(a, s); cam.l.lerp(b, s); camera.position.copy(cam.p); camera.lookAt(cam.l);
  for (const o of movable) { let hide = false; if (cam.shot && !build.on) { const [d, t] = pathD(o.position.x, o.position.z, cam.shot[0], cam.shot[1]); hide = d < 1.5 && t < 0.8; } o.visible = !hide; }
  // the shadow moves in whole steps of its own grid, so its edges stay still while you walk
  if (quality < 1) { const k = 22 / 1024, a = cam.l.dot(SX), b = cam.l.dot(SY), c = cam.l.dot(SZ); sun.target.position.set(0, 0, 0).addScaledVector(SX, Math.round(a / k) * k).addScaledVector(SY, Math.round(b / k) * k).addScaledVector(SZ, Math.round(c)); } else sun.target.position.copy(cam.l);
  sun.position.copy(sun.target.position).addScaledVector(SZ, 19);
}
const SZ = V(-7, 14, 9).normalize(), SX = V(0, 1, 0).cross(SZ).normalize(), SY = SZ.clone().cross(SX); let camX = 0, camUp; const tmp2 = V(0, 0, 0), tmp3 = V(0, 0, 0);

// ─── Story pieces ────────────────────────────────────────────
let friend = null; // the pet we're looking after today
const above = (a, y = 1.1) => V(a.p.x, a.gy + y, a.p.z);
/** Foxley runs ahead and waits next to the place to go. */
function lead(p, off = 1.35) { const dx = hero.p.x - p.x, dz = hero.p.z - p.z, d = Math.hypot(dx, dz) || 1; foxley.follow = null; foxley.go(p.x + (dx / d * 0.35 + (p.x > 0 ? -1 : 1) * 0.8) * off, p.z + (dz / d * 0.6) * off).then(() => { foxley.face(hero.p); foxley.wave = 1.6; }); }
const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false })); bubble.scale.set(1.5, 1.5, 1); bubble.visible = false; scene.add(bubble); const foodPic = {};
function think(want, got = {}) {
  bubble.visible = !!want; if (!want) return; const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#fffaf2'; c.strokeStyle = '#4a2f5e'; c.lineWidth = 7;
  for (const pass of [0, 1]) { for (const [x, y, r] of [[128, 100, 88], [58, 112, 50], [198, 112, 50], [92, 218, 15], [74, 242, 8]]) { c.beginPath(); c.arc(x, y, r, 0, 7); pass ? c.fill() : c.stroke(); } }
  const all = Object.keys(want).flatMap(k => Array.from({ length: want[k] }, (_, i) => [k, i < (got[k] || 0)])), per = all.length > 4 ? Math.ceil(all.length / 2) : all.length, rows = Math.ceil(all.length / per), z = Math.min(rows > 1 ? 84 : 118, 226 / per);
  all.forEach(([k, done], i) => { const r = Math.floor(i / per), inRow = Math.min(per, all.length - r * per), x = 128 + (i % per - (inRow - 1) / 2) * z, y = 102 + (r - (rows - 1) / 2) * z; c.globalAlpha = done ? 0.25 : 1; c.drawImage(foodPic[k], x - z / 2, y - z / 2, z, z); c.globalAlpha = 1; if (done) { c.strokeStyle = '#2b9a78'; c.lineWidth = 9; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - z * 0.2, y); c.lineTo(x - z * 0.04, y + z * 0.17); c.lineTo(x + z * 0.24, y - z * 0.17); c.stroke(); } });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; bubble.material.map?.dispose(); bubble.material.map = t; bubble.material.needsUpdate = true;
}
function newPet(type, x, z, look = 0) { const g = M.pet(type, look), a = new Actor(g, x, z, { type, look, speed: 3.7, r: 0.3 }); return a; }
const word = t => M.PETS[t].word;

async function findPet(text, clue, den) {
  const b = den ? { ...wild.dens[den], den } : pickOne(BUSHES.filter(q => Math.hypot(q.x - hero.p.x, q.z - hero.p.z) > 4.5)), others = den ? [] : BUSHES.filter(q => q !== b);
  friend.follow = null; friend.at(b.x + 0.1, b.z - 0.35); friend.lift = -0.1;
  if (clue) { const no = others.map(o => 'not ' + o.name).sort(() => Math.random() - 0.5); text = clue === 'like' ? `The flowers on my bush are ${b.like}!` : [`${no.join(', ').replace('not', 'Not')}. Which bush?`, [...others.map(o => `Not ${o.name}.`), 'Which bush?']]; foxley.follow = hero; cam.zoom = 1.6; } else if (den) { wiggle = b; wild.trail(b); foxley.follow = hero; } else { wiggle = b; lead(b.p, 1.7); }
  await ask('foxley', text, [{ p: b.p, h: 1.5, near: 1.7, run: async () => { wiggle = null; wild.trail(null); cam.zoom = 1; burst('dust', V(b.x, floor(b.x, b.z) + 0.8, b.z), 6); friend.lift = 0; const d = Math.hypot(hero.p.x - b.x, hero.p.z - b.z) || 1; friend.go(b.x + (hero.p.x - b.x) / d * 1.15 + 0.35, b.z + (hero.p.z - b.z) / d * 1.15, { ghost: true }); await sleep(0.5); friend.joy = 1.2; friend.face(hero.p); A.voice(friend.type); A.sfx.yay(); burst('star', above(friend), 9); await sleep(0.9); } },
    ...others.map(q => ({ p: q.p, h: 1, near: 1.6, wrong: true, run: async () => { shake = q; await sleep(0.45); shake = null; if (clue) A.voice(friend.type); } }))], 1, clue ? 18 : undefined);
}
let wiggle = null, shake = null; const BUSHLIKE = [...BUSHES, ...Object.values(wild.dens)];

const JOIN = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0];
const count = (k, n) => n + ' ' + (n === 1 || n === 'one' ? { berry: 'strawberry', carrot: 'carrot', fish: 'fish' }[k] : FOODS[k]);
async function feedPet() {
  friend.follow = hero; const fav = M.PETS[friend.type].food, rest = ['berry', 'carrot', 'fish'].filter(k => k !== fav).sort(() => Math.random() - 0.5), day = save.day;
  const want = day < 2 ? { [fav]: 3 } : day < 5 ? { [fav]: 2, [rest[0]]: 1 } : { [fav]: 1 + ((Math.random() * 3) | 0), [rest[0]]: 1 + ((Math.random() * 2) | 0), ...(day > 7 ? { [rest[1]]: 1 + ((Math.random() * 2) | 0) } : {}) };
  const got = {}, kinds = Object.keys(want), total = kinds.reduce((a, k) => a + want[k], 0), words = kinds.map(k => count(k, want[k])); friend.follow = hero; think(want); lead(beds[fav].p, 2.2); luna.stay = null; luna.go(GARDEN.x + 0.5, GARDEN.z - 3.4, { ghost: true }).then(() => { luna.yawTo = 0; });
  for (const k in beds) for (const f of beds[k].items) { f.visible = true; f.position.copy(f.userData.home); f.scale.setScalar(1.25); }
  hero.basket.visible = true; const food = hero.basket.userData.food; food.clear(); let n = 0;
  const list = kinds.concat(Object.keys(beds).filter(k => !want[k])).flatMap(k => beds[k].items.map((f, i) => ({ get p() { return V(beds[k].p.x + (i - 1) * 0.42, 0, beds[k].p.z + 0.1); }, h: 1.1, near: 1.35, get wrong() { return (got[k] || 0) >= (want[k] || 0); }, run: async () => {
    if (!want[k]) { show('luna', `Look at the bubble. No ${FOODS[k]} today!`); luna.wave = 1; return sleep(0.3); } if ((got[k] || 0) >= want[k]) { show('luna', `That is enough ${FOODS[k]}!`); luna.wave = 1; return sleep(0.3); }
    got[k] = (got[k] || 0) + 1; A.sfx.pick(++n); hero.work = 0.25; luna.hop = 0.4; const from = f.position.clone(); for (let t = 0; t < 1; t += 0.12) { f.position.y = from.y + Math.sin(t * 3) * 0.7; f.scale.setScalar(1.25 * (1 - t * 0.6)); await sleep(0.02); } f.visible = false; think(want, got); const c = foodModel(k); c.scale.setScalar(0.6); c.position.set((n % 3 - 1) * 0.09, 0.06 + n * 0.012, (n % 2) * 0.09 - 0.03); food.add(c); } })));
  await ask('luna', [`${day ? '' : 'I grow the food! '}Pick ${JOIN(words)}.`, [...(day ? [] : ['I grow the food!']), ...kinds.map((k, i) => `${i ? 'And' : 'Pick'} ${count(k, NUMS[want[k]])}.`)]], list, total);
  friend.follow = null; friend.go(GARDEN.x + 2.3, GARDEN.z + 0.9); await sleep(0.7); await until(() => !friend.to);
  await ask('luna', 'Yum yum! Now tap to feed.', [{ get p() { return friend.p; }, h: 1.6, near: 1.15, run: async () => {
    think(null); friend.face(hero.p); hero.basket.visible = false;
    for (let i = 0; i < 3; i++) { const f = foodModel(kinds[i % kinds.length]); f.scale.setScalar(0.9); scene.add(f); const a = V(hero.p.x, 0.8, hero.p.z), b = friend.g.localToWorld(V(0, 0.58, 0.5)); for (let t = 0; t <= 1; t += 0.1) { f.position.lerpVectors(a, b, t); f.position.y += Math.sin(t * 3.14) * 0.3; await sleep(0.02); } M.free(f); A.sfx.munch(); friend.nod = 0.25; await sleep(0.25); friend.nod = -0.05; await sleep(0.25); friend.nod = 0.2; await sleep(0.2); friend.nod = 0; }
    friend.joy = 1.2; A.voice(friend.type); burst('heart', above(friend), 8); await sleep(1.1); } }]);
}

async function cuddle() {
  await ask('foxley', [`${friend.name || 'Your pet'} wants a cuddle!`, 'Someone wants a cuddle!'], [{ get p() { return friend.p; }, h: 1.6, near: 1.1, run: async () => {} }]);
  busyPets.add(friend); friend.follow = null; friend.stop(); const yaw = clearSide(friend.p); friend.yawTo = yaw; beside(friend.p, yaw, 1.05, -0.25).then(() => hero.face(friend.p)); closeUp(friend.p, 2.7, 0.72, yaw); locked = true;
  show('foxley', 'Rub, rub, rub! Stroke with your finger.'); let love = 0, quiet = 0; handAt = { p: friend.p, h: 1.0, rub: true };
  rub = (x, y, d, tap) => { const [a, b] = project(friend.p, 0.6); if (Math.hypot(a - x, b - y) > Math.min(innerWidth, innerHeight) * 0.42) return; handAt = null; love += tap ? 45 : Math.min(d, 60); quiet = 0.45; friend.happy = true; friend.tilt = clamp((x - a) / 300, -0.28, 0.28); A.purr(1); if (Math.random() < (tap ? 1 : d / 260)) burst('heart', above(friend, 1.0), 1, 0.9); };
  await until(() => { quiet -= frameDt; if (quiet < 0) { A.purr(0); friend.happy = false; friend.tilt = 0; } return love > 1500; });
  rub = null; handAt = null; A.voice(friend.type); burst('heart', above(friend), 14, 1.3); friend.happy = true; A.purr(0.8); await sleep(1.5); A.purr(0); friend.happy = false; friend.tilt = 0; busyPets.delete(friend); locked = false; shot(null);
}

const IDEAS = ['Pepper', 'Biscuit', 'Sunny', 'Pickle', 'Cookie', 'Button', 'Waffles', 'Ziggy', 'Marble', 'Clover', 'Noodle', 'Pumpkin', 'Mango', 'Pebble', 'Twinkle', 'Maple'], MYIDEAS = ['Sunny', 'Skye', 'River', 'Robin', 'Star', 'Clover', 'Ziggy', 'Maple', 'Pip', 'Coco', 'Jazz', 'Bee'];
/** She types the name herself. The light bulb is only there for when she has no idea. */
let typing = null;
function askName(title, ideas, value = '', max = 12) {
  return new Promise(res => {
    const box = $('typed'), ok = $('named'), was = locked; let t = '', n = (Math.random() * ideas.length) | 0; locked = true; for (const k in held) held[k] = false;
    /** Letters, numbers and single spaces. The first letter of each word is a capital. */
    const tidy = s => s.replace(/[^\p{L}\p{M}\p{N} '’-]/gu, '').replace(/^ +/, '').replace(/ {2,}/g, ' ').slice(0, max).replace(/(^| )(\p{L})/gu, (_, a, c) => a + c.toUpperCase());
    const put = (s, at) => { t = tidy(s); if (box.value !== t) { box.value = t; if (document.activeElement === box) box.setSelectionRange(at ?? t.length, at ?? t.length); } ok.disabled = !t.trim(); };
    const add = c => { put(t + (!t || t.endsWith(' ') ? c : c.toLowerCase())); A.sfx.tap(); }, back = () => { put(t.slice(0, -1)); A.sfx.tap(); };
    box.oninput = e => { if (e.isComposing) { t = tidy(box.value); ok.disabled = !t.trim(); return; } const at = box.selectionStart, end = at >= box.value.length; A.sfx.tap(); put(box.value, end ? undefined : at); }; box.oncompositionend = () => put(box.value);
    const done = () => { if (!t.trim()) return; typing = null; box.oninput = null; box.blur(); $('namer').classList.add('hide'); document.body.classList.remove('naming'); locked = was; A.sfx.yay(); if (playing) camera.clearViewOffset(); res(t.trim()); };
    $('ask').textContent = title; $('keys').replaceChildren(...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ' ', '<'].map(c => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c === ' ' ? 'space' : c === '<' ? '⌫' : c; b.setAttribute('aria-label', c === ' ' ? 'Space' : c === '<' ? 'Rub out' : c); if (c === ' ' || c === '<') b.className = 'wide'; b.onclick = () => c === '<' ? back() : add(c); return b; }));
    $('idea').onclick = () => { n = (n + 1) % ideas.length; put(ideas[n]); A.sfx.pick(n % 6); }; ok.onclick = done; $('nbox').onmousedown = e => { if (e.target !== box) e.preventDefault(); };
    typing = e => { if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return; if (e.key !== 'Enter' && document.activeElement === box) return; if (e.key.length === 1 || e.key === 'Backspace') box.focus({ preventScroll: true }); if (e.key === 'Backspace') { e.preventDefault(); back(); } else if (e.key === 'Enter') { e.preventDefault(); done(); } else if (e.key.length === 1 && /[\p{L}\p{N} '-]/u.test(e.key)) { e.preventDefault(); add(e.key); } };
    put(value); document.body.classList.add('naming'); $('namer').classList.remove('hide'); if (playing) sideView();
    box.inputMode = TABLET ? 'none' : 'text'; box.focus({ preventScroll: true }); box.setSelectionRange(t.length, t.length);
  });
}
/** Slide the picture over so the panel never covers a face. */
const sideView = () => camera.setViewOffset(innerWidth, innerHeight, portrait ? 0 : innerWidth * 0.25, portrait ? innerHeight * 0.24 : 0, innerWidth, innerHeight);
async function nameIt() {
  const d = M.PETS[friend.type]; friend.follow = null; friend.stop(); const yaw = clearSide(friend.p); closeUp(friend.p, 3.5, 0.6, yaw); friend.yawTo = yaw; beside(friend.p, yaw, -1, -0.2).then(() => hero.face(friend.p)); hush(); await sleep(0.7);
  const q = `What is our ${d.word}'s name?`; A.speak('foxley', q); const used = Object.values(save.album); friend.name = await askName(q, d.names.concat(IDEAS).filter(x => !used.includes(x)));
  save.album[friend.type + friend.look] = friend.name; M.collar(friend.g, friend.type, M.BRICKS[(save.pets.length * 3 + 4) % 7]); friend.joy = 1.6; burst('star', above(friend), 14); await tell('foxley', [`Hello, ${friend.name}!`, 'What a lovely name!']); shot(null);
}

async function wash() {
  friend.follow = hero; lead(TUB, 1.6); await ask('foxley', `Oh no, so muddy! Let's go to the water.`, [{ p: TUB, h: 1.5, near: 1.5, run: async () => {} }]);
  friend.follow = null; busyPets.add(friend); A.sfx.splash(); await friend.go(TUB.x, TUB.z, { ghost: true }); friend.lift = 0.14; friend.yawTo = 0; burst('bubble', above(friend, 0.4), 12); hero.go(TUB.x + 1.2, TUB.z + 0.1, { ghost: true }).then(() => hero.face(TUB)); closeUp(TUB, 2.9, 0.8); locked = true;
  otto.stay = null; otto.go(TUB.x - 1.3, TUB.z - 0.35, { ghost: true }).then(() => otto.face(TUB)); show('otto', save.day < 2 ? "I'm Otto! I love water. Rub off all the mud." : 'Scrub, scrub! Rub off all the mud.'); const muds = friend.muds; let soft = 0;
  const where = m => { m.updateWorldMatrix(true, false); tmp.setFromMatrixPosition(m.matrixWorld).project(camera); return [(tmp.x + 1) / 2 * innerWidth, (1 - tmp.y) / 2 * innerHeight]; };
  handAt = { get at() { const m = muds.find(m => m.userData.dirt > 0); return m && where(m); }, rub: true };
  rub = (x, y, d, tap) => { for (const m of muds) { if (m.userData.dirt <= 0) continue; const [a, b] = where(m); if (Math.hypot(a - x, b - y) < Math.min(innerWidth, innerHeight) * 0.13) { m.userData.dirt -= tap ? 0.3 : d / 220; m.scale.copy(m.userData.s).multiplyScalar(Math.max(0.001, 0.35 + m.userData.dirt * 0.65)); if (m.userData.dirt <= 0) { m.visible = false; A.sfx.pick(3); burst('star', above(friend, 1), 3); } } } soft += d; if (soft > 45) { soft = 0; burst('bubble', above(friend, 0.8), 2, 0.8); if (Math.random() < 0.35) A.sfx.splash(); } };
  await until(() => muds.every(m => m.userData.dirt <= 0)); rub = null; handAt = null; muds.forEach(m => m.removeFromParent()); friend.muds = null;
  friend.joy = 1.4; burst('bubble', above(friend), 22, 1.6); A.sfx.yay(); A.voice(friend.type); await tell('otto', 'All clean and shiny!'); otto.stay = OTTO2; friend.lift = 0; busyPets.delete(friend); locked = false; shot(null); friend.follow = hero;
}
function addMud(a) { a.muds = [[0.27, 0.66, 0.27], [-0.29, 0.7, 0.22], [0.08, 1, 0.14], [0.17, 0.36, 0.26], [-0.18, 0.34, 0.2], [-0.02, 0.42, 0.28]].map(([x, y, z]) => { const m = ball(a.g.userData.body, 0x7a4e33, 0.095, x, y, z, 1.2, 0.95, 0.7); m.userData = { dirt: 1, s: m.scale.clone() }; return m; }); }

async function booboo() {
  friend.follow = null; friend.stop(); luna.stay = null; const yaw = clearSide(friend.p), cs = Math.cos(yaw), sn = Math.sin(yaw); luna.speed = 5; luna.go(friend.p.x + cs * 1.2 - sn * 0.3, friend.p.z - sn * 1.2 - cs * 0.3, { ghost: true }).then(() => luna.face(friend.p)); closeUp(friend.p, 2.9, 0.62, yaw); friend.yawTo = yaw; busyPets.add(friend); locked = true; beside(friend.p, yaw, -1.15, -0.2).then(() => hero.face(friend.p));
  const spots = [[0.24, 0.8, 0.31], [-0.17, 0.47, 0.17], [-0.2, 0.92, 0.24]].map(([x, y, z]) => { const g = new THREE.Group(); g.position.set(x, y, z); friend.g.userData.body.add(g); const s = add(g, M.starGeo(0.075), mat(0xe2604a, 0.3), 0, 0, 0.02); s.castShadow = false; return { g, s }; });
  await tell('luna', "Ouch! I brought bandages. Let's help."); friend.nod = 0.1;
  await ask('luna', 'Tap the sore spots.', spots.map(({ g, s }, i) => ({ get p() { return g.getWorldPosition(V(0, 0, 0)); }, h: 0, run: async () => { s.visible = false; const b = pill(g, [0xffc531, 0x57b85e, 0x4c9fe8][i], 0.042, 0.13, 0, 0, 0.03); b.rotation.z = 0.8; b.scale.z = 0.5; ball(g, 0xffffff, 0.022, 0, 0, 0.055); A.sfx.pick(i + 1); burst('heart', above(friend, 1), 3); friend.hop = 0.42; await sleep(0.45); } })));
  friend.nod = 0; A.voice(friend.type); friend.joy = 1.2; await tell('luna', 'All better!'); friend.sore = spots; locked = false; busyPets.delete(friend); shot(null); luna.speed = 3; luna.stay = GARDEN; friend.follow = hero;
}

async function fetchBall() {
  const ringed = save.day > 5; friend.follow = hero; lead(LAWN, 1.5); await ask('foxley', [`${friend.name} wants to play ball!`, 'Let\'s play ball!'], [{ p: LAWN, h: 0.8, near: 0.5, run: async () => {} }]);
  friend.follow = null; const b = new THREE.Group(); ball(b, 0xe2604a, 0.19, 0, 0, 0); const st = add(b, new THREE.TorusGeometry(0.19, 0.028, 5, 20), 0xfffaf2, 0, 0, 0); st.rotation.x = 1.2; M.bake(b); scene.add(b); b.position.set(hero.p.x, 0.9, hero.p.z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 6, 30), mat(0xffc531, 0.4)); ring.rotation.x = Math.PI / 2; ring.visible = ringed; scene.add(ring); let n = 0, fly = false, miss = 0, where = 0; const quick = 0.55 + Math.min(save.day - 6, 10) * 0.07;
  const tick = until(() => { if (!fly) { where += frameDt * quick * Math.max(0.35, 1 - miss * 0.2); ring.scale.setScalar(1 + Math.min(miss, 4) * 0.2); ring.position.set(LAWN.x + Math.sin(where) * 3, 0.1, LAWN.z - 1.9 + Math.cos(where * 1.7) * 0.8); } return n >= 3; });
  shot(V(LAWN.x, 6.4 * (portrait ? 1.3 : 1), LAWN.z + 8.6 * (portrait ? 1.3 : 1)), V(LAWN.x, 0.5, LAWN.z - 1.2)); otto.stay = null; otto.go(LAWN.x + 1.9, LAWN.z + 1).then(() => otto.face(hero.p)); show('otto', ringed ? 'Throw the ball into the gold ring!' : 'Tap the grass to throw the ball!');
  await new Promise((res, rej) => { task = { targets: [], res, rej, hint: 0 }; handAt = ringed ? null : { p: V(LAWN.x - 2.2, 0, LAWN.z - 2.4), h: 0.6 };
    task.any = async q => { if (fly) return; idle = 0; handAt = null; const d = Math.hypot(q.x - LAWN.x, q.z - LAWN.z); if (d > 4.6) { q.x = LAWN.x + (q.x - LAWN.x) / d * 4.6; q.z = LAWN.z + (q.z - LAWN.z) / d * 4.6; } fly = true; const from = b.position.clone(), inside = Math.hypot(q.x - ring.position.x, q.z - ring.position.z) < 1.2 * ring.scale.x; hero.face(q); hero.work = 0.3; A.sfx.pick(n + 1); friend.go(q.x, q.z, { stop: 0.35, ghost: true });
      for (let t = 0; t < 1; t += 0.045) { b.position.lerpVectors(from, V(q.x, 0.19, q.z), t); b.position.y += Math.sin(t * Math.PI) * 2.2; b.rotation.x += 0.3; await sleep(0.02); } A.sfx.step(); const good = !ringed || inside; if (ringed && good) { A.sfx.yay(); burst('star', V(q.x, 0.5, q.z), 14, 1.2); } await until(() => !friend.to); A.voice(friend.type);
      const back = friend.go(hero.p.x + 0.7, hero.p.z - 0.5, { stop: 0.5, ghost: true }); let home = false; back.then(() => { home = true; }); await until(() => { b.position.copy(friend.g.localToWorld(V(0, 0.55, 0.55))); return home; }); b.position.set(hero.p.x + 0.2, 0.9, hero.p.z + 0.2); friend.joy = 0.84; friend.face(hero.p); burst('heart', above(friend), 5); if (good) { n++; miss = 0; } else miss++; if (n >= 3) { task = null; res(); } else { if (ringed) show('otto', good ? (n === 2 ? 'One more!' : 'Two more!') : 'So close! Try again.'); fly = false; handAt = !ringed && n < 2 ? { p: V(LAWN.x + 2.4, 0, LAWN.z - 1.6), h: 0.6 } : null; } }; });
  await tick; A.sfx.yay(); M.free(b); M.free(ring); otto.joy = 0.84; await tell('otto', 'What a good catch!'); otto.stay = OTTO2; shot(null); friend.follow = hero;
}

async function playBells() {
  friend.follow = hero; const c = V(BELLS.x, 0, BELLS.z + 1.5); lead(c, 2); await ask('foxley', [`${friend.name} is sleepy. Let's play a song!`, 'Someone is sleepy. Let\'s play a song!'], [{ p: c, h: 1.1, near: 0.4, run: async () => {} }]);
  friend.follow = null; foxley.follow = null; foxley.go(BELLS.x + 3, BELLS.z - 0.6).then(() => { foxley.yawTo = 0; }); otto.stay = null; otto.speed = 6; otto.go(BELLS.x - 2.9, BELLS.z - 0.5).then(() => { otto.yawTo = 0; otto.speed = 3.4; }); friend.go(BELLS.x + 1.6, BELLS.z + 1.5).then(() => friend.face(cam.p)); hero.go(BELLS.x - 1.9, BELLS.z + 1.4).then(() => hero.face(BELLS)); shot(V(BELLS.x, 1.9, BELLS.z + (portrait ? 9 : 5.6)), V(BELLS.x, 0.95, BELLS.z)); locked = true; await sleep(0.9);
  const X = q => BELLS.x - 1.28 + q.i * 0.64, notes = [1, 3, 4, 6, 8]; if (save.day > 5) await copyTune(X, notes); else { show('otto', 'Tap the bell that glows!');
  const tune = [0, 2, 4, 4, 3, 2, 1, 0];
  for (let n = 0; n < tune.length; n++) { const b = bells[tune[n]]; b.lit = true; await ask(null, null, bells.map(q => ({ get p() { return V(BELLS.x - 1.28 + q.i * 0.64, 0, BELLS.z); }, h: 2.05, wrong: q !== b, run: async () => { q.swing = 1; if (q === b) { A.sfx.bell(notes[q.i]); b.lit = false; burst('star', V(BELLS.x - 1.28 + q.i * 0.64, 1.3, BELLS.z + 0.2), 3, 0.4); friend.tilt = n % 2 ? 0.25 : -0.25; await sleep(0.16); } } }))); if (n === 5) friend.sleep = true; } }
  friend.tilt = 0; friend.sleep = true; await tell('otto', 'Ahh, what a lovely song.'); otto.stay = OTTO2; await sleep(0.8); friend.sleep = false; friend.joy = 1; A.voice(friend.type); locked = false; shot(null); friend.follow = hero;
}

/** Listen, remember, play it back. A little longer as the days go by. */
async function copyTune(X, notes) {
  const ring = q => { q.swing = 1; A.sfx.bell(notes[q.i]); burst('star', V(X(q), 1.3, BELLS.z + 0.2), 3, 0.4); };
  for (let round = 0; round < 3; round++) {
    const len = 2 + round + Math.min(3, Math.floor((save.day - 6) / 4)), tune = Array.from({ length: len }, () => pickOne(bells));
    for (let ok = false, tries = 0; !ok; tries++) {
      await tell('otto', tries ? "Almost! Let's hear it again." : round ? 'Now a longer one. Listen!' : 'Listen, then play the same tune!'); for (const q of tune) { q.lit = true; ring(q); await sleep(0.45); q.lit = false; await sleep(0.2); }
      show('otto', 'Your turn!'); ok = true;
      for (const right of tune) { let hit = null; await ask(null, null, [right, ...bells.filter(q => q !== right)].map(q => ({ get p() { return V(X(q), 0, BELLS.z); }, h: 2.05, run: async () => { hit = q; ring(q); await sleep(0.2); } })), 1, tries > 1 ? 1 : 10); if (hit !== right) { A.sfx.oops(); ok = false; await sleep(0.4); break; } }
    }
    A.sfx.yay(); friend.joy = 0.84; await sleep(0.7); if (round === 1) friend.sleep = true;
  }
}

async function hideSeek() {
  await tell('foxley', [`Hide and seek! ${friend.name} gives you a clue.`, 'Hide and seek! Listen to the clue.']);
  for (let i = 0; i < 2; i++) { friend.follow = null; await friend.go(hero.p.x + 3, hero.p.z - 3); await sleep(0.5); await findPet('', i ? 'not' : 'like'); }
  friend.follow = hero;
}

// Build the house one tap at a time: any colors, any roof, then decorate the yard
const roofPic = [];
function makeHouse(i, s) { const pl = PLOTS[i], g = M.petHouse(); g.position.set(pl.x, 0, pl.z); g.rotation.y = pl.ry; scene.add(g); s.colors.forEach((c, k) => g.userData.place(k, c, s.roof || 0)); M.bake(g, [g.userData.gate]); const h = homes[i] = { g, open: 0, to: 0, yard: [] }; for (const [k, x, z] of s.yard || []) addYard(h, k, x, z); return h; }
function addYard(h, k, x, z) { const y = M.yardThing(k); y.position.set(x, 0, z); y.rotation.y = -h.g.rotation.y; h.g.add(y); h.yard.push(y); return y; }
function trayOf(list, sel, tap) { const tray = $('tray'); tray.replaceChildren(...list.map(({ label, color, make }, i) => { const e = document.createElement('button'); e.type = 'button'; e.setAttribute('aria-label', label); if (color !== undefined) e.style.background = hex(color); else { e.className = 'pic'; const im = document.createElement('img'); im.alt = ''; later(im, make); e.append(im); } e.setAttribute('aria-pressed', i === sel); e.onclick = () => { A.sfx.tap(); for (const x of tray.children) x.setAttribute('aria-pressed', x === e); idle = still4 = 0; tap(i); }; return e; })); tray.classList.toggle('many', list.length > 8); tray.classList.remove('hide'); }
async function buildHouse(slot, again) {
  if (signs[slot]) { M.free(signs[slot].g); signs[slot] = null; } if (Math.hypot(hero.p.x - PLOTS[slot].x, hero.p.z - PLOTS[slot].z) > 13) { hero.at(PLOTS[slot].x * 0.5, PLOTS[slot].z * 0.5); foxley.at(PLOTS[slot].x * 0.45 + 1, PLOTS[slot].z * 0.45); }
  const pl = PLOTS[slot], c = V(pl.x, 0, pl.z), inw = V(-pl.x, 0, -pl.z).normalize(), side = V(inw.z, 0, -inw.x), who = again || friend; who.follow = again ? null : hero; foxley.stay = null; lead(c, 2.9); milo.stay = null; milo.speed = 4.4; milo.go(c.x + side.x * 2.2 + inw.x * 1.6, c.z + side.z * 2.2 + inw.z * 1.6);
  if (again) { busyPets.add(who); who.stay = null; await who.go(c.x - side.x * 2.4 + inw.x * 2.4, c.z - side.z * 2.4 + inw.z * 2.4, { ghost: true }); }
  if (homes[slot]) { M.free(homes[slot].g); homes[slot] = null; burst('dust', V(c.x, 0.8, c.z), 14, 2); } const g = M.petHouse(); g.position.copy(c); g.rotation.y = pl.ry; scene.add(g); const h = homes[slot] = { g, open: 0, yard: [] };
  who.follow = null; who.go(c.x - side.x * 2.4 + inw.x * 2.2, c.z - side.z * 2.4 + inw.z * 2.2).then(() => who.face(c)); foxley.follow = null; foxley.go(c.x + side.x * 3.5 + inw.x * 2.9, c.z + side.z * 3.5 + inw.z * 2.9, { ghost: true }).then(() => foxley.face(c)); hero.go(c.x - side.x * 2 + inw.x * 3.1, c.z - side.z * 2 + inw.z * 3.1).then(() => hero.face(c)); const k = portrait ? 1.6 : 1; shot(V(c.x + inw.x * 7.7 * k + side.x * 1.2, 4.5 * k, c.z + inw.z * 7.7 * k + side.z * 1.2), V(c.x + inw.x * 0.7, -0.35, c.z + inw.z * 0.7)); locked = true; await sleep(0.4); await tell('milo', [`Let's build ${who.name} a house!`, save.metMilo ? 'Let\'s build a house!' : 'I\'m Milo, the builder! Let\'s build a house.']); save.metMilo = 1; milo.face(c);
  const mine = myBricks(), colors = [], bricks = mine.map(([color, i]) => ({ color, label: COLORNAMES[i] + ' bricks' })); let sel = (slot * 2 + 4) % 7, roof = 0; const tray = () => trayOf(bricks, sel, i => { sel = i; });
  const say = { 0: 'Pick a color, then tap to build!', 1: 'You can change color for every row.', 4: 'Now a color for the roof.', 5: 'Next, the door.', 6: 'Now a little fence.', 7: 'And last, the gate!' };
  for (let i = 0; i < M.BUILD.length; i++) {
    if (i === 4) { $('tray').classList.add('hide'); show('milo', 'What shape is the roof?'); roof = (await choose(['Pointy', 'Round', 'Castle'].map((label, r) => ({ r, label, make: () => { const q = M.petHouse(); for (let n = 0; n < 6; n++) q.userData.place(n, n < 4 ? 0xfff1dc : 0x35a7c0, r); return snap(q, V(0, 1.05, 0), 5.6, 200, 0.3, 0.45); } })))).r; locked = true; }
    if (i === 0 || i === 4) tray();
    await ask('milo', say[i], [{ p: c, h: i < 4 ? 0.7 + i * 0.25 : 1.6, run: async () => { const col = mine[sel][0]; colors.push(col); const parts = g.userData.place(i, col, roof); milo.work = 0.7; milo.face(c); A.sfx.brick(); parts.forEach((o, n) => { o.position.y = o.userData.rest.y + o.userData.fall; falling.push({ o, v: 0, d: n * 0.022 }); o.visible = false; }); await sleep(0.5 + parts.length * 0.012); burst('dust', V(c.x + inw.x, 0.4, c.z + inw.z), 4, 1.2); } }]);
  }
  $('tray').classList.add('hide'); await until(() => !falling.length); M.bake(g, [g.userData.gate]); A.sfx.yay(); for (let i = 0; i < 4; i++) burst('star', V(c.x + rnd(-1, 1), rnd(1, 2), c.z + rnd(-1, 1)), 6, 1.4); milo.joy = 1.2;
  // decorate: tap a thing, then tap where it goes
  const kinds = Object.keys(M.YARD), yard = []; let ys = 0; trayOf(kinds.map(k => ({ label: k, make: () => snap(M.yardThing(k), V(0, k === 'lamp' ? 0.38 : 0.2, 0), k === 'lamp' ? 1.6 : 1.12, 120, 0.3) })), 0, i => { ys = i; }); show('milo', 'Decorate the yard! Tap the grass.'); const done = $('big'); done.textContent = 'Done'; done.classList.add('corner'); done.classList.remove('hide'); handAt = { p: V(c.x + inw.x * 2.6 - side.x * 1.2, 0, c.z + inw.z * 2.6 - side.z * 1.2), h: 0.3 };
  await new Promise(res => { task = { targets: [], hint: 0, any: q => { idle = 0; handAt = null; const l = g.worldToLocal(q.clone()); if (Math.hypot(l.x, l.z) > 3.7) { l.multiplyScalar(3.7 / Math.hypot(l.x, l.z)); } if (Math.abs(l.x) < 1.25 && l.z < 1.15 && l.z > -1.1) l.z = 1.3; if (Math.abs(l.x) < 0.45 && l.z > 1.6 && l.z < 2.3) l.x = l.x < 0 ? -0.6 : 0.6;
      if (yard.length >= 8) { yard.shift(); M.free(h.yard.shift()); } const x = +l.x.toFixed(2), z = +l.z.toFixed(2); yard.push([kinds[ys], x, z]); const y = addYard(h, kinds[ys], x, z); A.sfx.pick(yard.length % 6); y.position.y = 1; falling.push({ o: Object.assign(y, { userData: { rest: V(x, 0, z) } }), v: 0, d: 0 }); } }; done.onclick = () => { task = null; res(); }; });
  handAt = null; done.classList.add('hide'); done.classList.remove('corner'); $('tray').classList.add('hide'); A.sfx.pick(4); await tell('milo', 'Wow! You built it!');
  A.sfx.creak(); h.to = 1; await sleep(0.6); await who.go(c.x + inw.x * 2.6, c.z + inw.z * 2.6, { ghost: true }); await who.go(c.x + inw.x * 1.3, c.z + inw.z * 1.3, { ghost: true }); who.yawTo = pl.ry; who.joy = 1.6; A.voice(who.type); burst('heart', above(who), 12, 1.2); who.stay = V(c.x + inw.x * 1.35, 0, c.z + inw.z * 1.35);
  await tell('milo', [`${who.name} loves it!`, 'What a cozy home!']); h.to = 0; busyPets.delete(who); locked = false; milo.speed = 3; milo.stay = SHOP2; return { colors, roof, yard };
}
const homes = [], falling = [];

/** Things that turn, swing and wave. */
const onIsland = [];
const PRIZENAME = { swing: 'A swing', slide: 'A slide', fountain: 'A fountain', windmill: 'A windmill', duck: 'A giant duck', arch: 'A flower arch', bench: 'A bench', flag: 'A flag', tent: 'A tent', rainbow: 'A rainbow', snowman: 'A snowman', telescope: 'A telescope', 'h:crown': 'A crown', 'h:party': 'A party hat', 'h:star': 'A star hat' }, prizeName = k => k[0] === 'b' && k[1] === ':' ? COLORNAMES[k.slice(2)] + ' paint' : PRIZENAME[k];
const nextPrizes = n => PRIZES.filter(k => !has(k)).slice(0, n);
/** Every quest ends with a present. */
async function reward(k) {
  think(null); hero.basket.visible = false; if (!k || has(k)) { A.sfx.yay(); burst('star', above(hero, 1.4), 16, 1.4); await tell('foxley', 'Thank you! You are a wonderful friend.'); return; }
  const box = M.present(pickOne([0x35a7c0, 0xe2604a, 0x57b85e, 0x4c78d8])), a = [0.7, -0.7, 0, 2.4, -2.4, 3.1].find(t => !solid.some(([x, z, r]) => Math.hypot(hero.p.x + Math.sin(t) * 1.7 - x, hero.p.z + Math.cos(t) * 1.7 - z) < r + 0.5)) ?? 0, x = hero.p.x + Math.sin(a) * 1.7, z = hero.p.z + Math.cos(a) * 1.7, at = V(x, floor(x, z), z); box.position.copy(at); scene.add(box); falling.push({ o: Object.assign(box, { userData: { ...box.userData, rest: at.clone() } }), v: 0, d: 0 }); box.position.y += 5;
  try { await ask('foxley', 'You did it! Open your present.', [{ p: at, h: 1.2, near: 1.7, run: async () => { A.sfx.creak(); for (let t = 0; t < 1; t += 0.06) { box.userData.lid.position.y = 0.62 + t * 1.2; box.userData.lid.rotation.z = t * 1.6; await sleep(0.02); } A.sfx.twinkle(); for (let i = 0; i < 3; i++) burst('star', V(at.x, at.y + 1, at.z), 8, 1.3); await sleep(0.4); } }]); } finally { M.free(box); }
  save.won.push(k); store(); const e = $('won'), im = document.createElement(k.startsWith('b:') ? 'i' : 'img'); if (k.startsWith('b:')) im.style.background = hex(M.BRICKS[k.slice(2)]); else later(im, () => prizePic(k)); e.replaceChildren(im); e.classList.remove('hide');
  if (k.startsWith('h:')) { await tell('foxley', [`${prizeName(k)}! Who wants to wear it?`, 'A new hat! Who wants to wear it?']); e.classList.add('hide'); await giveHat(k.slice(2)); }
  else { await tell('foxley', k.startsWith('b:') ? ['New ' + prizeName(k).toLowerCase() + ' to build with!', 'A new color to build with!'] : [`${prizeName(k)}! Build with it any time.`, 'Now you can build with it any time.']); e.classList.add('hide'); if (!k.startsWith('b:')) { build.cat = 'fun'; pickItem(k); } else build.color = +k.slice(2); }
}
async function giveHat(k) {
  if (!save.pets.length) return; const i = save.pets.length > 1 ? (await choose(save.pets.map((s, i) => ({ i, label: s.name, name: s.name, make: () => petFace(s.type, s.look || 0) })))).i : 0, p = pals[i]; save.pets[i].hat = k; store(); M.wear(p.g, p.type, k);
  if (Math.hypot(p.p.x - hero.p.x, p.p.z - hero.p.z) > 9) p.at(hero.p.x + 1, hero.p.z + 0.6); p.stop(); locked = true; closeUp(p.p, 3, 0.75); p.yawTo = 0; p.joy = 1.5; A.voice(p.type); A.sfx.yay(); burst('star', above(p), 12); await sleep(1.9); locked = false; shot(null);
}
const petFace = (t, l) => snap(M.pet(t, l), V(0, t === 'bunny' ? 0.7 : 0.58, 0), t === 'bunny' ? 2.9 : 2.5, 160, 0.12, 0.3);
const itemPic = (k, c) => { const K = B.KINDS[k], s = Math.max(K.w, K.d * 0.9, K.h); return snap(builder.shown(k, c), V(0, K.h * 0.47, 0), Math.max(1.1, s) * 2.35, 128, 0.42, 0.45); };
const prizePic = k => k.startsWith('h:') ? hatPic[k.slice(2)] : itemPic(k, M.BRICKS[PRIZES.indexOf(k) % 6]);
const hatPic = {};

// ─── Exploring: places with names, and twelve hidden star stones ─────
let placeT = 0; const NUMS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
function sign(text) { const e = $('place'); e.textContent = text; e.classList.add('on'); placeT = 3.4; }
function explore(dt) {
  if (placeT > 0 && (placeT -= dt) <= 0) $('place').classList.remove('on');
  if (!playing || cam.shot) return; const x = hero.p.x, z = hero.p.z;
  if (Math.hypot(x, z) > 18) for (const p of W.PLACES) if (Math.hypot(p.x - x, p.z - z) < p.r && here !== p.id) { here = p.id; const isNew = !save.places.includes(p.id); sign(p.name); if (isNew) { save.places.push(p.id); store(); A.sfx.twinkle(); burst('star', above(hero, 1.6), 10, 1.4); if (!A.talking()) A.speak('foxley', p.name + '!'); } }
  if (Math.hypot(x, z) < 15) here = null;
  for (const s of wild.stones) if (!s.got) { const d = Math.hypot(s.p.x - x, s.p.z - z); if (d < 1.15) takeStone(s); else if (d < 13 && (s.next -= dt) < 0) { s.next = 1.1; burst('star', V(s.p.x, s.p.y + 0.9, s.p.z), 1, 0.4); } }
}
let here = null;
function takeStone(s) { s.got = true; s.o.visible = false; save.stars.push(s.i); store(); hero.joy = 0.84; A.sfx.yay(); A.sfx.twinkle(); burst('star', V(s.p.x, s.p.y + 0.9, s.p.z), 18, 1.5); const n = save.stars.length; sign(`⭐ ${n} of 12`); if (!A.talking()) A.speak('foxley', n === 12 ? 'You found every star stone!' : `Star stone number ${NUMS[n]}!`); foxStars(); }
// each stone she finds becomes a star in the night sky, and together they draw a fox
const FOXSKY = [[0, -3.4], [-1.6, -2], [-3, 0], [-3.1, 2], [-3.4, 4.6], [-1.3, 2.8], [1.3, 2.8], [3.4, 4.6], [3.1, 2], [3, 0], [1.6, -2], [0, -1.6]], sky = new THREE.Group(); sky.position.set(-17.5, 20, -42); sky.scale.setScalar(1.15); scene.add(sky);
const skyM = new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, fog: false, depthWrite: false }), skyL = new THREE.LineBasicMaterial({ color: 0xffe9b0, transparent: true, fog: false }), skyStars = FOXSKY.map(([x, y]) => { const o = new THREE.Mesh(M.starGeo(0.42), skyM); o.position.set(x, y, 0); o.visible = false; sky.add(o); return o; });
const skyLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(FOXSKY.slice(0, 11).map(([x, y]) => V(x, y, -0.1))), skyL); sky.add(skyLine);
function foxStars() { skyStars.forEach((o, i) => { o.visible = i < save.stars.length; }); skyLine.visible = save.stars.length === 12; }
/** On visitor days Foxley has seen something twinkle, somewhere she has not looked yet. */
async function starHunt() {
  const s = pickOne(wild.stones.filter(q => !q.got)); if (!s) return; const pl = W.PLACES.find(q => q.id === s.where); foxley.follow = hero;
  const pre = { fall: 'behind', peak: 'up on', hill: 'by', lake: 'near', cave: 'in', woods: 'in', beach: 'on', dell: 'in' }[s.where]; show('foxley', `Something twinkles ${pre} ${pl.id === 'woods' || pl.id === 'cave' ? 'the ' : ''}${pl.name}. Let's find it!`);
  await new Promise((res, rej) => { task = { targets: [{ p: s.p, h: 1, near: 0.9, run: async () => { if (!s.got) takeStone(s); await sleep(1.4); } }], need: 1, done: 0, res, rej, hint: 3 }; until(() => s.got).then(() => { if (task && task.res === res && !acting) { task = null; res(); } }); });
  await tell('foxley', save.stars.length === 12 ? 'That was the last one! Look at the sky tonight.' : 'Well done! It will shine in the sky at night.');
}

async function bedtime(newOpen, first) {
  if (friend) friend.follow = null; foxley.stay = null; if (Math.hypot(hero.p.x, hero.p.z) > 12) { hero.at(-0.7, 4); foxley.at(0.8, 4); if (friend) friend.at(2, 4); } nightTo = 1; A.setMood('night'); foxley.follow = null; const f = V(0, 0, 2.2); hero.go(-0.7, 2.4); foxley.go(0.8, 2.3); await tell('foxley', first ? 'It is getting dark. Look up!' : 'What a good day! Look up.');
  for (const a of actors) if (a.type) { a.sleep = !!a.stay; } hero.yawTo = foxley.yawTo = Math.PI; const k = portrait ? 1.25 : 1; shot(V(0, 1.7, 7.6 * k), V(0, 4.3, -10)); locked = true; await sleep(1.6); hero.at(-0.75, 2.4); foxley.at(0.8, 2.3); hero.yawTo = foxley.yawTo = Math.PI;
  const mp = V(moonS.position.x, moonS.position.y, moonS.position.z);
  await ask('foxley', 'Tap the Moon to say good night.', [{ p: mp, h: 0, run: async () => { A.sfx.twinkle(); hero.wave = 2; const a = moonOpen; for (let t = 0; t <= 1; t += 0.04) { moonOpen = lerp(a, newOpen, t); moonS.scale.setScalar(11 + Math.sin(t * 3.14) * 1.3); await sleep(0.03); } moonOpen = newOpen; moonS.scale.setScalar(11); for (let i = 0; i < 3; i++) burst('star', V(rnd(-2, 2), rnd(3, 5), -3), 8, 2.5); } }]);
}
async function morning() {
  hush(); await openBook(true); A.sfx.pick(3);
  nightTo = 0; moonS.position.y = 19; A.setMood('day'); for (const a of actors) a.sleep = false; locked = false; shot(null); hero.yawTo = foxley.yawTo = 0; foxley.follow = null; if (friend?.sore) { friend.sore.forEach(s => M.free(s.g)); friend.sore = null; }
}
// The sticker book: every pet she has met, and shadows of the ones still to come
const TYPES = ['cat', 'dog', 'bunny', 'penguin', 'panda', 'fox'], stickers = {};
function openBook(end) {
  return new Promise(res => {
    const seen = Object.keys(save.album).length; $('count').textContent = `${seen} of 24 pets`; const newest = end && friend?.name ? friend.type + friend.look : null;
    $('grid').replaceChildren(...[0, 1, 2, 3].flatMap(l => TYPES.map(t => { const k = t + l, d = document.createElement('div'), im = document.createElement('img'), n = document.createElement('span'); d.className = save.album[k] ? k === newest ? 'got new' : 'got' : ''; im.alt = save.album[k] ? word(t) : 'Not found yet'; n.textContent = save.album[k] || '?'; if (stickers[k]) im.src = stickers[k]; else later(im, () => stickers[k] = snap(M.pet(t, l), V(0, t === 'bunny' ? 0.7 : 0.58, 0), t === 'bunny' ? 2.9 : 2.5, 128, 0.12, 0.3)); d.append(im, n); if (save.album[k]) { d.setAttribute('role', 'button'); d.onclick = async () => { $('book').classList.add('hide'); A.speak('foxley', 'You can change the name.'); const v = await askName('A new name', M.PETS[t].names.concat(IDEAS), save.album[k]); save.album[k] = v; for (const [i, s] of save.pets.entries()) if (s.type === t && (s.look || 0) === l) { s.name = v; if (pals[i]) pals[i].name = v; } store(); n.textContent = v; $('book').classList.remove('hide'); locked = true; }; } return d; })));
    $('next').textContent = end ? 'Good morning ☀️' : 'Back to play'; $('tip').classList.toggle('hide', !seen); $('switch').classList.toggle('hide', !!active); $('book').classList.remove('hide'); const was = locked; locked = true; if (newest) A.sfx.twinkle();
    $('next').onclick = () => { $('book').classList.add('hide'); locked = was; res(); };
  });
}
const GARDEN2 = V(GARDEN.x + 1.3, 0, GARDEN.z - 0.4), OTTO2 = V(1, 0, 9.7), SHOP2 = V(SHOP.x - 1.6, 0, SHOP.z + 0.4);

const STORY = [
  { type: 'cat', hi: 'I hear a little meow! Tap the wiggly bush.', extra: [] },
  { type: 'dog', hi: 'Woof! Paw prints! Follow them to the lake.', den: 1, mud: true, extra: [wash] },
  { type: 'bunny', hi: 'Tiny paw prints! They go to Butterfly Valley.', den: 1, extra: [booboo] },
  { type: 'penguin', hi: 'Little footprints! They go to the Crystal Cave.', den: 1, extra: [] },
  { type: 'panda', hi: 'Someone sleepy is lost in the woods. Follow the paw prints!', den: 1, extra: [] },
  { type: 'fox', hi: 'A baby fox, like me! The prints go over the bridge.', den: 1, extra: [] },
];
/** A lost pet: find it, look after it, name it. Then it lives on the island. */
async function rescue() {
  const n = save.pets.length, d = STORY[n]; friend = newPet(d.type, 0, 40); if (d.mud) addMud(friend); await findPet(d.hi, null, d.den && d.type);
  if (d.den) { friend.stop(); foxley.follow = null; const yaw = clearSide(friend.p); friend.yawTo = yaw; closeUp(friend.p, 3.7, 0.72, yaw); locked = true; beside(friend.p, yaw, -1.2, -0.2).then(() => hero.face(friend.p)); }
  await tell('foxley', n ? `A ${word(d.type)}! Hello, little one.` : 'A kitten! It looks hungry.'); if (d.den) { locked = false; shot(null); } foxley.follow = hero;
  for (const f of d.extra) await f(); if (n === 1) await tell('foxley', 'Look around on the way home. Star stones are hidden everywhere!');
  await feedPet(); await nameIt(); await cuddle();
  friend.back = plotSpot(n); pals[n] = friend; save.pets.push({ type: d.type, name: friend.name }); store(); addSign(n); await tell('foxley', [`${friend.name} wants to live here with us!`, 'Our new friend wants to live here with us!']);
}
async function rescued() {
  const n = save.pets.length; await bedtime(n / 6, n === 1); await tell('foxley', n < 6 ? [`Look, the Moon is waking up! Good night, ${friend.name}.`, 'Look, the Moon is waking up! Good night, everyone.'] : 'The Moon is wide awake! You did it!');
  if (n === 6) await party(); await morning();
}
/** Pets who live here but have no house yet get a little sign where it could go. */
const pals = [], signs = [], plotSpot = i => { const pl = PLOTS[i], n = V(-pl.x, 0, -pl.z).normalize(); return V(pl.x + n.x * 1.35, 0, pl.z + n.z * 1.35); };
function addSign(i) { const pl = PLOTS[i], g = new THREE.Group(); for (const x of [-0.32, 0.32]) pill(g, 0x9a6a48, 0.05, 0.7, x, 0.4, 0); block(g, 0xfff1dc, 1, 0.62, 0.1, 0, 0.95, 0, 0.08); for (const [x, y, r] of [[0, 0.88, 0.14], [-0.17, 1.03, 0.06], [-0.06, 1.12, 0.065], [0.07, 1.12, 0.065], [0.18, 1.03, 0.06]]) ball(g, 0xe2604a, r, x, y, 0.05, 1, 1, 0.3); M.bake(g); g.position.set(pl.x, 0, pl.z); g.rotation.y = pl.ry; scene.add(g); signs[i] = { g, i, p: V(pl.x, 0, pl.z) }; }

// ─── Quests: she picks one, or none ──────────────────────────
let active = null; const QUIT = new Error('stopped');
const houseQuest = i => ({ id: 'house', title: `Build ${save.pets[i].name} a house`, pic: () => { const q = M.petHouse(); for (let n = 0; n < 6; n++) q.userData.place(n, [0xffc531, 0xfff1dc, 0xffc531, 0xfff1dc, 0x35a7c0, 0xe2604a][n], 0); return snap(q, V(0, 1, 0), 5.4, 200, 0.25, 0.4); }, run: async () => { Object.assign(save.pets[i], await buildHouse(i, pals[i])); store(); shot(null); } });
const PLAY = {
  ball: { title: n => `Play ball with ${n}`, pic: () => { const b = new THREE.Group(); ball(b, 0xe2604a, 0.5, 0, 0.5, 0); const t = add(b, new THREE.TorusGeometry(0.5, 0.07, 8, 30), 0xfffaf2, 0, 0.5, 0); t.rotation.x = 1.2; return snap(b, V(0, 0.5, 0), 2.3); }, run: fetchBall },
  song: { title: n => `Play ${n} a song`, pic: () => { const b = new THREE.Group(), c = 0xffc531; add(b, new THREE.SphereGeometry(0.34, 20, 12, 0, 7, 0, Math.PI / 2), c, 0, 0.55, 0); add(b, new THREE.CylinderGeometry(0.34, 0.5, 0.45, 22), c, 0, 0.33, 0); ball(b, 0x6b4a3a, 0.1, 0, 0.08, 0.1); ball(b, 0xa8573c, 0.08, 0, 0.94, 0); return snap(b, V(0, 0.5, 0), 2.3); }, run: playBells },
  seek: { title: n => `Hide and seek with ${n}`, pic: () => snap(M.bush(0xffd02e), V(0, 0.45, 0), 2.7), run: hideSeek },
  bath: { title: n => `Give ${n} a bath`, pic: () => { const t = tub.clone(true); t.position.set(0, 0, 0); return snap(t, V(0, 0.2, 0), 3, 200, 0.5); }, run: async () => { addMud(friend); await wash(); } },
  snack: { title: n => `Make ${n} a snack`, pic: () => foodPic.berry.src, run: feedPet },
};
/** What is on offer now: a lost pet first, then a house for someone, then things to do together. */
function questList() {
  const o = [], k = save.pets.length, turn = save.day;
  if (k < 6) o.push({ id: 'rescue', title: k ? 'Find a lost pet' : 'Find the lost kitten', dark: true, pic: () => petFace(STORY[k].type, 0), run: rescue, after: rescued }); else o.push({ id: 'visit', title: 'Meet a visitor', pic: () => snap(M.balloon(), V(0, 1.9, 0), 7.4), run: visit });
  const no = save.pets.findIndex(s => !s.colors); if (no >= 0) o.push(houseQuest(no));
  const star = { id: 'star', title: 'Find a star stone', pic: () => { const g = new THREE.Group(); add(g, M.starGeo(0.6), mat(0xffd34d, 0.4), 0, 0.6, 0); return snap(g, V(0, 0.6, 0), 2.6, 200, 0.1, 0.3); }, run: starHunt }; if (wild.stones.some(q => !q.got)) o.push(star);
  if (k) { const ids = Object.keys(PLAY); for (let i = 0; i < 2; i++) { const id = ids[(turn + i * 2) % ids.length], w = (turn + i) % k; o.splice(k && turn % 2 && o.length > 1 && i === 0 ? o.length - 1 : o.length, 0, { id, title: PLAY[id].title(save.pets[w].name), pic: PLAY[id].pic, run: async () => { borrow(pals[w]); await PLAY[id].run(); } }); } }
  return o.slice(0, 3);
}
function borrow(a) { friend = a; a.back = a.stay || a.back; a.stay = null; a.sleep = false; if (Math.hypot(a.p.x - hero.p.x, a.p.z - hero.p.z) > 12) a.at(hero.p.x - 1.3, hero.p.z + 0.4); a.follow = hero; }
/** Everyone goes back to their own place. */
function settle() {
  const a = friend; friend = null; if (a) { a.follow = null; busyPets.delete(a); a.muds?.forEach(m => m.removeFromParent()); a.muds = null; a.lift = a.tilt = a.nod = 0; a.happy = a.sleep = false; if (a.back) { a.stay = a.back; if (Math.hypot(a.p.x - a.stay.x, a.p.z - a.stay.z) > 14) a.at(a.stay.x, a.stay.z); } else a.remove(); }
  for (const [q, at, sp] of [[foxley, FOX2, 4.6], [luna, GARDEN2, 3], [milo, SHOP2, 3], [otto, OTTO2, 3.4]]) { q.follow = null; q.speed = sp; q.stay = at; if (Math.hypot(q.p.x - at.x, q.p.z - at.z) > 16) q.at(at.x, at.z); }
  think(null); wiggle = shake = rub = handAt = null; wild.trail(null); cam.zoom = 1; hero.basket.visible = false; locked = false; shot(null); hush(); nightTo = 0; for (const b of bells) b.lit = false;
}
const FOX2 = V(1.7, 0, 0.4);
async function doQuest(q, prize) {
  if (active || build.on) return; active = q; foxley.stay = null; foxley.follow = hero;
  try { await q.run(); locked = false; shot(null); foxley.follow = hero; await reward(prize); save.day++; store(); await q.after?.(); }
  catch (e) { if (e !== QUIT) { settle(); active = null; throw e; } } settle(); active = null;
}
/** The quest window. wish: something she wants to win. */
let wish = null; const free2 = () => !locked && !cam.shot && !build.on && (!active || (task && !acting && !rub));
function openQuests() {
  if (!playing || !free2()) return; const box = $('qcards'), was = task; A.sfx.tap(); snapQ.length = 0; locked = true; const shut = () => { $('quests').classList.add('hide'); locked = false; wish = null; };
  $('qtitle').textContent = active ? active.title : wish ? `Win ${prizeName(wish).replace(/^A/, 'a')}` : 'Quests'; $('qsub').textContent = active ? 'You can stop any time.' : wish ? 'Pick any quest to win it.' : 'Pick one, or just play and build!'; box.replaceChildren(); box.classList.toggle('hide', !!active);
  if (!active) { const pz = nextPrizes(3); box.append(...questList().map((q, i) => { const b = document.createElement('button'), im = document.createElement('img'), t = document.createElement('b'), p = document.createElement('span'), k = wish || pz[i % Math.max(1, pz.length)]; b.type = 'button'; im.alt = ''; if (q.dark) im.className = 'dark'; later(im, q.pic); t.textContent = q.title; if (k) { p.append('Win'); if (k.startsWith('b:')) { const d = document.createElement('i'); d.style.background = hex(M.BRICKS[k.slice(2)]); p.append(d); } else { const d = document.createElement('img'); d.alt = prizeName(k); later(d, () => prizePic(k)); p.append(d); } } else p.textContent = '⭐'; b.append(im, t, p); b.onclick = () => { A.sfx.pick(i + 1); shut(); doQuest(q, k); }; return b; })); A.speak('foxley', 'Pick a quest, or just play!'); }
  $('qno').textContent = active ? 'Keep going' : 'Not now'; $('qno').onclick = () => { A.sfx.tap(); shut(); if (active && line) A.speak(line.who, line.voice); }; $('qstop').classList.toggle('hide', !active); $('qstop').onclick = () => { A.sfx.tap(); shut(); if (task && task === was && was.rej) { task = null; was.rej(QUIT); } }; $('quests').classList.remove('hide');
}

// ─── Free building ───────────────────────────────────────────
const build = { on: false, item: 'block', color: 0, r: 0, tool: 'put', cat: 'walls', f: V(0, 0, 0), zoom: 1, undo: [], kept: null, carry: null, last: null };
const builder = B.makeBuilder({ scene, floor, solid, onGift: o => onIsland.push(o), offGift: o => { const i = onIsland.indexOf(o); if (i >= 0) onIsland.splice(i, 1); } });
const KEEP = [...PLOTS.map(p => [p.x, p.z, 2.3]), [TUB.x, TUB.z, 1.3], [BELLS.x, BELLS.z + 0.7, 2.2], [GARDEN.x, GARDEN.z, 2.4], [SHOP.x, SHOP.z, 1.9], [4.6, -1.4, 1.3], [0, 0.6, 1.1], [0, -11, 2.4]];
const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.38, depthWrite: false })); ghost.visible = false; scene.add(ghost);
function buildOk(K, q) {
  if (!q) return false; const f = floor(q.x, q.z), rad = Math.max(K.w, K.d) * 0.4; if (q.y - f > 9) return false; if (q.y - f > 0.7) return true;
  if (Math.hypot(q.x, q.z) > W.coast(Math.atan2(q.x, -q.z)) - 3 || W.wet(q.x, q.z) > 0.04) return false; if (Math.hypot(q.x - W.CAVE.x, q.z - W.CAVE.z) < 6.6) return false;
  if (KEEP.some(([x, z, r]) => Math.hypot(q.x - x, q.z - z) < r + rad * 0.5) || solid.some(([x, z, r, b]) => !b && Math.hypot(q.x - x, q.z - z) < r * 0.8 + rad) || wild.stones.some(s => !s.got && Math.hypot(q.x - s.p.x, q.z - s.p.z) < 1 + rad) || Object.values(wild.dens).some(s => Math.hypot(q.x - s.x, q.z - s.z) < 1.2 + rad)) return false;
  return Math.max(...[[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => Math.abs(floor(q.x + a * rad, q.z + b * rad) - f))) < 0.75;
}
function aim(x, y) { const g = tapGround(x, y); if (!g) ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), camera); let h = builder.pick(ray.ray); if (h && g) { const o = ray.ray.origin; if (Math.hypot(o.x - g.x, o.y - floor(g.x, g.z), o.z - g.z) < h.t - 0.05) h = null; } return { h, g }; }
const keep4undo = () => { build.undo.push(builder.data()); if (build.undo.length > 30) build.undo.shift(); };
const saveBuild = () => { save.build = builder.data(); store(); };
const no = () => { A.sfx.oops(); sign('Not there. Try next to it!'); };
function buildTap(x, y) {
  const { h, g } = aim(x, y), c = build.color; idle = 0;
  if (build.tool === 'erase') { if (!h) return; keep4undo(); burst('dust', V(h.p.x, h.p.y + 0.4, h.p.z), 7); builder.take(h.p); build.last = null; A.sfx.pick(0); saveBuild(); return; }
  if (build.tool === 'paint') { if (!h || !B.KINDS[h.p.k].paint) return; keep4undo(); builder.paint(h.p, c); A.sfx.pick(c % 6); burst('star', V(h.p.x, h.p.y + 0.6, h.p.z), 3, 0.6); saveBuild(); return; }
  if (build.tool === 'move' && !build.carry) { if (!h) return; keep4undo(); const p = h.p; builder.take(p); build.carry = p; build.last = null; A.sfx.pick(4); showCarry(); return; }
  const it = build.carry || { k: build.item, r: build.r, c }; if (it.k === 'house') { const q = builder.spot('block', null, g); if (!q) return; const list = B.kit(c, (c + 4) % 7); if (!list.every(([k, x, , z]) => buildOk(B.KINDS[k], { x: q.x + x, y: q.y, z: q.z + z }) && !builder.pieces.some(p => Math.abs(p.x - q.x - x) < 0.8 && Math.abs(p.z - q.z - z) < 0.8 && B.KINDS[p.k].h > 0.2))) { A.sfx.oops(); sign('The house needs more room!'); return; } if (builder.pieces.length + list.length > B.CAP) return full(); keep4undo(); list.forEach(([k, x, y, z, r, c], i) => { const p = builder.put(k, q.x + x, q.y + y, q.z + z, r, c); p.up = 1.2 + y * 1.6 + i * 0.03; }); A.sfx.brick(); setTimeout(A.sfx.yay, 700); build.last = null; saveBuild(); return; }
  const K = B.KINDS[it.k], q = builder.spot(it.k, h, g); if (!buildOk(K, q)) return no(); if (builder.pieces.length >= B.CAP) return full(); if (!build.carry) keep4undo();
  build.last = builder.put(it.k, q.x, q.y, q.z, it.r, it.c); A.sfx.brick(); burst('dust', V(q.x, q.y + 0.15, q.z), 4, 0.8); if (build.carry) { build.carry = null; showCarry(); } saveBuild();
}
const full = () => { A.sfx.oops(); sign('So many things! Rub something out first.'); };
function showCarry() { $('build').classList.toggle('carry', !!build.carry); if (build.carry) sign('Now tap its new place'); }
const fingers = new Map(); let pan = null, pinch = 0;
function buildDown(e) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) pan = { x: e.clientX, y: e.clientY, far: 0 }; else { pan = null; const [a, b] = [...fingers.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } }
function panBy(dx, dy) { const s = 2 * Math.tan(0.367) * 13 * build.zoom * (portrait ? 1.3 : 1) / innerHeight; build.f.x -= dx * s; build.f.z -= dy * s * 1.4; const e = Math.hypot(build.f.x, build.f.z), m = W.coast(Math.atan2(build.f.x, -build.f.z)) - 3; if (e > m) { build.f.x *= m / e; build.f.z *= m / e; } }
function buildMove(e) {
  if (!fingers.size) { if (e.pointerType === 'mouse' && e.target === $('c') && (build.tool === 'put' || build.carry) && build.item !== 'house') { const k = build.carry?.k || build.item, { h, g } = aim(e.clientX, e.clientY), q = builder.spot(k, h, g), K = B.KINDS[k]; ghost.visible = !!q; if (q) { const r = (build.carry?.r ?? build.r) * (K.snap === 1 ? Math.PI / 2 : Math.PI / 4); ghost.position.set(q.x, q.y + K.h / 2 + 0.01, q.z); ghost.scale.set(K.w, Math.max(0.06, K.h), K.d); ghost.rotation.y = r; ghost.material.color.set(buildOk(K, q) ? 0xffffff : 0xff6a4d); } } else ghost.visible = false; return; }
  const was = fingers.get(e.pointerId); if (!was) return; fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch > 0) build.zoom = clamp(build.zoom * pinch / Math.max(20, d), 0.55, 1.9); pinch = d; return; }
  if (pan) { pan.far += Math.hypot(e.clientX - was[0], e.clientY - was[1]); if (pan.far > 14) { ghost.visible = false; panBy(e.clientX - was[0], e.clientY - was[1]); } }
}
function buildUp(e, cancelled) { if (!fingers.delete(e.pointerId)) return; if (pan && pan.far <= 14 && !cancelled && !fingers.size) buildTap(e.clientX, e.clientY); if (!fingers.size) pan = null; }
$('c').addEventListener('wheel', e => { if (build.on) build.zoom = clamp(build.zoom * (e.deltaY > 0 ? 1.08 : 0.93), 0.55, 1.9); }, { passive: true });
function buildCam() {
  const kx = (held.arrowright || held.d ? 1 : 0) - (held.arrowleft || held.a ? 1 : 0), kz = (held.arrowdown || held.s ? 1 : 0) - (held.arrowup || held.w ? 1 : 0); if (kx || kz) panBy(-kx * frameDt * 700, -kz * frameDt * 500);
  const f = build.f, k = build.zoom * (portrait ? 1.3 : 1), y = Math.max(floor(f.x, f.z), -0.5), cz = f.z + 9.4 * k; cam.shot = [V(f.x, Math.max(y + 9 * k, floor(f.x, cz) + 1.5), cz), V(f.x, y, f.z + 1.7 * k)];
}
function pickItem(k) { const a = B.KINDS[build.item]?.snap, b = B.KINDS[k]?.snap; if (a !== b) build.r = 0; build.item = k; build.tool = 'put'; }
const TOOLS = [['turn', '🔄', 'Turn'], ['move', '✋', 'Move'], ['paint', '🖌️', 'Paint'], ['erase', '🧽', 'Rub out'], ['undo', '↩️', 'Undo']], CATPIC = { walls: '🧱', garden: '🌷', cozy: '🛋️', fun: '🎠' }, pics = {};
function drawBuild() {
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (tag === 'button') e.type = 'button'; if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
  $('btools').replaceChildren(...TOOLS.map(([k, e, l]) => { const b = el('button', '', e); b.setAttribute('aria-label', l); b.title = l; b.setAttribute('aria-pressed', build.tool === k); b.onclick = () => { A.sfx.tap(); tool(k); }; return b; }));
  $('bcolors').replaceChildren(...myBricks().map(([c, i]) => { const b = el('button'); b.style.background = hex(c); b.setAttribute('aria-label', COLORNAMES[i]); b.setAttribute('aria-pressed', build.color === i); b.onclick = () => { A.sfx.tap(); build.color = i; drawBuild(); }; return b; }));
  $('bcats').replaceChildren(...B.CATS.map(([k, l]) => { const b = el('button', '', CATPIC[k]); b.setAttribute('aria-label', l); b.setAttribute('aria-pressed', build.cat === k); b.onclick = () => { A.sfx.tap(); build.cat = k; $('bitems').scrollLeft = 0; drawBuild(); }; return b; }));
  const list = Object.keys(B.KINDS).filter(k => B.KINDS[k].cat === build.cat); if (build.cat === 'walls') { list.unshift('house'); if (save.pets.length) list.push('pethouse'); } else if (build.cat === 'fun') list.sort((a, b) => has(b) - has(a));
  $('bitems').replaceChildren(...list.map((k, i) => { const b = el('button'), im = el('img'), shut = B.KINDS[k]?.win && !has(k); im.alt = ''; if (pics[k]) im.src = pics[k]; else later(im, () => pics[k] = k === 'house' ? kitPic() : k === 'pethouse' ? houseQuest(0).pic() : itemPic(k, M.BRICKS[(i * 2 + (build.cat === 'walls' ? 0 : 2)) % 6])); b.setAttribute('aria-label', k === 'house' ? 'Whole house' : k === 'pethouse' ? 'Pet house' : k); b.append(im); if (shut) { b.className = 'shut'; b.append(el('i', '', 'Quest')); } b.setAttribute('aria-pressed', build.tool === 'put' && build.item === k);
    b.onclick = () => { if (shut) { if (active) { A.sfx.oops(); sign('Finish your quest, then win this!'); return; } setBuild(false); wish = k; openQuests(); return; } if (k === 'pethouse') { petHouseNow(); return; } A.sfx.pick(i % 6); pickItem(k); if (build.carry) { builder.put(build.carry.k, build.carry.x, build.carry.y, build.carry.z, build.carry.r, build.carry.c); build.carry = null; showCarry(); } drawBuild(); }; return b; }));
}
const kitPic = () => { const g = new THREE.Group(); for (const [k, x, y, z, r, c] of B.kit(2, 0)) { const o = builder.shown(k, M.BRICKS[c]); o.position.set(x, y, z); o.rotation.y = r * Math.PI / 2; g.add(o); } return snap(g, V(0, 1.9, -0.5), 12, 160, 0.35, 0.5); };
function tool(k) {
  if (k === 'undo') { if (build.carry) build.carry = null; const d = build.undo.pop(); if (d) { builder.load(d); build.last = null; saveBuild(); } showCarry(); return; }
  if (k === 'turn') { const p = build.carry || build.last; build.r = ((p ? p.r : build.r) + 1) % 8; if (p) { p.r = build.r; if (p === build.last) { builder.redraw(p); saveBuild(); } } return; }
  build.tool = build.tool === k ? 'put' : k; sign({ move: 'Tap something to move it', paint: 'Pick a color, then tap', erase: 'Tap something to rub it out', put: 'Tap where it goes' }[build.tool]); drawBuild();
}
async function petHouseNow() {
  if (active) { A.sfx.oops(); sign('Finish your quest first!'); return; } setBuild(false); const i = save.pets.length > 1 ? (await choose(save.pets.map((s, i) => ({ i, label: s.name, name: s.name, make: () => petFace(s.type, s.look || 0) })))).i : 0; const q = houseQuest(i); if (!save.pets[i].colors) { doQuest(q, nextPrizes(1)[0]); return; }
  active = q; foxley.stay = null; await q.run(); settle(); active = null;
}
/** Open or close the building box. It can be opened any time, even in the middle of a quest. */
function setBuild(on) {
  if (on === build.on || (on && (!playing || !free2()))) return; build.on = on; fingers.clear(); pan = null; ghost.visible = false; $('build').classList.toggle('hide', !on); $('bdone').classList.toggle('hide', !on); document.body.classList.toggle('building', on);
  if (on) { build.kept = task; task = null; hold = strolling = null; hero.stop(); locked = true; $('say').classList.remove('on'); build.f.set(hero.p.x, 0, hero.p.z - 1); build.undo = []; build.tool = 'put'; drawBuild(); A.sfx.pick(3); sign('Tap where it goes. Drag to look around.'); if (!save.built) { save.built = 1; A.speak('milo', 'Pick a piece, then tap where it goes. You can build anything!'); } }
  else { if (build.carry) { const p = build.carry; builder.put(p.k, p.x, p.y, p.z, p.r, p.c); build.carry = null; showCarry(); } saveBuild(); snapQ.length = 0; locked = false; shot(null); const t = build.kept; build.kept = null; if (t) { task = t; idle = still4 = 0; if (line) $('say').classList.add('on'); } $('place').classList.remove('on'); placeT = 0; freeSpot(Math.hypot(build.f.x - hero.p.x, build.f.z - hero.p.z) > 9 && !active ? build.f : hero.p); }
}
/** Never leave her standing inside a wall. */
function freeSpot(p) { for (let r = 0; r < 7; r += 0.5) for (let i = 0; i < (r ? 12 : 1); i++) { const a = i / 12 * 6.283 + 1.57, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (W.wet(x, z) < 0.05 && !solid.some(([q, w, s]) => Math.hypot(q - x, w - z) < s + 0.3) && !homes.some(h => h && Math.hypot(h.g.position.x - x, h.g.position.z - z) < 1.6)) { if (r || p !== hero.p) hero.at(x, z); return; } } }

async function party() {
  moonS.position.y = 15; A.sfx.yay(); for (const a of actors) { a.sleep = false; if (a.type) { busyPets.add(a); const i = actors.filter(q => q.type).indexOf(a), t = i / 5 - 0.5; a.at(t * (portrait ? 4 : 5.6), 1.7 - Math.abs(t) * 0.7); a.yawTo = 0; } }
  luna.stay = milo.stay = otto.stay = null; luna.at(-2.5, -0.2); otto.at(-1.25, -0.2); hero.at(0, -0.1); foxley.at(1.25, -0.2); milo.at(2.5, -0.2); luna.yawTo = otto.yawTo = milo.yawTo = hero.yawTo = foxley.yawTo = 0; shot(V(0, 2.5, portrait ? 13 : 9.4), V(0, portrait ? 0.4 : 1.3, -4)); show('foxley', 'Every pet has a home. Thank you for helping!'); foxley.yawTo = 0;
  for (let i = 0; i < 9; i++) { for (const a of actors) a.joy = 0.84; burst('star', V(rnd(-3.5, 3.5), rnd(2, 4), rnd(-2, 1)), 10, 2); A.voice(pickOne(['cat', 'dog', 'bunny', 'penguin', 'panda', 'fox'])); A.sfx.bell((Math.random() * 8) | 0); await sleep(0.85); }
  for (const a of actors) if (a.type) { busyPets.delete(a); { const q = a.stay || a.back; if (q) a.at(q.x, q.z); a.sleep = true; } }
}
/** After the six lost pets, visitors fly in by balloon. */
const PORT = V(4.6, 0, -1.4);
async function visit() {
  const open = TYPES.flatMap(t => [1, 2, 3].map(l => [t, l])).filter(([t, l]) => !save.album[t + l] && (l < 3 || (save.album[t + 1] && save.album[t + 2]))), [type, look] = open.length ? pickOne(open) : [pickOne(TYPES), 1 + ((Math.random() * 3) | 0)], known = save.album[type + look];
  if (Math.hypot(hero.p.x - PORT.x, hero.p.z - PORT.z) > 12) { hero.at(1.4, 1.6); foxley.at(2.6, 1.8); }
  const bal = M.balloon(); bal.scale.setScalar(0.85); scene.add(bal); let up = 13, to = 0, gone = false; bal.position.set(PORT.x, up, PORT.z); until(() => { up += clamp(to - up, -frameDt * 3.4, frameDt * 3.4) * Math.min(1, Math.abs(to - up) + 0.15); bal.position.set(PORT.x + Math.sin(clock * 0.6) * up * 0.12, up, PORT.z); bal.rotation.z = Math.sin(clock) * 0.03; return gone; }).then(() => M.free(bal));
  try {
    shot(V(PORT.x - 0.8, 3.4, PORT.z + (portrait ? 12 : 8.6)), V(PORT.x, 2.6, PORT.z)); show('foxley', 'Look up! Who is coming today?'); await until(() => up < 0.06); A.sfx.step(); burst('dust', V(PORT.x, 0.2, PORT.z), 8, 1.4); shot(null); foxley.follow = null; foxley.go(PORT.x - 2.3, PORT.z + 0.9);
    await ask('foxley', 'Tap the balloon to say hello!', [{ p: PORT, h: 1.6, near: 1.6, run: async () => { friend = newPet(type, PORT.x, PORT.z, look); friend.lift = 0.5; A.voice(type); await friend.go(PORT.x - 0.3, PORT.z + 1.3, { ghost: true }); friend.lift = 0; friend.joy = 1.4; friend.face(hero.p); burst('star', above(friend), 12); await sleep(1); } }]);
    await tell('foxley', look === 3 ? `Oh my! A magic ${word(type)}!` : `A ${word(type)} is visiting us today!`); foxley.follow = hero; if (known) friend.name = known; else await nameIt(); store();
    await feedPet(); await [fetchBall, playBells, hideSeek][save.day % 3](); await cuddle();
    foxley.follow = friend.follow = null; friend.go(PORT.x + 0.2, PORT.z + 1.3); hero.go(PORT.x - 1.2, PORT.z + 1.7); foxley.go(PORT.x - 2.4, PORT.z + 1); shot(V(PORT.x - 1, 3.2, PORT.z + (portrait ? 12 : 8.6)), V(PORT.x, 2, PORT.z)); locked = true; await tell('foxley', [`Time for ${friend.name} to fly home. Bye bye!`, 'Time to fly home. Bye bye!']); await until(() => !friend.to); friend.lift = 0.5; await friend.go(PORT.x, PORT.z, { ghost: true }); A.voice(type); hero.wave = foxley.wave = 3; friend.remove(); friend = null; to = 15; burst('heart', V(PORT.x, 1.4, PORT.z), 14, 1.4); await sleep(3.2); locked = false; shot(null);
  } finally { gone = true; }
}
/** She is free from the start. Foxley says hello, and then it is up to her. */
async function run() {
  if (save.met) { settle(); return; } active = { id: 'hello', title: 'Hello!' }; foxley.stay = null; foxley.face(hero.p);
  await tell('foxley', [`Hi, ${save.name}! I'm Foxley, the Fox Queen.`, "Hi! I'm Foxley, the Fox Queen."]); await tell('foxley', 'The Moon is so sleepy. When a lost pet finds a home, it wakes up a little.');
  await tell('foxley', 'You can build, explore, or pick a quest. It is up to you!'); save.met = true; store(); settle(); active = null; $('hud').classList.add('new'); setTimeout(() => $('hud').classList.remove('new'), 9000);
}

// ─── Make your character ─────────────────────────────────────
const TABS = [['style', '💇', 'Hair style'], ['hair', '🎨', 'Hair color'], ['skin', '🖐️', 'Skin'], ['eyes', '👀', 'Eyes'], ['outfit', '👕', 'Clothes']]; let tab = 'style'; const looks = {};
const hex = c => '#' + c.toString(16).padStart(6, '0');
function dressHero() { const p = hero ? hero.p.clone() : V(0, 0, 2), ry = hero ? hero.g.rotation.y : 0; hero?.remove(); hero = new Actor(M.person(M.heroLook(save.hero)), p.x, p.z, { main: true, speed: 4.3 }); hero.g.rotation.y = ry; hero.yawTo = 0; const b = hero.basket = new THREE.Group(); add(b, new THREE.CylinderGeometry(0.19, 0.14, 0.18, 18, 1, true), new THREE.MeshLambertMaterial({ color: 0xc98a4b, side: 2 }), 0, 0, 0); add(b, new THREE.CylinderGeometry(0.15, 0.14, 0.02, 18), 0xa86b36, 0, -0.06, 0); const t = add(b, new THREE.TorusGeometry(0.19, 0.018, 6, 20, Math.PI), 0xa86b36, 0, 0.08, 0); t.scale.y = 0.95; b.userData.food = new THREE.Group(); b.add(b.userData.food); b.position.set(0, -0.36, 0.1); hero.g.userData.arms[0].add(b); b.visible = false; }
function drawMaker() {
  $('myname').querySelector('b').textContent = save.name || 'Tap to type your name'; $('myname').classList.toggle('blank', !save.name);
  snapQ.length = 0; $('tabs').replaceChildren(...TABS.map(([k, e, l]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = e; b.setAttribute('aria-label', l); b.setAttribute('aria-pressed', k === tab); b.onclick = () => { A.start(); A.sfx.tap(); tab = k; drawMaker(); }; return b; }));
  const list = { style: M.STYLES, hair: M.HAIRS, skin: M.SKINS, eyes: M.EYES, outfit: M.OUTFITS }[tab], pic = tab === 'style' || tab === 'outfit'; $('opts').className = list.length <= 6 ? 'few' : '';
  $('opts').replaceChildren(...list.map((v, i) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', TABS.find(t => t[0] === tab)[2] + ' ' + (i + 1)); b.setAttribute('aria-pressed', save.hero[tab] === i);
    if (pic) { const im = document.createElement('img'), look = { ...save.hero, [tab]: i }, st = tab === 'style', key = JSON.stringify([st, look]); im.alt = ''; if (looks[key]) im.src = looks[key]; else later(im, () => looks[key] = st ? snap(M.person(M.heroLook(look)), V(0, 1.16, 0), 2.3, 128, 0.1, 0.35) : snap(M.person(M.heroLook(look)), V(0, 0.52, 0), 2.3, 128, 0.1, 0.2)); b.append(im); } else { b.className = 'dot'; b.style.background = hex(v); }
    b.onclick = () => { A.start(); A.sfx.pick(i); save.hero[tab] = i; dressHero(); hero.hop = 0.42; burst('star', above(hero, 1.4), 6); for (const x of $('opts').children) x.setAttribute('aria-pressed', x === b); }; return b; }));
}
function makerView() { const w = innerWidth, h = innerHeight; camera.setViewOffset(w, h, portrait ? 0 : w * 0.25, portrait ? h * 0.22 : 0, w, h); const k = portrait ? 1.75 : 1; shot(V(hero.p.x, 1.25, hero.p.z + 4.1 * k), V(hero.p.x, 0.86, hero.p.z), true); }

A.loadVoices();
// ─── Start ───────────────────────────────────────────────────
for (const k in FOODS) { const im = new Image(); im.src = snap(foodModel(k), V(0, 0.02, 0), 0.98, 160, 0.2, k === 'fish' ? 1.4 : 0.3); foodPic[k] = im; }
for (const k in M.HATS) hatPic[k] = snap(M.hat(k), V(0, 0.09, 0), 1.35, 200, 0.35);
foxley = new Actor(M.person(M.CAST.foxley), 1.3, 0.9, { speed: 4.6 }); luna = new Actor(M.person(M.CAST.luna), GARDEN2.x, GARDEN2.z, { speed: 3 }); milo = new Actor(M.person(M.CAST.milo), SHOP2.x, SHOP2.z, { speed: 3 }); luna.stay = GARDEN2; milo.stay = SHOP2;
otto = new Actor(M.person(M.CAST.otto), OTTO2.x, OTTO2.z, { speed: 3.4 }); otto.stay = OTTO2;
for (const k of ['foxley', 'luna', 'milo', 'otto']) { const g = M.person(M.CAST[k]); const c = document.createElement('canvas'); c.width = c.height = 208; const x = c.getContext('2d'); x.fillStyle = { foxley: '#bfe6d3', luna: '#ffe3a3', milo: '#c4def7', otto: '#c9eef2' }[k]; x.fillRect(0, 0, 208, 208); const im = new Image(); im.onload = () => { x.drawImage(im, 0, 0, 208, 208); faces[k] = c.toDataURL(); }; im.src = snap(g, V(0, 1.2, 0), 2.25, 208, 0.04, 0.16); }
function loadGame() {
  save.pets.forEach((s, i) => { if (s.colors) makeHouse(i, s); else addSign(i); const q = plotSpot(i), a = pals[i] = newPet(s.type, q.x, q.z, s.look || 0); a.name = s.name; a.stay = q; a.yawTo = PLOTS[i].ry; M.collar(a.g, s.type, M.BRICKS[(i * 3 + 4) % 7]); if (s.hat) M.wear(a.g, s.type, s.hat); });
  builder.load(save.build); for (const s of wild.stones) s.got = save.stars.includes(s.i); foxStars(); moonOpen = Math.min(6, save.pets.length) / 6;
}
/** Who is playing? Everyone gets their own character and their own island. */
function whoScreen() {
  $('maker').classList.add('hide'); snapQ.length = 0; const cards = book.slots.map((s, i) => { const b = document.createElement('button'), im = document.createElement('img'), t = document.createElement('span'); b.type = 'button'; im.alt = 'Player ' + (i + 1); later(im, () => snap(M.person(M.heroLook(s.hero)), V(0, 1.12, 0), 2.5, 200, 0.06, 0.2)); const n = Object.keys(s.album).length; t.textContent = s.name || (n === 1 ? '1 pet' : n + ' pets'); b.append(im, t); b.onclick = () => { A.start(); A.sfx.pick(i); slot = i; save = s; toMaker(); }; return b; });
  if (cards.length < MAXP) { const b = document.createElement('button'); b.type = 'button'; b.className = 'plus'; b.innerHTML = '<i>+</i><span>New</span>'; b.onclick = () => { A.start(); A.sfx.pick(4); slot = -1; save = fresh(); toMaker(); }; cards.push(b); }
  $('cards').replaceChildren(...cards); $('who').classList.remove('hide'); hero.g.visible = foxley.g.visible = false;
}
function toMaker() { foxley.g.visible = true; $('who').classList.add('hide'); $('maker').classList.remove('hide'); $('back').classList.toggle('hide', !book.slots.length); dressHero(); hero.wave = 1.4; tab = 'style'; drawMaker(); }
dressHero(); makerView(); if (book.slots.length) whoScreen(); else toMaker();
$('back').onclick = () => { A.sfx.tap(); whoScreen(); };
const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement, app = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
/** Full screen. If this window is not allowed to, say so instead of doing nothing. */
function goFull(quiet) { const e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen; try { Promise.resolve(f?.call(e)).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch {} if (!quiet) setTimeout(() => { if (!fsOn()) sign('For full screen, open the game in Chrome or Safari'); }, 700); }
const fsShow = () => { const on = !!fsOn(); for (const [i, t] of [['full', ''], ['full2', on ? 'Small screen' : 'Full screen']]) { $(i).setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen'); if (t) $(i).querySelector('b').textContent = t; } }; for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, fsShow);
if (app) for (const i of ['full', 'full2']) $(i).classList.add('off');
for (const i of ['full', 'full2']) $(i).onclick = () => { A.sfx.tap(); if (fsOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else goFull(); };
const myName = async first => { A.speak('foxley', 'What is your name?'); $('maker').classList.add('hide'); save.name = await askName('What is your name?', MYIDEAS, typeof first === 'string' ? first : save.name); $('maker').classList.remove('hide'); locked = false; drawMaker(); };
$('myname').onclick = () => { A.start(); A.sfx.tap(); myName(); };
/** Typing straight away on the first screen works too. */
addEventListener('keydown', e => { if (playing || typing || save.name || $('maker').classList.contains('hide') || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || !/^\p{L}$/u.test(e.key)) return; e.preventDefault(); A.start(); myName(e.key); });
$('play').onclick = async () => { A.start(); if (TABLET && !fsOn()) goFull(true); if (!save.name) await myName(); A.sfx.yay(); if (slot < 0) slot = book.slots.length; store(); loadGame(); $('title').classList.add('hide'); for (const i of ['moon', 'sound', 'hud', 'full']) $(i).classList.remove('hide'); camera.clearViewOffset(); shot(null); snapQ.length = 0; playing = true; run(); };
$('bbuild').onclick = () => { if (free2()) setBuild(true); }; $('bquest').onclick = () => { wish = null; openQuests(); }; $('bdone').onclick = () => { A.sfx.pick(4); setBuild(false); };
$('switch').onclick = () => location.reload();
$('moon').onclick = () => { if (!$('book').classList.contains('hide') || !free2()) return; openBook(false); };
$('sound').onclick = () => { A.setOn(!A.on); $('sound').textContent = A.on ? '🔊' : '🔇'; };
document.addEventListener('visibilitychange', () => { A.pause(document.hidden); if (document.hidden) { A.purr(0); A.hush(); } });
addEventListener('resize', () => { resize(); if (!playing) makerView(); else if (typing) sideView(); });
addEventListener('contextmenu', e => e.preventDefault());

let hudOn = null; function hudShow() { const a = playing && !build.on && !cam.shot && !locked, b = a && free2(), k = (a ? 1 : 0) + (b ? 2 : 0) + (active ? 4 : 0); if (k === hudOn) return; hudOn = k; $('hud').classList.toggle('hide', !a); $('hud').classList.toggle('wait', !b); $('bquest').classList.toggle('busy', !!active); }
let handAt = null, prev = 0, frameDt = 0, lastT = 0, speed = 1; const hand = $('hand');
function hands() {
  let q = null, rubb = false; handXY = null;
  if (handAt) { rubb = handAt.rub; q = handAt.at !== undefined ? handAt.at : handAt.p && project(handAt.p, handAt.h); }
  else if (task && !acting && !rub && playing) { const t = task.targets.find(t => !t.used && !t.wrong); if (t) { const h = handSpot(t); if (h[3] || still4 >= task.hint) q = h; if (h[3] && task.hint < 9) handXY = [h[0], h[1], t]; else if (h[3] && still4 < task.hint) q = null; } }
  hand.classList.toggle('hide', !q); if (!q) return; const [x, y, rot = 0, off] = q, s = hand.offsetWidth, by = Math.abs(Math.sin(clock * 3.6)) * 20 * (idle > 9 ? 1.6 : 1);
  if (rubb) hand.style.transform = `translate(${x - s / 2 + Math.sin(clock * 5) * 46}px,${y - s * 0.3}px) rotate(180deg)`;
  else if (off) hand.style.transform = `translate(${x - s / 2}px,${y - s / 2}px) rotate(${rot}rad) translateY(${by - 10}px) scale(1.25)`;
  else hand.style.transform = `translate(${x - s / 2}px,${Math.max(y - s, 4) - by}px)`;
}
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(0.05, (now - lastT) / 1000 || 0.016); lastT = now;
  if (playing && !document.hidden) watchSpeed(now - prev); prev = now; if (snapQ.length) { const [im, make] = snapQ.shift(); im.src = make(); } for (let n = 0; n < speed; n++) step(raw); renderer.render(scene, camera);
}
/** Pets and houses a long way off are not drawn at all. */
let farT = 0; function farOff(dt) { if (!playing || (farT -= dt) > 0) return; farT = 0.3; const x = camera.position.x, z = camera.position.z; for (const a of actors) if (a !== hero && a !== friend) a.g.visible = Math.hypot(a.p.x - x, a.p.z - z) < (quality < 2 ? 42 : 30); for (const h of homes) if (h) h.g.visible = Math.hypot(h.g.position.x - x, h.g.position.z - z) < (quality < 2 ? 44 : 32); const r = Math.hypot(x, z - 8) < 52; if (world.visible !== r) world.visible = r; }
function step(dt) {
  frameDt = dt; clock += dt;
  if (playing && !locked && !acting) { const kx = (held.arrowright || held.d ? 1 : 0) - (held.arrowleft || held.a ? 1 : 0), kz = (held.arrowdown || held.s ? 1 : 0) - (held.arrowup || held.w ? 1 : 0); if (kx || kz) { const l = Math.hypot(kx, kz); hero.to = { x: hero.p.x + kx / l, z: hero.p.z + kz / l, stop: 0.1, free: true, t: 0, best: 1e9 }; strolling = null; } }
  for (const a of actors.slice()) a.update(dt);
  for (let i = falling.length - 1; i >= 0; i--) { const f = falling[i]; if ((f.d -= dt) > 0) continue; f.o.visible = true; f.v -= 19 * dt; f.o.position.y += f.v * dt; const r = f.o.userData.rest.y; if (f.o.position.y <= r) { f.o.position.y = r; if (f.v < -2.2) f.v *= -0.3; else falling.splice(i, 1); } }
  for (const h of homes) if (h) { h.open = lerp(h.open, h.to || 0, dt * 5); if (h.g.userData.gate) h.g.userData.gate.rotation.y = -h.open * 1.7; }
  for (const b of BUSHLIKE) { const w = b === wiggle || (wiggle?.den && b.g === wiggle.g) ? 0.13 * (Math.sin(clock * 1.7) > -0.3 ? 1 : 0.15) : b === shake ? 0.1 : 0.008; b.g.rotation.z = Math.sin(clock * (w > 0.05 ? 15 : 1.4)) * w; b.g.scale.y = 1 + Math.sin(clock * 11) * w * 0.4; }
  for (const g of onIsland) { const u = g.userData; if (u.spin) u.spin.rotation.z = clock * 0.9; if (u.sway) u.sway.rotation.x = Math.sin(clock * 1.6) * 0.3; if (u.wave) u.wave.rotation.y = Math.sin(clock * 2.4) * 0.22; }
  for (const b of bells) { b.swing = Math.max(0, b.swing - dt * 0.9); b.v.rotation.x = Math.sin(clock * 9) * b.swing * 0.5; b.m.emissiveIntensity = b.lit ? 0.55 + Math.sin(clock * 6) * 0.35 : 0; b.v.scale.setScalar(b.lit ? 1.1 + Math.sin(clock * 6) * 0.07 : 1); }
  for (const c of clouds) { c.position.x += dt * 0.5; if (c.position.x > 62) c.position.x = -62; } { const q = flies.geometry.attributes.position; if (night > 0.1) { for (let i = 0; i < 50; i++) q.setY(i, 1.3 + Math.sin(clock * 0.7 + i) * 0.8); q.needsUpdate = true; } }
  if (bubble.visible && friend) bubble.position.set(friend.p.x + 0.25, friend.gy + 1.85 + Math.sin(clock * 2) * 0.05, friend.p.z);
  if (hold && !acting && !locked && !rub && (hold[2] -= dt) < 0) { hold[2] = 0.14; walkTo(hold[0], hold[1]); } explore(dt); moveBits(dt); light(dt); moveCam(dt); hudShow(); builder.update(dt, hero.p, camera.position, playing && !build.on && !cam.shot); dimTo = wild.update(dt, clock, V(hero.p.x, hero.gy, hero.p.z), camera.position, !cam.shot) && playing ? 1 : 0; farOff(dt); skyM.opacity = night * (0.85 + Math.sin(clock * 2) * 0.15); skyL.opacity = night * 0.7; sky.visible = night > 0.05; paintMoon(); hands();
  if (task && !acting) { idle += dt; still4 += dt; if (idle > 16 && line) { idle = 0; A.speak(line.who, line.voice); } } else idle = 0;
  for (let i = waits.length - 1; i >= 0; i--) if (waits[i][0]()) { const [w] = waits.splice(i, 1); w[1](); }
}
setQuality(quality); makerView(); requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
