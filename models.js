// Soft, round toy models: people, pets, houses and scenery.
import * as THREE from 'three';

const mats = {};
/** Cheap matte colour. Everything made with it can be merged into one piece by bake(). */
export function mat(color, glow = 0) {
  const k = color + '_' + glow;
  if (mats[k]) return mats[k];
  const m = mats[k] = new THREE.MeshLambertMaterial({ color, emissive: glow ? color : 0, emissiveIntensity: glow });
  m.userData.c = new THREE.Color(color).lerp(new THREE.Color(0xffffff), glow * 0.35); return m;
}
const painted = new THREE.MeshLambertMaterial({ vertexColors: true });
let balls, caps = {}, fine = true;
/** Tablets get slightly simpler shapes. Call before building anything. */
export function setDetail(high) { fine = high; caps = {}; const S = (a, b) => new THREE.SphereGeometry(1, a, b); balls = high ? [S(8, 6), S(12, 9), S(20, 14), S(28, 18)] : [S(5, 4), S(8, 6), S(12, 8), S(16, 11)]; for (const b of balls) b.userData.shared = true; }
const leafFine = new THREE.SphereGeometry(1, 15, 10), leafLow = new THREE.SphereGeometry(1, 11, 7); leafFine.userData.shared = leafLow.userData.shared = true;
setDetail(true);
/** Big soft shapes that are never seen up close: leaves and clouds. */
export function leaf(p, c, r, x, y, z, sx = 1, sy = 1, sz = 1) { const o = add(p, fine ? leafFine : leafLow, c, x, y, z); o.scale.set(r * sx, r * sy, r * sz); return o; }
export function add(p, geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, typeof m === 'number' ? mat(m) : m);
  o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true;
  p.add(o); return o;
}
export function ball(p, c, r, x, y, z, sx = 1, sy = 1, sz = 1) {
  const o = add(p, balls[r < 0.07 ? 0 : r < 0.21 ? 1 : r < 0.33 ? 2 : 3], c, x, y, z); o.scale.set(r * sx, r * sy, r * sz); return o;
}
export function pill(p, c, r, len, x, y, z) {
  const k = r + '_' + len;
  if (!caps[k]) { caps[k] = new THREE.CapsuleGeometry(r, len, r < 0.05 ? 2 : fine ? 4 : 3, r < 0.05 ? 5 : fine ? 10 : 8); caps[k].userData.shared = true; }
  return add(p, caps[k], c, x, y, z);
}
/**
 * Merge all the little shapes into one mesh per moving part, so a character made of a hundred
 * shapes costs the tablet about ten draws instead of a hundred.
 */
export function bake(root, bones = []) {
  const u = root.userData, set = new Set([root, ...bones, u.body, u.head, u.tail, ...(u.legs || []), ...(u.arms || []), ...(u.head?.userData.eyes || [])].filter(Boolean));
  root.updateMatrixWorld(true); const by = new Map(), gone = [];
  root.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !(o.material.userData.c || o.material === painted)) return; let b = o; while (!set.has(b)) b = b.parent; if (o === b) return; by.has(b) ? by.get(b).push(o) : by.set(b, [o]); gone.push(o); });
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(), m4 = new THREE.Matrix4(), inv = new THREE.Matrix4();
  for (const [bone, list] of by) {
    let nv = 0, ni = 0; for (const o of list) { nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; }
    const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), C = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, k = 0; inv.copy(bone.matrixWorld).invert();
    for (const o of list) {
      const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, vc = g.attributes.color, c = o.material.userData.c; m4.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m4);
      for (let i = 0; i < p.count; i++) { const t = (a + i) * 3; v.fromBufferAttribute(p, i).applyMatrix4(m4); P[t] = v.x; P[t + 1] = v.y; P[t + 2] = v.z; v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); Q[t] = v.x; Q[t + 1] = v.y; Q[t + 2] = v.z; C[t] = c ? c.r : vc.getX(i); C[t + 1] = c ? c.g : vc.getY(i); C[t + 2] = c ? c.b : vc.getZ(i); }
      if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = a + g.index.getX(i); else for (let i = 0; i < p.count; i++) I[k++] = a + i; a += p.count;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.Mesh(g, painted); m.castShadow = m.receiveShadow = true; bone.add(m); m.userData.baked = true;
  }
  for (const o of gone) { if (!o.geometry.userData.shared) o.geometry.dispose(); o.removeFromParent(); }
  return root;
}
export function free(root) { root.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); root.removeFromParent(); }
/** Round-cornered block */
export function block(p, c, w, h, d, x, y, z, r = 0.08) {
  if (Math.min(w, h) < 0.15 || (w < 0.3 && h < 0.3) || (!fine && Math.max(w, h) < 0.75 && Math.min(w, h) < 0.32)) return add(p, new THREE.BoxGeometry(w, h, d), c, x, y, z);
  r = Math.min(r, w / 2.01, h / 2.01);
  const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r;
  s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI);
  s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2);
  const e = Math.min(r, d / 2.1) * 0.6;
  const g = new THREE.ExtrudeGeometry(s, { depth: d - e * 2, bevelEnabled: true, bevelSize: e * 0.5, bevelThickness: e, bevelSegments: 1, curveSegments: w > 0.6 && h > 0.3 ? 3 : 1 });
  g.translate(0, 0, -(d - e * 2) / 2);
  return add(p, g, c, x, y, z);
}
const INK = 0x35233f, WHITE = 0xffffff, WOOD = 0x9a6a48;

/** Eyes, brows, cheeks and mouth on a round head of radius r centred at the group's origin. */
function face(h, r, o = {}) {
  const at = (yaw, up, k = 1) => [Math.sin(yaw) * Math.cos(up) * r * k, Math.sin(up) * r * k, Math.cos(yaw) * Math.cos(up) * r * k];
  const e = r * (o.eye ?? 0.2), sp = o.spread ?? 0.42, up = o.up ?? -0.02;
  h.userData.eyes = [];
  for (const s of [-1, 1]) {
    if (o.patch) { const q = ball(h, o.patch, r * 0.36, ...at(s * sp, up - 0.03, 0.8), 0.9, 1.12, 0.7); q.rotation.z = s * 0.5; }
    const eye = new THREE.Group(); eye.position.set(...at(s * sp, up, o.out ?? 0.93)); eye.rotation.set(-up, s * sp, 0); h.add(eye);
    const flat = (c, q, x, y, z, k = 1) => { const b = ball(eye, c, q, x, y, z, 1, 1.18 * k, 0.4); b.castShadow = false; return b; };
    if (o.white !== false) flat(WHITE, e, 0, 0, 0);
    flat(o.iris ?? 0x6b3f22, e * 0.78, -s * e * 0.08, -e * 0.03, e * 0.2);
    flat(INK, e * 0.5, -s * e * 0.08, -e * 0.03, e * 0.38);
    flat(mat(WHITE, 0.6), e * 0.24, e * 0.24 - s * e * 0.08, e * 0.34, e * 0.55);
    flat(mat(WHITE, 0.6), e * 0.12, -e * 0.26 - s * e * 0.08, -e * 0.32, e * 0.55);
    const lid = add(eye, new THREE.TorusGeometry(e * 1.03, e * 0.11, 4, 9, Math.PI * 0.86), INK, 0, e * 0.02, e * 0.16);
    lid.rotation.z = Math.PI * 0.07; lid.scale.y = 1.17; lid.castShadow = false;
    if (o.lash) { const l = pill(eye, INK, e * 0.075, e * 0.3, s * e * 1.03, e * 0.62, e * 0.12); l.rotation.z = -s * 0.95; l.castShadow = false; }
    h.userData.eyes.push(eye);
    if (o.brow) { const b = pill(h, o.brow, r * 0.032, r * 0.17, ...at(s * sp * 1.02, up + 0.36, 0.985)); b.rotation.set(0, s * sp, Math.PI / 2 - s * 0.16); b.castShadow = false; }
    const c = ball(h, o.blush ?? 0xf6a08c, r * 0.13, ...at(s * (sp + 0.3), up - 0.33, 0.94), 1.2, 0.7, 0.3); c.rotation.y = s * (sp + 0.3); c.castShadow = false;
  }
  if (o.mouth !== false) {
    const m = add(h, new THREE.TorusGeometry(r * 0.12, r * 0.026, 5, 10, Math.PI), 0x9c3b3b, ...at(0, up - 0.33, 0.985));
    m.rotation.z = Math.PI; m.rotation.x = 0.3; m.castShadow = false;
    ball(h, o.noseC, r * 0.07, ...at(0, up - 0.14, 1), 1.1, 0.8, 0.8).castShadow = false;
  }
}

