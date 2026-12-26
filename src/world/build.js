// Сборка Three.js-сцены зоны: инстансинг стен/полов/потолков, факелы, пул света, пропсы.
import * as THREE from '../../vendor/three/three.module.min.js';
import { CELL, WALL_H, PALETTES, ZONE_LIGHTS } from '../data/config.js?v=042';
import {
  createChestModel, createAltarModel, createStatueModel, createExitModel, createBarrierModel,
  createPickupModel, createCacheModel, createThroneModel, createSealModel,
} from './models.js?v=042';
import { assets } from './assets.js?v=042';
import { Rng, hashSeed } from '../core/rng.js?v=042';

// Общие материалы сцены: переживают смену зоны, чтобы не перекомпилировать WebGL-программы каждый переход.
const _stdCache = new Map();
const _lamCache = new Map();
const _basicCache = new Map();
function sharedStd(key, opts) {
  let m = _stdCache.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial(opts); m.userData.shared = true; _stdCache.set(key, m); }
  return m;
}
function sharedLambert(key, opts) {
  let m = _lamCache.get(key);
  if (!m) { m = new THREE.MeshLambertMaterial(opts); m.userData.shared = true; _lamCache.set(key, m); }
  return m;
}
function sharedBasic(key, opts) {
  let m = _basicCache.get(key);
  if (!m) { m = new THREE.MeshBasicMaterial(opts); m.userData.shared = true; _basicCache.set(key, m); }
  return m;
}

function makeGlowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeDustTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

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
      const l = new THREE.PointLight(0xffa040, 0, 15, 1.2);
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
    // Атмосфера 0.4.0: полусферный свет, спрайты свечения (факелы/свечи/огни), пыль.
    this.hemi = new THREE.HemisphereLight(0x7a6a58, 0x1a1410, 0.4);
    scene.add(this.hemi);
    this.glowTex = makeGlowTexture();
    this.dustTex = makeDustTexture();
    this.dust = null; this.dustBase = null;
    this.glows = [];
    this.glowMesh = null;
    this.beamMats = null;
  }

  setSceneMood(palKey) {
    const pal = PALETTES[palKey] || PALETTES.crypts;
    this.palette = pal;
    this.scene.background = new THREE.Color(pal.fog);
    this.scene.fog = new THREE.FogExp2(pal.fog, pal.fogDensity);
    // Базовый заполняющий свет для PBR (albedo текстур тёмное, физические единицы Three 0.188).
    const pbr = pal.pbr || {};
    this.ambient.color.setHex(pbr.ambientLight ?? 0xd8c2a2);
    this.ambient.intensity = pbr.ambientInt ?? 2.05;
    this.hemi.color.setHex(pbr.hemiSky ?? 0xa89680);
    this.hemi.groundColor.setHex(pbr.hemiGround ?? 0x2a1e16);
    this.hemi.intensity = (pbr.hemiInt ?? 0.45) * 3.9;
  }

  buildZone(zone, palKey) {
    this.disposeZone();
    this.zone = zone;
    this.setSceneMood(palKey);
    const pal = this.palette;
    this.lights = ZONE_LIGHTS[this.palette.key] || ZONE_LIGHTS.crypts;
    const root = this.root;

    const pbrCfg = pal.pbr || {};
    const usePbr = assets.hasTextures('wall', 'color', 'normal', 'rough') && assets.hasTextures('floor', 'color', 'normal', 'rough');
    let wallMat, floorMat, ceilMat;
    if (usePbr) {
      const wallSet = (pbrCfg.wallSet === 'ruins' && assets.hasTextures('ruins', 'color', 'normal', 'rough')) ? 'ruins' : 'wall';
      const wset = wallSet === 'ruins' ? assets.textures.ruins : assets.textures.wall;
      const fset = assets.textures.floor;
      wallMat = sharedStd(`wall:${pal.key}:${wallSet}`, {
        map: wset.color, normalMap: wset.normal || null, roughnessMap: wset.rough || null,
        color: pbrCfg.wallTint ?? 0x9a938a, roughness: pbrCfg.wallRough ?? 0.92, metalness: 0.0,
        normalScale: new THREE.Vector2(pbrCfg.normal ?? 1.0, pbrCfg.normal ?? 1.0),
      });
      floorMat = sharedStd(`floor:${pal.key}`, {
        map: fset.color, normalMap: fset.normal || null, roughnessMap: fset.rough || null,
        color: pbrCfg.floorTint ?? 0x8e867a, roughness: pbrCfg.floorRough ?? 0.9, metalness: pbrCfg.floorMetal ?? 0.0,
        normalScale: new THREE.Vector2(pbrCfg.normal ?? 1.0, pbrCfg.normal ?? 1.0),
      });
      ceilMat = sharedStd(`ceil:${pal.key}`, { map: wset.color, color: pbrCfg.ceilTint ?? 0x4a3c32, roughness: 1.0 });
      this._texDispose = [];
    } else {
      const wallTex = makeStoneTexture(pal.wall);
      wallTex.repeat.set(2, 1.5);
      const floorTex = makeFloorTexture(pal.floor);
      floorTex.repeat.set(1.5, 1.5);
      wallMat = new THREE.MeshLambertMaterial({ map: wallTex });
      floorMat = new THREE.MeshLambertMaterial({ map: floorTex });
      ceilMat = new THREE.MeshLambertMaterial({ color: pal.ceiling });
      this._texDispose = [wallTex, floorTex];
    }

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
    const flameGeo = new THREE.ConeGeometry(0.125, 0.40, 5);
    const flameMat = sharedBasic('torch:flame', { color: 0xffffff });
    const handleGeo = new THREE.BoxGeometry(0.07, 0.55, 0.07);
    const handleMat = sharedLambert('torch:handle', { color: 0x2e1d10 });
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
      const colMat = sharedLambert('throne:col', { color: 0x7a5f4e });
      const colPos = [[5, 7], [5, 11], [5, 15], [18, 7], [18, 11], [18, 15], [9, 5], [15, 5]];
      const cols = new THREE.InstancedMesh(colGeo, colMat, colPos.length);
      colPos.forEach(([cx, cy], i) => {
        dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
        dummy.position.set(cx * CELL + CELL / 2, WALL_H / 2, cy * CELL + CELL / 2);
        dummy.updateMatrix(); cols.setMatrixAt(i, dummy.matrix);
      });
      cols.instanceMatrix.needsUpdate = true; cols.frustumCulled = false;
      root.add(cols);
      const capMat = sharedLambert('throne:cap', { color: 0x9a7a4a });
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
      const carpet = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 32.4), sharedStd('throne:carpet', { color: 0x3c1010, roughness: 0.96 }));
      carpet.rotation.x = -Math.PI / 2;
      carpet.position.set(12.5 * CELL, 0.02, 33.0);
      root.add(carpet);
      const trimMat = sharedBasic('throne:trim', { color: 0x8f6f36 });
      for (const sx of [-1, 1]) {
        const trim = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 32.4), trimMat);
        trim.rotation.x = -Math.PI / 2;
        trim.position.set(12.5 * CELL + sx * 1.24, 0.03, 33.0);
        root.add(trim);
      }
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
    this._buildDecor(zone, palKey, pal);
    this._buildGlows();
    this._buildAtmosphere(zone, palKey, pal);
    this._poolTimer = 0;
    this.updateTorchPool(zone.content.spawn.x, zone.content.spawn.z, true);
  }

  // Вспомогательный инстансинг для декора.
  _inst(geo, material, list) {
    if (!list || !list.length) return null;
    const im = new THREE.InstancedMesh(geo, material, list.length);
    const d = new THREE.Object3D();
    list.forEach((t, i) => {
      d.position.set(t.x, t.y || 0, t.z);
      d.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
      d.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    im.frustumCulled = false;
    this.root.add(im);
    return im;
  }

  _decorSpot(zone) {
    const occupied = new Set();
    const mark = (o) => { if (o && o.cx != null && o.cy != null) occupied.add(`${o.cx},${o.cy}`); };
    const c = zone.content;
    [c.spawn, c.exit, c.backExit, ...c.pickups, ...c.chests, ...c.altars, ...c.statues, c.cache,
      ...c.props, ...c.barriers, ...c.enemies].forEach(mark);
    const inRoom = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    const floorAt = (x, y) => x >= 0 && y >= 0 && x < zone.w && y < zone.h && zone.grid[y * zone.w + x] === 1;
    const spots = [];
    const seen = new Set();
    for (const r of zone.rooms) {
      for (let cy = r.y; cy < r.y + r.h; cy++) {
        for (let cx = r.x; cx < r.x + r.w; cx++) {
          const edgeN = cy === r.y, edgeS = cy === r.y + r.h - 1, edgeW = cx === r.x, edgeE = cx === r.x + r.w - 1;
          if (!edgeN && !edgeS && !edgeW && !edgeE) continue;
          const key = `${cx},${cy}`;
          if (seen.has(key) || occupied.has(key)) continue;
          seen.add(key);
          let door = false;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (!inRoom(r, cx + dx, cy + dy) && floorAt(cx + dx, cy + dy)) { door = true; break; }
          }
          if (door) continue;
          const side = edgeN ? 'N' : edgeS ? 'S' : edgeW ? 'W' : 'E';
          const off = 0.42;
          const px = side === 'W' ? cx * CELL + off + 0.25 : side === 'E' ? (cx + 1) * CELL - off - 0.25 : cx * CELL + CELL / 2;
          const pz = side === 'N' ? cy * CELL + off + 0.25 : side === 'S' ? (cy + 1) * CELL - off - 0.25 : cy * CELL + CELL / 2;
          const wx = side === 'W' ? cx * CELL + 0.18 : side === 'E' ? (cx + 1) * CELL - 0.18 : cx * CELL + CELL / 2;
          const wz = side === 'N' ? cy * CELL + 0.18 : side === 'S' ? (cy + 1) * CELL - 0.18 : cy * CELL + CELL / 2;
          spots.push({ side, px, pz, wx, wz, cx, cy });
        }
      }
    }
    const seedStr = `decor|${zone.id}|${zone.w}x${zone.h}|${c.spawn.cx},${c.spawn.cy}|${c.chests.map((ch) => ch.loot.souls).join(',')}|${c.torches.length}`;
    return { spots, rng: new Rng(hashSeed(seedStr)) };
  }

  _buildDecor(zone, palKey, pal) {
    const { spots, rng } = this._decorSpot(zone);
    const tx = assets.textures || {};
    const hasTex = (n) => !!(assets.hasTextures && assets.hasTextures(n, 'color'));
    const sig = `${palKey}|${hasTex('wood') ? 1 : 0}${hasTex('metal') ? 1 : 0}${hasTex('ruins') ? 1 : 0}`;
    const S = (name, opts) => sharedStd(`decor:${name}:${sig}`, opts);
    const matWood = S('wood', { map: hasTex('wood') ? tx.wood.color : null, normalMap: hasTex('wood') && tx.wood.normal ? tx.wood.normal : null, roughnessMap: hasTex('wood') && tx.wood.rough ? tx.wood.rough : null, color: 0x9a7854, roughness: 0.85 });
    const matWoodDark = S('woodDark', { map: matWood.map, color: 0x4a3422, roughness: 0.9 });
    const matIron = S('iron', { map: hasTex('metal') ? tx.metal.color : null, normalMap: hasTex('metal') && tx.metal.normal ? tx.metal.normal : null, roughnessMap: hasTex('metal') && tx.metal.rough ? tx.metal.rough : null, color: 0x8a8a8e, metalness: 0.78, roughness: 0.52 });
    const matStone = S('stone', { map: hasTex('ruins') ? tx.ruins.color : null, normalMap: hasTex('ruins') && tx.ruins.normal ? tx.ruins.normal : null, color: pal.pbr?.wallTint ?? 0x9a938a, roughness: 0.95 });
    const matStoneDark = S('stoneDark', { map: matStone.map, color: 0x6b645b, roughness: 0.96 });
    const matBone = S('bone', { color: 0xbbac88, roughness: 0.62 });
    const matStraw = S('straw', { color: 0x8a7436, roughness: 0.96 });
    const matMoss = S('moss', { color: 0x4c5c36, roughness: 0.96 });
    const matCloth = S('cloth', { color: 0x6f1a1c, roughness: 0.92, side: THREE.DoubleSide });
    const matGold = S('gold', { map: hasTex('metal') ? tx.metal.color : null, color: 0xc79a4a, metalness: 0.82, roughness: 0.38 });
    const matCandle = S('candle', { color: 0x9a8868, roughness: 0.84 });
    const matWax = S('wax', { color: 0x8a7c62, roughness: 0.8 });
    const matIce = S('ice', { color: 0x9fd2ee, roughness: 0.18, metalness: 0.05, transparent: true, opacity: 0.86, emissive: 0x0a2230, emissiveIntensity: 0.8 });
    const matIceDeep = S('iceDeep', { color: 0x6fb0d8, roughness: 0.25, transparent: true, opacity: 0.74, emissive: 0x081a28, emissiveIntensity: 0.6 });
    const matIceBeam = S('iceBeam', { color: 0x1f374b, roughness: 0.8 });
    const matFire = sharedBasic('decor:fire', { color: 0xffa040 });
    const matFireHot = sharedBasic('decor:fireHot', { color: 0xffe4a8 });
    const matFrostGlow = sharedBasic('decor:frostGlow', { color: 0xb8f0ff });
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const ico = new THREE.IcosahedronGeometry(1, 1);
    const cyl6 = new THREE.CylinderGeometry(1, 1, 1, 6);
    const cyl8 = new THREE.CylinderGeometry(1, 1, 1, 8);
    const cone6 = new THREE.ConeGeometry(1, 1, 6);
    const root = this.root;

    // Ореолы свечения собираются в один инстансный billboard-меш (1 draw call вместо десятков Sprite).
    const addGlow = (x, y, z, size, color, opacity = 0.45) => {
      this.glows.push({ x, y, z, size, color, opacity, phase: rng.float() * 6.28, speed: 6 + rng.float() * 5 });
    };

    // ---- балки/рёбра потолка во всех зонах ----
    const beams = [];
    for (const r of zone.rooms) {
      if (r.w < 6 && r.h < 6) continue;
      const step = palKey === 'throne' ? 3 : 2;
      for (let cy = r.y + 2; cy < r.y + r.h - 1; cy += step) {
        beams.push({ x: r.x * CELL + r.w * CELL / 2, y: WALL_H - 0.17, z: cy * CELL + CELL / 2, sx: r.w * CELL, sy: 0.22, sz: palKey === 'throne' ? 0.36 : 0.30 });
      }
    }
    const beamMat = palKey === 'catacombs' ? matIceBeam : palKey === 'throne' ? matStoneDark : matWoodDark;
    this._inst(cube, beamMat, beams);
    // светящиеся факелы: мягкие ореолы
    for (const t of zone.content.torches) addGlow(t.x, t.y2 + 0.16, t.z, 1.55, pal.torch, 0.42);

    const rollSpots = (density) => spots.filter(() => rng.float() < density);
    const along = (s) => (s.side === 'N' || s.side === 'S' ? [1, 0] : [0, 1]);

    if (palKey === 'dungeon') {
      const bT = [], bH = [], cT = [], sT = [], chT = [];
      const barrelGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.82, 10, 1);
      const hoopGeo = new THREE.TorusGeometry(0.33, 0.034, 5, 10); hoopGeo.rotateX(Math.PI / 2);
      const chainGeo = new THREE.CylinderGeometry(0.022, 0.032, 1, 5);
      for (const s of rollSpots(0.56)) {
        const a = along(s); const j = (rng.float() - 0.5) * 1.1;
        const px = s.px + a[0] * j, pz = s.pz + a[1] * j;
        const roll = rng.float();
        if (roll < 0.36) {
          const ry = rng.float() * 6.28, sy = 0.92 + rng.float() * 0.16;
          bT.push({ x: px, y: 0.41 * sy, z: pz, ry, sy });
          bH.push({ x: px, y: 0.2 * sy, z: pz, ry }); bH.push({ x: px, y: 0.62 * sy, z: pz, ry });
        } else if (roll < 0.64) {
          const sz = 0.52 + rng.float() * 0.24, ry = (rng.float() - 0.5) * 0.7;
          cT.push({ x: px, y: sz / 2, z: pz, ry, sx: sz, sy: sz, sz });
          if (rng.float() < 0.32) cT.push({ x: px + 0.04, y: sz + sz * 0.3, z: pz + 0.03, ry: ry + 0.45, sx: sz * 0.7, sy: sz * 0.6, sz: sz * 0.7 });
        } else if (roll < 0.8) {
          sT.push({ x: px + (rng.float() - 0.5) * 0.5, y: 0.05, z: pz + (rng.float() - 0.5) * 0.5, ry: rng.float() * 6.28, sx: 0.45 + rng.float() * 0.35, sy: 0.09 + rng.float() * 0.06, sz: 0.4 + rng.float() * 0.3 });
        } else {
          const L = 1.0 + rng.float() * 1.5;
          chT.push({ x: s.wx, y: WALL_H - L / 2, z: s.wz, sy: L });
        }
        if (rng.float() < 0.26) {
          const L = 0.8 + rng.float() * 1.6;
          chT.push({ x: s.wx, y: WALL_H - L / 2, z: s.wz, sy: L });
        }
      }
      this._inst(barrelGeo, matWood, bT);
      this._inst(hoopGeo, matIron, bH);
      this._inst(cube, matWoodDark, cT);
      this._inst(ico, matStraw, sT);
      this._inst(chainGeo, matIron, chT);
    } else if (palKey === 'crypts') {
      const body = [], lid = [], eff = [], urns = [], skulls = [], candles = [], flames = [], rings = [];
      const urnGeo = new THREE.IcosahedronGeometry(1, 1);
      const candleGeo = new THREE.CylinderGeometry(0.045, 0.055, 1, 6);
      for (const s of rollSpots(0.5)) {
        const a = along(s); const j = (rng.float() - 0.5) * 0.8;
        const px = s.px + a[0] * j, pz = s.pz + a[1] * j;
        const ry = a[0] ? 0 : Math.PI / 2;
        const roll = rng.float();
        if (roll < 0.46) {
          body.push({ x: px, y: 0.38, z: pz, ry, sx: 2.0, sy: 0.76, sz: 0.8 });
          lid.push({ x: px, y: 0.83, z: pz, ry, sx: 2.12, sy: 0.14, sz: 0.92 });
          eff.push({ x: px, y: 0.96, z: pz, ry, sx: 1.2, sy: 0.12, sz: 0.22 });
          eff.push({ x: px + a[0] * 0.42, y: 1.03, z: pz + a[1] * 0.42, ry, sx: 0.26, sy: 0.14, sz: 0.26 });
          // маленькая свеча у изголовья
          const cx = px + a[0] * 1.02 + (a[1] ? 0.3 : 0), cz = pz + a[1] * 1.02 + (a[0] ? 0.3 : 0);
          candles.push({ x: cx, y: 0.05, z: cz, sx: 1, sy: 0.1, sz: 1 });
          flames.push({ x: cx, y: 0.125, z: cz, sx: 0.03, sy: 0.07, sz: 0.03 });
        } else if (roll < 0.68) {
          urns.push({ x: px, y: 0.42, z: pz, ry: rng.float() * 6, sx: 0.25, sy: 0.42, sz: 0.25 });
          urns.push({ x: px + (a[0] ? 0.5 : 0.28), y: 0.3, z: pz + (a[1] ? 0.5 : 0.28), sx: 0.19, sy: 0.3, sz: 0.19 });
        } else if (roll < 0.86) {
          skulls.push({ x: px, y: 0.15, z: pz, ry: rng.float() * 6, sx: 0.15, sy: 0.14, sz: 0.16 });
          skulls.push({ x: px + 0.28, y: 0.12, z: pz + 0.12, ry: rng.float() * 6, sx: 0.13, sy: 0.12, sz: 0.14 });
        } else {
          for (let k = 0; k < 3; k++) {
            const cx = px + (rng.float() - 0.5) * 0.5, cz = pz + (rng.float() - 0.5) * 0.4, h = 0.12 + rng.float() * 0.24;
            candles.push({ x: cx, y: h / 2, z: cz, sx: 0.9 + rng.float() * 0.4, sy: h, sz: 0.9 + rng.float() * 0.4 });
            flames.push({ x: cx, y: h + 0.045, z: cz, sx: 0.032, sy: 0.08, sz: 0.032 });
          }
          addGlow(px, 0.42, pz, 0.9, 0xffb85a, 0.35);
        }
      }
      this._inst(cube, matStone, body);
      this._inst(cube, matStoneDark, lid);
      this._inst(cube, matStone, eff);
      this._inst(urnGeo, matStoneDark, urns);
      this._inst(urnGeo, matBone, skulls);
      this._inst(candleGeo, matCandle, candles);
      this._inst(ico, matFireHot, flames);
    } else if (palKey === 'catacombs') {
      const spikes = [], spikesDeep = [], icos = [], floorIce = [], crys = [], chains = [];
      const spikeGeo = new THREE.ConeGeometry(1, 1, 6);
      const octa = new THREE.OctahedronGeometry(1, 0);
      for (const s of rollSpots(0.55)) {
        const a = along(s); const j = (rng.float() - 0.5) * 1.0;
        const px = s.px + a[0] * j, pz = s.pz + a[1] * j;
        const roll = rng.float();
        if (roll < 0.4) {
          const h = 0.7 + rng.float() * 1.5, r = 0.16 + rng.float() * 0.16;
          spikes.push({ x: px, y: h / 2, z: pz, rx: (rng.float() - 0.5) * 0.15, ry: rng.float() * 6, sx: r, sy: h, sz: r });
          spikesDeep.push({ x: px + (a[0] ? 0.28 : 0.18), y: h * 0.28, z: pz + (a[1] ? 0.28 : 0.18), ry: rng.float() * 6, sx: r * 0.6, sy: h * 0.56, sz: r * 0.6 });
          if (s.cy === 0 || rng.float() < 0.6) {
            const hl = 0.35 + rng.float() * 0.8;
            spikes.push({ x: s.wx, y: WALL_H - hl / 2, z: s.wz, rx: Math.PI, sx: 0.10 + rng.float() * 0.07, sy: hl, sz: 0.10 + rng.float() * 0.07 });
          }
        } else if (roll < 0.62) {
          const sc = 0.28 + rng.float() * 0.3;
          floorIce.push({ x: px, y: 0.12, z: pz, ry: rng.float() * 6, rx: (rng.float() - 0.5) * 0.4, sx: sc * 1.5, sy: sc * 0.5, sz: sc });
        } else if (roll < 0.84) {
          const h = 0.5 + rng.float() * 0.7, r = 0.12 + rng.float() * 0.1;
          crys.push({ x: px, y: h / 2, z: pz, rx: (rng.float() - 0.5) * 0.5, rz: (rng.float() - 0.5) * 0.5, ry: rng.float() * 6, sx: r, sy: h, sz: r });
          addGlow(px, h * 0.6, pz, 0.85, 0x8fdcff, 0.32);
        } else {
          icos.push({ x: px, y: 0.26, z: pz, ry: rng.float() * 6, sx: 0.35, sy: 0.32, sz: 0.35 });
        }
      }
      this._inst(spikeGeo, matIce, spikes);
      this._inst(spikeGeo, matIceDeep, spikesDeep);
      this._inst(octa, matIce, crys);
      this._inst(octa, matIceDeep, floorIce);
      this._inst(ico, matStoneDark, icos);
    } else if (palKey === 'ruins') {
      const rT = [], cT = [], rootT = [], mT = [], beamBroken = [];
      const rootGeo = new THREE.CylinderGeometry(0.045, 0.085, 1, 5);
      for (const s of rollSpots(0.6)) {
        const a = along(s); const j = (rng.float() - 0.5) * 1.0;
        const px = s.px + a[0] * j, pz = s.pz + a[1] * j;
        const roll = rng.float();
        if (roll < 0.34) {
          const sc = 0.18 + rng.float() * 0.3;
          rT.push({ x: px, y: sc * 0.6, z: pz, ry: rng.float() * 6, rx: (rng.float() - 0.5) * 0.6, sx: sc * 1.3, sy: sc, sz: sc });
          if (rng.float() < 0.5) rT.push({ x: px + 0.3, y: sc * 0.3, z: pz + 0.2, ry: rng.float() * 6, sx: sc * 0.7, sy: sc * 0.55, sz: sc * 0.7 });
        } else if (roll < 0.54) {
          const h = 0.9 + rng.float() * 1.6;
          cT.push({ x: px, y: h / 2, z: pz, ry: rng.float() * 6, sx: 0.34, sy: h, sz: 0.34 });
          cT.push({ x: px, y: h + 0.11, z: pz, ry: rng.float() * 6, sx: 0.84, sy: 0.22, sz: 0.84 });
        } else if (roll < 0.74) {
          for (let k = 0; k < 2; k++) {
            const L = 0.8 + rng.float() * 1.2;
            rootT.push({ x: s.wx + a[0] * 0.2, y: L / 2, z: s.wz, rx: a[0] ? 0.5 + rng.float() * 0.4 : 0.1, rz: a[1] ? (rng.float() - 0.5) * 1.2 : (a[0] ? 0.7 : 0.6), sx: 0.8 + rng.float(), sy: L, sz: 0.8 + rng.float() });
          }
        } else {
          mT.push({ x: px, y: 0.035, z: pz, ry: rng.float() * 6, sx: 0.5 + rng.float() * 0.5, sy: 0.04, sz: 0.4 + rng.float() * 0.4 });
          mT.push({ x: s.wx + (a[0] ? 0.1 : (rng.float() - 0.5) * 1.2), y: 0.5 + rng.float() * 0.8, z: s.wz + (a[1] ? 0.1 : (rng.float() - 0.5) * 1.2), sx: 0.3 + rng.float() * 0.3, sy: 0.12, sz: 0.3 + rng.float() * 0.25, ry: rng.float() * 6 });
        }
        if (rng.float() < 0.18) {
          const L = 1.2 + rng.float() * 1.4;
          beamBroken.push({ x: s.wx, y: WALL_H - L / 2 - 0.05, z: s.wz, rz: (rng.float() - 0.5) * 0.5, sy: L, sx: 0.13, sz: 0.13 });
        }
      }
      this._inst(ico, matStoneDark, rT);
      this._inst(cyl8, matStone, cT);
      this._inst(rootGeo, matWoodDark, rootT);
      this._inst(ico, matMoss, mT);
      this._inst(cube, matWoodDark, beamBroken);
    } else if (palKey === 'throne') {
      const ban = [], banTrim = [], banEmblem = [], braz = [], fire = [], skulls = [], candles = [], flames = [], stands = [];
      const bowlGeo = new THREE.CylinderGeometry(0.42, 0.26, 0.26, 8, 1, true);
      for (const s of rollSpots(0.62)) {
        const a = along(s); const j = (rng.float() - 0.5) * 1.0;
        const px = s.px + a[0] * j, pz = s.pz + a[1] * j;
        const roll = rng.float();
        if (roll < 0.3) {
          const ry = s.side === 'N' ? 0 : s.side === 'S' ? Math.PI : s.side === 'W' ? Math.PI / 2 : -Math.PI / 2;
          const bx = s.wx + (s.side === 'W' ? 0.07 : s.side === 'E' ? -0.07 : 0);
          const bz = s.wz + (s.side === 'N' ? 0.07 : s.side === 'S' ? -0.07 : 0);
          ban.push({ x: bx, y: 2.25, z: bz, ry, sx: 0.72, sy: 2.25, sz: 0.03 });
          banTrim.push({ x: bx, y: 1.14, z: bz, ry, sx: 0.78, sy: 0.08, sz: 0.05 });
          banEmblem.push({ x: bx + (s.side === 'N' ? 0 : s.side === 'S' ? 0 : s.side === 'W' ? 0.02 : -0.02), y: 2.35, z: bz + (s.side === 'N' ? 0.02 : s.side === 'S' ? -0.02 : 0), ry, rz: Math.PI / 4, sx: 0.26, sy: 0.26, sz: 0.03 });
        } else if (roll < 0.56) {
          const sc = 1.0 + rng.float() * 0.15;
          stands.push({ x: px, y: 0.42 * sc, z: pz, sx: 0.07, sy: 0.84 * sc, sz: 0.07 });
          braz.push({ x: px, y: 0.92 * sc, z: pz, sx: sc, sy: sc, sz: sc });
          fire.push({ x: px, y: 1.08 * sc, z: pz, sx: 0.22, sy: 0.3, sz: 0.22 });
          addGlow(px, 1.12 * sc, pz, 1.9, 0xff8a3a, 0.48);
        } else if (roll < 0.8) {
          skulls.push({ x: px, y: 0.15, z: pz, ry: rng.float() * 6, sx: 0.15, sy: 0.14, sz: 0.16 });
          skulls.push({ x: px + 0.26, y: 0.12, z: pz + 0.1, ry: rng.float() * 6, sx: 0.13, sy: 0.12, sz: 0.14 });
        } else {
          for (let k = 0; k < 3; k++) {
            const cx = px + (rng.float() - 0.5) * 0.5, cz = pz + (rng.float() - 0.5) * 0.4, h = 0.14 + rng.float() * 0.26;
            candles.push({ x: cx, y: h / 2, z: cz, sx: 1, sy: h, sz: 1 });
            flames.push({ x: cx, y: h + 0.045, z: cz, sx: 0.032, sy: 0.08, sz: 0.032 });
          }
          addGlow(px, 0.45, pz, 0.95, 0xffb85a, 0.4);
        }
      }
      this._inst(cube, matCloth, ban);
      this._inst(cube, matGold, banTrim);
      this._inst(cube, matGold, banEmblem);
      this._inst(cyl6, matIron, stands);
      this._inst(bowlGeo, matIron, braz);
      this._inst(ico, matFire, fire);
      this._inst(ico, matBone, skulls);
      this._inst(cyl6, matCandle, candles);
      this._inst(ico, matFireHot, flames);
    }
  }

  _buildGlows() {
    const list = this.glows;
    if (!list.length) { this.glowMesh = null; return; }
    const n = list.length;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), op = new Float32Array(n), ps = new Float32Array(n * 2);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const g = list[i];
      pos[i * 3] = g.x; pos[i * 3 + 1] = g.y; pos[i * 3 + 2] = g.z;
      c.setHex(g.color);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      size[i] = g.size; op[i] = g.opacity;
      ps[i * 2] = g.phase; ps[i * 2 + 1] = g.speed;
    }
    const quad = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.attributes.position);
    geo.setAttribute('uv', quad.attributes.uv);
    geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3));
    geo.setAttribute('iColor', new THREE.InstancedBufferAttribute(col, 3));
    geo.setAttribute('iSize', new THREE.InstancedBufferAttribute(size, 1));
    geo.setAttribute('iOpacity', new THREE.InstancedBufferAttribute(op, 1));
    geo.setAttribute('iPhaseSpeed', new THREE.InstancedBufferAttribute(ps, 2));
    geo.instanceCount = n;
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: this.glowTex }, uTime: { value: 0 } },
      vertexShader: `
        attribute vec3 iPos;
        attribute vec3 iColor;
        attribute float iSize;
        attribute float iOpacity;
        attribute vec2 iPhaseSpeed;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vOpacity;
        void main() {
          vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
          mv.xy += position.xy * iSize;
          gl_Position = projectionMatrix * mv;
          float fl = 0.78 + 0.16 * sin(uTime * iPhaseSpeed.y + iPhaseSpeed.x) + 0.08 * sin(uTime * 19.3 + iPhaseSpeed.x * 2.1);
          vColor = iColor;
          vOpacity = iOpacity * fl;
          vUv = uv;
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        varying vec2 vUv;
        varying vec3 vColor;
        varying float vOpacity;
        void main() {
          vec4 t = texture2D(uMap, vUv);
          gl_FragColor = vec4(vColor, t.a * vOpacity);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.root.add(mesh);
    this.glowMesh = { mesh, geo, mat };
  }

  _buildAtmosphere(zone, palKey, pal) {
    const pbr = pal.pbr || {};
    // Пыль/пепел/ледяная крошка вокруг игрока
    const count = 520;
    const base = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      base[i * 3] = (Math.random() * 2 - 1) * 12.5;
      base[i * 3 + 1] = 0.25 + Math.random() * 5.4;
      base[i * 3 + 2] = (Math.random() * 2 - 1) * 12.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const mat = new THREE.PointsMaterial({
      map: this.dustTex, color: pbr.dust ?? 0xd9c8a8, size: 0.075, transparent: true, opacity: pbr.dustOpacity ?? 0.45,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.root.add(points);
    this.dust = { points, geo, mat };
    this.dustBase = base;
    this.dustPhase = new Float32Array(count);
    for (let i = 0; i < count; i++) this.dustPhase[i] = Math.random() * 6.28;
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

  update(dt, time, playerPos, camera, renderer) {
    this._time = time;
    // мерцание ореолов свечения — в шейдере одного инстансного меша
    if (this.glowMesh) this.glowMesh.mat.uniforms.uTime.value = time;
    // пыль/пепел/ледяная крошка вокруг игрока
    if (this.dust && playerPos && this.dustBase) {
      const pos = this.dust.geo.attributes.position.array;
      const base = this.dustBase, ph = this.dustPhase;
      const R = 12.5, span = R * 2;
      for (let i = 0; i < ph.length; i++) {
        const i3 = i * 3;
        let x = base[i3] + Math.sin(time * 0.35 + ph[i]) * 0.55 + Math.sin(time * 0.12 + i * 0.7) * 0.8;
        x = ((x + R) % span + span) % span - R;
        let z = base[i3 + 2] + Math.cos(time * 0.31 + ph[i]) * 0.55;
        z = ((z + R) % span + span) % span - R;
        let y = base[i3 + 1] + Math.sin(time * 0.22 + ph[i] * 1.7) * 0.45;
        if (y < 0.06) y += 5.4; else if (y > 5.8) y -= 5.4;
        pos[i3] = playerPos.x + x; pos[i3 + 1] = y; pos[i3 + 2] = playerPos.z + z;
      }
      this.dust.geo.attributes.position.needsUpdate = true;
    }
    // пул света
    this._poolTimer -= dt;
    if (this._poolTimer <= 0 && playerPos) {
      this._poolTimer = 0.18;
      this.updateTorchPool(playerPos.x, playerPos.z);
    }
    for (let k = 0; k < this.torchLights.length; k++) {
      const l = this.torchLights[k];
      if (!l.userData.on) { l.intensity = 0; continue; }
      const fl = ((this.lights && this.lights.torchI) || 32) * (1 + Math.sin(time * 9.3 + k * 2.1) * 0.12 + Math.sin(time * 23.7 + k) * 0.07);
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
    if (this.dust) {
      const parent = this.dust.points.parent;
      if (parent) parent.remove(this.dust.points);
      this.dust.geo.dispose(); this.dust.mat.dispose();
      this.dust = null; this.dustBase = null;
    }
    this.glows = [];
    this.glowMesh = null;
    // очистка геометрий/уникальных материалов/текстур (общие материалы и PBR-текстуры не трогаем)
    const root = this.root;
    root.traverse((o) => {
      if (o.isSprite) {
        if (o.material && !o.material.userData.shared) o.material.dispose();
        return;
      }
      if (o.isMesh || o.isInstancedMesh) {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m || m.userData.shared) continue;
          // общие PBR-текстуры ассетов не трогаем; освобождаем только собственные canvas-текстуры зоны
          if (m.map && (this._texDispose || []).includes(m.map)) m.map.dispose();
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
    this.flameInst = null;
    this.torchPositions = [];
    for (const l of this.torchLights) { l.intensity = 0; l.userData.on = false; }
  }
}
