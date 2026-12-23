// The wild part of the island: hills, a river, a lake, woods, a cave and a beach, all around the home meadow.
import * as THREE from 'three';
import * as M from './models.js';
const { add, ball, pill, block, mat } = M;
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const sm = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
let seed = 7; const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, rr = (a, b) => a + rand() * (b - a);

// ─── Shape of the land ───────────────────────────────────────
export const HOME = 16.3;
const GATES = [98, -98, 180].map(d => d * Math.PI / 180);
export const coast = a => 45.5 + 1.8 * Math.sin(3 * a + 1) + 1.3 * Math.sin(5 * a + 2.3);
export const CAVE = { x: 19, z: -27, r: 4.1 }, LAKE = { x: -32, z: 2, r: 8 }, POOL = { x: -1, z: -31.2, r: 2.5 };
const curve = pts => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
// the river runs from the waterfall to the lake, then out to sea
const RIVER = curve([[-1, -31.2], [-7, -30.4], [-14, -27.6], [-20, -22.6], [-24.6, -16], [-26.6, -9], [-29.5, -3]]).getSpacedPoints(26).map((p, i) => [p.x, p.z, lerp(0.55, -0.15, i / 26)])
  .concat(curve([[-34.5, 8.6], [-37, 16], [-36, 25], [-33.5, 34], [-34, 42]]).getSpacedPoints(20).map((p, i) => [p.x, p.z, lerp(-0.15, -0.95, Math.min(1, i / 15))]));