const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
/** People have two legs and clothes. */
export function person(p) {
  const g = new THREE.Group(), u = g.userData, sleeve = p.sleeve ?? p.top;
  const leg = s => {
    const v = new THREE.Group(); v.position.set(s * 0.12, 0.42, 0); g.add(v);
    pill(v, p.legs, 0.083, 0.2, 0, -0.15, 0);
    if (!p.fox) add(v, new THREE.CylinderGeometry(0.093, 0.093, 0.06, 16), p.sock ?? WHITE, 0, -0.25, 0);
    ball(v, p.shoes, 0.115, 0, -0.33, 0.045, 1, 0.72, 1.4);
    ball(v, p.fox ? shade(p.shoes, 0.8) : 0xfffaf2, 0.118, 0, -0.375, 0.045, 1.02, 0.3, 1.42);
    if (!p.fox) for (const z of [0.09, 0.14]) pill(v, WHITE, 0.012, 0.07, 0, -0.262 - (z - 0.09) * 0.5, z).rotation.z = Math.PI / 2;
    return v;
  };
  u.legs = [leg(-1), leg(1)];
  if (p.dress) {
    add(g, new THREE.CylinderGeometry(0.13, 0.33, 0.44, 24), p.dress, 0, 0.55, 0);
    const hem = add(g, new THREE.TorusGeometry(0.325, 0.03, 5, 18), p.trim, 0, 0.34, 0); hem.rotation.x = Math.PI / 2;
    ball(g, p.dress, 0.195, 0, 0.73, 0, 1, 0.75, 0.88);
    const belt = add(g, new THREE.TorusGeometry(0.17, 0.026, 5, 16), p.trim, 0, 0.665, 0); belt.rotation.x = Math.PI / 2;
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + 0.4; ball(g, p.trim, 0.027, Math.sin(a) * 0.275, 0.45 + (i % 2) * 0.06, Math.cos(a) * 0.27, 1, 1, 0.6); }
  } else {
    pill(g, p.top, 0.19, 0.2, 0, 0.62, 0);
    if (p.stripe) for (const y of [0.6, 0.7]) { const t = add(g, new THREE.TorusGeometry(0.188, 0.018, 6, 24), p.stripe, 0, y, 0); t.rotation.x = Math.PI / 2; }
    ball(g, p.shorts ?? p.legs, 0.21, 0, 0.45, 0, 1, 0.68, 1);
    if (p.shorts) for (const v of u.legs) add(v, new THREE.CylinderGeometry(0.115, 0.125, 0.15, 16), p.shorts, 0, -0.06, 0);
    if (p.bib) {
      block(g, p.legs, 0.25, 0.24, 0.06, 0, 0.62, 0.18, 0.05);
      block(g, shade(p.legs, 0.85), 0.13, 0.09, 0.03, 0, 0.6, 0.215, 0.03);
      for (const s of [-1, 1]) { const t = pill(g, p.legs, 0.025, 0.15, s * 0.115, 0.78, 0.125); t.rotation.x = -0.45; ball(g, 0xffd34d, 0.024, s * 0.1, 0.71, 0.215); }
    }
  }
  if (!p.fox) { // a neat little collar
    ball(g, p.skin, 0.09, 0, 0.84, 0);
    for (const s of [-1, 1]) { const c = ball(g, p.collar ?? WHITE, 0.075, s * 0.065, 0.815, 0.1, 1.1, 0.4, 0.7); c.rotation.z = -s * 0.45; }
  }
  if (p.apron) { const a = block(g, p.apron, 0.27, 0.32, 0.05, 0, 0.52, 0.255, 0.08); a.rotation.x = -0.32; block(g, 0x57b85e, 0.13, 0.09, 0.03, 0, 0.5, 0.3, 0.03).rotation.x = -0.32; }
  if (p.belt) {
    const b = add(g, new THREE.TorusGeometry(0.205, 0.035, 5, 17), p.belt, 0, 0.5, 0); b.rotation.x = Math.PI / 2;
    block(g, shade(p.belt, 0.8), 0.12, 0.14, 0.07, 0.17, 0.44, 0.13, 0.03); pill(g, 0x9fb4c0, 0.018, 0.12, 0.17, 0.54, 0.14);
  }
  const arm = s => {
    const v = new THREE.Group(); v.position.set(s * 0.2, 0.77, 0); v.rotation.z = s * 0.35; g.add(v);
    const skinArm = p.fox ? p.skin : p.skin;
    pill(v, skinArm, 0.055, 0.18, 0, -0.14, 0);
    ball(v, sleeve, 0.088, 0, -0.035, 0, 1, 1.15, 1);
    if (p.longSleeve) pill(v, sleeve, 0.068, 0.12, 0, -0.12, 0);
    ball(v, p.fox ? 0x5a3524 : p.skin, 0.072, 0, -0.28, 0);
    ball(v, p.fox ? 0x5a3524 : p.skin, 0.03, -s * 0.05, -0.255, 0.045);
    return v;
  };
  u.arms = [arm(-1), arm(1)];
  const h = u.head = new THREE.Group(); h.position.y = 1.16; g.add(h);
  const R = 0.36;
  ball(h, p.skin, R, 0, 0, 0, 1.04, 0.96, 0.98);
  if (p.otter) {
    const cream = 0xf7e3c4;
    for (const s of [-1, 1]) { ball(h, cream, 0.15, s * 0.1, -0.12, 0.24, 1.15, 0.85, 0.85); ball(h, p.skin, 0.085, s * 0.3, 0.2, -0.02); ball(h, cream, 0.045, s * 0.31, 0.205, 0.05); for (const k of [-1, 0, 1]) { const w = pill(h, 0x5a3524, 0.007, 0.17, s * 0.29, -0.12 + k * 0.035, 0.29); w.rotation.set(0, s * 0.5, Math.PI / 2 + s * k * 0.16); w.castShadow = false; } }
    ball(h, cream, 0.12, 0, -0.2, 0.22, 1.2, 0.7, 0.9);
    face(h, R, { mouth: false, up: 0.08, spread: 0.46, iris: 0x3b86d1, brow: 0x5a3524 });
    ball(h, INK, 0.06, 0, -0.055, 0.365, 1.35, 0.85, 0.8); ball(h, mat(WHITE, 0.5), 0.015, 0.018, -0.03, 0.41);
    for (const s of [-1, 1]) { const q = add(h, new THREE.TorusGeometry(0.038, 0.01, 5, 9, Math.PI), INK, s * 0.036, -0.13, 0.372); q.rotation.z = Math.PI; }
    // swimming goggles pushed up on the forehead
    const strap = add(h, new THREE.TorusGeometry(R * 0.93, 0.028, 5, 24), 0xe2604a, 0, 0.17, -0.02); strap.rotation.x = Math.PI / 2 - 0.12;
    for (const s of [-1, 1]) { const o = new THREE.Group(); o.position.set(s * 0.115, 0.235, 0.29); o.rotation.set(-0.55, s * 0.32, 0); h.add(o); add(o, new THREE.TorusGeometry(0.075, 0.026, 6, 16), 0xe2604a); ball(o, 0xaee8f5, 0.075, 0, 0, 0, 1, 1, 0.35); }
    ball(g, cream, 0.1, 0, 0.83, 0.05, 1.2, 0.7, 1); const t = u.tail = new THREE.Group(); t.position.set(0, 0.42, -0.14); g.add(t);
    const a = pill(t, p.skin, 0.105, 0.22, 0, -0.03, -0.2); a.rotation.x = -1.25; const b = pill(t, p.skin, 0.07, 0.2, 0, -0.1, -0.46); b.rotation.x = -1.35; ball(t, shade(p.skin, 0.8), 0.07, 0, -0.13, -0.6, 1, 0.9, 1.3);
  } else if (p.fox) {
    if (p.queen) { const c = hat('crown'); c.position.set(0, 0.35, 0.05); c.rotation.x = 0.08; c.scale.setScalar(1.05); h.add(c); }
    for (const s of [-1, 1]) { ball(h, 0xfff3e2, 0.17, s * 0.16, -0.12, 0.185, 1.05, 0.85, 0.85); for (let i = 0; i < 2; i++) { const t = add(h, new THREE.ConeGeometry(0.05, 0.13, 8), 0xfff3e2, s * (0.33 + i * 0.015), -0.1 - i * 0.08, 0.1); t.rotation.z = -s * (1.9 + i * 0.25); } }
    ball(h, 0xfff3e2, 0.135, 0, -0.1, 0.3, 1.1, 0.8, 0.95);
    for (const s of [-1, 1]) {
      const e = add(h, new THREE.ConeGeometry(0.15, 0.34, 18), p.skin, s * 0.22, 0.37, -0.02); e.rotation.z = -s * 0.28;
      const tip = add(h, new THREE.ConeGeometry(0.062, 0.14, 14), 0x5a3524, s * 0.25, 0.472, -0.02); tip.rotation.z = -s * 0.28;
      const i = add(h, new THREE.ConeGeometry(0.085, 0.2, 14), 0xffe2c4, s * 0.215, 0.345, 0.078); i.rotation.z = -s * 0.28;
    }
    face(h, R, { mouth: false, up: 0.08, spread: 0.48, iris: 0x4f9a4a, brow: 0x8a4a1c, lash: p.lash });
    ball(h, INK, 0.05, 0, -0.045, 0.422, 1.25, 0.85, 0.8); ball(h, mat(WHITE, 0.5), 0.013, 0.015, -0.025, 0.455);
    const sm = add(h, new THREE.TorusGeometry(0.045, 0.011, 5, 9, Math.PI), INK, 0, -0.115, 0.42); sm.rotation.z = Math.PI;
    const t = u.tail = new THREE.Group(); t.position.set(0, 0.45, -0.18); g.add(t);
    const a = pill(t, p.skin, 0.14, 0.3, 0, 0.13, -0.24); a.rotation.x = -0.95;
    ball(t, 0xfff3e2, 0.135, 0, 0.3, -0.43, 0.95, 1.2, 0.95);
    const sc = add(g, new THREE.TorusGeometry(0.17, 0.065, 5, 14), p.scarf, 0, 0.86, 0); sc.rotation.x = Math.PI / 2;
    pill(g, p.scarf, 0.055, 0.12, 0.1, 0.73, 0.19);
    // keeper's satchel with a paw print
    const strap = add(g, new THREE.TorusGeometry(0.235, 0.022, 6, 28), 0x8a5a3e, 0, 0.62, 0); strap.rotation.set(0.15, 0, 0.75); strap.scale.set(1.15, 1, 1); strap.rotation.order = 'ZXY';
    block(g, 0xa86b42, 0.2, 0.17, 0.09, 0.27, 0.47, 0.17, 0.05).rotation.y = 0.9; ball(g, 0xffe3a3, 0.032, 0.31, 0.46, 0.21);
    for (let i = 0; i < 3; i++) ball(g, 0xffd34d, 0.02, 0, 0.72 - i * 0.085, 0.192);
  } else {
    for (const s of [-1, 1]) ball(h, p.skin, 0.075, s * 0.365, -0.03, 0.01, 0.6, 1, 0.8);
    face(h, R, { iris: p.eyes ?? 0x6b3f22, brow: shade(p.hair, 0.8), lash: p.lash, noseC: shade(p.skin, 0.88), blush: p.skin > 0xd00000 ? 0xf6a08c : 0xc8604a });
    hairdo(h, R, p);
    if (p.hat === 'straw') {
      add(h, new THREE.CylinderGeometry(0.56, 0.58, 0.045, 30), 0xf3d489, 0, 0.25, -0.05).rotation.x = -0.2;
      ball(h, 0xf3d489, 0.34, 0, 0.28, -0.08, 1, 0.75, 1);
      const b = add(h, new THREE.TorusGeometry(0.345, 0.03, 5, 18), p.ribbon, 0, 0.29, -0.08); b.rotation.x = Math.PI / 2 - 0.2;
      for (const [x, c] of [[-0.05, 0xffffff], [0.05, 0xffc531], [0, 0x4c9fe8]]) ball(h, c, 0.05, x + 0.17, 0.33 + (x ? 0 : 0.05), 0.235);
    }
    if (p.hat === 'builder') {
      add(h, new THREE.SphereGeometry(0.42, 18, 9, 0, Math.PI * 2, 0, 1.5), 0xffc531, 0, 0.1, -0.03).rotation.x = -0.12;
      ball(h, 0xffc531, 0.22, 0, 0.13, 0.34, 1.35, 0.16, 0.8);
      for (const x of [-0.11, 0, 0.11]) { const t = add(h, new THREE.TorusGeometry(0.42, 0.022, 6, 24, 1.9), 0xffdd78, x, 0.1, -0.03); t.rotation.set(0, Math.PI / 2, 0); t.rotation.z = 0; t.rotation.order = 'YXZ'; t.rotation.z = 0.62; t.scale.setScalar(1 - Math.abs(x) * 0.35); }
    }
  }
  return bake(g);
}
export const STYLES = ['buns', 'braids', 'long', 'curls', 'ponytail', 'bob', 'short'];
function hairdo(h, R, p) {
  const c = p.hair, hi = shade(c, 1.16), low = shade(c, 0.86), rb = p.ribbon ?? 0xffc531;
  const cap = add(h, new THREE.SphereGeometry(R * 1.09, 20, 11, 0, Math.PI * 2, 0, 1.62), c, 0, 0.015, -0.03); cap.rotation.x = -0.52;
  if (p.style !== 'curls') { // swept fringe with lighter strands
    for (const [x, y, z, rz, k] of [[-0.2, 0.22, 0.2, 0.75, 1], [-0.06, 0.285, 0.235, 0.35, 1.05], [0.1, 0.275, 0.23, -0.35, 1.05], [0.23, 0.2, 0.18, -0.85, 0.95]]) ball(h, c, 0.13 * k, x, y, z, 1.25, 0.6, 0.55).rotation.z = rz;
    for (const [x, y, rz] of [[-0.1, 0.315, 0.4], [0.06, 0.33, -0.1], [0.17, 0.29, -0.55]]) { const t = pill(h, hi, 0.014, 0.13, x, y, 0.262); t.rotation.set(-0.7, 0, rz + Math.PI / 2 * 0.9); t.castShadow = false; }
  }
  const tie = (x, y, z, r = 0.075) => ball(h, rb, r, x, y, z, 1.15, 0.7, 1.15);
  for (const s of [-1, 1]) {
    if (p.style === 'buns') { ball(h, c, 0.16, s * 0.28, 0.33, -0.05); const q = add(h, new THREE.TorusGeometry(0.1, 0.022, 5, 13), low, s * 0.3, 0.345, 0.03); q.rotation.set(0.5, s * 0.5, 0); const r = add(h, new THREE.TorusGeometry(0.11, 0.032, 5, 13), rb, s * 0.215, 0.255, -0.04); r.rotation.set(Math.PI / 2, s * 0.75, 0); }
    if (p.style === 'braids') { for (let i = 0; i < 4; i++) ball(h, i % 2 ? hi : c, 0.1 - i * 0.012, s * (0.34 + i * 0.012), -0.12 - i * 0.115, 0.03, 1.05, 0.9, 1); tie(s * 0.375, -0.53, 0.03, 0.055); ball(h, c, 0.05, s * 0.375, -0.59, 0.03, 0.9, 1.2, 0.9); }
    if (p.style === 'long') { for (let i = 0; i < 4; i++) ball(h, i % 2 ? low : c, 0.135, s * (0.31 - i * 0.012), -0.04 - i * 0.12, -0.08 - i * 0.01, 0.75, 1.1, 1.15); }
    if (p.style === 'bob') { ball(h, c, 0.18, s * 0.31, -0.08, -0.03, 0.62, 1.35, 1.25); ball(h, c, 0.1, s * 0.32, -0.25, 0.06, 0.8, 0.7, 1); }
  }
  if (p.style === 'long') { for (let i = 0; i < 4; i++) ball(h, i % 2 ? low : c, 0.29 - i * 0.012, 0, -0.03 - i * 0.13, -0.19 - i * 0.008, 1, 0.8, 0.55); const b = add(h, new THREE.TorusGeometry(R * 1.1, 0.028, 5, 20, Math.PI), rb, 0, 0.03, 0.03); b.rotation.x = -0.32; }
  if (p.style === 'bob') { ball(h, c, 0.33, 0, -0.1, -0.13, 1, 0.8, 0.75); block(h, rb, 0.13, 0.05, 0.04, 0.24, 0.19, 0.27, 0.02).rotation.set(0, 0.6, -0.5); }
  if (p.style === 'ponytail') { ball(h, rb, 0.085, 0, 0.27, -0.33); for (let i = 0; i < 5; i++) ball(h, i % 2 ? low : c, 0.145 - i * 0.015, 0, 0.26 - i * 0.12, -0.43 - Math.sin(i * 0.8) * 0.06, 1, 1.05, 0.9); }
  if (p.style === 'curls') for (let i = 0; i < 46; i++) { // fluffy curls all over
    const y = 1 - (i / 45) * 1.35, a = i * 2.4, q = Math.sqrt(Math.max(0, 1 - y * y)), z = Math.cos(a) * q;
    if (y < 0.52 && z > 0.12) continue;
    ball(h, [c, hi, low][i % 3], 0.105, Math.sin(a) * q * 0.38, y * 0.36 + 0.04, z * 0.36 - 0.04);
  }
  if (p.style === 'short') for (const [x, y, z, rz] of [[-0.12, 0.36, 0.05, 0.5], [0.02, 0.4, 0.02, 0], [0.15, 0.36, 0.03, -0.5], [0.05, 0.36, -0.12, -0.2], [-0.1, 0.34, -0.14, 0.3]]) { ball(h, [c, hi][Math.abs(x * 100 | 0) % 2], 0.1, x, y, z, 0.75, 1.15, 0.85).rotation.z = rz; }
}
export const SKINS = [0xf9d9bd, 0xf2c09a, 0xdca275, 0xb87a50, 0x8d5638, 0x5f3827];
export const HAIRS = [0x2b1d1c, 0x6b3d2a, 0xb5622c, 0xe9b84e, 0x4c78d8, 0x8a5fd6, 0x35a58a];
export const EYES = [0x6b3f22, 0x3b86d1, 0x4f9a4a, 0xc08a2e, 0x8a5fd6];
export const OUTFITS = [
  { dress: 0x2fa79b, trim: 0xffd34d, sleeve: 0xfffaf2, shoes: 0xe2604a },
  { top: 0xffc531, legs: 0x4c78c9, bib: 1, shoes: 0xe2604a },
  { top: 0xfffaf2, stripe: 0xe2604a, shorts: 0x3d4f8f, shoes: 0x3fb58a },
  { dress: 0x7d62d9, trim: 0xb9f0d8, sleeve: 0x7d62d9, shoes: 0xffc531 },
  { top: 0x57b85e, stripe: 0xffe9a0, legs: 0x3f5fa8, shoes: 0xff9a3d },
  { dress: 0xf28a3c, trim: 0xfffaf2, sleeve: 0xffe3a3, shoes: 0x4c78c9 },
];
/** Turn the choices from the character maker into a person. */
export function heroLook(c) {
  const o = OUTFITS[c.outfit], skin = SKINS[c.skin];
  return { legs: skin, ...o, skin, top: o.top ?? o.dress, hair: HAIRS[c.hair], style: STYLES[c.style], eyes: EYES[c.eyes], lash: c.style !== 6, ribbon: o.trim ?? o.shoes };
}
export const CAST = {
  foxley: { fox: true, queen: 1, lash: 1, skin: 0xf28a3c, dress: 0x7a55c7, trim: 0xffd34d, top: 0x7a55c7, sleeve: 0x9b7be8, legs: 0x5a3524, shoes: 0x5a3524, scarf: 0xffd34d },
  otto: { fox: true, otter: 1, skin: 0x9c6b48, top: 0x35a7c0, stripe: 0xfffaf2, shorts: 0xff9a3d, legs: 0x9c6b48, shoes: 0x7a5138 },
  luna: { skin: 0x9c6242, hair: 0x2c1b20, style: 'braids', hat: 'straw', lash: 1, eyes: 0x6b3f22, ribbon: 0xe2604a, dress: 0x4c9fe8, trim: 0xfffaf2, sleeve: 0xffe3a3, top: 0x4c9fe8, apron: 0xfffaf2, legs: 0x9c6242, shoes: 0x3f9d7c },
  milo: { skin: 0xf3cba8, hair: 0xc4622d, style: 'short', hat: 'builder', eyes: 0x4f9a4a, top: 0xe2604a, stripe: 0xffe3a3, bib: 1, belt: 0x8a5a3e, legs: 0x4c78c9, shoes: 0x7c4a2d },
};

