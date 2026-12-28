import * as THREE from 'three';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { makeStar } from '../../core/world.js';
import { mesh, sph, rbox, bx, cyl, cone } from './common.js';

// What gear looks like on a hero: the pillow, wand, hat, and cape models, plainer or grander by rarity and tier. (The gear
// itself: keepsolo/items.js.)

// Gear colors per rarity: [main, accent, emissive glow].
const LOOK = [
  [0xfff3e6, 0xff9fd0, 0x000000],
  [0x5a9bff, 0xbfe0ff, 0x0a1a40],
  [0xffc93c, 0xff8c42, 0x4a3000],
];
const mainMat = (r) => toon(LOOK[r][0], { emissive: LOOK[r][2] });
const accMat = (r) => toon(LOOK[r][1]);

// ---------------------------------------------------------------- looks

/** The thing in the bean's hand. */
export function buildWeapon(item) {
  const g = new THREE.Group();
  const r = item.rarity, tier = item.tier;
  const s = 1 + tier * 0.15;
  if (item.cls === 'knight') {
    const pillow = mesh(rbox('pillow', 0.85, 0.26, 0.58, 0.12), mainMat(r), 0.42, 0.05, 0.42);
    pillow.add(mesh(bx('pillowStripe', 0.87, 0.06, 0.6), accMat(r), 0, 0, 0, false));
    if (tier >= 1) for (const sx of [-1, 1]) for (const sz of [-1, 1]) pillow.add(mesh(sph(0.07, 8, 6), accMat(r), sx * 0.43, 0, sz * 0.29, false));
    if (tier >= 2) pillow.add(mesh(sph(0.1, 10, 8), toon(COLORS.gold, { emissive: 0x4a3000 }), 0, 0.14, 0, false));
    pillow.rotation.y = 0.5;
    pillow.scale.setScalar(s);
    g.add(pillow);
  } else if (item.cls === 'archer') {
    const tube = mesh(cyl('blaster', 0.1, 0.1, 0.62), mainMat(r), 0.42, 0, 0.3);
    tube.rotation.x = Math.PI / 2;
    g.add(tube, mesh(sph(0.12), accMat(r), 0.42, 0, 0.64), mesh(bx('grip', 0.1, 0.24, 0.12), toon(0x9b5de5), 0.42, -0.14, 0.12));
    if (tier >= 1) {
      const t2 = mesh(cyl('blaster2', 0.07, 0.07, 0.5), accMat(r), 0.42, 0.15, 0.28);
      t2.rotation.x = Math.PI / 2;
      g.add(t2);
    }
    if (tier >= 2) g.add(mesh(sharedGeo('kScope', () => new THREE.TorusGeometry(0.1, 0.03, 6, 14)), toon(COLORS.gold, { emissive: 0x4a3000 }), 0.42, 0.18, 0.05, false));
    g.scale.setScalar(s);
  } else if (item.cls === 'wizard') {
    const len = 0.75 + tier * 0.25;
    const wand = mesh(cyl(`wand${tier}`, 0.03, 0.035, len, 8), toon(0x8a5a3a), 0.45, 0.15, 0.25);
    wand.rotation.x = 0.7;
    const tipY = 0.15 + Math.cos(0.7) * len / 2, tipZ = 0.25 + Math.sin(0.7) * len / 2;
    const tip = mesh(sharedGeo('kWandTip', () => new THREE.OctahedronGeometry(0.13)), toon(LOOK[r][0], { emissive: r ? LOOK[r][2] : 0x664400 }), 0.45, tipY, tipZ);
    g.add(wand, tip);
    if (tier >= 2) {
      const moon = mesh(sharedGeo('kMoon', () => new THREE.TorusGeometry(0.2, 0.05, 6, 16, Math.PI * 1.3)), toon(COLORS.gold, { emissive: 0x4a3000 }), 0.45, tipY, tipZ);
      g.add(moon);
    }
  } else {
    const body = mesh(sph(0.27), mainMat(r), 0.15, -0.05, 0.42);
    body.scale.set(1, 1.2, 0.45);
    const hole = mesh(sph(0.08), toon(COLORS.ink), 0.15, 0.0, 0.53, false);
    hole.scale.z = 0.3;
    const neck = mesh(bx('luteNeck', 0.08, 0.55, 0.06), toon(0x8a5a3a), 0.33, 0.3, 0.44);
    neck.rotation.z = -0.6;
    g.add(body, hole, neck);
    if (tier >= 1) g.add(mesh(sph(0.06, 8, 6), accMat(r), 0.5, 0.52, 0.44, false));
    if (tier >= 2) {
      const harp = mesh(sharedGeo('kHarp', () => new THREE.TorusGeometry(0.25, 0.04, 6, 16, Math.PI)), toon(COLORS.gold, { emissive: 0x4a3000 }), 0.15, 0.3, 0.42, false);
      g.add(harp);
    }
    g.scale.setScalar(s);
  }
  return g;
}

