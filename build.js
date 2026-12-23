// Free building: pieces she can put anywhere on the island, stack, turn, paint, move and take away.
import * as THREE from 'three';
import * as M from './models.js';
const { add, ball, pill, block, leaf } = M;

const WOOD = 0x9a6a48, CREAM = 0xfff6e6, LEAF = 0x57b85e, GOLD = 0xffc531, SKY = 0xbfeaf7;
const W1 = 0xffffff, W2 = 0xeeeeee, W3 = 0xdedede; // "paint" parts are made in whites, and take her color
const prism = (w, h, d) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); };
const foot = p => add(p, new THREE.BoxGeometry(0.94, 0.7, 0.94), W3, 0, -0.33, 0); // reaches into a slope so nothing floats; only used on the ground
/** A box with only the sides you can see (0-5: right, left, top, bottom, front, back). */
const shell = (w, h, d, ...sides) => { const g = new THREE.BoxGeometry(w, h, d), i = g.index.array; g.setIndex(sides.flatMap(s => [...i.slice(s * 6, s * 6 + 6)])); g.clearGroups(); return g; };
const bricks = (p, hole) => { for (let r = 0; r < 4; r++) { const y = 0.125 + r * 0.25, off = r % 2 ? 0.25 : 0; for (const s of [-1, 1]) for (const [x, w] of off ? [[-0.375, 0.25], [0, 0.5], [0.375, 0.25]] : [[-0.25, 0.5], [0.25, 0.5]]) { if (hole && r > 0 && r < 3) continue; const c = [W1, W2, W1, W3][(r * 3 + Math.round(x * 8) + 8) % 4]; add(p, shell(w - 0.025, 0.225, 0.07, 2, s > 0 ? 4 : 5), c, x, y, s * 0.465); add(p, shell(0.07, 0.225, w - 0.025, 2, s > 0 ? 0 : 1), c, s * 0.465, y, x); } } add(p, new THREE.BoxGeometry(0.92, hole ? 0.3 : 0.99, 0.92), W3, 0, hole ? 0.15 : 0.497, 0); };
const bloom = (f, x, z, c, h = 0.3, s = 1) => { pill(f, 0x4fa35a, 0.015, h - 0.06, x, h / 2, z); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; ball(f, c, 0.06 * s, x + Math.cos(a) * 0.075 * s, h, z + Math.sin(a) * 0.075 * s, 1, 0.6, 1); } ball(f, 0xfffaf2, 0.045 * s, x, h + 0.015, z); };

/**
 * w, d, h: size. snap: 1 = lines up with other blocks, 0.5 = anywhere. solid: how far she stays away (0 = walk over it).
 * make(p, f): p collects the parts that take her color, f the parts that never change.
 */