/** Pets walk on four paws (or waddle), never wear clothes, and have a collar once they have a home. */
export const PETS = {
  cat:     { word: 'kitten',    iris: 0x5fae3c, paw: 0xfff1dc, c: 0xffb765, belly: 0xfff1dc, ear: 'point', tail: 'long', food: 'berry', names: ['Mochi', 'Peaches', 'Biscuit'] },
  dog:     { word: 'puppy',     paw: 0xfff1dc, c: 0xc98a55, belly: 0xfff1dc, ear: 'flop', tail: 'short', food: 'carrot', names: ['Cookie', 'Buddy', 'Waffles'] },
  bunny:   { word: 'bunny',     iris: 0x3b86d1, c: 0xcfb9a6, belly: 0xffffff, ear: 'long', tail: 'puff', food: 'carrot', names: ['Clover', 'Cotton', 'Daisy'] },
  penguin: { word: 'penguin',   c: 0x45598c, belly: 0xffffff, ear: 'none', tail: 'none', food: 'fish', names: ['Bubbles', 'Pip', 'Snowy'] },
  panda:   { word: 'panda cub', c: 0xffffff, belly: 0xffffff, limb: 0x3a3142, patch: 0x3a3142, ear: 'round', earC: 0x3a3142, tail: 'puff', food: 'berry', names: ['Bao', 'Dumpling', 'Teddy'] },
  fox:     { word: 'baby fox',  iris: 0xc08a2e, c: 0xf28a3c, belly: 0xfff3e2, limb: 0x6b3d2a, ear: 'point', tail: 'bushy', food: 'fish', names: ['Maple', 'Ginger', 'Sunny'] },
};
/** Stripes, spots, whiskers and fluff that make each pet its own animal. */
function markings(type, d, h, body) {
  if (type === 'cat' || type === 'bunny' || type === 'fox') for (const s of [-1, 1]) for (const a of [-0.14, 0.06, 0.26]) {
    const w = pill(h, type === 'cat' ? 0x8a5a3e : 0x6b4a3a, 0.0045, 0.17, s * 0.215, -0.09 - a * 0.13, 0.27); w.rotation.set(0, -s * 0.5, Math.PI / 2 - s * a); w.castShadow = false;
  }
  if (type === 'cat') {
    for (const [x, k] of [[-0.075, 0.09], [0, 0.13], [0.075, 0.09]]) { const t = pill(h, (d.mark ?? 0xd97a2e), 0.018, k, x, 0.262, 0.13); t.rotation.x = -0.95; t.castShadow = false; }
    for (const z of [-0.02, -0.16, -0.3]) { const t = add(body, new THREE.TorusGeometry(0.238, 0.022, 6, 20, 2.2), (d.mark ?? 0xd97a2e), 0, 0.35, z); t.rotation.z = 0.47; t.scale.set(1.01, 1 - Math.abs(z + 0.12) * 0.55, 1); }
  }
  if (type === 'dog') {
    ball(h, (d.mark ?? 0x8a5835), 0.12, 0.145, 0.085, 0.175, 1, 1.15, 0.65); ball(body, (d.mark ?? 0x8a5835), 0.13, -0.13, 0.46, -0.16, 1, 0.6, 1.1); ball(body, (d.mark ?? 0x8a5835), 0.1, 0.17, 0.4, -0.32, 0.6, 0.9, 1);
    ball(h, 0xe2604a, 0.036, 0, -0.15, 0.325, 0.95, 1.1, 0.5);
  }
  if (type === 'bunny') { for (const x of [-0.015, 0.015]) block(h, 0xffffff, 0.027, 0.045, 0.02, x, -0.135, 0.328, 0.008); ball(h, d.belly, 0.07, 0, 0.21, 0.19, 0.8, 1.2, 0.6); }
  if (type === 'fox') { for (const s of [-1, 1]) ball(h, d.belly, 0.13, s * 0.17, -0.09, 0.16, 1, 0.8, 0.85); for (const s of [-1, 1]) { const t = add(h, new THREE.ConeGeometry(0.05, 0.1, 12), 0x6b3d2a, s * 0.237, 0.36, 0); t.rotation.z = -s * 0.32; } }
  if (type !== 'panda' && type !== 'bunny') for (const x of [-0.05, 0, 0.05]) { const t = add(h, new THREE.ConeGeometry(0.03, 0.1, 8), d.c, x, 0.31, 0.02); t.rotation.z = -x * 7; }
  for (let i = 0; i < 3; i++) { const t = add(body, new THREE.ConeGeometry(0.045, 0.12, 8), d.belly, (i - 1) * 0.07, 0.36, 0.17); t.rotation.x = 2.6; }
}
/** Other colors the visiting pets come in. The last of each kind is a magical one. */
export const LOOKS = {
  cat: [{ c: 0x9aa5b8, mark: 0x6f7a91 }, { c: 0x57505f, belly: 0xe9e2ea, paw: 0xffffff, mark: 0x3b3543 }, { c: 0x9b7be8, belly: 0xffe9a0, paw: 0xffe9a0, mark: 0xffd34d }],
  dog: [{ c: 0xf0d9a8, mark: 0xc9974f }, { c: 0x5d5763, belly: 0xffffff, paw: 0xffffff, mark: 0x3b3543 }, { c: 0x6cc7c0, belly: 0xf4fff6, paw: 0xf4fff6, mark: 0x3a9a94 }],
  bunny: [{ c: 0xffffff, belly: 0xffffff }, { c: 0x8f98a8, belly: 0xf0f2f6 }, { c: 0x8fd98a, belly: 0xfbffe0 }],
  penguin: [{ c: 0x3c3947 }, { c: 0x4c9fc4 }, { c: 0x8a6be0, belly: 0xfff3c4 }],
  panda: [{ limb: 0x8a5a3e, patch: 0x8a5a3e, earC: 0x8a5a3e, c: 0xfff3e0 }, { limb: 0x6f7a91, patch: 0x6f7a91, earC: 0x6f7a91 }, { limb: 0x3f8fd0, patch: 0x3f8fd0, earC: 0x3f8fd0, c: 0xeaf7ff }],
  fox: [{ c: 0xf2f5f8, limb: 0x9aa5b8 }, { c: 0xb98a5a, limb: 0x5a3f2c }, { c: 0x4c78d8, belly: 0xe4f1ff, limb: 0x33509a }],
};
export function pet(type, look = 0) {
  const d = { ...PETS[type], ...(look ? LOOKS[type][look - 1] : {}) }, g = new THREE.Group(), u = g.userData;
  const body = u.body = new THREE.Group(); g.add(body);
  const limb = d.limb ?? d.c;
  u.legs = [];
  const h = u.head = new THREE.Group();
  const R = 0.3;
  if (type === 'penguin') {
    ball(body, d.c, 0.29, 0, 0.36, 0, 1, 1.18, 0.95);
    ball(body, d.belly, 0.24, 0, 0.32, 0.1, 0.9, 1.1, 0.8);
    for (const s of [-1, 1]) {
      const v = new THREE.Group(); v.position.set(s * 0.13, 0.08, 0.04); body.add(v); u.legs.push(v);
      ball(v, 0xffa63d, 0.1, 0, -0.02, 0.06, 1, 0.45, 1.4);
      const f = ball(body, d.c, 0.2, s * 0.29, 0.38, 0, 0.32, 1, 0.6); f.rotation.z = s * 0.35;
    }
    h.position.set(0, 0.72, 0.03);
    ball(h, d.c, R, 0, 0, 0);
    for (const s of [-1, 1]) ball(h, d.belly, 0.17, s * 0.1, -0.02, 0.165, 1, 1.1, 0.75);
    ball(h, d.belly, 0.17, 0, -0.1, 0.16, 1.2, 0.8, 0.8);
    face(h, R, { mouth: false, spread: 0.38, up: 0.03, out: 1.07, eye: 0.23, iris: 0x3b6fb8, white: false });
    ball(h, 0xffa63d, 0.062, 0, -0.085, 0.32, 1.25, 0.6, 1.1); ball(h, 0xe88a22, 0.048, 0, -0.112, 0.31, 1.1, 0.45, 1);
    for (const [x, a] of [[-0.04, 0.5], [0.03, -0.3]]) { const t = pill(h, d.c, 0.022, 0.08, x, 0.32, -0.02); t.rotation.z = a; }
  } else {
    ball(body, d.c, 0.26, 0, 0.34, -0.12, 0.95, 0.9, 1.2);
    ball(body, d.belly, 0.2, 0, 0.29, 0.02, 0.9, 0.85, 0.95);
    for (const [x, z] of [[-0.14, 0.08], [0.14, 0.08], [-0.14, -0.3], [0.14, -0.3]]) {
      const v = new THREE.Group(); v.position.set(x, 0.24, z); body.add(v); u.legs.push(v);
      pill(v, limb, 0.075, 0.08, 0, -0.09, 0); ball(v, d.paw ?? limb, 0.09, 0, -0.17, 0.03, 1, 0.7, 1.2); for (const t of [-0.045, 0, 0.045]) ball(v, d.paw ?? limb, 0.034, t, -0.175, 0.125 - Math.abs(t) * 0.3);
    }
    h.position.set(0, 0.64, 0.14);
    ball(h, d.c, R, 0, 0, 0, 1.08, 0.96, 0.97);
    ball(h, d.belly, 0.13, 0, -0.1, 0.21, 1.35, 0.85, 0.85);
    ball(h, d.belly, 0.075, -0.055, -0.095, 0.27, 1.05, 0.85, 0.8); ball(h, d.belly, 0.075, 0.055, -0.095, 0.27, 1.05, 0.85, 0.8);
    face(h, R, { mouth: false, patch: d.patch, spread: 0.5, up: 0.07, eye: 0.25, iris: d.iris ?? 0x6b3f22, white: false });
    markings(type, d, h, body);
    ball(h, type === 'dog' || type === 'panda' || type === 'fox' ? INK : 0xd9705f, 0.036, 0, -0.045, 0.328, 1.3, 0.85, 0.8);
    const sm = add(h, new THREE.TorusGeometry(0.035, 0.009, 5, 8, Math.PI), INK, 0, -0.1, 0.33); sm.rotation.z = Math.PI;
    for (const s of [-1, 1]) {
      const v = new THREE.Group(); h.add(v);
      if (d.ear === 'point') {
        v.position.set(s * 0.19, 0.24, 0); v.rotation.z = -s * 0.32;
        add(v, new THREE.ConeGeometry(0.115, 0.24, 16), d.c, 0, 0.05, 0); add(v, new THREE.ConeGeometry(0.065, 0.15, 12), 0xffe2c4, 0, 0.035, 0.065);
      } else if (d.ear === 'flop') {
        v.position.set(s * 0.27, 0.14, 0); v.rotation.z = s * 0.35; ball(v, (d.mark ?? 0x8a5835), 0.13, 0, -0.1, 0, 0.55, 1.35, 0.9);
      } else if (d.ear === 'long') {
        v.position.set(s * 0.12, 0.24, 0); v.rotation.z = -s * 0.16;
        pill(v, d.c, 0.075, 0.28, 0, 0.2, 0); pill(v, 0xf3dccb, 0.04, 0.22, 0, 0.2, 0.05);
      } else { v.position.set(s * 0.23, 0.23, 0); ball(v, d.earC ?? d.c, 0.11, 0, 0, 0); }
    }
    const t = u.tail = new THREE.Group(); t.position.set(0, 0.42, -0.4); body.add(t);
    if (d.tail === 'long') pill(t, d.c, 0.055, 0.32, 0, 0.2, -0.05).rotation.x = -0.25;
    if (d.tail === 'short') pill(t, d.c, 0.05, 0.14, 0, 0.1, -0.05).rotation.x = -0.5;
    if (d.tail === 'puff') ball(t, d.limb && type !== 'panda' ? d.limb : 0xffffff, 0.1, 0, 0, 0);
    if (d.tail === 'bushy') { pill(t, d.c, 0.11, 0.2, 0, 0.1, -0.15).rotation.x = -0.9; ball(t, 0xfff3e2, 0.105, 0, 0.2, -0.28, 1, 1.2, 1); }
  }
  body.add(h);
  g.scale.setScalar(1.12);
  return bake(g);
}
export function collar(p, type, color) {
  const pen = type === 'penguin';
  const t = add(p.userData.body, new THREE.TorusGeometry(pen ? 0.23 : 0.18, 0.038, 5, 16), color, 0, pen ? 0.5 : 0.43, pen ? 0.02 : 0.09);
  t.rotation.x = Math.PI / 2 + (pen ? 0 : -0.35);
  ball(p.userData.body, mat(0xffd34d, 0.25), 0.05, 0, pen ? 0.47 : 0.37, pen ? 0.27 : 0.27);
}
export const HATS = { bow: 'bow', flowers: 'flowers', crown: 'crown', party: 'party', star: 'star', leaf: 'leaf' };
export function hat(kind) {
  const g = new THREE.Group();
  if (kind === 'bow') { for (const s of [-1, 1]) { const c = add(g, new THREE.ConeGeometry(0.11, 0.2, 16), 0x4c78d8, s * 0.11, 0.04, 0); c.rotation.z = s * Math.PI / 2; } ball(g, 0x7fc4f5, 0.06, 0, 0.04, 0); }
  if (kind === 'flowers') [0xe2604a, 0xffd34d, 0xffffff, 0x9a7bf0, 0x6cc4f5, 0xff9a62, 0xffffff, 0x57b85e].forEach((c, i) => { const a = i / 8 * 6.283; ball(g, c, 0.07, Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2); });
  if (kind === 'crown') { const m = mat(0xffcb2e, 0.18); add(g, new THREE.CylinderGeometry(0.17, 0.15, 0.1, 20), m, 0, 0.03, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; add(g, new THREE.ConeGeometry(0.05, 0.13, 8), m, Math.cos(a) * 0.14, 0.13, Math.sin(a) * 0.14); } ball(g, 0x35a7c0, 0.035, 0, 0.04, 0.165); }
  if (kind === 'party') { add(g, new THREE.ConeGeometry(0.14, 0.34, 20), 0x7a4bd8, 0, 0.14, 0); ball(g, 0xffd34d, 0.06, 0, 0.32, 0); for (let i = 0; i < 6; i++) { const a = i * 2.4, y = 0.03 + i * 0.035, r = 0.125 - i * 0.014; ball(g, 0xb9f0d8, 0.025, Math.cos(a) * r, y, Math.sin(a) * r); } }
  if (kind === 'star') { pill(g, 0xffd34d, 0.015, 0.14, 0, 0.08, 0); const s = add(g, starGeo(0.12), mat(0xffd34d, 0.4), 0, 0.24, -0.02); s.castShadow = false; }
  if (kind === 'leaf') { for (const s of [-1, 1]) { const l = ball(g, 0x57b85e, 0.12, s * 0.09, 0.1, 0, 1, 0.45, 0.6); l.rotation.z = s * 0.5; } pill(g, 0x57b85e, 0.018, 0.08, 0, 0.03, 0); }
  return bake(g);
}
export function wear(p, type, kind) {
  const u = p.userData;
  if (u.hat) free(u.hat);
  u.hat = hat(kind); u.hat.position.set(0, 0.27, 0.02); u.head.add(u.hat);
}
export function starGeo(r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + Math.PI / 2, q = i % 2 ? r * 0.5 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  return new THREE.ExtrudeGeometry(s, { depth: r * 0.25, bevelEnabled: true, bevelSize: r * 0.12, bevelThickness: r * 0.1, bevelSegments: 2 });
}

