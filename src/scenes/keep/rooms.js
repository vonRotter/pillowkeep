import * as THREE from 'three';
import { aimLevel, homeToward } from '../../core/assist.js';
import { COLORS, PLAYER_COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { makeStar } from '../../core/world.js';
import { t } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { CELL, WALL_H, PR, GR, clamp, angDiff, mesh, sph, rbox, bx, cyl, fadeMat } from './common.js';

// The rooms of a floor and what happens in them, mixed into KeepSoloScene: walls, doors, stairs, chests, walking against
// them, who a swing hits, shots, and the small effects. (From the co-op Pillow Keep in Couch.)

export const RoomMixin = {
  cx(c) { return (c + 0.5 - this.W / 2) * CELL; },

  cz(r) { return (r + 0.5 - this.H / 2) * CELL; },

  tileC(x) { return Math.floor(x / CELL + this.W / 2); },

  tileR(z) { return Math.floor(z / CELL + this.H / 2); },

  cell(c, r) { return c < 0 || r < 0 || c >= this.W || r >= this.H ? 0 : this.cells[r * this.W + c]; },

  walkable(c, r) {
    const k = this.cell(c, r);
    return k === 2 || k === 4 || (k === 3 && this.doorAt.get(r * this.W + c).open);
  },

  walkableAt(x, z) { return this.walkable(this.tileC(x), this.tileR(z)); },

  buildTiles() {
    const { W, H, theme } = this;
    const floorTiles = [], wallTiles = [];
    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        const k = this.cell(c, r);
        if (k === 2 || k === 3) floorTiles.push([c, r]);
        if (k !== 1) continue;
        let near = false;
        for (let dr = -1; dr <= 1 && !near; dr++) for (let dc = -1; dc <= 1; dc++) { const nk = this.cell(c + dc, r + dr); if (nk >= 2) { near = true; break; } }
        if (near) wallTiles.push([c, r]);
      }
    }
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    const floor = new THREE.InstancedMesh(bx('floorSlab', CELL, 0.3, CELL), toon(0xffffff), floorTiles.length);
    floorTiles.forEach(([c, r], i) => {
      m.makeTranslation(this.cx(c), -0.15, this.cz(r));
      floor.setMatrixAt(i, m);
      floor.setColorAt(i, col.set((c + r) % 2 ? theme.floorA : theme.floorB));
    });
    floor.receiveShadow = true;
    this.level.add(floor);

    // Walls are instanced in chunks so the camera (and the shadow pass) can skip far-away ones.
    const CH = 8, chunks = new Map();
    for (const [c, r] of wallTiles) {
      const k = `${Math.floor(c / CH)},${Math.floor(r / CH)}`;
      if (!chunks.has(k)) chunks.set(k, []);
      chunks.get(k).push([c, r]);
    }
    for (const list of chunks.values()) {
      const walls = new THREE.InstancedMesh(rbox('wall', CELL, WALL_H, CELL, 0.07), toon(theme.wall), list.length);
      const caps = new THREE.InstancedMesh(rbox('wallCap', CELL * 0.86, 0.14, CELL * 0.86, 0.05), toon(theme.cap), list.length);
      list.forEach(([c, r], i) => {
        m.makeTranslation(this.cx(c), WALL_H / 2 - 0.05, this.cz(r));
        walls.setMatrixAt(i, m);
        m.makeTranslation(this.cx(c), WALL_H - 0.02, this.cz(r));
        caps.setMatrixAt(i, m);
      });
      walls.computeBoundingSphere();
      caps.computeBoundingSphere();
      walls.castShadow = walls.receiveShadow = true;
      this.level.add(walls, caps);
    }
    this.wallTiles = wallTiles;
  },

  buildDoors() {
    const { W } = this;
    const seen = new Set();
    for (let i = 0; i < this.cells.length; i++) {
      if (this.cells[i] !== 3 || seen.has(i)) continue;
      const door = { tiles: [], meshes: [], open: false, sink: 0, lean: 0 };
      const stack = [i];
      seen.add(i);
      while (stack.length) {
        const j = stack.pop();
        const c = j % W, r = Math.floor(j / W);
        door.tiles.push([c, r]);
        this.doorAt.set(j, door);
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = (r + dr) * W + (c + dc);
          if (this.cell(c + dc, r + dr) === 3 && !seen.has(k)) { seen.add(k); stack.push(k); }
        }
      }
      for (const [c, r] of door.tiles) {
        // The passage runs between the two open sides; the gate spans across it.
        const acrossX = this.cell(c - 1, r) !== 2 && this.cell(c + 1, r) !== 2;
        const g = new THREE.Group();
        g.position.set(this.cx(c), 0, this.cz(r));
        if (!acrossX) g.rotation.y = Math.PI / 2;
        g.add(mesh(rbox('gate', CELL * 0.98, 1.6, CELL * 0.6, 0.08), toon(0xb07848), 0, 0.8, 0));
        for (const x of [-0.5, 0, 0.5]) g.add(mesh(bx('plank', 0.06, 1.5, CELL * 0.62), toon(0x8a5a3a), x, 0.8, 0, false));
        for (const y of [0.35, 1.25]) g.add(mesh(bx('gateBand', CELL, 0.12, CELL * 0.64), toon(0x7a6f96), 0, y, 0, false));
        for (const s of [-1, 1]) {
          const lock = mesh(cyl('lock', 0.24, 0.24, 0.08, 18), toon(COLORS.gold, { emissive: 0x4a3000 }), 0, 0.85, s * CELL * 0.31, false);
          lock.rotation.x = Math.PI / 2;
          const hole = mesh(bx('keyhole', 0.08, 0.2, 0.06), toon(COLORS.ink), 0, 0.82, s * CELL * 0.345, false);
          g.add(lock, hole);
        }
        this.level.add(g);
        door.meshes.push(g);
      }
      door.x = door.tiles.reduce((a, [c]) => a + this.cx(c), 0) / door.tiles.length;
      door.z = door.tiles.reduce((a, [, r]) => a + this.cz(r), 0) / door.tiles.length;
      this.doors.push(door);
    }
  },

  buildStairs() {
    const tiles = [];
    for (let i = 0; i < this.cells.length; i++) if (this.cells[i] === 4) tiles.push([i % this.W, Math.floor(i / this.W)]);
    const c0 = Math.min(...tiles.map((q) => q[0])), c1 = Math.max(...tiles.map((q) => q[0]));
    const r0 = Math.min(...tiles.map((q) => q[1])), r1 = Math.max(...tiles.map((q) => q[1]));
    const x0 = (c0 - this.W / 2) * CELL, x1 = (c1 + 1 - this.W / 2) * CELL;
    const z0 = (r0 - this.H / 2) * CELL, z1 = (r1 + 1 - this.H / 2) * CELL;
    this.stairs = { x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
    const g = new THREE.Group();
    const w = x1 - x0, d = z1 - z0;
    const pit = toon(0x5a4a7a);
    g.add(mesh(new THREE.BoxGeometry(w, 1.4, 0.12), pit, this.stairs.x, -0.7, z0 + 0.06, false));
    for (const x of [x0 + 0.06, x1 - 0.06]) g.add(mesh(new THREE.BoxGeometry(0.12, 1.4, d), pit, x, -0.7, this.stairs.z, false));
    for (let k = 0; k < 4; k++) {
      const zs = z1 - (k + 0.5) * (d / 4), top = -0.18 - 0.2 * k, h = 1.4 + top;
      g.add(mesh(new THREE.BoxGeometry(w - 0.24, h, d / 4), toon(k % 2 ? 0xd8c4a8 : 0xeedcc0), this.stairs.x, top - h / 2, zs, false));
      g.add(mesh(new THREE.BoxGeometry(w * 0.4, 0.04, d / 4 * 0.98), toon(0xd94f6b), this.stairs.x, top + 0.02, zs, false));
    }
    const arrow = mesh(sharedGeo('kArrow', () => new THREE.ConeGeometry(0.45, 0.8, 4)), toon(COLORS.gold, { emissive: 0x664400 }), this.stairs.x, 3, this.stairs.z, false);
    arrow.rotation.x = Math.PI;
    g.add(arrow);
    this.stairsArrow = arrow;
    const glow = mesh(sharedGeo('kStairGlow', () => new THREE.CircleGeometry(2.6, 32)), basic(0xffd27a, { transparent: true, opacity: 0.25, depthWrite: false }), this.stairs.x, 0.03, this.stairs.z, false);
    glow.rotation.x = -Math.PI / 2;
    g.add(glow);
    this.level.add(g);
  },

  /** Rugs, torches (warm lamps), banners and cushions. */
  buildDecor(marks) {
    const { theme } = this;
    for (const [ch, c, r] of marks) {
      if (ch !== 'r') continue;
      const x = this.cx(c), z = this.cz(r);
      this.level.add(mesh(bx('rugEdge', 6.2, 0.03, 4.2), toon(COLORS.gold), x, 0.015, z, false));
      this.level.add(mesh(bx('rug', 5.8, 0.04, 3.8), toon(theme.rug), x, 0.025, z, false));
      this.level.add(mesh(bx('rugIn', 3.6, 0.05, 1.8), toon(theme.rugIn), x, 0.03, z, false));
      const dia = mesh(bx('rugDia', 0.9, 0.06, 0.9), toon(COLORS.gold), x, 0.035, z, false);
      dia.rotation.y = Math.PI / 4;
      this.level.add(dia);
    }
    const occupied = new Set(marks.map(([, c, r]) => `${c},${r}`));
    const bannerColors = PLAYER_COLORS.map((p) => p.hex);
    // Torches and banners hang on walls that face the camera (floor just south of them).
    let k = 0;
    for (const [c, r] of this.wallTiles) {
      if (!this.walkable(c, r + 1) || this.cell(c, r + 1) === 4) continue;
      const x = this.cx(c), z = this.cz(r) + CELL / 2;
      const slot = (c * 7 + r * 3) % 5;
      if (slot === 0) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.add(mesh(bx('torchArm', 0.12, 0.12, 0.35), toon(0x5a4a6a), 0, 1.0, 0.12, false));
        g.add(mesh(cyl('torchCup', 0.17, 0.1, 0.22, 10), toon(0x7a6f96), 0, 1.1, 0.3, false));
        const flame = mesh(sharedGeo('kFlame', () => new THREE.ConeGeometry(0.14, 0.4, 8)), toon(0xffb347, { emissive: 0xff7a00 }), 0, 1.38, 0.3, false);
        const core = mesh(sph(0.09), toon(0xfff1a8, { emissive: 0xffd000 }), 0, 1.28, 0.3, false);
        const halo = mesh(sharedGeo('kHalo', () => new THREE.CircleGeometry(0.55, 20)), basic(0xffc46b, { transparent: true, opacity: 0.35, depthWrite: false }), 0, 1.3, 0.04, false);
        const pool = mesh(sharedGeo('kPool', () => new THREE.CircleGeometry(1.5, 24)), basic(0xffc46b, { transparent: true, opacity: 0.18, depthWrite: false }), 0, 0.04, 1.0, false);
        pool.rotation.x = -Math.PI / 2;
        g.add(flame, core, halo, pool);
        this.level.add(g);
        this.torches.push({ x, z: z + 0.6, flame, phase: k * 1.7 });
      } else if (slot === 3) {
        const color = bannerColors[k % bannerColors.length];
        const g = new THREE.Group();
        g.position.set(x, 0, z + 0.04);
        g.add(mesh(cyl('bannerRod', 0.04, 0.04, 1.1, 6), toon(COLORS.gold), 0, 1.42, 0, false));
        g.children[0].rotation.z = Math.PI / 2;
        g.add(mesh(bx('banner', 0.8, 0.85, 0.04), toon(color), 0, 0.98, 0, false));
        const tip = mesh(sharedGeo('kBannerTip', () => new THREE.ConeGeometry(0.4, 0.35, 3)), toon(color), 0, 0.42, 0, false);
        tip.rotation.z = Math.PI;
        tip.scale.z = 0.1;
        g.add(tip, mesh(sph(0.13), toon(COLORS.cream), 0, 1.0, 0.03, false));
        this.level.add(g);
      }
      k++;
    }
    // Cushions in the far corners of rooms.
    const cushionColors = [COLORS.candyPink, COLORS.candyBlue, COLORS.candyYellow, COLORS.candyMint, COLORS.candyLilac];
    let n = 0;
    for (let r = 0; r < this.H; r++) {
      for (let c = 0; c < this.W; c++) {
        if (this.cell(c, r) !== 2 || occupied.has(`${c},${r}`) || this.cell(c, r - 1) !== 1) continue;
        const side = this.cell(c - 1, r) === 1 ? -1 : this.cell(c + 1, r) === 1 ? 1 : 0;
        if (!side || this.cell(c - side, r) !== 2 || this.cell(c, r + 1) !== 2) continue;
        // Not in corridors (both neighbors across must be open floor for a room corner).
        if (this.cell(c - side * 2, r) !== 2) continue;
        const x = this.cx(c) + side * 0.35, z = this.cz(r) - 0.35;
        const cush = mesh(rbox('cushion', 0.95, 0.32, 0.95, 0.15), toon(cushionColors[n % 5]), x, 0.16, z);
        cush.rotation.y = 0.3 * side;
        const btn = mesh(sph(0.07), toon(COLORS.cream), x, 0.33, z, false);
        this.level.add(cush, btn);
        if (n % 2 === 0) {
          const top = mesh(rbox('cushion', 0.95, 0.32, 0.95, 0.15), toon(cushionColors[(n + 2) % 5]), x + side * 0.05, 0.45, z + 0.05);
          top.rotation.y = -0.4 * side;
          this.level.add(top);
        }
        n++;
      }
    }
  },

  makeChest(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.add(mesh(rbox('chest', 1.2, 0.6, 0.8, 0.06), toon(0xb87a48), 0, 0.3, 0));
    g.add(mesh(bx('chestBand', 1.24, 0.09, 0.84), toon(COLORS.gold), 0, 0.15, 0, false));
    const lid = new THREE.Group();
    lid.position.set(0, 0.6, -0.4);
    lid.add(mesh(rbox('chestLid', 1.2, 0.3, 0.8, 0.1), toon(0xc98b5a), 0, 0.12, 0.4));
    lid.add(mesh(bx('chestLidBand', 1.24, 0.09, 0.84), toon(COLORS.gold), 0, 0.15, 0.4, false));
    lid.add(mesh(bx('chestLock', 0.2, 0.24, 0.08), toon(COLORS.gold, { emissive: 0x4a3000 }), 0, 0.02, 0.82, false));
    g.add(lid);
    this.level.add(g);
    this.chests.push({ x, z, g, lid, open: false, lean: 0, r: 0.75 });
  },

  /** Move a circle through the tile grid, sliding along walls. */
  moveCircle(o, dx, dz, rad) {
    o.x += dx;
    this.pushOut(o, rad);
    o.z += dz;
    this.pushOut(o, rad);
    for (const n of this.nests) if (!n.done) this.pushRound(o, rad, n);
    for (const c of this.chests) this.pushRound(o, rad, c);
  },

  pushOut(o, rad) {
    const c0 = this.tileC(o.x - rad), c1 = this.tileC(o.x + rad);
    const r0 = this.tileR(o.z - rad), r1 = this.tileR(o.z + rad);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if (this.walkable(c, r)) continue;
        const x0 = (c - this.W / 2) * CELL, z0 = (r - this.H / 2) * CELL;
        const px = clamp(o.x, x0, x0 + CELL), pz = clamp(o.z, z0, z0 + CELL);
        const dx = o.x - px, dz = o.z - pz, d2 = dx * dx + dz * dz;
        if (d2 >= rad * rad) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          o.x += dx / d * (rad - d); o.z += dz / d * (rad - d);
        } else {
          const opts = [[o.x - x0 + rad, -1, 0], [x0 + CELL - o.x + rad, 1, 0], [o.z - z0 + rad, 0, -1], [z0 + CELL - o.z + rad, 0, 1]];
          opts.sort((a, b) => a[0] - b[0]);
          o.x += opts[0][1] * opts[0][0]; o.z += opts[0][2] * opts[0][0];
        }
      }
    }
  },

  pushRound(o, rad, ob) {
    const dx = o.x - ob.x, dz = o.z - ob.z, d = Math.hypot(dx, dz), min = rad + ob.r;
    if (d < min && d > 0.001) { o.x += dx / d * (min - d); o.z += dz / d * (min - d); }
  },

  inArc(e, x, z, rad, half) {
    const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
    if (d > rad) return false;
    if (d < 0.7) return true;
    return angDiff(Math.atan2(dx, dz), Math.atan2(e.fx, e.fz)) <= half;
  },

  /** Knight pillow swing: everything in the arc gets bonked. */
  swing(e, rad, half, dmg, push = 5) {
    const spin = half >= Math.PI;
    for (const g of [...this.grumbles]) {
      if (!this.inArc(e, g.x, g.z, rad + GR * g.size, half)) continue;
      const dx = g.x - e.x, dz = g.z - e.z, d = Math.hypot(dx, dz) || 1;
      this.hitGrumble(g, dmg, e, dx / d * push, dz / d * push, spin ? null : e);
    }
    for (const n of this.nests) if (!n.done && this.inArc(e, n.x, n.z, rad + n.r, half)) this.damageNest(n, dmg * 1.6, e);
    const b = this.boss;
    if (b?.awake && b.y < 2.5 && this.inArc(e, b.x, b.z, rad + b.r, half)) { b.damage(dmg, e); this.game.audio.play('boing'); }
    this.addFx('arc', e.x, e.z, { yaw: Math.atan2(e.fx, e.fz), half, rad, life: 0.2 });
  },

  updateShots(dt) {
    const b = this.boss;
    for (const sh of this.shots) {
      sh.life -= dt;
      sh.t += dt;
      if (sh.homing) {
        // Homing Bubbles curve toward the nearest grumble ahead.
        let best = null, bd = 5;
        for (const g of this.grumbles) { if (g.state === 'bubble' || g.dead) continue; const d = Math.hypot(g.x - sh.x, g.z - sh.z); if (d < bd) { bd = d; best = g; } }
        if (best) {
          const sp = Math.hypot(sh.vx, sh.vz), tx = (best.x - sh.x) / bd * sp, tz = (best.z - sh.z) / bd * sp;
          const k = Math.min(1, dt * 5);
          sh.vx += (tx - sh.vx) * k; sh.vz += (tz - sh.vz) * k;
        }
      }
      // Aim help ("Help me play"): a player's arrows, bubbles and bolts curve toward a grumble (or the boss) ahead.
      const lvl = !sh.homing && sh.kind !== 'feather' && sh.owner?.p ? aimLevel(sh.owner.p) : 0;
      if (lvl) {
        const tgs = this.grumbles.filter((g) => g.state !== 'bubble' && !g.dead).map((g) => ({ x: g.x, y: g.z }));
        if (b && !b.dead && b.state === 'fight') tgs.push({ x: b.x, y: b.z });
        const v = { x: sh.vx, y: sh.vz };
        if (homeToward({ x: sh.x, y: sh.z }, v, tgs, lvl, dt, { range: lvl === 2 ? 7 : 4 })) { sh.vx = v.x; sh.vz = v.y; }
      }
      sh.x += sh.vx * dt;
      sh.z += sh.vz * dt;
      const from = { x: sh.x - sh.vx, z: sh.z - sh.vz };
      let hit = sh.life <= 0 || !this.walkableAt(sh.x, sh.z);
      if (!hit) {
        for (const n of this.nests) {
          if (!n.done && Math.hypot(n.x - sh.x, n.z - sh.z) < n.r + 0.15) { this.damageNest(n, sh.dmg, sh.owner); hit = true; break; }
        }
      }
      if (!hit) {
        for (const g of this.grumbles) {
          if (g.dead || sh.hits.has(g) || Math.hypot(g.x - sh.x, g.z - sh.z) > 0.55 + 0.25 * g.size) continue;
          sh.hits.add(g);
          if (sh.kind === 'bubble') {
            if (this.blocks(g, from.x, from.z)) this.blockFx(g);
            else this.trapGrumble(g, sh.owner);
            hit = true;
          } else {
            const landed = this.hitGrumble(g, sh.dmg, sh.owner, sh.vx * 0.3, sh.vz * 0.3, from);
            if (!landed || sh.pierce-- <= 0) hit = true;
          }
          break;
        }
      }
      if (!hit && b?.awake && b.y < 2.5 && Math.hypot(b.x - sh.x, b.z - sh.z) < b.r + 0.3) {
        b.damage(sh.kind === 'bubble' ? sh.dmg * 1.5 : sh.dmg, sh.owner);
        hit = true;
      }
      if (hit) {
        sh.dead = true;
        this.level.remove(sh.mesh);
        this.puffs.burst(new THREE.Vector3(sh.x, 0.8, sh.z), sh.kind === 'bubble' ? 0xbfe9ff : 0xffffff, { count: 3, size: 0.2, life: 0.3, speed: 1.5 });
        continue;
      }
      const y = sh.kind === 'feather' ? 0.4 : 0.8 + (sh.kind === 'note' ? Math.sin(sh.t * 20) * 0.15 : 0);
      sh.mesh.position.set(sh.x, y, sh.z);
      if (sh.kind === 'bubble') sh.mesh.scale.setScalar(1 + Math.sin(sh.t * 18) * 0.06);
    }
    this.shots = this.shots.filter((sh) => !sh.dead);
  },

  doorNear(e, pad) {
    for (const door of this.doors) {
      if (door.open) continue;
      for (const [c, r] of door.tiles) {
        const x0 = (c - this.W / 2) * CELL, z0 = (r - this.H / 2) * CELL;
        const dx = e.x - clamp(e.x, x0, x0 + CELL), dz = e.z - clamp(e.z, z0, z0 + CELL);
        if (Math.hypot(dx, dz) < pad) return door;
      }
    }
    return null;
  },

  unlock(door, e) {
    door.open = true;
    e.hasKey = false;
    this.game.audio.play('fanfare');
    this.game.ui.toast(t('keep.unlock'), 1400);
    this.confetti.burst(new THREE.Vector3(door.x, 1.2, door.z), 0, { count: 40, speed: 7, up: 4, colors: [COLORS.gold, 0xffffff, e.p.color], life: 1.1, size: 0.16 });
    this.updateFlow();
  },

  updateDoorsAndChests(dt, active) {
    for (const door of this.doors) {
      if (door.open) {
        if (door.sink < 1) {
          door.sink = Math.min(1, door.sink + dt * 1.6);
          for (const m of door.meshes) { m.position.y = -door.sink * 1.75; m.visible = door.sink < 1; }
        }
        continue;
      }
      // Leaning on a locked door with a key also opens it.
      const carrier = active && this.ents.find((e) => e.state === 'walk' && e.hasKey && this.doorNear(e, PR + 0.2) === door);
      door.lean = carrier ? door.lean + dt : 0;
      if (carrier && door.lean > 0.5) this.unlock(door, carrier);
    }
    for (const c of this.chests) {
      if (c.open) {
        c.lid.rotation.x += (-1.9 - c.lid.rotation.x) * Math.min(1, dt * 8);
        continue;
      }
      const e = active && this.ents.find((o) => o.state === 'walk' && Math.hypot(o.x - c.x, o.z - c.z) < c.r + PR + 0.25);
      c.lean = e ? c.lean + dt : 0;
      c.lid.rotation.x = e ? -Math.abs(Math.sin(this.time * 20)) * 0.08 : 0;
      if (e && c.lean > 0.7) this.openChest(c, e);
    }
  },

  addFx(kind, x, z, o) {
    if (kind === 'arc') {
      const geo = sharedGeo(`kArc${o.rad}|${o.half}`, () => new THREE.RingGeometry(0.5, o.rad, 28, 1, -Math.PI / 2 - o.half, o.half * 2));
      const g = new THREE.Group();
      g.position.set(x, 0.5, z);
      g.rotation.y = o.yaw;
      const m = new THREE.Mesh(geo, fadeMat(0xffffff, 0.55));
      m.rotation.x = -Math.PI / 2;
      g.add(m);
      this.level.add(g);
      this.fx.push({ kind, obj: g, mat: m.material, life: o.life, max: o.life });
    } else if (kind === 'ring') {
      const m = new THREE.Mesh(sharedGeo('kRing', () => new THREE.RingGeometry(0.85, 1, 48)), fadeMat(o.color, 0.6));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.15, z);
      this.level.add(m);
      this.fx.push({ kind, obj: m, mat: m.material, life: o.life, max: o.life, from: o.from, to: o.to });
    }
  },

  spawnStarFx(x, y, z) {
    const s = makeStar(COLORS.gold);
    s.scale.setScalar(0.5);
    s.position.set(x, y, z);
    this.level.add(s);
    const a = Math.random() * Math.PI * 2;
    this.fx.push({ kind: 'star', obj: s, life: 0.9, max: 0.9, vx: Math.cos(a) * 1.5, vy: 4 + Math.random() * 2, vz: Math.sin(a) * 1.5, spin: 8 });
  },

  updateFx(dt) {
    for (const f of this.fx) {
      f.life -= dt;
      const k = Math.max(0, f.life / f.max);
      if (f.kind === 'arc') f.mat.opacity = 0.55 * k;
      else if (f.kind === 'ring') { f.obj.scale.setScalar(f.from + (f.to - f.from) * (1 - k)); f.mat.opacity = 0.6 * k; }
      else {
        f.vy -= (f.kind === 'piece' ? 14 : 6) * dt;
        f.obj.position.x += f.vx * dt; f.obj.position.y += f.vy * dt; f.obj.position.z += f.vz * dt;
        f.obj.rotation.y += f.spin * dt;
        f.obj.rotation.x += f.spin * 0.5 * dt;
        f.obj.scale.setScalar((f.kind === 'star' ? 0.5 : 1) * Math.min(1, k * 2.5));
      }
      if (f.life <= 0) {
        this.level.remove(f.obj);
        if (f.mat) f.mat.dispose();
      }
    }
    this.fx = this.fx.filter((f) => f.life > 0);
  },

  /** Floating text; dark = dark outline (for gold/white text that needs contrast). */
  floater(text, pos, css, life, dark = false) {
    const el = this.game.ui.label('label');
    el.textContent = text;
    el.style.color = css;
    if (dark) { el.style.webkitTextStroke = '0.2em #2b2340'; el.style.fontSize = 'clamp(12px, 1.2vw, 20px)'; }
    // Stack texts that pop up at the same spot instead of drawing them on top of each other.
    const p = pos.clone();
    const near = this.floaters.filter((f) => Math.abs(f.pos.x - p.x) < 2.5 && Math.abs(f.pos.z - p.z) < 1.5 && f.life > f.max * 0.4).length;
    p.y += near * 0.75;
    this.floaters.push({ el, pos: p, life, max: life });
  },

  updateFloaters(dt) {
    for (const f of this.floaters) {
      f.life -= dt;
      f.pos.y += dt * 1.2;
      this.game.ui.place(f.el, f.pos, this.camera);
      f.el.style.opacity = String(clamp(f.life / f.max * 2, 0, 1));
      if (f.life <= 0) f.el.remove();
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  },

  inStairs(x, z) {
    const s = this.stairs;
    return !this.fog && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1;
  },

  updateLamps(dt) {
    for (const tc of this.torches) tc.flame.scale.set(1, 1 + Math.sin(this.time * 11 + tc.phase) * 0.15 + Math.sin(this.time * 17 + tc.phase) * 0.08, 1);
    if (this.darkLamps?.()) return;
    this.lampT -= dt;
    if (this.lampT > 0) return;
    this.lampT = 0.3;
    const c = this.camCenter;
    const near = [...this.torches].sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z));
    this.lamps.forEach((pl, i) => {
      const tc = near[i];
      pl.intensity = tc ? 4 : 0;
      pl.distance = 10;
      if (tc) pl.position.set(tc.x, 1.6, tc.z);
    });
  },

  /** The boss health bar: name, phase and notches where the next phases start. */
  bossBar() {
    const b = this.boss;
    const pct = Math.round(b.pct * 100);
    const notches = b.phases.map((p) => `<span style="position:absolute;left:${p * 100}%;top:-2px;bottom:-2px;width:3px;background:#2b2340"></span>`).join('');
    const phase = b.phases.length ? ` <small style="opacity:.7">${esc(t('keep.phase', { n: b.phase + 1, m: b.phases.length + 1 }))}</small>` : '';
    return `<div class="pill" style="flex-direction:column;gap:3px;padding:6px 22px"><div><b>${esc(t(b.nameKey))}</b>${phase}</div>`
      + `<span style="position:relative;display:block;width:clamp(180px,26vw,420px);height:.8em;border-radius:1em;background:#e6defa;border:2px solid #2b2340"><span style="display:block;height:100%;width:${pct}%;border-radius:1em;background:linear-gradient(#c78bff,#8a45e0)"></span>${notches}</span></div>`;
  },
};