export const KINDS = {
  // build
  block: { cat: 'walls', foot: 1, w: 1, d: 1, h: 1, snap: 1, solid: 0.55, make: p => { bricks(p); } },
  window: { cat: 'walls', foot: 1, w: 1, d: 1, h: 1, snap: 1, solid: 0.55, make: (p, f) => { bricks(p, true); for (const s of [-1, 1]) for (const t of [-1, 1]) add(p, new THREE.BoxGeometry(0.12, 0.5, 0.12), W2, s * 0.44, 0.5, t * 0.44); add(p, new THREE.BoxGeometry(0.99, 0.24, 0.99), W2, 0, 0.87, 0); add(f, new THREE.BoxGeometry(0.8, 0.5, 0.8), SKY, 0, 0.5, 0); add(f, new THREE.BoxGeometry(0.05, 0.5, 0.9), CREAM, 0, 0.5, 0); add(f, new THREE.BoxGeometry(0.9, 0.05, 0.9), CREAM, 0, 0.5, 0); add(f, new THREE.BoxGeometry(0.9, 0.5, 0.05), CREAM, 0, 0.5, 0); } },
  door: { cat: 'walls', w: 1, d: 1, h: 2, snap: 1, solid: 0, make: (p, f) => { for (const s of [-1, 1]) for (let r = 0; r < 7; r++) add(p, new THREE.BoxGeometry(0.13, 0.22, 0.98), r % 2 ? W1 : W2, s * 0.435, 0.125 + r * 0.245, 0); add(p, new THREE.BoxGeometry(0.99, 0.27, 0.98), W2, 0, 1.86, 0); for (const s of [-1, 1]) { const t = add(f, new THREE.TorusGeometry(0.37, 0.05, 5, 14, Math.PI), CREAM, 0, 1.37, s * 0.48); t.scale.y = 1.05; for (const q of [-1, 1]) pill(f, CREAM, 0.05, 1.25, q * 0.37, 0.7, s * 0.48); } block(f, 0xf3d489, 0.72, 0.04, 0.9, 0, 0.03, 0, 0.018); } },
  slope: { cat: 'walls', foot: 1, w: 1, d: 1, h: 1, snap: 1, solid: 0.55, make: p => { add(p, prism(0.99, 0.96, 0.98), W3, 0, 0, 0); for (let k = 0; k < 4; k++) { const b = add(p, new THREE.BoxGeometry(0.4, 0.09, 1.04), k % 2 ? W1 : W2, -0.375 + k * 0.25, 0.135 + k * 0.245, 0); b.rotation.z = 0.68; } } },
  point: { cat: 'walls', w: 1, d: 1, h: 1.1, snap: 1, solid: 0.5, make: (p, f) => { const c = add(p, new THREE.ConeGeometry(0.76, 1.02, 4), W2, 0, 0.53, 0); c.rotation.y = Math.PI / 4; add(p, new THREE.BoxGeometry(1.08, 0.12, 1.08), W1, 0, 0.06, 0); const t = add(p, new THREE.ConeGeometry(0.27, 0.36, 4), W1, 0, 0.9, 0); t.rotation.y = Math.PI / 4; ball(f, GOLD, 0.09, 0, 1.1, 0); } },
  floor: { cat: 'walls', w: 1, d: 1, h: 0.16, snap: 1, solid: 0, make: p => { for (let k = 0; k < 4; k++) add(p, new THREE.BoxGeometry(0.24, 0.16, 0.99), k % 2 ? W1 : W2, -0.375 + k * 0.25, 0.08, 0); add(p, new THREE.BoxGeometry(0.9, 0.5, 0.9), W3, 0, -0.2, 0); } },
  tower: { cat: 'walls', w: 1, d: 1, h: 1, snap: 1, solid: 0.55, make: p => { add(p, new THREE.CylinderGeometry(0.47, 0.47, 1, 14), W2, 0, 0.5, 0); for (const y of [0.06, 0.5, 0.94]) add(p, new THREE.CylinderGeometry(0.5, 0.5, 0.1, 14), W1, 0, y, 0); add(p, new THREE.CylinderGeometry(0.45, 0.45, 0.7, 10), W3, 0, -0.33, 0); } },
  castle: { cat: 'walls', w: 1, d: 1, h: 0.55, snap: 1, solid: 0.5, make: p => { add(p, new THREE.BoxGeometry(0.99, 0.24, 0.99), W2, 0, 0.12, 0); for (const x of [-0.37, 0.37]) for (const z of [-0.37, 0.37]) add(p, new THREE.BoxGeometry(0.25, 0.32, 0.25), W1, x, 0.4, z); } },
  steps: { cat: 'walls', foot: 1, w: 1, d: 1, h: 1, snap: 1, solid: 0.5, make: p => { for (let k = 0; k < 4; k++) add(p, new THREE.BoxGeometry(0.25, 0.25 * (k + 1), 0.98), k % 2 ? W1 : W2, -0.375 + k * 0.25, 0.125 * (k + 1), 0); } },
  chimney: { cat: 'walls', w: 0.5, d: 0.5, h: 0.9, snap: 0.5, solid: 0.3, make: (p, f) => { for (let r = 0; r < 3; r++) add(p, new THREE.BoxGeometry(0.4, 0.23, 0.4), r % 2 ? W1 : W2, 0, 0.12 + r * 0.24, 0); add(p, new THREE.BoxGeometry(0.5, 0.12, 0.5), W1, 0, 0.78, 0); add(p, new THREE.BoxGeometry(0.38, 0.5, 0.38), W3, 0, -0.2, 0); add(f, new THREE.BoxGeometry(0.28, 0.04, 0.28), 0x5b3d30, 0, 0.84, 0); } },
  // outside
  fence: { cat: 'garden', w: 1, d: 0.2, h: 0.6, snap: 0.5, solid: 0.3, make: p => { for (let k = 0; k < 4; k++) { const x = -0.375 + k * 0.25; block(p, W1, 0.16, 0.5, 0.08, x, 0.25, 0, 0.05); const t = add(p, new THREE.ConeGeometry(0.1, 0.12, 4), W1, x, 0.55, 0); t.rotation.y = Math.PI / 4; t.scale.z = 0.6; } for (const y of [0.17, 0.37]) add(p, new THREE.BoxGeometry(1.02, 0.07, 0.05), W3, 0, y, -0.05); for (const x of [-0.375, 0.375]) add(p, new THREE.BoxGeometry(0.07, 0.5, 0.06), W3, x, -0.2, 0); } },
  path: { cat: 'garden', w: 1, d: 1, h: 0.05, snap: 0.5, solid: 0, make: p => { for (const [x, z, r] of [[-0.24, -0.22, 0.26], [0.27, -0.26, 0.2], [0.22, 0.2, 0.27], [-0.28, 0.27, 0.19]]) add(p, new THREE.CylinderGeometry(r, r * 1.06, 0.14, 9), r > 0.22 ? W1 : W2, x, 0, z); } },
  flowers: { cat: 'garden', w: 0.6, d: 0.6, h: 0.35, snap: 0.5, solid: 0, make: p => { for (const [x, z, h] of [[-0.16, 0.05, 0.32], [0.13, 0.12, 0.27], [0.03, -0.15, 0.36]]) { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; ball(p, W1, 0.066, x + Math.cos(a) * 0.08, h, z + Math.sin(a) * 0.08, 1, 0.6, 1); } } }, fixed: f => { for (const [x, z, h] of [[-0.16, 0.05, 0.32], [0.13, 0.12, 0.27], [0.03, -0.15, 0.36]]) { pill(f, 0x4fa35a, 0.016, h - 0.06, x, h / 2, z); ball(f, 0xffe08a, 0.05, x, h + 0.02, z); } } },
  sunflower: { cat: 'garden', w: 0.6, d: 0.6, h: 1.4, snap: 0.5, solid: 0.2, make: (p, f) => { pill(f, 0x4fa35a, 0.035, 1.1, 0, 0.58, 0); for (const s of [-1, 1]) { const l = ball(f, LEAF, 0.16, s * 0.15, 0.5 + s * 0.08, 0, 1.2, 0.3, 0.7); l.rotation.z = s * 0.5; } for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; ball(f, GOLD, 0.11, Math.cos(a) * 0.23, 1.22 + Math.sin(a) * 0.23, 0.06, 1, 1, 0.4); } ball(f, 0x7a4e33, 0.18, 0, 1.22, 0.09, 1, 1, 0.45); } },
  bush: { cat: 'garden', w: 1, d: 1, h: 0.9, snap: 0.5, solid: 0.45, make: p => { for (const [x, y, z] of [[-0.18, 0.72, 0.28], [0.26, 0.6, 0.38], [0.48, 0.46, 0.3], [-0.44, 0.45, 0.35], [0.05, 0.86, 0.02], [0, 0.35, 0.5]]) ball(p, W1, 0.09, x, y, z); }, fixed: f => { leaf(f, 0x5cba66, 0.5, 0, 0.36, 0); leaf(f, 0x68c671, 0.34, -0.36, 0.26, 0.1); leaf(f, 0x68c671, 0.36, 0.36, 0.28, 0.08); } },
  tree: { cat: 'garden', w: 1, d: 1, h: 2.6, snap: 0.5, solid: 0.4, make: (p, f) => { f.add(M.tree(0x5cba66, 1)); } },
  apple: { cat: 'garden', w: 1, d: 1, h: 2.6, snap: 0.5, solid: 0.4, make: (p, f) => { f.add(M.apples(M.tree(0x7cc860, 1))); } },
  mushroom: { cat: 'garden', w: 0.6, d: 0.6, h: 0.5, snap: 0.5, solid: 0, make: p => { ball(p, W1, 0.28, 0, 0.32, 0, 1, 0.7, 1); }, fixed: f => { pill(f, 0xfff1dc, 0.1, 0.16, 0, 0.14, 0); for (const [x, y, z] of [[0.12, 0.47, 0.1], [-0.14, 0.44, 0.12], [0, 0.42, 0.23], [0.03, 0.5, -0.08]]) ball(f, 0xffffff, 0.045, x, y, z); } },
  lamp: { cat: 'garden', w: 0.5, d: 0.5, h: 1.3, snap: 0.5, solid: 0.2, make: p => { add(p, new THREE.ConeGeometry(0.24, 0.18, 12), W1, 0, 1.25, 0); }, fixed: f => { pill(f, WOOD, 0.045, 0.85, 0, 0.45, 0); ball(f, M.mat(0xffe08a, 0.7), 0.19, 0, 1.05, 0, 1, 1.05, 1); } },
  pond: { cat: 'garden', w: 2, d: 2, h: 0.12, snap: 0.5, solid: 0.75, make: (p, f) => { add(f, new THREE.CylinderGeometry(0.85, 0.85, 0.1, 20), 0x63c8e6, 0, 0.03, 0); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; ball(f, [0xc9c3bb, 0xb5b0ac, 0xdcd6cc][i % 3], 0.19, Math.cos(a) * 0.86, 0.03, Math.sin(a) * 0.86, 1.25, 0.7, 1); } ball(f, 0x4fae63, 0.2, 0.25, 0.09, 0.2, 1, 0.1, 1); ball(f, 0xffffff, 0.07, 0.25, 0.13, 0.2); } },
  // rooms
  bed: { cat: 'cozy', w: 1, d: 2, h: 0.7, snap: 0.5, solid: 0.6, make: p => { block(p, W1, 0.92, 0.2, 1.3, 0, 0.4, 0.28, 0.08); }, fixed: f => { block(f, WOOD, 1, 0.22, 1.9, 0, 0.2, 0, 0.05); block(f, WOOD, 1, 0.8, 0.12, 0, 0.42, -0.95, 0.05); block(f, CREAM, 0.88, 0.14, 1.7, 0, 0.34, 0.04, 0.06); block(f, 0xffffff, 0.6, 0.16, 0.36, 0, 0.47, -0.62, 0.07); } },
  table: { cat: 'cozy', w: 1, d: 1, h: 0.56, snap: 0.5, solid: 0.45, make: p => { add(p, new THREE.CylinderGeometry(0.52, 0.52, 0.08, 18), W1, 0, 0.52, 0); }, fixed: f => { pill(f, WOOD, 0.07, 0.4, 0, 0.26, 0); add(f, new THREE.CylinderGeometry(0.24, 0.28, 0.06, 14), WOOD, 0, 0.03, 0); } },
  chair: { cat: 'cozy', w: 0.6, d: 0.6, h: 0.8, snap: 0.5, solid: 0.25, make: p => { block(p, W1, 0.46, 0.1, 0.46, 0, 0.36, 0, 0.04); block(p, W2, 0.46, 0.5, 0.09, 0, 0.66, -0.2, 0.05); }, fixed: f => { for (const x of [-0.17, 0.17]) for (const z of [-0.17, 0.17]) pill(f, WOOD, 0.035, 0.28, x, 0.17, z); } },
  sofa: { cat: 'cozy', w: 1.6, d: 0.8, h: 0.8, snap: 0.5, solid: 0.5, make: p => { block(p, W2, 1.5, 0.3, 0.7, 0, 0.22, 0, 0.1); block(p, W1, 1.5, 0.5, 0.22, 0, 0.55, -0.28, 0.1); for (const x of [-0.7, 0.7]) block(p, W1, 0.2, 0.42, 0.7, x, 0.36, 0, 0.09); for (const x of [-0.31, 0.31]) block(p, W1, 0.58, 0.14, 0.52, x, 0.42, 0.06, 0.06); } },
  rug: { cat: 'cozy', w: 1.6, d: 1.6, h: 0.04, snap: 0.5, solid: 0, make: p => { add(p, new THREE.CylinderGeometry(0.8, 0.8, 0.05, 22), W2, 0, 0.015, 0); add(p, new THREE.CylinderGeometry(0.62, 0.62, 0.05, 22), W1, 0, 0.028, 0); }, fixed: f => { add(f, new THREE.CylinderGeometry(0.4, 0.4, 0.05, 20), CREAM, 0, 0.041, 0); } },
  shelf: { cat: 'cozy', w: 1, d: 0.4, h: 1.3, snap: 0.5, solid: 0.35, make: p => { for (const x of [-0.46, 0.46]) add(p, new THREE.BoxGeometry(0.08, 1.3, 0.36), W2, x, 0.65, 0); for (const y of [0.06, 0.48, 0.9, 1.28]) add(p, new THREE.BoxGeometry(0.98, 0.06, 0.36), W1, 0, y, 0); }, fixed: f => { [0xe2604a, 0x35a7c0, 0xffc531, 0x57b85e, 0x8a5fd6].forEach((c, i) => { add(f, new THREE.BoxGeometry(0.1, 0.27 + (i % 2) * 0.05, 0.24), c, -0.3 + i * 0.12, 0.24, 0); add(f, new THREE.BoxGeometry(0.1, 0.25 + (i % 3) * 0.03, 0.24), c, 0.32 - i * 0.12, 0.65, 0); }); ball(f, 0xc98a4b, 0.12, -0.2, 1.04, 0); ball(f, 0xc98a4b, 0.09, -0.2, 1.19, 0.02); bloom(f, 0.2, 0, 0xffc531, 0.28); f.children.slice(-7).forEach(o => { o.position.y += 0.92; }); } },
  cushion: { cat: 'cozy', w: 0.7, d: 0.7, h: 0.25, snap: 0.5, solid: 0, make: p => { ball(p, W1, 0.36, 0, 0.13, 0, 1, 0.4, 1); add(p, new THREE.TorusGeometry(0.27, 0.07, 6, 18), W2, 0, 0.18, 0).rotation.x = Math.PI / 2; } },
  bowl: { cat: 'cozy', w: 0.5, d: 0.5, h: 0.2, snap: 0.5, solid: 0, make: p => { add(p, new THREE.CylinderGeometry(0.19, 0.25, 0.15, 18), W1, 0, 0.075, 0); }, fixed: f => { for (let i = 0; i < 6; i++) ball(f, WOOD, 0.06, Math.cos(i) * 0.1, 0.16, Math.sin(i) * 0.1); } },
  cake: { cat: 'cozy', w: 0.5, d: 0.5, h: 0.5, snap: 0.5, solid: 0, make: p => { add(p, new THREE.CylinderGeometry(0.22, 0.22, 0.14, 18), W1, 0, 0.1, 0); add(p, new THREE.CylinderGeometry(0.15, 0.15, 0.12, 16), W1, 0, 0.25, 0); }, fixed: f => { add(f, new THREE.CylinderGeometry(0.28, 0.28, 0.03, 18), CREAM, 0, 0.015, 0); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; ball(f, 0xfffaf2, 0.04, Math.cos(a) * 0.2, 0.18, Math.sin(a) * 0.2); } pill(f, 0x35a7c0, 0.015, 0.09, 0, 0.36, 0); ball(f, M.mat(0xffb52e, 0.8), 0.025, 0, 0.44, 0); } },
  // fun things, won in quests
  swing: { cat: 'fun', gift: 1, w: 1.8, d: 1, h: 1.7, solid: 0.5 }, slide: { cat: 'fun', gift: 1, w: 0.8, d: 2, h: 1.2, solid: 0.5 }, fountain: { cat: 'fun', gift: 1, w: 1.8, d: 1.8, h: 1.3, solid: 0.85 }, windmill: { cat: 'fun', gift: 1, w: 1, d: 1, h: 2.2, solid: 0.5 },
  duck: { cat: 'fun', gift: 1, w: 1, d: 1.2, h: 1.3, solid: 0.55 }, arch: { cat: 'fun', gift: 1, w: 1.8, d: 0.4, h: 1.7, solid: 0 }, bench: { cat: 'fun', gift: 1, w: 1.5, d: 0.6, h: 1, solid: 0.45 }, flag: { cat: 'fun', gift: 1, w: 0.6, d: 0.6, h: 2.2, solid: 0.25 },
  tent: { cat: 'fun', win: 1, w: 2, d: 2, h: 1.6, snap: 0.5, solid: 0.9, make: p => { for (let i = 0; i < 6; i++) { const c = add(p, new THREE.ConeGeometry(1, 1.5, 1, 1, false, i / 6 * 6.283, 6.283 / 6), i % 2 ? W1 : 0xbdbdbd, 0, 0.75, 0); c.geometry.computeVertexNormals(); } }, fixed: f => { const s = new THREE.Shape(); s.moveTo(-0.36, 0); s.lineTo(0.36, 0); s.lineTo(0, 0.85); add(f, new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }), 0x5b3d30, 0, 0, 0.86).rotation.x = -0.52; ball(f, GOLD, 0.1, 0, 1.55, 0); } },
  rainbow: { cat: 'fun', win: 1, w: 2.6, d: 0.4, h: 1.5, snap: 0.5, solid: 0, make: (p, f) => { [0xe2604a, 0xff9a3d, 0xffc531, 0x57b85e, 0x4c9fe8, 0x8a5fd6].forEach((c, i) => add(f, new THREE.TorusGeometry(1.25 - i * 0.11, 0.06, 5, 22, Math.PI), c, 0, 0.1, 0)); for (const x of [-0.98, 0.98]) for (const [a, b, r] of [[0, 0.12, 0.22], [-0.2, 0.08, 0.15], [0.2, 0.08, 0.16]]) ball(f, 0xffffff, r, x + a, b, 0.05); } },
  snowman: { cat: 'fun', win: 1, w: 0.8, d: 0.8, h: 1.5, snap: 0.5, solid: 0.4, make: p => { add(p, new THREE.TorusGeometry(0.2, 0.06, 6, 16), W1, 0, 0.93, 0).rotation.x = Math.PI / 2; block(p, W2, 0.12, 0.3, 0.06, 0.12, 0.8, 0.22, 0.03); }, fixed: f => { ball(f, 0xffffff, 0.4, 0, 0.36, 0); ball(f, 0xffffff, 0.28, 0, 0.82, 0); ball(f, 0xffffff, 0.23, 0, 1.18, 0); const n = add(f, new THREE.ConeGeometry(0.05, 0.22, 8), 0xff8b2c, 0, 1.17, 0.3); n.rotation.x = Math.PI / 2; for (const s of [-1, 1]) { ball(f, 0x2a1a28, 0.03, s * 0.08, 1.25, 0.2); const a = pill(f, WOOD, 0.02, 0.35, s * 0.4, 0.9, 0); a.rotation.z = -s * 1; } for (const y of [0.45, 0.62]) ball(f, 0x2a1a28, 0.035, 0, y, y < 0.5 ? 0.39 : 0.33); add(f, new THREE.CylinderGeometry(0.16, 0.16, 0.2, 14), 0x4a4558, 0, 1.46, 0); add(f, new THREE.CylinderGeometry(0.26, 0.26, 0.03, 16), 0x4a4558, 0, 1.36, 0); } },
  telescope: { cat: 'fun', win: 1, w: 0.9, d: 0.9, h: 1.4, snap: 0.5, solid: 0.35, make: p => { const t = add(p, new THREE.CylinderGeometry(0.13, 0.1, 0.85, 14), W1, 0, 1.05, 0.05); t.rotation.x = 0.95; }, fixed: f => { for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283, l = pill(f, WOOD, 0.03, 0.85, Math.cos(a) * 0.2, 0.44, Math.sin(a) * 0.2); l.rotation.set(-Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42); } for (const s of [-1, 1]) { const r = add(f, new THREE.CylinderGeometry(s > 0 ? 0.16 : 0.12, s > 0 ? 0.16 : 0.12, 0.08, 14), GOLD, 0, 1.05 + s * 0.24, 0.05 + s * 0.34); r.rotation.x = 0.95; } } },
};
for (const k in KINDS) { const K = KINDS[k]; K.k = k; if (K.gift) { K.snap = 0.5; K.win = 1; K.paint = true; } }
export const CATS = [['walls', 'Walls and roofs'], ['garden', 'Garden'], ['cozy', 'Cozy things'], ['fun', 'Fun things']];
export const CAP = 400;
/** A whole little house in one tap. It is made of ordinary pieces, so every one can be changed. */
export function kit(c, r) {
  const o = [], L = -2, Rr = 2, F = 1, K = -2;
  for (let x = L; x <= Rr; x++) for (let z = K; z <= F; z++) { const side = x === L || x === Rr, end = z === K || z === F; if (!side && !end) { o.push(['floor', x, 0, z, 0, 6]); continue; } if (z === F && x === 0) { o.push(['door', x, 0, z, 0, c]); continue; } o.push(['block', x, 0, z, 0, c]); o.push([side && end ? 'block' : 'window', x, 1, z, 0, c]); }
  for (let z = K; z <= F; z++) { o.push(['slope', -2, 2, z, 0, r], ['slope', 2, 2, z, 2, r], ['slope', -1, 3, z, 0, r], ['slope', 1, 3, z, 2, r], ['floor', 0, 4, z, 0, r]); if (z === K || z === F) o.push(['block', -1, 2, z, 0, c], ['window', 0, 2, z, 0, c], ['block', 1, 2, z, 0, c], ['block', 0, 3, z, 0, c]); } return o;
}