/** Brick colours for building. */
export const BRICKS = [0xe2604a, 0xff9a3d, 0xffc531, 0x57b85e, 0x35a7c0, 0x4c78d8, 0xfff1dc, 0x8a5fd6, 0x8fd9b0, 0x9a6a48, 0xf58fb0, 0x4a4558];
export const BUILD = ['row', 'row', 'row', 'row', 'roof', 'door', 'fence', 'gate']; // one tap each
const W = 1.6, D = 1.4, BH = 0.25;
/** An empty plot. Call place(step, colour) once for each step in BUILD. Front faces +Z. */
export function petHouse() {
  const g = new THREE.Group(), u = g.userData;
  block(g, 0xd9b27c, W + 0.35, 0.12, D + 0.35, 0, 0.06, 0);
  u.gate = null;
  u.place = (i, c, style = 0) => {
    const q = new THREE.Group(), kind = BUILD[i], out = [];
    g.add(q);
    const bit = (o, y = 1.1) => { o.userData.rest = o.position.clone(); o.userData.fall = y; out.push(o); return o; };
    if (kind === 'row') {
      const y = 0.12 + BH * (i + 0.5), off = i % 2 ? 0.2 : 0;
      const wall = (n, len, fn) => { const w = len / n; for (let k = 0; k < n; k++) fn(-len / 2 + w * (k + 0.5), w); };
      for (const z of [-D / 2, D / 2]) wall(4, W, (x, w) => { if (z > 0 && i < 3 && Math.abs(x) < 0.35) return; bit(block(q, k3(c, x + off), w - 0.025, BH - 0.025, 0.2, x, y, z, 0.05)); });
      for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) wall(3, D - 0.2, (z, w) => { bit(block(q, k3(c, z + off), w - 0.025, BH - 0.025, 0.2, x, y, z, 0.05)).rotation.y = Math.PI / 2; });
    }
    if (kind === 'roof') {
      const lo = shade(c, 0.88);
      if (style === 0) { // pointy
        const gs = new THREE.Shape(); gs.moveTo(-W / 2, 0); gs.lineTo(W / 2, 0); gs.lineTo(0, 0.62); gs.closePath();
        bit(add(q, new THREE.ExtrudeGeometry(gs, { depth: D, bevelEnabled: false }), 0xfff6e6, 0, 1.12, -D / 2));
        for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const t = 0.12 + k * 0.27; const b = bit(block(q, k % 2 ? c : lo, 0.34, 0.12, D + 0.3, s * (1.0 - t * 0.86), 1.02 + t * 0.7, 0, 0.05), 1.4 + k * 0.2); b.rotation.z = -s * 0.68; }
        bit(pill(q, lo, 0.09, D + 0.14, 0, 1.83, 0), 2).rotation.x = Math.PI / 2;
      } else if (style === 1) { // round
        const b = new THREE.Group(); q.add(b); b.position.y = 1.1; bit(b, 1.6); const r = ball(b, c, 1, 0, 0, 0, 0.98, 0.78, 0.86); r.geometry = new THREE.SphereGeometry(1, 22, 9, 0, 7, 0, Math.PI / 2);
        for (let k = 0; k < 11; k++) { const a = k * 2.4, h = 0.25 + (k * 0.37 % 0.6), f = Math.sqrt(1 - h * h); ball(b, 0xfffaf2, 0.1, Math.sin(a) * f * 0.96, h * 0.77, Math.cos(a) * f * 0.84, 1, 0.8, 1); } const t = bit(add(q, new THREE.TorusGeometry(0.93, 0.09, 6, 26), lo, 0, 1.12, 0), 1.6); t.rotation.x = Math.PI / 2; t.scale.set(1.02, 0.9, 1);
        bit(ball(q, 0xffc531, 0.12, 0, 1.95, 0), 1.6);
      } else { // castle
        bit(block(q, lo, W + 0.28, 0.16, D + 0.28, 0, 1.2, 0, 0.05), 1.4); for (const z of [-1, 1]) for (let k = 0; k < 4; k++) bit(block(q, c, 0.26, 0.26, 0.2, -0.75 + k * 0.5, 1.4, z * (D / 2 + 0.04), 0.04), 1.4); for (const x of [-1, 1]) for (const z of [-0.25, 0.25]) bit(block(q, c, 0.2, 0.26, 0.26, x * (W / 2 + 0.04), 1.4, z, 0.04), 1.4);
        for (const x of [-1, 1]) { bit(add(q, new THREE.CylinderGeometry(0.24, 0.24, 0.6, 14), 0xfff6e6, x * 0.72, 1.55, -0.45), 1.7); bit(add(q, new THREE.ConeGeometry(0.33, 0.52, 14), c, x * 0.72, 2.1, -0.45), 1.9); bit(ball(q, 0xffc531, 0.07, x * 0.72, 2.38, -0.45), 1.9); }
      }
      if (style !== 2) { bit(ball(q, 0xfff0b0, 0.15, 0, style ? 1.42 : 1.36, D / 2 + (style ? 0.06 : 0.02), 1, 1, 0.2), 1.5); bit(add(q, new THREE.TorusGeometry(0.16, 0.035, 5, 14), style ? 0xfffaf2 : c, 0, style ? 1.42 : 1.36, D / 2 + (style ? 0.07 : 0.03)), 1.5); }
    }
    if (kind === 'door') {
      const s = new THREE.Shape(); s.moveTo(-0.36, 0); s.lineTo(0.36, 0); s.lineTo(0.36, 0.5); s.absarc(0, 0.44, 0.36, 0.1, Math.PI - 0.1); s.lineTo(-0.36, 0);
      bit(add(q, new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }), 0x5b3d30, 0, 0.12, D / 2 + 0.04)).castShadow = false;
      const a = bit(add(q, new THREE.TorusGeometry(0.37, 0.055, 5, 16, Math.PI), c, 0, 0.56, D / 2 + 0.1)); a.castShadow = false;
      for (const x of [-0.37, 0.37]) bit(pill(q, c, 0.055, 0.34, x, 0.36, D / 2 + 0.1));
      bit(block(q, 0xf3d489, 0.72, 0.04, 0.34, 0, 0.14, D / 2 + 0.26, 0.018));
    }
    const picket = (p, x, z, ry = 0) => { const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = ry; p.add(b); block(b, c, 0.13, 0.44, 0.07, 0, 0.25, 0, 0.05); const t = add(b, new THREE.ConeGeometry(0.085, 0.1, 4), c, 0, 0.51, 0); t.rotation.y = Math.PI / 4; t.scale.z = 0.6; return b; };
    const FX = 1.35, FZ = 1.95;
    if (kind === 'fence') {
      for (const s of [-1, 1]) {
        for (let k = 0; k < 7; k++) bit(picket(q, s * FX, -0.55 + k * 0.4, Math.PI / 2), 0.8);
        for (let k = 0; k < 3; k++) bit(picket(q, s * (0.6 + k * 0.28), FZ), 0.8);
        for (const y of [0.18, 0.36]) { bit(block(q, shade(c, 0.85), 2.55, 0.06, 0.05, s * FX, y, 0.67, 0.02), 0.8).rotation.y = Math.PI / 2; bit(block(q, shade(c, 0.85), 0.85, 0.06, 0.05, s * 0.93, y, FZ, 0.02), 0.8); }
      }
    }
    if (kind === 'gate') {
      for (const s of [-1, 1]) { bit(pill(q, shade(c, 0.85), 0.075, 0.6, s * 0.5, 0.38, FZ), 0.9); bit(ball(q, 0xffc531, 0.095, s * 0.5, 0.79, FZ), 0.9); }
      const v = u.gate = new THREE.Group(); v.position.set(-0.43, 0, FZ); q.add(v); bit(v, 0.9);
      for (let k = 0; k < 4; k++) picket(v, 0.1 + k * 0.215, 0);
      for (const y of [0.18, 0.36]) block(v, shade(c, 0.85), 0.84, 0.06, 0.05, 0.43, y, 0.03, 0.02);
      ball(v, 0xffc531, 0.04, 0.78, 0.3, 0.07);
    }
    return out;
  };
  return g;
}
const k3 = (c, x) => shade(c, [1, 0.93, 1.05][Math.abs(Math.round(x * 7)) % 3]);

