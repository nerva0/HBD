// Сборка Three.js-сцены зоны: инстансинг стен/полов/потолков, факелы, пул света, пропсы.
import * as THREE from '../../vendor/three/three.module.min.js';
import { CELL, WALL_H, PALETTES, ZONE_LIGHTS } from '../data/config.js';
import {
  createChestModel, createAltarModel, createStatueModel, createExitModel, createBarrierModel,
  createPickupModel, createCacheModel, createThroneModel, createSealModel,
} from './models.js';

function makeStoneTexture(pal) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = pal.base; ctx.fillRect(0, 0, 256, 256);
  // кирпичи 4 ряда
  for (let r = 0; r < 4; r++) {
    const off = (r & 1) ? 32 : 0;
    for (let col = -1; col < 3; col++) {
      ctx.fillStyle = ((r + col) & 1) ? pal.a : pal.b;
      const x = col * 128 + off + 4, y = r * 64 + 4;
      ctx.fillRect(x, y, 120, 56);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x, y + 52, 120, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.fillRect(x, y, 120, 3);
    }
  }
  // шум/трещины
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.16})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 1 + Math.random() * 3);
  }
  for (let i = 0; i < 10; i++) {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1 + Math.random();
    ctx.beginPath();
    let x = Math.random() * 256, y = Math.random() * 256;
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  // мох
  ctx.fillStyle = pal.moss;
  for (let i = 0; i < 22; i++) {
    ctx.beginPath();
    ctx.ellipse(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 16, 3 + Math.random() * 8, Math.random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorTexture(pal) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = pal.base; ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      ctx.fillStyle = ((x + y) & 1) ? pal.a : pal.b;
      ctx.fillRect(x * 128 + 4, y * 128 + 4, 120, 120);
    }
  }
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1 + Math.random();
    ctx.beginPath();
    let x = Math.random() * 256, y = Math.random() * 256;
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 50; y += (Math.random() - 0.5) * 50; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.18})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 6, 2 + Math.random() * 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WorldView {
  constructor(scene, ambientLight) {
    this.scene = scene;
    this.ambient = ambientLight;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.zone = null;
    this.palette = null;
    this.torchPositions = [];
    this.torchLights = [];
    for (let i = 0; i < 6; i++) {
      const l = new THREE.PointLight(0xffa040, 0, 15, 1.45);
      l.position.set(0, -50, 0);
      scene.add(l);
      this.torchLights.push(l);
    }
    this._poolTimer = 0;
    this._poolIdx = [];
    this.chests = new Map();
    this.altars = new Map();
    this.statues = new Map();
    this.pickups = new Map();
    this.barriers = new Map();
    this.animated = [];
    this.seal = null;
    this.cache = null;
    this.exitGroups = [];
    this._time = 0;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.25);
  }

  setSceneMood(palKey) {
    const pal = PALETTES[palKey] || PALETTES.crypts;
    this.palette = pal;
    this.scene.background = new THREE.Color(pal.fog);
    this.scene.fog = new THREE.FogExp2(pal.fog, pal.fogDensity);
    this.ambient.color.setHex(pal.ambient);
    this.ambient.intensity = pal.ambIntensity;
  }

  buildZone(zone, palKey) {
    this.disposeZone();
    this.zone = zone;
    this.setSceneMood(palKey);
    const pal = this.palette;
    this.lights = ZONE_LIGHTS[this.palette.key] || ZONE_LIGHTS.crypts;
    const root = this.root;

    const wallTex = makeStoneTexture(pal.wall);
    wallTex.repeat.set(2, 1.5);
    const floorTex = makeFloorTexture(pal.floor);
    floorTex.repeat.set(1.5, 1.5);
    const wallMat = new THREE.MeshLambertMaterial({ map: wallTex });
    const floorMat = new THREE.MeshLambertMaterial({ map: floorTex });
    const ceilMat = new THREE.MeshLambertMaterial({ color: pal.ceiling });
    this._texDispose = [wallTex, floorTex];

    // ---- инстансинг: пол, потолок, стены ----
    const floorCells = [], ceilCells = [], wallCells = [];
    const w = zone.w, h = zone.h, grid = zone.grid;
    const isFloor = (x, y) => x >= 0 && y >= 0 && x < w && y < h && grid[y * w + x] === 1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (isFloor(x, y)) {
          floorCells.push([x, y]);
          ceilCells.push([x, y]);
        } else if (isFloor(x + 1, y) || isFloor(x - 1, y) || isFloor(x, y + 1) || isFloor(x, y - 1)) {
          wallCells.push([x, y]);
        }
      }
    }
    const dummy = new THREE.Object3D();
    const planeGeo = new THREE.PlaneGeometry(CELL, CELL);
    const boxGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);

    const makeInst = (geo, mat, cells, fn) => {
      const im = new THREE.InstancedMesh(geo, mat, cells.length);
      cells.forEach(([x, y], i) => {
        fn(dummy, x, y);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      root.add(im);
      return im;
    };
    makeInst(planeGeo, floorMat, floorCells, (d, x, y) => {
      d.position.set(x * CELL + CELL / 2, 0, y * CELL + CELL / 2);
      d.rotation.set(-Math.PI / 2, 0, 0);
      d.scale.set(1, 1, 1);
    });
    makeInst(planeGeo, ceilMat, ceilCells, (d, x, y) => {
      d.position.set(x * CELL + CELL / 2, WALL_H, y * CELL + CELL / 2);
      d.rotation.set(Math.PI / 2, 0, 0);
      d.scale.set(1, 1, 1);
    });
    makeInst(boxGeo, wallMat, wallCells, (d, x, y) => {
      d.position.set(x * CELL + CELL / 2, WALL_H / 2, y * CELL + CELL / 2);
      d.rotation.set(0, 0, 0);
      d.scale.set(1, 1, 1);
    });

    // ---- факелы ----
    const torches = zone.content.torches;
    this.torchPositions = torches.map((t) => ({ x: t.x, z: t.z, y: t.y2 }));
    const flameGeo = new THREE.ConeGeometry(0.11, 0.32, 5);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const handleGeo = new THREE.BoxGeometry(0.07, 0.55, 0.07);
    const handleMat = new THREE.MeshLambertMaterial({ color: 0x2e1d10 });
    const flameInst = new THREE.InstancedMesh(flameGeo, flameMat, Math.max(1, torches.length));
    const handleInst = new THREE.InstancedMesh(handleGeo, handleMat, Math.max(1, torches.length));
    const flameColor = new THREE.Color(pal.flame);
    torches.forEach((t, i) => {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(t.x, t.y2 + 0.14, t.z);
      dummy.updateMatrix(); flameInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(t.x, t.y2 - 0.3, t.z);
      dummy.updateMatrix(); handleInst.setMatrixAt(i, dummy.matrix);
      if (flameInst.setColorAt) flameInst.setColorAt(i, flameColor);
    });
    flameInst.count = torches.length; handleInst.count = torches.length;
    flameInst.instanceMatrix.needsUpdate = true; handleInst.instanceMatrix.needsUpdate = true;
    if (flameInst.instanceColor) flameInst.instanceColor.needsUpdate = true;
    flameInst.frustumCulled = false; handleInst.frustumCulled = false;
    root.add(flameInst); root.add(handleInst);
    this.flameInst = flameInst;

    // ---- декор тронного зала: колонны и ковёр ----
    if (palKey === 'throne') {
      const colGeo = new THREE.BoxGeometry(0.85, WALL_H, 0.85);
      const colMat = new THREE.MeshLambertMaterial({ color: 0x7a5f4e });
      const colPos = [[5, 7], [5, 11], [5, 15], [18, 7], [18, 11], [18, 15], [9, 5], [15, 5]];
      const cols = new THREE.InstancedMesh(colGeo, colMat, colPos.length);
      colPos.forEach(([cx, cy], i) => {
        dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
        dummy.position.set(cx * CELL + CELL / 2, WALL_H / 2, cy * CELL + CELL / 2);
        dummy.updateMatrix(); cols.setMatrixAt(i, dummy.matrix);
      });
      cols.instanceMatrix.needsUpdate = true; cols.frustumCulled = false;
      root.add(cols);
      const capMat = new THREE.MeshLambertMaterial({ color: 0x9a7a4a });
      const capGeo = new THREE.BoxGeometry(1.15, 0.22, 1.15);
      const caps = new THREE.InstancedMesh(capGeo, capMat, colPos.length * 2);
      colPos.forEach(([cx, cy], i) => {
        for (let k = 0; k < 2; k++) {
          dummy.position.set(cx * CELL + CELL / 2, k === 0 ? 0.14 : WALL_H - 0.12, cy * CELL + CELL / 2);
          dummy.updateMatrix(); caps.setMatrixAt(i * 2 + k, dummy.matrix);
        }
      });
      caps.instanceMatrix.needsUpdate = true; caps.frustumCulled = false;
      root.add(caps);
      const carpet = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 33), new THREE.MeshLambertMaterial({ color: 0x5e1c17 }));
      carpet.rotation.x = -Math.PI / 2;
      carpet.position.set(12.5 * CELL, 0.02, 33.0);
      root.add(carpet);
    }

    // ---- сундуки ----
    for (const ch of zone.content.chests) {
      const m = createChestModel(0x52311a, pal.torch ? 0xd4a442 : 0xd4a442);
      m.group.position.set(ch.x, 0, ch.z);
      m.group.rotation.y = (ch.cx * 1.7 + ch.cy) % 0.5 - 0.25;
      root.add(m.group);
      this.chests.set(ch.id, { ...m, open: false, anim: 0, x: ch.x, z: ch.z, data: ch });
    }

    // ---- алтари ----
    for (const a of zone.content.altars) {
      const g = createAltarModel();
      g.position.set(a.x, 0, a.z);
      root.add(g);
      this.altars.set(a.id, { group: g, x: a.x, z: a.z, data: a, orb: g.userData.orb, ring: g.userData.ring });
    }

    // ---- статуи ----
    for (const s of zone.content.statues) {
      const g = createStatueModel(s.spirit);
      g.position.set(s.x, 0, s.z);
      if (s.room === 'throne') g.scale.setScalar(0.85);
      root.add(g);
      this.statues.set(s.id, { group: g, active: false, data: s });
      this.setStatueActive(s.id, false);
    }

    // ---- находки ----
    for (const p of zone.content.pickups) {
      const g = createPickupModel(p.kind, p.ref);
      g.position.set(p.x, 0, p.z);
      g.rotation.y = (p.cx * 0.9 + p.cy * 0.4) % Math.PI;
      root.add(g);
      const item = { group: g, kind: p.kind, ref: p.ref, x: p.x, z: p.z, data: p, baseY: 0, phase: (p.cx + p.cy) * 0.7 };
      this.pickups.set(p.id, item);
      this.animated.push(item);
    }

    // ---- выходы: вперёд (голубой портал) и назад (янтарный портал) ----
    this.exitGroups = [];
    const addExit = (ex, isBack) => {
      if (!ex) return;
      const g = createExitModel(isBack ? 0xffd28a : 0x9fd8ff, isBack ? 0xffe6b0 : 0xa8ddff);
      g.position.set(ex.x, 0, ex.z);
      g.rotation.y = Math.atan2(zone.content.spawn.x - ex.x, zone.content.spawn.z - ex.z);
      root.add(g);
      this.exitGroups.push(g);
    };
    addExit(zone.content.exit, false);
    addExit(zone.content.backExit, true);

    // ---- барьеры ----
    for (const b of zone.content.barriers) {
      const g = createBarrierModel(b.type);
      g.position.set(b.x, 0, b.z);
      g.rotation.y = Math.PI / 2;
      root.add(g);
      this.barriers.set(b.id, { group: g, data: b, removed: false });
    }

    // ---- тайник короля ----
    this.cache = null;
    if (zone.content.cache) {
      const c = zone.content.cache;
      const g = createCacheModel();
      g.position.set(c.x, 0, c.z);
      root.add(g);
      this.cache = { group: g, data: c, ud: g.userData };
      this.setCacheState('locked');
    }

    // ---- особые пропсы (трон, печать) ----
    this.seal = null;
    for (const pr of zone.content.props) {
      if (pr.type === 'throne') {
        const g = createThroneModel();
        g.position.set(pr.x, 0, pr.z);
        root.add(g);
      } else if (pr.type === 'seal') {
        const g = createSealModel();
        g.position.set(pr.x, 0, pr.z);
        root.add(g);
        this.seal = { group: g, x: pr.x, z: pr.z, ud: g.userData };
      }
    }
    this._poolTimer = 0;
    this.updateTorchPool(zone.content.spawn.x, zone.content.spawn.z, true);
  }

  setStatueActive(id, active) {
    const s = this.statues.get(id);
    if (!s) return;
    s.active = active;
    const ud = s.group.userData;
    ud.glow.visible = active;
    ud.glowMat.opacity = active ? 0.16 : 0;
    ud.eyes.visible = active;
  }

  setCacheState(state) {
    if (!this.cache) return;
    const { lid, crown, orb } = this.cache.ud;
    if (state === 'locked') {
      lid.rotation.x = 0; crown.visible = false; orb.material.color.setHex(0xff5a2e);
    } else if (state === 'unlocked') {
      lid.rotation.x = 0; crown.visible = true; orb.material.color.setHex(0xffd27a);
    } else {
      lid.rotation.x = -1.2; crown.visible = false; orb.visible = false;
    }
    this.cache.state = state;
  }

  setChestOpen(id, open, instant = false) {
    const c = this.chests.get(id);
    if (!c) return;
    c.open = open;
    if (instant) { c.anim = open ? 1 : 0; c.lidPivot.rotation.x = -c.anim * 1.9; }
  }

  setPickupVisible(id, visible) {
    const p = this.pickups.get(id);
    if (p) p.group.visible = visible;
  }

  removeBarrier(id) {
    const b = this.barriers.get(id);
    if (!b) return;
    b.removed = true;
    b.group.visible = false;
  }

  restoreBarrier(id) {
    const b = this.barriers.get(id);
    if (!b) return;
    b.removed = false;
    b.group.visible = true;
  }

  // Зона: сброс/скрытие объектов по состоянию забега
  applyRunVisuals(run) {
    if (!this.zone) return;
    for (const [id, c] of this.chests) {
      const opened = run.flags.chests.includes(id);
      this.setChestOpen(id, opened, true);
      if (opened) c.group.visible = true;
    }
    for (const [id, p] of this.pickups) {
      this.setPickupVisible(id, !run.flags.pickups.includes(id));
    }
    for (const [id, b] of this.barriers) {
      if (run.flags.barriers.includes(id)) this.removeBarrier(id); else this.restoreBarrier(id);
    }
    for (const [id, s] of this.statues) {
      this.setStatueActive(id, run.flags.statues.includes(s.data.spirit));
    }
    if (this.cache) {
      if (run.flags.cacheOpened) this.setCacheState('opened');
      else if (run.flags.puzzleSolved) this.setCacheState('unlocked');
      else this.setCacheState('locked');
    }
  }

  updateTorchPool(px, pz, force = false) {
    if (!this.torchPositions.length) {
      for (const l of this.torchLights) l.intensity = 0;
      return;
    }
    // ближайшие 6 факелов
    const sorted = this.torchPositions
      .map((t, i) => ({ i, d: (t.x - px) * (t.x - px) + (t.z - pz) * (t.z - pz) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, this.torchLights.length);
    for (let k = 0; k < this.torchLights.length; k++) {
      const l = this.torchLights[k];
      if (k < sorted.length) {
        const t = this.torchPositions[sorted[k].i];
        l.position.set(t.x, t.y + 0.12, t.z);
        l.color.setHex(this.palette.torch);
        l.distance = (this.lights && this.lights.torchD) || 15.5;
        l.userData.on = true;
      } else {
        l.userData.on = false;
      }
    }
  }

  update(dt, time, playerPos) {
    this._time = time;
    // пул света
    this._poolTimer -= dt;
    if (this._poolTimer <= 0 && playerPos) {
      this._poolTimer = 0.18;
      this.updateTorchPool(playerPos.x, playerPos.z);
    }
    for (let k = 0; k < this.torchLights.length; k++) {
      const l = this.torchLights[k];
      if (!l.userData.on) { l.intensity = 0; continue; }
      const fl = ((this.lights && this.lights.torchI) || 21) * (1 + Math.sin(time * 9.3 + k * 2.1) * 0.12 + Math.sin(time * 23.7 + k) * 0.07);
      l.intensity = fl;
    }
    // покачивание находок
    for (const it of this.animated) {
      if (!it.group.visible) continue;
      const y = Math.sin(time * 1.6 + it.phase) * 0.06;
      it.group.position.y = y;
      if (it.group.userData && it.group.userData.spin) {
        it.group.userData.spin.rotation.y = time * 1.2;
        if (it.group.userData.halo) it.group.userData.halo.rotation.z = time * 0.6;
      }
    }
    // сундуки (анимация крышки)
    for (const [, c] of this.chests) {
      if (c.open && c.anim < 1) {
        c.anim = Math.min(1, c.anim + dt * 3.2);
        c.lidPivot.rotation.x = -c.anim * 1.9;
      }
    }
    // порталы
    for (const g of this.exitGroups) {
      const ud = g.userData;
      ud.veilMat.opacity = 0.22 + Math.sin(time * 2.2) * 0.08;
    }
    // алтари
    for (const [, a] of this.altars) {
      a.orb.position.y = 1.72 + Math.sin(time * 1.8 + a.x) * 0.07;
      a.orb.rotation.y = time * 0.8;
      a.ring.material.opacity = 0.45 + Math.sin(time * 2.0) * 0.2;
    }
    // печать
    if (this.seal) {
      const ud = this.seal.ud;
      const p = 0.75 + Math.sin(time * 2.1) * 0.2;
      ud.matOuter.opacity = p;
      ud.matInner.opacity = 0.45 + Math.sin(time * 3.0) * 0.15;
      ud.spokes.rotation.y = time * 0.12;
    }
    // тайник
    if (this.cache) {
      const ud = this.cache.ud;
      if (this.cache.state === 'unlocked') {
        ud.crown.position.y = 1.25 + Math.sin(time * 2.2) * 0.08;
        ud.crown.rotation.y = time * 0.7;
      }
    }
    // статуи: пульс свечения
    for (const [, s] of this.statues) {
      if (s.active) s.group.userData.glowMat.opacity = 0.13 + Math.sin(time * 2.4) * 0.04;
    }
  }

  disposeZone() {
    // очистка геометрий/материалов/текстур
    const root = this.root;
    root.traverse((o) => {
      if (o.isMesh || o.isInstancedMesh) {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m) continue;
          if (m.map && !(this._texDispose || []).includes(m.map)) m.map.dispose();
          m.dispose();
        }
      }
    });
    if (this._texDispose) { for (const t of this._texDispose) t.dispose(); this._texDispose = null; }
    this.scene.remove(root);
    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.zone = null;
    this.chests.clear(); this.altars.clear(); this.statues.clear(); this.pickups.clear(); this.barriers.clear();
    this.animated = [];
    this.cache = null; this.seal = null; this.exitGroups = [];
    this.torchPositions = [];
    for (const l of this.torchLights) { l.intensity = 0; l.userData.on = false; }
  }
}