/** Gear hats sit in the bean's hat slot (instead of the roster hat). */
export function buildHat(item) {
  const g = new THREE.Group();
  const r = item.rarity;
  if (item.tier === 0) {
    // Nightcap with a pom-pom.
    const c = mesh(cone('nightcap2', 0.27, 0.62, 14), mainMat(r), 0.06, 0.24, 0);
    c.rotation.z = -0.45;
    const band = mesh(cyl('capBand2', 0.29, 0.29, 0.09, 14), accMat(r), 0, 0.02, 0, false);
    const pom = mesh(sph(0.09), accMat(r), 0.3, 0.46, 0, false);
    g.add(c, band, pom);
  } else if (item.tier === 1) {
    // Bobble beanie.
    const dome = mesh(sharedGeo('kBeanie', () => new THREE.SphereGeometry(0.33, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2)), mainMat(r), 0, -0.06, 0);
    const fold = mesh(cyl('beanieFold', 0.34, 0.34, 0.1, 16), accMat(r), 0, -0.03, 0, false);
    const pom = mesh(sph(0.12), accMat(r), 0, 0.31, 0, false);
    g.add(dome, fold, pom);
  } else {
    // Teapot helmet, the coziest armor there is.
    const pot = mesh(cyl('teapot', 0.3, 0.34, 0.32, 16), mainMat(r), 0, 0.08, 0);
    const lid = mesh(sharedGeo('kTeaLid', () => new THREE.SphereGeometry(0.28, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), mainMat(r), 0, 0.24, 0);
    const knob = mesh(sph(0.07), accMat(r), 0, 0.53, 0, false);
    const spout = mesh(cyl('teaSpout', 0.04, 0.07, 0.3, 8), mainMat(r), 0.36, 0.14, 0, false);
    spout.rotation.z = -0.9;
    const handle = mesh(sharedGeo('kTeaHandle', () => new THREE.TorusGeometry(0.11, 0.035, 6, 12)), accMat(r), -0.34, 0.1, 0, false);
    g.add(pot, lid, knob, spout, handle);
  }
  if (r === 2) {
    const st = makeStar(COLORS.gold);
    st.scale.setScalar(0.18);
    st.position.set(0, item.tier === 0 ? 0.2 : 0.18, 0.3);
    g.add(st);
  }
  return g;
}

/** A cape on the bean's back. */
export function buildCape(item) {
  const g = new THREE.Group();
  const r = item.rarity;
  const capeM = mesh(rbox('cape', 0.7, 0.75, 0.08, 0.04), mainMat(r), 0, 0.2, -0.42);
  capeM.rotation.x = 0.12;
  g.add(capeM, mesh(sph(0.06), toon(COLORS.gold), 0.15, 0.35, -0.47, false), mesh(sph(0.06), toon(COLORS.gold), -0.15, 0.35, -0.47, false));
  if (item.tier >= 1) {
    for (const [x, y] of [[-0.15, 0.1], [0.17, -0.05]]) capeM.add(mesh(bx('capePatch', 0.18, 0.18, 0.1), accMat(r), x, y, -0.01, false));
  }
  if (item.tier >= 2) {
    for (const [x, y] of [[0.1, 0.18], [-0.12, -0.12], [0.2, -0.2]]) {
      const st = makeStar(COLORS.gold);
      st.scale.setScalar(0.12);
      st.position.set(x, y, -0.06);
      st.rotation.y = Math.PI;
      capeM.add(st);
    }
  }
  return g;
}

// ---------------------------------------------------------------- scene mixin