export function tree(c, s = 1) {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.13, 0.2, 1.1, 10), 0x9a6a48, 0, 0.5, 0);
  leaf(g, c, 0.78, 0, 1.6, 0); leaf(g, c, 0.55, -0.55, 1.35, 0.15); leaf(g, c, 0.56, 0.55, 1.4, -0.05); leaf(g, c, 0.5, 0.1, 2.15, 0);
  g.scale.setScalar(s); return g;
}
export function apple() { const g = new THREE.Group(); ball(g, 0xe0382e, 0.15, 0, 0, 0, 1, 0.92, 1); pill(g, 0x7a5138, 0.014, 0.08, 0, 0.16, 0); const l = ball(g, 0x57b85e, 0.06, 0.06, 0.18, 0, 1.2, 0.35, 0.7); l.rotation.z = 0.4; return g; }
/** Red apples all over a tree. */
export function apples(t, k = 1) { for (const [x, y, z] of [[0.35, 1.75, 0.66], [-0.3, 1.5, 0.68], [-0.75, 1.55, 0.6], [0.85, 1.5, 0.42], [0.05, 2.2, 0.48], [-0.4, 2.05, 0.55], [0.55, 2.1, 0.4], [0.7, 1.6, -0.55], [-0.6, 1.5, -0.45], [0, 1.9, -0.75], [-0.98, 1.25, 0.1]]) ball(t, 0xe0382e, 0.11, x * k, y * k, z * k); return t; }
export function bush(col) {
  const g = new THREE.Group();
  leaf(g, 0x5cba66, 0.55, 0, 0.36, 0); leaf(g, 0x68c671, 0.4, -0.48, 0.26, 0.1); leaf(g, 0x68c671, 0.42, 0.48, 0.28, 0.08);
  for (const [x, y, z] of [[-0.2, 0.75, 0.32], [0.28, 0.6, 0.42], [0.55, 0.5, 0.42], [-0.5, 0.45, 0.45], [0.05, 0.92, 0.1], [0, 0.35, 0.55], [-0.75, 0.42, 0.2]]) ball(g, col, 0.1, x, y, z);
  return g;
}
export function lantern(c) {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.05, 0.07, 1.7, 8), 0x8a5a3e, 0, 0.85, 0);
  pill(g, 0x8a5a3e, 0.035, 0.36, 0.18, 1.66, 0).rotation.z = Math.PI / 2;
  const m = new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.12 });
  const l = ball(g, m, 0.23, 0.36, 1.32, 0, 1, 1.12, 1);
  for (const y of [1.08, 1.56]) add(g, new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), 0x5a3524, 0.36, y, 0);
  g.userData.glow = m; return g;
}
/** Foxley's cottage has fox ears */
export function cottage() {
  const g = new THREE.Group();
  block(g, 0xfff1dc, 3, 1.7, 2.2, 0, 0.9, 0, 0.18);
  const roof = add(g, new THREE.CylinderGeometry(1.3, 1.3, 3.5, 24, 1, false, -Math.PI / 2, Math.PI), 0xf28a3c, 0, 1.68, 0); roof.rotation.set(0, 0, Math.PI / 2); roof.rotation.order = 'YXZ'; roof.scale.set(0.95, 1, 1);
  for (const s of [-1, 1]) {
    const e = add(g, new THREE.ConeGeometry(0.46, 0.95, 20), 0xf28a3c, s * 1.05, 3.2, 0.1); e.rotation.z = -s * 0.2;
    const i = add(g, new THREE.ConeGeometry(0.27, 0.6, 16), 0xffd2b8, s * 1.04, 3.12, 0.33); i.rotation.z = -s * 0.2;
    const w = ball(g, mat(0xffe9a0, 0.35), 0.27, s * 0.95, 1.05, 1.08, 1, 1, 0.16); w.castShadow = false;
    const r = add(g, new THREE.TorusGeometry(0.28, 0.05, 5, 14), 0x9a6a48, s * 0.95, 1.05, 1.11); r.castShadow = false;
  }
  block(g, 0x3f9d7c, 0.8, 1.2, 0.12, 0, 0.66, 1.1, 0.3); ball(g, 0xffd34d, 0.05, 0.24, 0.62, 1.2);
  return g;
}