export function makeBuilder({ scene, floor, solid, onGift, offGift }) {
  const pieces = [], sets = {}, mat = new THREE.MeshLambertMaterial({ vertexColors: true }), O = new THREE.Object3D(), NONE = new THREE.Matrix4().makeScale(0, 0, 0), C = new THREE.Color();
  const turn = K => K.snap === 1 ? Math.PI / 2 : Math.PI / 4;
  const parts = K => { const p = new THREE.Group(), f = new THREE.Group(); K.make(p, f); K.fixed?.(f); const q = new THREE.Group(); if (K.foot) foot(q); const out = [p, f, q].map(g => { let any = false; g.traverse(o => { if (o.isMesh) any = true; }); return any ? M.bake(g).children.find(o => o.userData.baked).geometry : null; }); K.paint = !!out[0]; return out; };
  for (const k in KINDS) if (!KINDS[k].gift) KINDS[k].geo = null;
  const geo = K => K.geo || (K.geo = parts(K));
  function grow(k, cap) { // one draw for all the bricks of a kind, however many there are
    const old = sets[k], s = sets[k] = { cap, list: old ? old.list : [], ms: geo(KINDS[k]).map((g, i) => { if (!g) return null; const m = new THREE.InstancedMesh(g, mat, cap); m.castShadow = m.receiveShadow = true; m.count = 0; m.userData.paint = i !== 1; m.userData.foot = i === 2; scene.add(m); return m; }) };
    old?.ms.forEach(m => { if (m) { scene.remove(m); m.dispose(); } }); s.list.forEach((_, i) => write(k, i)); count(s); return s;
  }
  const count = s => { for (const m of s.ms) if (m) { m.count = s.list.length; m.visible = m.count > 0; m.boundingSphere = null; } };
  const UP = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(), Q = new THREE.Quaternion();
  const lean = (x, z) => { const d = 0.6; return Q.setFromUnitVectors(UP, N.set(floor(x - d, z) - floor(x + d, z), 2 * d, floor(x, z - d) - floor(x, z + d)).normalize()); }; // paths and rugs lie along a hill
  function write(k, i) { const s = sets[k], p = s.list[i]; p.i = i; O.position.set(p.x, p.y + (p.up || 0), p.z); O.rotation.set(0, p.r * turn(KINDS[k]), 0); if (KINDS[k].h < 0.1 && Math.abs(p.y - floor(p.x, p.z)) < 0.08) O.quaternion.premultiply(lean(p.x, p.z)); O.scale.setScalar(Math.max(0.0001, p.now)); O.updateMatrix(); for (const m of s.ms) if (m) { m.setMatrixAt(i, m.userData.foot && p.high ? NONE : O.matrix); m.instanceMatrix.needsUpdate = true; if (m.userData.paint) { m.setColorAt(i, C.set(M.BRICKS[p.c] ?? 0xffffff)); m.instanceColor.needsUpdate = true; } } }
  const dims = p => { const K = KINDS[p.k], q = p.r * turn(K), c = Math.abs(Math.cos(q)), s = Math.abs(Math.sin(q)); return [K.w * c + K.d * s, K.w * s + K.d * c, K.h]; };
  function put(k, x, y, z, r = 0, c = 0, pop = true) {
    const K = KINDS[k]; if (!K) return null; const p = { k, x, y, z, r, c, now: 1, to: 1, up: pop ? 1.1 : 0, v: 0, high: y - floor(x, z) > 0.6 }; pieces.push(p);
    if (K.gift) { p.o = M.gift(k, M.BRICKS[c] ?? M.BRICKS[0]); p.o.position.set(x, y, z); p.o.rotation.y = r * turn(K); p.o.scale.setScalar(1.15); scene.add(p.o); onGift(p.o); }
    else { let s = sets[k] || grow(k, 32); s.list.push(p); if (s.list.length > s.cap) grow(k, s.cap * 2); else { write(k, s.list.length - 1); count(s); } }
    if (K.solid && y - floor(x, z) < 1.1) { p.sol = [x, z, K.solid, 1]; solid.push(p.sol); } return p;
  }
  function take(p) {
    pieces.splice(pieces.indexOf(p), 1); if (p.sol) solid.splice(solid.indexOf(p.sol), 1);
    if (p.o) { offGift(p.o); M.free(p.o); return; } const s = sets[p.k], last = s.list.pop(); if (last !== p) { s.list[p.i] = last; write(p.k, p.i); } count(s);
  }
  const redraw = p => { if (p.o) { p.o.position.y = p.y + (p.up || 0); p.o.rotation.y = p.r * turn(KINDS[p.k]); p.o.visible = p.now > 0.5; } else write(p.k, p.i); };
  function paint(p, c) { p.c = c; if (p.o) { offGift(p.o); M.free(p.o); p.o = M.gift(p.k, M.BRICKS[c]); p.o.position.set(p.x, p.y, p.z); p.o.scale.setScalar(1.15); scene.add(p.o); onGift(p.o); } redraw(p); }
  /** Which piece is under her finger, and which side of it. */
  function pick(ray) {
    let best = null; const o = ray.origin, d = ray.direction;
    for (const p of pieces) { if (p.now < 0.5) continue; const [w, dd, h] = dims(p), lo = [p.x - w / 2, p.y, p.z - dd / 2], hi = [p.x + w / 2, p.y + Math.max(h, 0.1), p.z + dd / 2]; let t0 = 0, t1 = 1e9, ax = 1; [o.x, o.y, o.z].forEach((q, i) => { const v = [d.x, d.y, d.z][i] || 1e-9; let a = (lo[i] - q) / v, b = (hi[i] - q) / v; if (a > b) [a, b] = [b, a]; if (a > t0) { t0 = a; ax = i; } if (b < t1) t1 = b; }); if (t0 <= t1 && t0 > 0 && (!best || t0 < best.t)) best = { p, t: t0, n: [0, 1, 2].map(i => i === ax ? -Math.sign([d.x, d.y, d.z][i]) : 0), at: [o.x + d.x * t0, o.y + d.y * t0, o.z + d.z * t0] }; }
    return best;
  }
  const near = (x, z, m) => pieces.filter(p => Math.abs(p.x - x) < m && Math.abs(p.z - z) < m);
  /** Level with the blocks next door, so a wall stays straight on a gentle hill. */
  function base(x, z, snap) { const f = floor(x, z); if (snap !== 1) return f; let b = null, bd = 1.6; for (const p of near(x, z, 1.6)) if (KINDS[p.k].snap === 1 && Math.abs(p.y - f) < 0.6) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = p.y; } } return b ?? Math.max(f, ...[[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]].map(([a, c]) => floor(x + a, z + c) - 0.12)); }
  /** Where a new piece would go if she tapped here. */
  function spot(k, hit, ground) {
    const K = KINDS[k], sn = K.snap, r = v => Math.round(v / sn) * sn; let x, y, z;
    if (hit && KINDS[hit.p.k].h > 0.3) { const q = hit.p; if (hit.n[1] > 0) { const on = sn === 1 && KINDS[q.k].snap === 1; x = on ? q.x : r(hit.at[0]); z = on ? q.z : r(hit.at[2]); y = q.y + KINDS[q.k].h; } else { x = r(hit.at[0] + hit.n[0] * (sn === 1 ? 0.5 : 0.3)); z = r(hit.at[2] + hit.n[2] * (sn === 1 ? 0.5 : 0.3)); y = sn === 1 && KINDS[q.k].snap === 1 ? q.y : base(x, z, sn); } }
    else { const g = ground || (hit && { x: hit.at[0], z: hit.at[2] }); if (!g) return null; x = r(g.x); z = r(g.z); y = base(x, z, sn); }
    for (let n = 0; n < 12; n++) { // never two blocks in one place: it goes on top
      const o = pieces.find(p => { const Q = KINDS[p.k]; if (Q.h < 0.1 && y - p.y < 0.1 && y >= p.y - 0.01) return false; if (sn !== 1 && Q.snap !== 1 && !(Q.h > 0.1 && Math.hypot(p.x - x, p.z - z) < 0.1)) return false; return Math.abs(p.x - x) < (sn === 1 && Q.snap === 1 ? 0.9 : 0.45) && Math.abs(p.z - z) < (sn === 1 && Q.snap === 1 ? 0.9 : 0.45) && y < p.y + Q.h - 0.02 && y + K.h > p.y + 0.02; }); if (!o) break; y = o.y + KINDS[o.k].h; }
    if (K.h < 0.1) for (const p of near(x, z, 0.6)) if (KINDS[p.k].h < 0.1 && Math.abs(p.y - y) < 0.1) y = Math.max(y, p.y + 0.012); // a rug on a path
    return { x, y: +y.toFixed(3), z };
  }
  const data = () => pieces.map(p => [p.k, p.x, p.y, p.z, p.r, p.c]);
  function load(list) { while (pieces.length) take(pieces[pieces.length - 1]); for (const [k, x, y, z, r, c] of list) put(k, x, y, z, r, c, false); }
  let t = 0;
  /** Pieces drop into place. A roof over her head, or a wall in front of her, steps aside so she can always be seen. */
  function update(dt, me, eye, cut) {
    if ((t -= dt) < 0) { t = 0.15; const inside = cut && pieces.some(p => { const [w, d] = dims(p); return p.y > me.y + 1.1 && p.y < me.y + 5 && Math.abs(p.x - me.x) < w / 2 && Math.abs(p.z - me.z) < d / 2; }); const dx = eye.x - me.x, dy = eye.y - me.y - 0.8, dz = eye.z - me.z, L = dx * dx + dy * dy + dz * dz;
      for (const p of pieces) { let hide = false; if (cut) { const h = KINDS[p.k].h, X = p.x - me.x, Y = p.y + h / 2 - me.y - 0.8, Z = p.z - me.z; if (inside && p.y > me.y + 0.85 && Math.hypot(X, Z) < 4.6) hide = true; else if (h > 0.4) { const q = (X * dx + Y * dy + Z * dz) / L; if (q > 0.02 && q < 0.95 && Math.hypot(X - dx * q, Z - dz * q) < 0.85 && Math.abs(Y - dy * q) < h / 2 + 0.45) hide = true; } } p.to = hide ? 0 : 1; } }
    for (const p of pieces) { let ch = false; if (p.up > 0) { p.v += 26 * dt; p.up = Math.max(0, p.up - p.v * dt); ch = true; } if (p.now !== p.to) { p.now += Math.sign(p.to - p.now) * Math.min(Math.abs(p.to - p.now), dt * 7); ch = true; } if (ch) redraw(p); }
  }
  const shown = (k, c) => { const K = KINDS[k]; if (K.gift) return M.gift(k, c); const g = new THREE.Group(); geo(K).forEach((q, i) => { if (!q || i === 2) return; const m = new THREE.Mesh(q.clone(), new THREE.MeshLambertMaterial({ vertexColors: true, color: i ? 0xffffff : c })); g.add(m); }); return g; };
  return { pieces, put, take, paint, pick, spot, data, load, update, redraw, dims, shown, geo };
}