const RW = 1.25;
function river(x, z) { let best = 1e9, w = 0; for (let i = 0; i < RIVER.length - 1; i++) { if (i === 26) continue; const a = RIVER[i], b = RIVER[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (d < best) { best = d; w = lerp(a[2], b[2], t); } } return [best, w]; }
const water = (x, z) => { // nearest water: [distance past its edge, level, depth]
  const l = Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r, p = Math.hypot(x - POOL.x, z - POOL.z) - POOL.r; let out = l < p ? [l, -0.15, 0.75] : [p, 0.55, 0.55];
  if (x < 3) { const [d, w] = river(x, z); if (d - RW < out[0]) out = [d - RW, w, 0.5]; } return out;
};
/** Height of the ground itself. The home meadow is flat. */
export function land(x, z) {
  const r = Math.hypot(x, z); if (r < HOME) return 0; const a = Math.atan2(x, -z), deg = Math.abs(a) * 180 / Math.PI, m = sm(HOME, 19.5, r);
  let gap = 1; for (const g of GATES) { const d = Math.atan2(Math.sin(a - g), Math.cos(a - g)); if (Math.abs(d) < 1) gap = Math.min(gap, sm(1.8, 5, r * Math.abs(Math.sin(d)))); }
  const ridge = lerp(4.7, 1.1, sm(99, 114, deg)) * (0.84 + 0.16 * Math.sin(a * 9 + 1)) * Math.exp(-(((r - 21.6) / 3) ** 2)) * gap;
  const roll = (Math.sin(x * 0.21 + 1) * Math.cos(z * 0.19) + Math.sin(x * 0.12 - z * 0.13 + 2)) * 0.5 + 0.7, bump = (cx, cz, h, w) => h * Math.exp(-(((x - cx) ** 2 + (z - cz) ** 2) / (w * w)));
  let h = m * (ridge + roll * sm(22, 28, r) + bump(12, -38, 10.5, 7.6) + bump(-37, -17, 6, 5) + bump(39, -13, 2.6, 4.5) + bump(39, 12, 3.4, 5.5) + bump(-20, 27, 2.6, 5) + bump(17, 28, 2.4, 5));
  const c = coast(a); if (r > c - 9) h = lerp(h, -1.7, sm(c - (deg > 150 ? 10 : 5.5), c, r));
  const shelf = sm(4.8, 3.4, Math.abs(x - POOL.x)) * sm(-34.3, -35.3, z) * sm(c + 1, c - 4, r); if (shelf > 0) h = Math.max(h, 5.6 * shelf); // the waterfall drops off here
  const wd = x < 4 ? water(x, z) : null; if (wd && wd[0] < 4.5) { const [d, w, deep] = wd; h = Math.max(h, lerp(h, w + 0.3, 1 - sm(1.5, 4.5, d))); if (shelf < 0.5) h = lerp(w - deep, h, sm(-1.1, 1.3, d)); }
  { const d = Math.hypot(x - LAKE.x + 1.5, z - LAKE.z + 1); if (d < 3) h = Math.max(h, 0.35 * sm(2.8, 1.5, d) - 0.9 * sm(1.5, 2.8, d)); } // little island
  const dx = x - CAVE.x, dz = z - CAVE.z, d = Math.hypot(dx, dz); if (d < 9) { const wall = Math.max(h, lerp(3.5, 1.3, sm(-0.3, 0.45, dz / (d || 1))) * (1 - sm(5.8, 8.5, d))), open = dz > 0 ? 1 - sm(1.2, 2, Math.abs(dx)) : 0, out = lerp(wall, lerp(0.55, h, sm(4, 8.5, d)), open); h = lerp(0.55, out, sm(CAVE.r, CAVE.r + 0.8, d)); }
  return h;
}
const BR = { x: -25.5, z: -13, a: 0.27, len: 3.3, w: 0.95 }, bc = Math.cos(BR.a), bs = Math.sin(BR.a), BY = 0.75;
const onBridge = (x, z) => { const dx = x - BR.x, dz = z - BR.z, u = dx * bc + dz * bs, v = -dx * bs + dz * bc; return Math.abs(u) < BR.len && Math.abs(v) < BR.w ? u / BR.len : null; };
/** Where feet go: the ground, or the bridge. */
/** The ground exactly as it is drawn. The hills are made of flat triangles, so near a cliff this is not the same as land(); feet must stand on this one. */
let grid = null; // { NA, NR, H, C }
export function ground(x, z) {
  const r = Math.hypot(x, z); if (!grid) return land(x, z); if (r < HOME - 0.3) return 0; const { NA, NR, H, C } = grid;
  let a = Math.atan2(x, -z) / (Math.PI * 2) * NA; if (a < 0) a += NA; const i = Math.min(NA - 1, a | 0), n = (i + 1) % NA, m = NR + 1, f = a - i;
  const rad = (k, j) => HOME - 0.3 + (C[k] - HOME + 0.3) * j / NR, j0 = (r - HOME + 0.3) / (lerp(C[i], C[n], f) - HOME + 0.3) * NR; if (j0 > NR) return land(x, z);
  const s0 = Math.sin(i / NA * Math.PI * 2), c0 = -Math.cos(i / NA * Math.PI * 2), s1 = Math.sin(n / NA * Math.PI * 2), c1 = -Math.cos(n / NA * Math.PI * 2); let best = 0, bs = -1e9;
  for (let j = Math.max(0, Math.floor(j0) - 1); j <= Math.min(NR - 1, Math.floor(j0) + 1); j++) for (const up of [0, 1]) {
    const A = rad(i, j + up), B = rad(n, j), D = up ? rad(n, j + 1) : rad(i, j + 1), ax = s0 * A, az = c0 * A, bx = s1 * B, bz = c1 * B, dx = (up ? s1 : s0) * D, dz = (up ? c1 : c0) * D;
    const d = (bz - dz) * (ax - dx) + (dx - bx) * (az - dz), u = ((bz - dz) * (x - dx) + (dx - bx) * (z - dz)) / d, v = ((dz - az) * (x - dx) + (ax - dx) * (z - dz)) / d, w = 1 - u - v, k = Math.min(u, v, w);
    if (k > bs) { bs = k; best = u * H[i * m + j + up] + v * H[n * m + j] + w * H[(up ? n : i) * m + j + 1]; } if (k >= 0) return best;
  }
  return best;
}
export function floor(x, z) { const g = ground(x, z), u = x < -20 && z < -8 ? onBridge(x, z) : null; return u === null ? g : Math.max(g, BY + 0.55 * (1 - u * u)); }
/** How deep the water is here. 0 on dry land. */
export function wet(x, z) { const r = Math.hypot(x, z); if (r < 20 || onBridge(x, z) !== null) return 0; const g = ground(x, z); if (r > 36 && g < -1) return -0.95 - g; if (x > 4) return 0; const [d, w] = water(x, z); return d < 1.3 ? Math.max(0, w - g) : 0; }

// ─── Paths: stepping stones you see, and the way the pointing hand leads ─────
const PATHS = [
  [[4, 1.2], [10.6, 2], [17, 2.4], [21.5, 1.2], [26, -1.5], [30.5, -5], [32.5, -10], [30, -16], [25.5, -20.5], [19, -21.6], [19, -26]],
  [[-4, 1.2], [-10.6, 2], [-17, 2.4], [-22, 1.4], [-23.2, -4], [-22, -11], [-17.2, -18.6], [-11, -24.6], [-4.5, -27.6], [4, -26.6], [12, -23.6], [19, -21.6]],
  [[-22, -11], [-25.5, -13], [-30, -14.4], [-36.6, -16.6]],
  [[0.6, 4.6], [0.8, 10], [0.4, 16], [0, 21], [1.6, 26.4], [4.4, 31], [3, 36.4]],
  [[32.5, -10], [36.6, -7], [40.6, -3.4]],
  [[4, -26.6], [6.4, -30], [6.2, -34.6], [8.6, -37.4], [11.6, -38.2]],
];
const nodes = [], links = []; // stops along the paths, about 3 steps apart
{ const find = (x, z) => nodes.findIndex(n => Math.hypot(n.x - x, n.z - z) < 1.1); for (const p of PATHS) { const cv = curve(p), n = Math.round(cv.getLength() / 2.6), ps = cv.getSpacedPoints(n); let was = -1; for (const q of ps) { let i = find(q.x, q.z); if (i < 0) { i = nodes.length; nodes.push({ x: q.x, z: q.z }); links.push([]); } if (was >= 0 && was !== i) { links[was].push(i); links[i].push(was); } was = i; } } 
  const near = [nodes.findIndex(n => Math.hypot(n.x - 4, n.z - 1.2) < 1), nodes.findIndex(n => Math.hypot(n.x + 4, n.z - 1.2) < 1), nodes.findIndex(n => Math.hypot(n.x - 0.6, n.z - 4.6) < 1)]; for (const i of near) for (const j of near) if (i !== j) links[i].push(j);
  // join a path that starts beside another one
  nodes.forEach((n, i) => nodes.forEach((q, j) => { if (i < j && !links[i].includes(j) && Math.hypot(n.x - q.x, n.z - q.z) < 1.8) { links[i].push(j); links[j].push(i); } })); }
const nearest = p => { let b = 0, d = 1e9; nodes.forEach((n, i) => { const q = Math.hypot(n.x - p.x, n.z - p.z); if (q < d) { d = q; b = i; } }); return b; };
/** The stops to walk through from a to b, or just b when it is close or both are in the home meadow. */
export function route(a, b) {
  if (Math.hypot(a.x - b.x, a.z - b.z) < 7 || (Math.hypot(a.x, a.z) < 15 && Math.hypot(b.x, b.z) < 15)) return [b];
  const s = nearest(a), e = nearest(b), dist = nodes.map(() => 1e9), prev = [], open = new Set([s]); dist[s] = 0;
  while (open.size) { let i = -1; for (const k of open) if (i < 0 || dist[k] < dist[i]) i = k; open.delete(i); if (i === e) break; for (const j of links[i]) { const d = dist[i] + Math.hypot(nodes[i].x - nodes[j].x, nodes[i].z - nodes[j].z); if (d < dist[j]) { dist[j] = d; prev[j] = i; open.add(j); } } }
  const out = []; for (let i = e; i !== undefined; i = prev[i]) out.unshift(nodes[i]); while (out.length > 1 && Math.hypot(out[1].x - a.x, out[1].z - a.z) < Math.hypot(out[1].x - out[0].x, out[1].z - out[0].z) + 0.6) out.shift(); return [...out, b];
}
const offPath = (x, z) => { let d = 1e9; nodes.forEach((n, i) => { for (const j of links[i]) if (j > i) { const q = nodes[j], dx = q.x - n.x, dz = q.z - n.z, t = clamp(((x - n.x) * dx + (z - n.z) * dz) / (dx * dx + dz * dz), 0, 1); d = Math.min(d, Math.hypot(n.x + dx * t - x, n.z + dz * t - z)); } }); return d; };

// ─── Places with names, and where lost pets hide ─────────────
export const PLACES = [
  { id: 'woods', name: 'Whispering Woods', x: 33, z: -7, r: 11 }, { id: 'lake', name: 'Otter Lake', x: -31, z: 2, r: 11 }, { id: 'cave', name: 'Crystal Cave', x: CAVE.x, z: CAVE.z, r: 4.6 },
  { id: 'fall', name: 'Rainbow Falls', x: -1, z: -29, r: 7 }, { id: 'hill', name: 'Lookout Hill', x: -37, z: -17, r: 7 }, { id: 'beach', name: 'Shell Beach', x: 3, z: 36, r: 7 }, { id: 'dell', name: 'Butterfly Valley', x: 1, z: 25, r: 6 }, { id: 'peak', name: 'Moon Peak', x: 12, z: -38, r: 5 },
];
export const DENS = { dog: [-24.4, 6.6], bunny: [-3.4, 26.6], penguin: [20.8, -28.6], panda: [36, -10.4], fox: [-34, -15] };
// twelve star stones; [x, z, which place it is near]
export const STONES = [[-1, -33.7, 'fall'], [-33.5, 1, 'lake'], [16.6, -29, 'cave'], [12, -38.4, 'peak'], [-38.4, -18.4, 'hill'], [41.4, -3, 'woods'], [30, 3.4, 'woods'], [9.6, 38, 'beach'], [-7.6, 36.4, 'beach'], [-41.4, 5, 'lake'], [6.4, 23.4, 'dell'], [-29.6, -19.6, 'hill']];

export function makeWild({ scene, low, solid, movable, blobMat, blobGeo }) {
  const root = new THREE.Group(); scene.add(root);
  // light grey pattern, so any ground color can be painted over it
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d'); c.fillStyle = '#ececec'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 190; i++) { c.fillStyle = ['#f5f5f5', '#e2e2e2', '#ffffff'][i % 3]; const x = rr(0, 512), y = rr(0, 512), a = rr(8, 34), b = rr(6, 20), t = rr(0, 3); for (const p of [-512, 0, 512]) for (const q of [-512, 0, 512]) { c.beginPath(); c.ellipse(x + p, y + q, a, b, t, 0, 7); c.fill(); } }
  c.strokeStyle = '#cfd2cc'; c.lineWidth = 2.4; c.lineCap = 'round'; for (let i = 0; i < 230; i++) { const x = rr(8, 504), y = rr(12, 504); for (const k of [-4, 0, 4]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + k, y - 8 + Math.abs(k) / 2); c.stroke(); } }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(0.16, 0.16); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = low ? 2 : 4;
  const GRASS = new THREE.Color(0x9bdb87), col = h => new THREE.Color(h), WOODS = col(0x74b268), SAND = col(0xf7e2b4), ROCK = col(0xb9b1ad), SNOW = col(0xffffff), MOSS = col(0x86c98f), DELL = col(0xbfe684), FLOOR = col(0x8a7a9c), MUD = col(0xc9b48a);
  const home = new THREE.Mesh(new THREE.CircleGeometry(HOME - 0.28, 96), new THREE.MeshLambertMaterial({ map: tex, color: GRASS })); { const u = home.geometry.attributes.uv, p = home.geometry.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i), p.getY(i)); } home.rotation.x = -Math.PI / 2; home.receiveShadow = true; root.add(home);
  // the land, in eight slices so the ones behind the camera cost nothing
  const NA = low ? 160 : 192, NR = low ? 34 : 40, SL = 8, gm = new THREE.MeshLambertMaterial({ map: tex, vertexColors: true }), k = new THREE.Color(), e = 0.35;
  const H = new Float32Array(NA * (NR + 1)), rim = Array.from({ length: NA }, (_, i) => coast(i / NA * Math.PI * 2) + 0.4);
  for (let s = 0; s < SL; s++) {
    const P = [], N = [], U = [], C = [], I = [], w = NA / SL;
    for (let i = 0; i <= w; i++) for (let j = 0; j <= NR; j++) {
      const a = (s * w + i) / NA * Math.PI * 2, r = lerp(HOME - 0.3, coast(a) + 0.4, j / NR), x = Math.sin(a) * r, z = -Math.cos(a) * r, h = land(x, z), n = new THREE.Vector3(land(x - e, z) - land(x + e, z), 2 * e, land(x, z - e) - land(x, z + e)).normalize();
      if (i < w) H[(s * w + i) * (NR + 1) + j] = h; P.push(x, h, z); N.push(n.x, n.y, n.z); U.push(x, -z); const deg = Math.abs(a > Math.PI ? a - 2 * Math.PI : a) * 180 / Math.PI;
      k.copy(GRASS).lerp(WOODS, sm(15, 9, Math.hypot(x - 33, z + 6))).lerp(MOSS, sm(-20, -28, z) * sm(18, 24, r)).lerp(DELL, sm(12, 6, Math.hypot(x - 1, z - 25)));
      if (deg > 0) { k.lerp(ROCK, Math.max(sm(0.78, 0.62, n.y) * sm(2.2, 3.4, Math.max(h, Math.hypot(x - POOL.x, z + 35) < 7 || Math.hypot(x - CAVE.x, z - CAVE.z) < 7 ? 3.4 : h)) * sm(-14, -22, z), sm(4.6, 6.5, h) * sm(-24, -30, z))); k.lerp(SNOW, sm(7.6, 8.8, h)); }
      const wt = x < 4 && r > 22 ? water(x, z) : null; if (wt) k.lerp(MUD, sm(1.6, 0.5, wt[0])); k.lerp(SAND, Math.max(sm(0.35, -0.15, h) * sm(34, 38, r), sm(31, 34.5, z) * sm(16, 11, Math.abs(x - 2)) * sm(1.6, 0.9, h))); k.lerp(FLOOR, sm(6.4, 5, Math.hypot(x - CAVE.x, z - CAVE.z)));
      C.push(k.r, k.g, k.b); if (i < w && j < NR) { const q = i * (NR + 1) + j, t = q + NR + 1; I.push(q, t, q + 1, t, t + 1, q + 1); }
    }
    const g = new THREE.BufferGeometry(); for (const [n, d, z] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(d, z)); g.setIndex(I); const o = new THREE.Mesh(g, gm); o.receiveShadow = true; root.add(o);
  }
  grid = { NA, NR, H, C: rim };
  // water: the sea, the lake and a river that really flows
  const sea = new THREE.Mesh(new THREE.CircleGeometry(150, 48), new THREE.MeshLambertMaterial({ color: 0x5cc0e0 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.95; root.add(sea);
  const fc = document.createElement('canvas'); fc.width = 64; fc.height = 128; { const x = fc.getContext('2d'); x.fillStyle = '#6fd0ee'; x.fillRect(0, 0, 64, 128); x.lineCap = 'round'; for (let i = 0; i < 16; i++) { x.strokeStyle = i % 3 ? 'rgba(255,255,255,.55)' : 'rgba(60,160,210,.5)'; x.lineWidth = rr(2, 4); const a = rr(4, 60), b = rr(0, 100); x.beginPath(); x.moveTo(a, b); x.lineTo(a, b + rr(12, 28)); x.stroke(); } }
  const flow = new THREE.CanvasTexture(fc); flow.wrapS = flow.wrapT = THREE.RepeatWrapping; flow.colorSpace = THREE.SRGBColorSpace; const fall = flow.clone(); fall.needsUpdate = true;
  const wm = new THREE.MeshLambertMaterial({ map: flow, transparent: true, opacity: 0.88, depthWrite: false }), fm = new THREE.MeshLambertMaterial({ map: fall, transparent: true, opacity: 0.86, side: 2, depthWrite: false, emissive: 0x9fdcf0, emissiveIntensity: 0.25 });
  const ribbon = (pts, half, m, rep) => { const P = [], U = [], I = []; let run = 0; pts.forEach(([x, y, z], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, sx = m === fm ? 1 : -dz / l, sz = m === fm ? 0 : dx / l; if (i) run += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1], z - pts[i - 1][2]); P.push(x + sx * half, y, z + sz * half, x - sx * half, y, z - sz * half); U.push(0, run * rep, 1, run * rep); if (i) { const q = i * 2; I.push(q - 2, q, q - 1, q, q + 1, q - 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const n = g.attributes.normal; if (m !== fm) for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); const o = new THREE.Mesh(g, m); o.renderOrder = m === fm ? 0 : -1; root.add(o); return o; };
  ribbon(RIVER.slice(0, 27).map(([x, z, y]) => [x, y, z]), RW + 0.9, wm, 0.25); ribbon(RIVER.slice(27).map(([x, z, y]) => [x, y, z]), RW + 0.9, wm, 0.25);
  ribbon([[-1, 5.75, -37.4], [-1, 5.72, -35], [-1, 5.4, -34.1], [-1, 4.4, -33.4], [-1, 2.4, -33], [-1, 0.4, -32.8]], 1.7, fm, 0.22);
  const still = new THREE.MeshLambertMaterial({ color: 0x74cfec, transparent: true, opacity: 0.86, depthWrite: false }); for (const [p, r, y] of [[LAKE, LAKE.r + 1, -0.16], [POOL, POOL.r + 0.9, 0.54]]) { const o = new THREE.Mesh(new THREE.CircleGeometry(r, 40), still); o.rotation.x = -Math.PI / 2; o.position.set(p.x, y, p.z); o.renderOrder = -2; root.add(o); }

  // ─── Things that never move, gathered per area so far ones can be switched off ───
  const areas = {}, area = (n, x, z) => areas[n] || (areas[n] = Object.assign(new THREE.Group(), { userData: { x, z } }), root.add(areas[n]), areas[n]);
  const put = (n, o, x, z, ry = 0, r = 0, dy = 0) => { const g = areas[n]; o.position.set(x, ground(x, z) + dy, z); o.rotation.y = ry; g.add(o); if (r) solid.push([x, z, r]); return o; };
  area('woods', 33, -6); area('north', 8, -30); area('west', -30, 0); area('hill', -32, -16); area('south', 2, 30); area('stones', 0, 0);
  const stoneSm = new THREE.IcosahedronGeometry(1, 1), rock = (p, c, r, x, y, z, sx = 1, sy = 0.75, sz = 1) => { const o = add(p, stoneSm, c, x, y, z); o.scale.set(r * sx, r * sy, r * sz); o.rotation.y = x * 3 + z; return o; }; stoneSm.userData.shared = true;
  const greys = [0xb9b1ad, 0xa9a29f, 0xcac3bb];
  for (let i = 0; i < 26; i++) { const a = rr(0, 6.28), d = rr(9, 13), x = 12 + Math.cos(a) * d, z = -36 + Math.sin(a) * d; if (Math.hypot(x, z) > 43 || offPath(x, z) < 1.8 || Math.hypot(x - CAVE.x, z - CAVE.z) < 6 || Math.hypot(x + 1, z + 32) < 5) continue; const g = new THREE.Group(), r = rr(0.35, 0.95); rock(g, greys[i % 3], r, 0, r * 0.3, 0); rock(g, greys[(i + 1) % 3], r * 0.6, r * 0.8, r * 0.15, r * 0.3); put('north', g, x, z, 0, r); }
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, g = new THREE.Group(), r = rr(0.5, 0.9); rock(g, greys[i % 3], r, 0, 0, 0); g.position.set(-1 + s * rr(1.9, 2.7), 0.5 + (i >> 1) * 0.95, -33.4 - (i >> 1) * 0.25); areas.north.add(g); }
  { const f = new THREE.Group(); for (let i = 0; i < 9; i++) ball(f, 0xffffff, rr(0.22, 0.38), rr(-1.6, 1.6), 0.02, rr(-0.35, 0.45)); f.position.set(-1, 0.55, -32.5); areas.north.add(f); // rainbow over the falls
    [0xe2604a, 0xff9a3d, 0xffd34d, 0x57b85e, 0x4c9fe8, 0x8a5fd6].forEach((q, i) => { const o = new THREE.Mesh(new THREE.TorusGeometry(3.5 - i * 0.16, 0.085, 4, 26, Math.PI), new THREE.MeshBasicMaterial({ color: q, transparent: true, opacity: 0.5 })); o.position.set(-1, 0.5, -31.6); areas.north.add(o); }); }
  // the cave: glowing crystals inside, a rocky roof that lifts away when you walk in
  const glowT = (() => { const q = document.createElement('canvas'); q.width = q.height = 64; const x = q.getContext('2d'), a = x.createRadialGradient(32, 32, 2, 32, 32, 32); a.addColorStop(0, '#fff'); a.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = a; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(q); })();
  const crystals = [], cave = new THREE.Group(); root.add(cave);
  const gemG = new THREE.ConeGeometry(0.2, 1, 5), gem = (g, c, x, z, h, t = 0) => { const o = add(g, gemG, mat(c, 0.75), x, h / 2, z); o.scale.set(h * 0.9, h, h * 0.9); o.rotation.z = t; return o; }; gemG.userData.shared = true;
  [[-2.9, -1.4, 0x6cc4f5], [-1.2, -3, 0x9a7bf0], [1.5, -3.1, 0x4fe0c0], [3, -0.4, 0xffb84d], [-3.2, 1, 0xff8fb0], [2.6, 1.9, 0x8fe06a]].forEach(([x, z, c2], i) => { const g = new THREE.Group(); gem(g, c2, 0, 0, 1.5); gem(g, c2, 0.3, 0.12, 0.9, -0.35); gem(g, c2, -0.3, 0.05, 1, 0.35); gem(g, c2, 0.05, 0.3, 0.6, 0.1); M.bake(g); g.children[0].material = new THREE.MeshLambertMaterial({ color: c2, emissive: c2, emissiveIntensity: 0.62 }); const halo = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20), new THREE.MeshBasicMaterial({ color: c2, map: glowT, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); halo.rotation.x = -Math.PI / 2; halo.position.y = 0.09; g.add(halo); g.position.set(CAVE.x + x, 0.5, CAVE.z + z); cave.add(g); solid.push([g.position.x, g.position.z, 0.45]); crystals.push({ g, i, p: g.position, t: 0 }); });
  const roofM = []; let lift = 0; // the roof fades away as you walk in
  const roof = new THREE.Group(); root.add(roof);
  { let g = new THREE.IcosahedronGeometry(1, 3); const p = g.attributes.position, P = []; const v = [0, 1, 2].map(() => new THREE.Vector3());
    for (let i = 0; i < p.count; i += 3) { v.forEach((q, j) => { q.fromBufferAttribute(p, i + j); const n = 1 + 0.07 * Math.sin(q.x * 7 + 1) * Math.cos(q.z * 6) + 0.05 * Math.sin(q.y * 11); q.multiplyScalar(n); q.set(q.x * 5.9, q.y * 4.6, q.z * 5.9); }); const mx = (v[0].x + v[1].x + v[2].x) / 3, my = (v[0].y + v[1].y + v[2].y) / 3, mz = (v[0].z + v[1].z + v[2].z) / 3; if (my < -0.6 || (mz > 0 && Math.abs(mx) < 1.75 && my < 2.5)) continue; for (const q of v) P.push(q.x, q.y, q.z); }
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0xa79fa6, side: 2 })); o.castShadow = true; roof.add(o); roof.position.set(CAVE.x, 0.5, CAVE.z);
    for (let i = 0; i < 9; i++) { const a = Math.PI * i / 8; rock(roof, greys[i % 3], 0.62, Math.cos(a) * 1.95, Math.sin(a) * 2.55, 5.5 - Math.sin(a) * 0.5, 1, 1, 0.9); }
    const d = new THREE.Mesh(new THREE.CircleGeometry(2.35, 24), new THREE.MeshBasicMaterial({ color: 0x2b2148 })); d.position.set(0, 0.5, 4.5); d.scale.y = 1.05; roof.add(d); for (const [x, y, q] of [[-0.8, 0.9, 0x6cc4f5], [0.7, 1.5, 0x9a7bf0], [0.2, 0.6, 0x4fe0c0]]) { const s = new THREE.Mesh(M.starGeo(0.12), new THREE.MeshBasicMaterial({ color: q })); s.position.set(x, y, 4.56); roof.add(s); }
    M.bake(roof); roof.traverse(o => { if (o.material) { o.material = o.material.clone(); roofM.push(o.material); } }); }
  // the bridge
  { const g = new THREE.Group(); for (let i = 0; i < 13; i++) { const u = (i - 6) / 6.3, y = 0.55 * (1 - u * u); const b = block(g, i % 2 ? 0xc98a4b : 0xb87a40, 0.46, 0.1, 1.9, u * BR.len, y - 0.06, 0, 0.02); b.rotation.z = -Math.atan(-1.1 * u / BR.len) * -1; }
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const u = (i - 2) / 2.1, y = 0.55 * (1 - u * u); pill(g, 0xe2604a, 0.06, 0.62, u * BR.len, y + 0.3, s * 0.95); ball(g, 0xffd34d, 0.09, u * BR.len, y + 0.68, s * 0.95); if (i < 4) { const w = (i - 1.5) / 2.1, l = pill(g, 0xe2604a, 0.045, 1.5, w * BR.len, 0.55 * (1 - w * w) + 0.45, s * 0.95); l.rotation.z = Math.PI / 2 - Math.atan(1.1 * w / BR.len); } }
    g.position.set(BR.x, BY, BR.z); g.rotation.y = -BR.a; areas.hill.add(g); }
  // lookout hill: a flag and a bench on top
  { const g = new THREE.Group(); pill(g, 0x9a6a48, 0.06, 2.4, 0, 1.2, 0); const f = block(g, 0x8a5fd6, 0.9, 0.55, 0.05, 0.48, 2.15, 0, 0.05); f.rotation.y = 0.2; ball(g, 0xffd34d, 0.11, 0, 2.5, 0); put('hill', g, -37.4, -18, 0, 0.3); }
  // the lake: lily pads, reeds, an old rowing boat and an island with one tree
  for (const [x, z] of [[-27.6, 5], [-29, 7], [-36.4, 4.6], [-35, -3], [-28, -1.6], [-30.4, 4]]) { const g = new THREE.Group(); ball(g, 0x4fae63, 0.42, 0, 0, 0, 1, 0.1, 1); ball(g, 0x5cba66, 0.26, 0.5, 0, 0.2, 1, 0.12, 1); if (x > -30) { ball(g, 0xffb0c4, 0.14, 0, 0.1, 0, 1, 0.8, 1); ball(g, 0xffd34d, 0.06, 0, 0.2, 0); } g.position.set(x, -0.12, z); areas.west.add(g); }
  for (const [x, z] of [[-25, 8.4], [-24.2, -2.6], [-38.4, 7], [-39.8, -1], [-27, 10]]) { const g = new THREE.Group(); for (let i = 0; i < 7; i++) { const a = i * 2.4, q = 0.12 + i * 0.05; pill(g, 0x4a9a58, 0.025, 0.9 + (i % 3) * 0.2, Math.cos(a) * q, 0.5, Math.sin(a) * q).rotation.z = Math.cos(a) * 0.12; if (i % 2) pill(g, 0x8a5a3e, 0.055, 0.16, Math.cos(a) * q, 1.05 + (i % 3) * 0.1, Math.sin(a) * q); } put('west', g, x, z); }
  { const g = new THREE.Group(); ball(g, 0xc05a3c, 0.75, 0, 0.1, 0, 0.8, 0.45, 1.6); ball(g, 0x8a5a3e, 0.62, 0, 0.27, 0, 0.8, 0.3, 1.55); for (const z of [-0.4, 0.35]) block(g, 0xc98a4b, 1, 0.07, 0.22, 0, 0.36, z, 0.02); g.position.set(-26.4, -0.2, -3); g.rotation.y = 0.7; areas.west.add(g); }
  // the beach: shells, a sandcastle, a parasol, driftwood
  for (let i = 0; i < 14; i++) { const x = rr(-9, 13), z = rr(34.4, 39), g = new THREE.Group(); if (offPath(x, z) < 0.6) continue; ball(g, [0xffd9c4, 0xfff3e2, 0xffc9a0][i % 3], 0.14, 0, 0.04, 0, 1.1, 0.5, 0.9); ball(g, 0xe9a987, 0.05, 0, 0.04, -0.12); put('south', g, x, z, rr(0, 6)); }
  { const g = new THREE.Group(); block(g, 0xe9cc8f, 1.3, 0.5, 1.3, 0, 0.25, 0, 0.05); for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { add(g, new THREE.CylinderGeometry(0.22, 0.27, 0.85, 10), 0xf0d59c, x, 0.42, z); add(g, new THREE.ConeGeometry(0.27, 0.34, 10), 0xe2bd7c, x, 1.02, z); } pill(g, 0x9a6a48, 0.02, 0.5, 0, 0.75, 0); block(g, 0xe2604a, 0.26, 0.16, 0.02, 0.14, 0.93, 0, 0.01); put('south', g, -2.2, 35.6, 0.3, 0.9); }
  { const g = new THREE.Group(); pill(g, 0xf4e6c8, 0.04, 1.9, 0, 1, 0); for (let i = 0; i < 8; i++) { const o = add(g, new THREE.ConeGeometry(1.25, 0.55, 3, 1, true, i / 8 * 6.283, 6.283 / 8), i % 2 ? 0xfffaf2 : 0x4c9fe8, 0, 2, 0); } g.rotation.z = 0.12; const q = new THREE.Group(); q.add(g); block(q, 0xffd34d, 0.85, 0.05, 1.6, 0.9, 0.05, 0.4, 0.02); put('south', q, 6.6, 34.6, 0.2, 0.3); }
  // giant bouncy mushrooms in the woods
  const shrooms = []; [[29.4, -8.4, 1, 0xe2604a], [35.4, -4.6, 1.25, 0x8a5fd6], [27.6, -5.6, 0.75, 0xffb84d], [39.4, -1.4, 0.9, 0x4c9fe8], [36.8, -13.6, 1.1, 0xe2604a]].forEach(([x, z, s, q]) => { const g = new THREE.Group(); add(g, new THREE.CylinderGeometry(0.24, 0.36, 0.9, 12), 0xfff3e2, 0, 0.45, 0); add(g, new THREE.SphereGeometry(0.95, 18, 9, 0, 6.2832, 0, 1.6), q, 0, 0.75, 0).scale.y = 0.75; for (let i = 0; i < 7; i++) { const a = i * 0.9, h = i === 6 ? 0 : 0.72; ball(g, 0xfffaf2, 0.13, Math.cos(a) * h, i === 6 ? 1.46 : 1.2, Math.sin(a) * h, 1, 0.5, 1); } M.bake(g); const o = new THREE.Group(); o.add(g); put('woods', o, x, z, 0, 0.8 * s); o.scale.setScalar(s); shrooms.push({ g, p: o.position, s, t: 0 }); });
  // signposts at the three ways out
  for (const [x, z, e2, q] of [[14.2, 4.1, '🌲', 0x57b85e], [-14.2, 4.1, '🌊', 0x4c9fe8], [2.4, 14.9, '🐚', 0xffb84d]]) { const g = new THREE.Group(), s = document.createElement('canvas'); s.width = s.height = 96; const t = s.getContext('2d'); t.fillStyle = '#fffaf2'; t.fillRect(0, 0, 96, 96); t.font = '66px serif'; t.textAlign = 'center'; t.textBaseline = 'middle'; t.fillText(e2, 48, 53); const tx = new THREE.CanvasTexture(s); tx.colorSpace = THREE.SRGBColorSpace; pill(g, 0x9a6a48, 0.08, 1.2, 0, 0.6, 0); block(g, q, 1, 0.9, 0.12, 0, 1.45, 0, 0.12); ball(g, 0xffd34d, 0.1, 0, 2, 0); M.bake(g); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshLambertMaterial({ map: tx })); f.position.set(0, 1.45, 0.075); g.add(f); g.position.set(x, 0, z); root.add(g); movable.push(g); solid.push([x, z, 0.3]); }
  for (const n of ['woods', 'north', 'west', 'hill', 'south']) { const g = areas[n], live = n === 'woods' ? shrooms.map(s => s.g.parent) : []; for (const o of live) g.remove(o); const clear = g.children.filter(o => o.isMesh); for (const o of clear) g.remove(o); M.bake(g); for (const o of [...live, ...clear]) g.add(o); }
  // stepping stones along every path
  { const spots = []; for (const p of PATHS) { const cv2 = curve(p); for (const q of cv2.getSpacedPoints(Math.round(cv2.getLength() / 0.92))) { const x = q.x + rr(-0.14, 0.14), z = q.z + rr(-0.14, 0.14); if (Math.hypot(x, z) < 2.6 || wet(x, z) > 0 || (x < -20 && z < -8 && onBridge(x, z) !== null) || Math.hypot(x - CAVE.x, z - CAVE.z) < 4) continue; const r = rr(0.3, 0.42); if (spots.every(([a, b, q2]) => Math.hypot(a - x, b - z) > (r + q2) * 0.94)) spots.push([x, z, r]); } }
    const o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), im = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.08, 0.09, 9), new THREE.MeshLambertMaterial({}), spots.length); spots.forEach(([x, z, r], i) => { n.set(ground(x - e, z) - ground(x + e, z), 2 * e, ground(x, z - e) - ground(x, z + e)).normalize(); o.quaternion.setFromUnitVectors(up, n); o.position.set(x, ground(x, z) + 0.03, z); o.scale.set(r, 1, r * rr(0.8, 1)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, k.set([0xf4e6c8, 0xe9d6b2, 0xf9efd8, 0xdccbae][i % 4])); }); im.receiveShadow = true; root.add(im); }

  // ─── Trees: light ones, drawn in groups. Any that stand between you and the camera shrink away. ───
  const leafG = new THREE.IcosahedronGeometry(1, 1); { const p = leafG.attributes.position, n = leafG.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i)); leafG.userData.shared = true; }
  const lf = (g, c2, r, x, y, z, sy = 1) => { const o = add(g, leafG, c2, x, y, z); o.scale.set(r, r * sy, r); }, KIND = {
    round: g => { add(g, new THREE.CylinderGeometry(0.14, 0.24, 1.5, 6), 0x9a6a48, 0, 0.7, 0); lf(g, 0xffffff, 0.95, 0, 2, 0); lf(g, 0xf0f0f0, 0.66, -0.62, 1.65, 0.2); lf(g, 0xf6f6f6, 0.62, 0.62, 1.75, -0.1); lf(g, 0xffffff, 0.6, 0.1, 2.75, 0); },
    pine: g => { add(g, new THREE.CylinderGeometry(0.13, 0.2, 0.9, 6), 0x9a6a48, 0, 0.4, 0); for (const [y, r, h] of [[1.2, 1, 1.4], [2, 0.8, 1.25], [2.75, 0.56, 1.1]]) add(g, new THREE.ConeGeometry(r, h, 9), 0xffffff, 0, y, 0); },
    apple: g => { add(g, new THREE.CylinderGeometry(0.14, 0.26, 1.4, 6), 0x9a6a48, 0, 0.65, 0); for (const [c3, r, x, y, z] of [[0x5cba66, 0.95, 0, 1.95, 0], [0x68c671, 0.7, -0.7, 1.6, 0.15], [0x68c671, 0.7, 0.7, 1.65, -0.05], [0x5cba66, 0.6, 0.05, 2.55, 0]]) lf(g, c3, r, x, y, z); for (const [x, y, z] of [[0.35, 1.9, 0.9], [-0.35, 1.6, 0.85], [-0.95, 1.65, 0.75], [1, 1.6, 0.6], [0.05, 2.5, 0.62], [-0.55, 2.25, 0.65], [0.6, 2.3, 0.6], [0.9, 1.9, -0.6], [-0.8, 1.7, -0.65]]) { const o = add(g, leafG, 0xe0382e, x, y, z); o.scale.setScalar(0.13); } },
    palm: g => { for (let i = 0; i < 5; i++) add(g, new THREE.CylinderGeometry(0.13, 0.17, 0.55, 6), i % 2 ? 0xffe6c0 : 0xf2d3a6, i * i * 0.045, 0.25 + i * 0.5, 0); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, q = new THREE.Group(); q.position.set(0.75, 2.6, 0); q.rotation.y = a; g.add(q); lf(q, 0xffffff, 0.62, 0.62, -0.05, 0, 0.14); q.children[0].scale.z = 0.24; q.children[0].rotation.z = -0.35; } for (const s of [-1, 1]) ball(g, 0x9a6a48, 0.15, 0.75 + s * 0.14, 2.42, 0.12); },
  };
  const trees = [], busy = []; for (const [x, z] of STONES) busy.push([x, z, 1.8]); for (const n in DENS) busy.push([...DENS[n], 2.6]); for (const s of shrooms) busy.push([s.p.x, s.p.z, 1.7]); busy.push([32.6, -9.6, 3], [40, -3.6, 3], [CAVE.x, CAVE.z, 7], [CAVE.x, CAVE.z + 6, 4], [-1, -31, 5.5], [-37, -17, 3.4], [-25.5, -13, 4]);
  const plant = (kind, cols, n, spot, gap, size) => { const list = []; for (let i = 0; i < n * 14 && list.length < n; i++) { const [x, z] = spot(), r = Math.hypot(x, z); if (r < 17.8 || r > coast(Math.atan2(x, -z)) - 3.5 || offPath(x, z) < 1.75 || (x < 4 && water(x, z)[0] < 1.6) || busy.some(b => Math.hypot(x - b[0], z - b[1]) < b[2]) || trees.some(t => Math.hypot(t.x - x, t.z - z) < gap)) continue; const t = { x, z, s: rr(...size), ry: rr(0, 6), now: 1, h: kind === 'pine' ? 3.2 : 3, kind }; list.push(t); trees.push(t); }
    if (!list.length) return; const m = M.bake((() => { const g = new THREE.Group(); KIND[kind](g); return g; })()).children[0], im = new THREE.InstancedMesh(m.geometry, m.material, list.length); im.castShadow = true; list.forEach((t, i) => { t.im = im; t.i = i; t.y = ground(t.x, t.z) - 0.08; setTree(t, 1); im.setColorAt(i, k.set(cols[i % cols.length]).multiplyScalar(rr(0.94, 1.06))); solid.push([t.x, t.z, 0.4 * t.s]); }); im.computeBoundingSphere(); im.userData.c = im.boundingSphere.center; im.userData.r = im.boundingSphere.radius; root.add(im); groups.push(im); };
  const groups = [], to = new THREE.Object3D(); function setTree(t, v) { t.now = v; to.position.set(t.x, t.y, t.z); to.rotation.set(0, t.ry, 0); to.scale.setScalar(Math.max(0.001, t.s * v)); to.updateMatrix(); t.im.setMatrixAt(t.i, to.matrix); t.im.instanceMatrix.needsUpdate = true; }
  const disc = (cx, cz, R2) => () => { const a = rr(0, 6.283), r = Math.sqrt(rand()) * R2; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; }, arc = (a, b, r1, r2) => () => { const d = rr(a, b) * Math.PI / 180, r = rr(r1, r2); return [Math.sin(d) * r, -Math.cos(d) * r]; }, few = low ? 0.8 : 1;
  const G1 = [0x5cba66, 0x4db08a, 0x7cc860, 0x6fc46a], WD = [0x3f9a5e, 0x4fae63, 0x3a8f78, 0x62b558], AU = [0xf2b63c, 0xee8f45, 0xffd36b, 0xe2704a];
  plant('round', G1, 17 * few, arc(8, 88, 20, 23.5), 2, [1, 1.4]); plant('round', G1, 17 * few, arc(-88, -8, 20, 23.5), 2, [1, 1.4]); plant('pine', WD, 10, arc(-34, 34, 19.8, 23), 1.8, [1, 1.35]);
  plant('round', WD, 38 * few, disc(33, -6, 12), 2.05, [1.05, 1.5]); plant('pine', WD, 22 * few, disc(34, -8, 12), 1.9, [1, 1.45]);
  plant('pine', [0x3a8f78, 0x4db08a, 0x5aa58f], 24 * few, () => [rr(-10, 32), rr(-40, -22)], 2.1, [0.9, 1.4]); plant('round', AU, 20 * few, disc(-33, -17, 9.5), 2.3, [0.95, 1.35]); plant('round', AU, 9, arc(-150, -104, 24, 40), 2.6, [0.95, 1.3]);
  plant('apple', [0xffffff], 12, arc(104, 164, 22, 40), 3, [0.95, 1.25]); plant('apple', [0xffffff], 6, arc(-164, -120, 23, 36), 3, [0.95, 1.25]); plant('apple', [0xffffff], 5, disc(-22, 8, 7), 2.6, [0.95, 1.2]); plant('palm', [0x5cba66, 0x74c95a, 0x4db08a], 9, () => [rr(-14, 16), rr(31.5, 37)], 2.3, [1, 1.35]);
  { const o = new THREE.Group(); KIND.apple(o); M.bake(o); o.position.set(-34.7, ground(-34.7, 0.4), 0.4); root.add(o); movable.push(o); }

  // wild flowers, thickest in Butterfly Valley
  { const pts = []; for (let i = 0; i < 900 && pts.length < (low ? 150 : 240); i++) { const [x, z] = i % 3 ? disc(1, 25.5, 8)() : disc(0, 0, 40)(); if (Math.hypot(x, z) < 17 || z > 32 || offPath(x, z) < 0.7 || ground(x, z) > 5.5 || ground(x, z) < 0.15 || (x < 4 && water(x, z)[0] < 1) || Math.hypot(x - CAVE.x, z - CAVE.z) < 7) continue; pts.push([x, ground(x, z), z]); }
    const g = new THREE.Group(); for (let q = 0; q < 5; q++) { const a = q / 5 * 6.283, o = add(g, new THREE.SphereGeometry(1, 5, 2), 0xffffff, Math.cos(a) * 0.09, 0.26, Math.sin(a) * 0.09); o.scale.set(0.075, 0.035, 0.075); } add(g, new THREE.CylinderGeometry(0.014, 0.014, 0.26, 3, 1, true), 0x8fca7a, 0, 0.13, 0); M.bake(g); const m = g.children[0], im = new THREE.InstancedMesh(m.geometry, m.material, pts.length), o = new THREE.Object3D(); pts.forEach(([x, y, z], i) => { o.position.set(x, y - 0.02, z); o.scale.setScalar(rr(0.9, 1.5)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, k.set([0xffffff, 0xffd34d, 0x8fb4ff, 0xff7f6a, 0xc3a6ff, 0xffa850][i % 6])); }); root.add(im); }

  // ─── Hiding places, star stones and small creatures ───
  const dens = {}; for (const [n, [x, z]] of Object.entries(DENS)) { let g; if (n === 'penguin') { g = new THREE.Group(); gem(g, 0x8fd8ff, 0, 0, 1.3); gem(g, 0x8fd8ff, 0.42, 0.1, 0.95, -0.25); gem(g, 0x8fd8ff, -0.42, 0.1, 1, 0.25); gem(g, 0xb9e8ff, 0.18, 0.32, 0.7); M.bake(g); } else g = M.bake(M.bush({ dog: 0x9a7bf0, bunny: 0xffd02e, panda: 0xe2402e, fox: 0xff8a1e }[n])); const y = ground(x, z); g.position.set(x, y, z); root.add(g); movable.push(g); solid.push([x, z, 0.85]); dens[n] = { g, x, z, p: new THREE.Vector3(x, y, z) }; }
  const starG = M.starGeo(0.34), starM = new THREE.MeshLambertMaterial({ color: 0xffd34d, emissive: 0xffb52e, emissiveIntensity: 0.65 });
  const stones = STONES.map(([x, z, where], i) => { const o = new THREE.Mesh(starG, starM), y = floor(x, z); o.position.set(x, y + 0.75, z); root.add(o); return { i, o, where, p: new THREE.Vector3(x, y, z), got: false, next: rand() * 3 }; });
  const wingG = new THREE.CircleGeometry(0.12, 10), flies = [...Array(7)].map((_, i) => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: [0x4c9fe8, 0xffb84d, 0x8a5fd6, 0xff7f6a][i % 4], side: 2 }), w = [-1, 1].map(s => { const h = new THREE.Group(), q = new THREE.Mesh(wingG, m); q.rotation.x = -Math.PI / 2; q.position.x = s * 0.12; q.scale.y = 1.35; h.add(q); g.add(h); return h; }); root.add(g); return { g, w, x: rr(-5, 7), z: rr(21, 30), ph: rr(0, 9) }; });
  const ducks = [0xffd34d, 0xfffaf2, 0xffd34d].map((q, i) => { const g = new THREE.Group(); ball(g, q, 0.32, 0, 0.12, 0, 0.85, 0.7, 1.2); ball(g, q, 0.2, 0, 0.44, 0.24); ball(g, 0xff9a3d, 0.09, 0, 0.42, 0.45, 1, 0.45, 1.1); for (const s of [-1, 1]) { ball(g, 0x35233f, 0.032, s * 0.1, 0.5, 0.4); ball(g, q, 0.17, s * 0.25, 0.16, -0.05, 0.4, 0.7, 1.2); } const t = add(g, new THREE.ConeGeometry(0.12, 0.24, 6), q, 0, 0.24, -0.42); t.rotation.x = -0.9; M.bake(g); g.scale.setScalar(i ? 0.8 : 1.05); root.add(g); return { g, p: g.position, ph: i * 0.55, hop: 0 }; });
  // paw prints that lead to a hidden pet
  const pawG = (() => { const g = new THREE.Group(); const dot = (r, x, z) => { const o = add(g, new THREE.CircleGeometry(r, 9), 0xffffff, x, 0, z); o.rotation.x = -Math.PI / 2; }; dot(0.13, 0, 0.05); for (const [x, z] of [[-0.14, -0.09], [-0.05, -0.17], [0.05, -0.17], [0.14, -0.09]]) dot(0.05, x, z); return M.bake(g).children[0].geometry; })(), paws = new THREE.InstancedMesh(pawG, new THREE.MeshBasicMaterial({ color: 0x7a5138, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), 140); paws.count = 0; paws.frustumCulled = false; root.add(paws);
  function trail(den) { paws.count = 0; if (!den) return; const w = route({ x: 0, z: 0.6 }, den.p), pts = curve([[0, 0.6], ...w.map(q => [q.x, q.z])]), len = pts.getLength(), n = Math.min(140, Math.floor(len / 0.62)), o = new THREE.Object3D(); o.rotation.order = 'YXZ'; let c2 = 0; for (let i = 3; i < n - 1; i++) { const q = pts.getPointAt(i / n), t = pts.getTangentAt(i / n), s = i % 2 ? 0.2 : -0.2, x = q.x - t.z * s, z = q.z + t.x * s; if (wet(x, z) > 0) continue; const f = floor(x, z); o.position.set(x, f + 0.12, z); o.rotation.set(Math.atan2(-(floor(x + t.x * 0.4, z + t.z * 0.4) - f), 0.4) * -1, Math.atan2(-t.x, -t.z), 0); o.updateMatrix(); paws.setMatrixAt(c2++, o.matrix); } paws.count = c2; paws.instanceMatrix.needsUpdate = true; }

  const tv = new THREE.Vector3(); let t0 = 0;
  /** Runs every frame. me = where the player is, cam = where the camera is, view = true in normal walking view. */
  function update(dt, clock, me, cam, view) {
    flow.offset.y = -clock * 0.35; fall.offset.y = clock * -0.9;
    for (const t of trees) { let v = 1; const near = Math.abs(t.x - cam.x) < 6 && t.z > me.z - 1.5 && t.z < cam.z + 3; if (near) { const dx = cam.x - me.x, dz = cam.z - me.z, q = clamp(((t.x - me.x) * dx + (t.z - me.z) * dz) / (dx * dx + dz * dz || 1), 0, 1.15), d = Math.hypot(me.x + dx * q - t.x, me.z + dz * q - t.z), line = lerp(me.y + 0.6, cam.y, q); const more = t.aside ? 0.9 : 0; if (d < 1.6 + q * 1.2 + more && t.y + t.h * t.s > line - 0.8 - more) v = 0; } t.aside = v === 0; if (t.now !== v) setTree(t, Math.abs(t.now - v) < 0.06 ? v : lerp(t.now, v, Math.min(1, dt * 12))); }
    const inside = Math.hypot(me.x - CAVE.x, me.z - CAVE.z) < CAVE.r + 0.9; { const was = lift; lift = clamp(lift + (inside ? dt : -dt) * 2.6, 0, 1); if (lift !== was) for (const m of roofM) { m.transparent = lift > 0; m.opacity = 1 - lift; m.depthWrite = lift < 0.5; if ((was === 0) !== (lift === 0)) m.needsUpdate = true; } roof.visible = lift < 1; }
    if ((t0 -= dt) < 0) { t0 = 0.25; const far = (x, z, r) => Math.hypot(x - cam.x, z - cam.z) - r < 46; for (const g of groups) g.visible = far(g.userData.c.x, g.userData.c.z, g.userData.r); for (const n in areas) { const u = areas[n].userData; areas[n].visible = far(u.x, u.z, 14); } cave.visible = far(CAVE.x, CAVE.z, 5); for (const s of stones) s.o.visible = !s.got && far(s.p.x, s.p.z, -8); }
    for (const s of stones) if (s.o.visible) { s.o.rotation.y = clock * 1.6 + s.i; s.o.position.y = s.p.y + 0.8 + Math.sin(clock * 2 + s.i) * 0.1; }
    for (const s of shrooms) { s.t = Math.max(0, s.t - dt); const q = Math.sin(s.t * 22) * s.t * 0.45; s.g.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6); }
    for (const q of crystals) { q.t = Math.max(0, q.t - dt); q.g.scale.setScalar(1 + Math.sin(q.t * 20) * q.t * 0.12 + Math.sin(clock * 1.5 + q.i) * 0.02); }
    if (me.z > 8) for (const f of flies) { const a = clock * 0.5 + f.ph, x = f.x + Math.sin(a) * 1.6, z = f.z + Math.cos(a * 0.8) * 1.3; f.g.position.set(x, ground(x, z) + 1 + Math.sin(clock * 1.7 + f.ph) * 0.3, z); f.g.rotation.y = a * 2; const q = Math.sin(clock * 13 + f.ph) * 0.9; f.w[0].rotation.z = q; f.w[1].rotation.z = -q; }
    for (const d of ducks) { const a = clock * 0.16 - d.ph, r = 5.4 - d.ph * 0.5; d.hop = Math.max(0, d.hop - dt); d.g.position.set(LAKE.x + Math.cos(a) * r, -0.16 + Math.sin(clock * 2 + d.ph * 5) * 0.03 + Math.abs(Math.sin(d.hop * 9)) * 0.4, LAKE.z + Math.sin(a) * r); d.g.rotation.y = -a; }
    return inside;
  }
  const apples = trees.filter(t => t.kind === 'apple').map(t => ({ p: new THREE.Vector3(t.x, t.y, t.z), s: t.s })); apples.push({ p: new THREE.Vector3(-34.7, ground(-34.7, 0.4), 0.4), s: 1 });
  return { apples, root, home, dens, stones, shrooms, crystals, ducks, trail, update, trees };
}