/** Little things for a pet's yard. */
export const YARD = {
  flowers: g => { for (const [x, z, c] of [[-0.12, 0, 0xffc531], [0.1, 0.07, 0xe2604a], [0.02, -0.12, 0x8a6be0]]) { pill(g, 0x4fa35a, 0.015, 0.2, x, 0.13, z); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; ball(g, c, 0.055, x + Math.cos(a) * 0.07, 0.29, z + Math.sin(a) * 0.07, 1, 0.6, 1); } ball(g, 0xfffaf2, 0.045, x, 0.3, z); } },
  mushroom: g => { pill(g, 0xfff1dc, 0.09, 0.13, 0, 0.13, 0); const b = ball(g, 0xe2604a, 0.24, 0, 0.27, 0, 1, 0.7, 1); for (const [x, y, z] of [[0.1, 0.4, 0.09], [-0.12, 0.37, 0.1], [0, 0.35, 0.2], [0.03, 0.42, -0.08]]) ball(g, 0xffffff, 0.04, x, y, z); },
  bowl: g => { add(g, new THREE.CylinderGeometry(0.17, 0.23, 0.13, 18), 0x4c9fe8, 0, 0.065, 0); for (let i = 0; i < 6; i++) ball(g, 0x9a6a48, 0.055, Math.cos(i) * 0.09, 0.14, Math.sin(i) * 0.09); },
  ball: g => { ball(g, 0xffc531, 0.17, 0, 0.17, 0); const t = add(g, new THREE.TorusGeometry(0.17, 0.03, 5, 20), 0x4c78d8, 0, 0.17, 0); t.rotation.x = 1; },
  lamp: g => { pill(g, 0x8a5a3e, 0.035, 0.42, 0, 0.24, 0); ball(g, 0xffd97a, 0.14, 0, 0.56, 0, 1, 1.1, 1); add(g, new THREE.ConeGeometry(0.17, 0.12, 14), 0x35a7c0, 0, 0.72, 0); },
};
export function yardThing(k) { const g = new THREE.Group(); YARD[k](g); return bake(g); }
/** Presents that stay on the island. c = her colour. */
export const GIFTS = {
  fountain: (g, c) => { add(g, new THREE.CylinderGeometry(0.85, 0.75, 0.32, 24), 0xe9e2d6, 0, 0.16, 0); add(g, new THREE.CylinderGeometry(0.74, 0.74, 0.04, 24), 0x7fd3ee, 0, 0.32, 0); add(g, new THREE.CylinderGeometry(0.1, 0.16, 0.6, 12), 0xe9e2d6, 0, 0.6, 0); add(g, new THREE.CylinderGeometry(0.42, 0.2, 0.14, 20), c, 0, 0.92, 0); ball(g, 0x9fe0f2, 0.36, 0, 0.98, 0, 1, 0.25, 1); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; pill(g, 0xc9f0fa, 0.03, 0.34, Math.cos(a) * 0.47, 0.72, Math.sin(a) * 0.47); } ball(g, 0xc9f0fa, 0.1, 0, 1.16, 0, 1, 1.6, 1); },
  windmill: (g, c) => { add(g, new THREE.CylinderGeometry(0.34, 0.5, 1.5, 16), 0xfff6e6, 0, 0.75, 0); add(g, new THREE.ConeGeometry(0.46, 0.5, 16), c, 0, 1.75, 0); block(g, 0x8a5a3e, 0.26, 0.44, 0.06, 0, 0.24, 0.48, 0.08); const v = g.userData.spin = new THREE.Group(); v.position.set(0, 1.42, 0.5); g.add(v); for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.rotation.z = i * Math.PI / 2; v.add(a); block(a, i % 2 ? c : 0xfffaf2, 0.24, 0.72, 0.04, 0.09, 0.46, 0, 0.04); } ball(v, 0xffc531, 0.1, 0, 0, 0.03); },
  swing: (g, c) => { for (const x of [-0.75, 0.75]) for (const z of [-0.35, 0.35]) { const p = pill(g, 0x9a6a48, 0.055, 1.6, x, 0.82, z / 2 * 1.1); p.rotation.x = -z * 0.62; } pill(g, 0x9a6a48, 0.06, 1.6, 0, 1.62, 0).rotation.z = Math.PI / 2; const v = g.userData.sway = new THREE.Group(); v.position.y = 1.6; g.add(v); for (const x of [-0.28, 0.28]) pill(v, 0xf4e6c8, 0.018, 1.05, x, -0.55, 0); block(v, c, 0.72, 0.08, 0.3, 0, -1.1, 0, 0.03); },
  slide: (g, c) => { for (const x of [-0.22, 0.22]) pill(g, 0x9a6a48, 0.045, 1.05, x, 0.55, -0.72); for (let i = 0; i < 4; i++) pill(g, 0xffc531, 0.03, 0.4, 0, 0.2 + i * 0.25, -0.72).rotation.z = Math.PI / 2; block(g, 0xffc531, 0.6, 0.08, 0.4, 0, 1.08, -0.55, 0.03); const s = block(g, c, 0.5, 0.07, 1.6, 0, 0.6, 0.3, 0.03); s.rotation.x = 0.62; for (const x of [-0.27, 0.27]) { const r = block(g, c, 0.07, 0.2, 1.6, x, 0.66, 0.3, 0.03); r.rotation.x = 0.62; } },
  arch: (g, c) => { const t = add(g, new THREE.TorusGeometry(0.75, 0.07, 6, 22, Math.PI), 0xfffaf2, 0, 0.85, 0); for (const x of [-0.75, 0.75]) pill(g, 0xfffaf2, 0.07, 0.75, x, 0.42, 0); for (let i = 0; i < 15; i++) { const a = i / 14 * Math.PI; ball(g, i % 3 === 0 ? c : i % 3 === 1 ? 0x57b85e : 0xffffff, 0.12, Math.cos(a) * 0.76, 0.85 + Math.sin(a) * 0.76, i % 2 ? 0.07 : -0.05); } for (const x of [-0.75, 0.75]) for (const y of [0.15, 0.4, 0.65]) ball(g, 0x57b85e, 0.13, x, y, 0.03); },
  bench: (g, c) => { for (const x of [-0.55, 0.55]) block(g, 0x8a5a3e, 0.1, 0.4, 0.42, x, 0.2, 0, 0.04); for (const z of [-0.13, 0.13]) block(g, c, 1.4, 0.08, 0.22, 0, 0.43, z, 0.03); for (const y of [0.66, 0.86]) block(g, c, 1.4, 0.16, 0.06, 0, y, -0.22, 0.05); for (const x of [-0.55, 0.55]) block(g, 0x8a5a3e, 0.08, 0.55, 0.06, x, 0.68, -0.25, 0.03); },
  duck: (g, c) => { add(g, new THREE.CylinderGeometry(0.5, 0.58, 0.22, 18), 0xd6cfc4, 0, 0.11, 0); ball(g, c, 0.42, 0, 0.52, -0.04, 1, 0.85, 1.2); ball(g, c, 0.28, 0, 0.98, 0.24); ball(g, 0xff9a3d, 0.12, 0, 0.93, 0.52, 1.2, 0.5, 1); for (const s of [-1, 1]) { ball(g, INK, 0.045, s * 0.13, 1.05, 0.47); ball(g, shade(c, 0.85), 0.24, s * 0.37, 0.55, -0.08, 0.4, 0.75, 1.1); } add(g, new THREE.ConeGeometry(0.16, 0.3, 10), c, 0, 0.68, -0.52).rotation.x = -0.9; },
  flag: (g, c) => { pill(g, 0xfffaf2, 0.045, 2, 0, 1.05, 0); ball(g, 0xffc531, 0.1, 0, 2.15, 0); ball(g, 0x57b85e, 0.3, 0, 0.1, 0, 1, 0.5, 1); const v = g.userData.wave = new THREE.Group(); v.position.set(0.04, 1.75, 0); g.add(v); block(v, c, 0.9, 0.58, 0.04, 0.47, 0, 0, 0.06); for (const [x, y, r] of [[0.47, -0.06, 0.12], [0.33, 0.1, 0.055], [0.43, 0.16, 0.055], [0.53, 0.16, 0.055], [0.63, 0.1, 0.055]]) ball(v, 0xfffaf2, r, x, y, 0.02, 1, 1, 0.3); },
};
export function gift(k, c) { const g = new THREE.Group(); GIFTS[k](g, c); const u = g.userData; return bake(g, [u.spin, u.sway, u.wave].filter(Boolean)); }
export function balloon() {
  const g = new THREE.Group(); block(g, 0xb07a4a, 0.95, 0.5, 0.95, 0, 0.27, 0, 0.12); for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) pill(g, 0xf4e6c8, 0.02, 0.95, x, 0.98, z);
  const r = ball(g, 0xffc531, 1.15, 0, 2.45, 0, 1, 1.12, 1); const cs = [0xe2604a, 0xffc531, 0x35a7c0, 0xfffaf2]; r.removeFromParent();
  for (let i = 0; i < 12; i++) add(g, new THREE.SphereGeometry(1.15, 3, 12, i / 12 * 6.2832, 6.2832 / 12), cs[i % 4], 0, 2.45, 0).scale.y = 1.12; add(g, new THREE.CylinderGeometry(0.42, 0.34, 0.18, 14), 0xe2604a, 0, 1.28, 0); return bake(g);
}
export function present(c) { const g = new THREE.Group(); block(g, c, 0.8, 0.6, 0.8, 0, 0.3, 0, 0.08); block(g, 0xffc531, 0.16, 0.62, 0.82, 0, 0.305, 0, 0.02); block(g, 0xffc531, 0.82, 0.62, 0.16, 0, 0.305, 0, 0.02); const l = g.userData.lid = new THREE.Group(); l.position.y = 0.62; g.add(l); block(l, shade(c, 0.88), 0.9, 0.16, 0.9, 0, 0.06, 0, 0.05); for (const s of [-1, 1]) { const b = add(l, new THREE.TorusGeometry(0.15, 0.05, 6, 14), 0xffc531, s * 0.14, 0.27, 0); b.rotation.z = s * 0.5; } ball(l, 0xffc531, 0.08, 0, 0.18, 0); return bake(g, [l]); }
