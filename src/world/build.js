// Сборка Three.js-сцены зоны: инстансинг стен/полов/потолков, факелы, пул света, пропсы.
import * as THREE from '../../vendor/three/three.module.min.js';
import { CELL, WALL_H, PALETTES, ZONE_LIGHTS } from '../data/config.js?v=063';
import {
  createChestModel, createAltarModel, createStatueModel, createExitModel, createBarrierModel,
  createPickupModel, createCacheModel, createThroneModel, createSealModel,
} from './models.js?v=063';
import { assets } from './assets.js?v=063';
import { Rng, hashSeed } from '../core/rng.js?v=063';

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

// Высота пола в точке (дублирует Nav.heightAt для сборки декора без экземпляра Nav).
function heightAtWorld(zone, x, z) {
  if (!zone || !zone.floorY) {
    return (zone && zone !== null) ? 0 : 0;
  }
  const cx = Math.floor(x / CELL), cy = Math.floor(z / CELL);
  if (cx < 0 || cy < 0 || cx >= zone.w || cy >= zone.h) return 0;
  const i = cy * zone.w + cx;
  let y = zone.floorY[i] || 0;
  if (zone.grid[i] !== 1) return y;
  const gx = zone.gradX ? (zone.gradX[i] || 0) : 0;
  const gz = zone.gradZ ? (zone.gradZ[i] || 0) : 0;
  if (gx || gz) {
    y += gx * (x - (cx * CELL + CELL / 2)) + gz * (z - (cy * CELL + CELL / 2));
  }
  return y;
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

import { stoneSurface, finish } from './materials.js?v=063';
import { bakeLight } from './baked.js?v=063';
import { buildGallery } from './gothic.js?v=063';
import { waterfront } from './quay.js?v=063';
import { Solids } from './solids.js?v=063';
import { buildBells } from './bells.js?v=063';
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
    this.dust = null;
    this.glows = [];
    this.glowMesh = null;
    this.beamMats = null;
    this.staticLights = [];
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
    this.solids = new Solids(zone);
    for(const c of zone.content.chests) this.solids.add(c.x,c.z,1,.74);
    for(const s of zone.content.statues) this.solids.add(s.x,s.z,1.12,1.12,true);
    for(const p of zone.content.props) {
      if(p.type==='resonator') this.solids.add(p.x,p.z,1.48,1.48,true);
      if(p.type==='throne') this.solids.add(p.x,p.z,1.8,1.45,true);
    }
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
      if (wallSet === 'wall') stoneSurface(wallMat, assets.textures.ashlar?.color, false);
      stoneSurface(floorMat, assets.textures.paving?.color, true);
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
    const unitCube = new THREE.BoxGeometry(1, 1, 1);
    const makeInst = (geo, mat, list, fn, grounded = false) => {
      if (!list.length) return null;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((item, i) => {
        fn(dummy, item, i);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      if (mat && mat.isMeshStandardMaterial) im.receiveShadow = true;
      root.add(im);
      return im;
    };
    // Полы: плоские плиты + ступени-рампы в коридорах перепада высот.
    const flatFloors = [];
    const stepTransforms = [];
    for (const [x, y] of floorCells) {
      const i = y * w + x;
      const gx = zone.gradX ? zone.gradX[i] : 0, gz = zone.gradZ ? zone.gradZ[i] : 0;
      if (Math.abs(gx) + Math.abs(gz) < 0.01) { flatFloors.push([x, y]); continue; }
      const cx = x * CELL + CELL / 2, cz = y * CELL + CELL / 2;
      const N = 5, st = CELL / N;
      const alongX = Math.abs(gx) >= Math.abs(gz);
      const slope = alongX ? gx : gz;
      const baseY = zone.floorY[i] - Math.abs(slope) * CELL / 2 - 0.65;
      for (let k = 0; k < N; k++) {
        const off = -CELL / 2 + (k + 0.5) * st;
        const px = alongX ? cx + off : cx, pz = alongX ? cz : cz + off;
        const top = heightAtWorld(zone, px, pz) + slope * (alongX ? 1 : 1) * (st / 2) * Math.sign(slope || 1);
        const hgt = Math.max(0.25, top - baseY);
        const m = new THREE.Matrix4().compose(
          new THREE.Vector3(px, baseY + hgt / 2, pz),
          new THREE.Quaternion(),
          new THREE.Vector3(alongX ? st + 0.03 : CELL, hgt, alongX ? CELL : st + 0.03),
        );
        stepTransforms.push(m);
      }
    }
    makeInst(unitCube, floorMat, flatFloors, (d, [x, y]) => {
      const i = y * w + x;
      d.rotation.set(0, 0, 0);
      d.position.set(x * CELL + CELL / 2, (zone.floorY[i] || 0) - 0.17, y * CELL + CELL / 2);
      d.scale.set(CELL, 0.34, CELL);
    });
    if (stepTransforms.length) {
      const im = new THREE.InstancedMesh(unitCube, floorMat, stepTransforms.length);
      stepTransforms.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.receiveShadow = true;
      root.add(im);
    }
    if(palKey!=='quay')makeInst(planeGeo, ceilMat, ceilCells, (d, [x, y]) => {
      const i = y * w + x;
      d.position.set(x * CELL + CELL / 2, (zone.ceilY && zone.ceilY[i]) || WALL_H, y * CELL + CELL / 2);
      d.rotation.set(Math.PI / 2, 0, 0);
      d.scale.set(1, 1, 1);
    });
    const walls = [];
    for (const [x, y] of wallCells) {
      let top = -Infinity, bot = Infinity;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!isFloor(nx, ny)) continue;
        const ni = ny * w + nx;
        top = Math.max(top, (zone.ceilY && zone.ceilY[ni]) || WALL_H);
        bot = Math.min(bot, zone.floorY ? zone.floorY[ni] : 0);
      }
      if (!Number.isFinite(top)) { top = WALL_H; bot = 0; }
      walls.push([x, y, top, bot - 0.65]);
    }
    if(palKey!=='quay')makeInst(unitCube, wallMat, walls, (d, [x, y, top, base]) => {
      const hgt = Math.max(0.6, top - base);
      d.rotation.set(0, 0, 0);
      d.position.set(x * CELL + CELL / 2, base + hgt / 2, y * CELL + CELL / 2);
      d.scale.set(CELL, hgt, CELL);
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

    // ---- ковёр тронного зала (ведёт от входа к трону и печати) ----
    if (palKey === 'throne' && zone.roomById.throne) {
      const tr = zone.roomById.throne;
      const tx = (tr.x + tr.w / 2) * CELL;
      const z1 = (tr.y + 1.2) * CELL, z2 = (tr.y + tr.h - 0.8) * CELL;
      const len = Math.max(8, z2 - z1), zc = (z1 + z2) / 2, gy = (tr.elev || 0);
      const carpet = new THREE.Mesh(new THREE.PlaneGeometry(2.8, len), sharedStd('throne:carpet', { color: 0x3c1010, roughness: 0.96 }));
      carpet.rotation.x = -Math.PI / 2;
      carpet.position.set(tx, gy + 0.02, zc);
      carpet.receiveShadow = true;
      root.add(carpet);
      const trimMat = sharedBasic('throne:trim', { color: 0x8f6f36 });
      for (const sx of [-1, 1]) {
        const trim = new THREE.Mesh(new THREE.PlaneGeometry(0.1, len), trimMat);
        trim.rotation.x = -Math.PI / 2;
        trim.position.set(tx + sx * 1.32, gy + 0.03, zc);
        root.add(trim);
      }
    }

    // ---- сундуки ----
    for (const ch of zone.content.chests) {
      const m = createChestModel(0x52311a, pal.torch ? 0xd4a442 : 0xd4a442);
      m.group.position.set(ch.x, ch.y || 0, ch.z);
      m.group.rotation.y = (ch.cx * 1.7 + ch.cy) % 0.5 - 0.25;
      root.add(m.group);
      this.chests.set(ch.id, { ...m, open: false, anim: 0, x: ch.x, y: ch.y || 0, z: ch.z, data: ch });
    }

    // ---- алтари ----
    for (const a of zone.content.altars) {
      const g = createAltarModel();
      g.position.set(a.x, a.y || 0, a.z);
      root.add(g);
      this.altars.set(a.id, { group: g, x: a.x, y: a.y || 0, z: a.z, data: a, orb: g.userData.orb, ring: g.userData.ring });
    }

    // ---- статуи ----
    for (const s of zone.content.statues) {
      const g = createStatueModel(s.spirit);
      g.position.set(s.x, s.y || 0, s.z);
      if (s.room === 'throne') g.scale.setScalar(0.85);
      root.add(g);
      this.statues.set(s.id, { group: g, active: false, data: s });
      this.setStatueActive(s.id, false);
    }

    // ---- находки ----
    for (const p of zone.content.pickups) {
      const g = createPickupModel(p.kind, p.ref);
      const baseY = p.y || 0;
      g.position.set(p.x, baseY, p.z);
      g.rotation.y = (p.cx * 0.9 + p.cy * 0.4) % Math.PI;
      root.add(g);
      const item = { group: g, kind: p.kind, ref: p.ref, x: p.x, z: p.z, data: p, baseY, phase: (p.cx + p.cy) * 0.7 };
      this.pickups.set(p.id, item);
      this.animated.push(item);
    }

    // ---- выходы: вперёд (голубой портал) и назад (янтарный портал) ----
    this.exitGroups = [];
    const addExit = (ex, isBack) => {
      if (!ex) return;
      const g = createExitModel(isBack ? 0xffd28a : 0x9fd8ff, isBack ? 0xffe6b0 : 0xa8ddff);
      g.position.set(ex.x, ex.y || 0, ex.z);
      g.rotation.y = Math.atan2(zone.content.spawn.x - ex.x, zone.content.spawn.z - ex.z);
      root.add(g);
      this.exitGroups.push(g);
    };
    addExit(zone.content.exit, false);
    addExit(zone.content.backExit, true);

    // ---- барьеры ----
    for (const b of zone.content.barriers) {
      const g = createBarrierModel(b.type);
      g.position.set(b.x, b.y || 0, b.z);
      g.rotation.y = Math.PI / 2;
      root.add(g);
      this.barriers.set(b.id, { group: g, data: b, removed: false });
    }

    // ---- тайник короля ----
    this.cache = null;
    if (zone.content.cache) {
      const c = zone.content.cache;
      const g = createCacheModel();
      g.position.set(c.x, c.y || 0, c.z);
      root.add(g);
      this.cache = { group: g, data: c, ud: g.userData, baseY: c.y || 0 };
      this.setCacheState('locked');
    }

    // ---- особые пропсы (трон, печать) ----
    this.seal = null;
    for (const pr of zone.content.props) {
      if (pr.type === 'throne') {
        const g = createThroneModel();
        g.position.set(pr.x, pr.y || 0, pr.z);
        root.add(g);
        this.throne = { group: g, x: pr.x, y: pr.y || 0, z: pr.z };
      } else if (pr.type === 'seal') {
        const g = createSealModel();
        g.position.set(pr.x, pr.y || 0, pr.z);
        root.add(g);
        this.seal = { group: g, x: pr.x, y: pr.y || 0, z: pr.z, ud: g.userData };
      }
    }
    this.sea=null;
    if(palKey==='quay')this.galleryTime=waterfront(this,zone);
    else {
    this._buildArchitecture(zone, palKey, pal);
    this._buildDecor(zone, palKey, pal);
    this.galleryTime=buildGallery(this,zone);
    }
    this._buildGlows();
    this._buildAtmosphere(zone, palKey, pal);
    this.sightObjects=[...this.chests.values(),...this.pickups.values(),...this.statues.values(),...this.altars.values()];
    this.sightX=NaN;
    this.bells = buildBells(this, zone);
    if(usePbr)bakeLight(this,zone,[floorMat,wallMat]);
    // Тени: пол/потолок/рампы и прозрачные материалы не отбрасывают; стены/опоры/декор/пропсы — да (на качестве «высокое»).
    root.traverse((o) => {
      if (!(o.isMesh || o.isInstancedMesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (o.material === floorMat || o.material === ceilMat || mats.some((m) => m && (m.transparent || m.isShaderMaterial || m.isSpriteMaterial))) { o.castShadow = false; o.receiveShadow = true; return; }
      if (o.userData && o.userData.noDispose) return;
      o.castShadow = true; o.receiveShadow = true;
    });
    this._poolTimer = 0;
    this.updateTorchPool(zone.content.spawn.x, zone.content.spawn.z, true);
  }

  // Вспомогательный инстансинг для декора (grounded=true — координата y отсчитывается от пола клетки).
  _inst(geo, material, list, grounded = true) {
    if (!list || !list.length) return null;
    const im = new THREE.InstancedMesh(geo, material, list.length);
    const d = new THREE.Object3D();
    list.forEach((t, i) => {
      const gy = grounded && this.zone ? heightAtWorld(this.zone, t.x, t.z) : 0;
      d.position.set(t.x, (t.y || 0) + gy, t.z);
      d.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
      d.scale.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    if (material && material.isMeshStandardMaterial) { im.castShadow = false; im.receiveShadow = true; }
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

  // Архитектура 0.5.0: нервюрные своды, колонны, арки, ниши, лаборатория, трон/роза, решётки.
  _buildArchitecture(zone, palKey, pal) {
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const colMat = sharedStd('arch:col:' + palKey, { color: palKey === 'catacombs' ? 0x5b7890 : palKey === 'ruins' ? 0x63705a : 0x756a5c, roughness: 0.88 });
    const ribMat = sharedStd('arch:rib:' + palKey, { color: palKey === 'catacombs' ? 0x6f9ab5 : palKey === 'ruins' ? 0x4e5d48 : 0x4a4036, roughness: 0.82 });
    const darkMat = sharedStd('arch:dark', { color: 0x14110f, roughness: 0.98 });
    const ironMat = sharedStd('arch:iron', { color: 0x4a4642, metalness: 0.75, roughness: 0.5 });
    const goldMat = sharedStd('arch:gold', { color: 0xc1933e, metalness: 0.8, roughness: 0.4 });
    const woodMat = sharedStd('arch:wood', { color: 0x4b3320, roughness: 0.9 });
    const glassMat = sharedStd('arch:glass', { color: 0x7acfe6, emissive: 0x1b5a70, emissiveIntensity: 1.15, transparent: true, opacity: 0.48, roughness: 0.16, metalness: 0.05 });
    const cols = [], bases = [], caps = [], ribs = [], ridge = [], dark = [], iron = [], wood = [], gold = [], glowSpots = [];
    const addBeamXY = (x1, y1, x2, y2, z, thick = 0.22, depth = 0.26) => {
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
      if (len < 0.05) return;
      ribs.push({ x: (x1 + x2) / 2, y: (y1 + y2) / 2, z, sx: len, sy: thick, sz: depth, rz: Math.atan2(dy, dx) });
    };
    const addBeamZY = (x, y1, z1, y2, z2, thick = 0.22, depth = 0.26) => {
      const dz = z2 - z1, dy = y2 - y1, len = Math.hypot(dz, dy);
      if (len < 0.05) return;
      ribs.push({ x, y: (y1 + y2) / 2, z: (z1 + z2) / 2, sx: depth, sy: thick, sz: len, rx: -Math.atan2(dy, dz) });
    };
    const occupancy = new Set();
    const c = zone.content;
    for (const o of [c.spawn, c.exit, c.backExit, ...c.pickups, ...c.chests, ...c.altars, ...c.statues, c.cache, ...c.props, ...c.barriers, ...c.enemies]) {
      if (o && o.cx != null) occupancy.add(`${o.cx},${o.cy}`);
    }
    const roomY = (r) => (Number.isFinite(r.elev) ? r.elev : 0);
    const freeCellsInRoom = (r, n, margin = 1, skip = null) => {
      const out = [];
      const cells = [];
      for (let y = r.y + margin; y < r.y + r.h - margin; y++) {
        for (let x = r.x + margin; x < r.x + r.w - margin; x++) {
          if (zone.grid[y * zone.w + x] !== 1) continue;
          if (occupancy.has(`${x},${y}`)) continue;
          if (skip && skip.has(`${x},${y}`)) continue;
          cells.push([x, y]);
        }
      }
      cells.sort((a, b) => (a[1] - r.y) - (b[1] - r.y) || (a[0] - r.x) - (b[0] - r.x));
      for (const [x, y] of cells) {
        if (out.length >= n) break;
        // не ставим крупный объект вплотную к центру комнаты (там проход/бой)
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        if (Math.abs(x - cx) < 1.2 && Math.abs(y - cy) < 1.2) continue;
        out.push({ x, y, wx: x * CELL + CELL / 2, wz: y * CELL + CELL / 2, wy: roomY(r) });
        occupancy.add(`${x},${y}`);
      }
      return out;
    };

    // 1. Нервюрные своды и колонны в высоких залах
    for (const r of zone.rooms) {
      if (!r.vault || r.isSecret) continue;
      const elev = roomY(r), ceilAbs = elev + (r.ceil || WALL_H);
      const spring = Math.max(elev + 2.4, ceilAbs - Math.min(2.8, (r.vault || 1.2) + 0.7));
      const alongZ = r.h >= r.w;
      const xL = r.x * CELL + 0.72, xR = (r.x + r.w) * CELL - 0.72;
      const zN = r.y * CELL + 0.72, zS = (r.y + r.h) * CELL - 0.72;
      const xC = (r.x + r.w / 2) * CELL, zC = (r.y + r.h / 2) * CELL;
      const step = (r.id === 'throne' || r.id === 'spirits') ? 2 : 2;
      if (alongZ) {
        for (let cy = r.y + 1.2; cy <= r.y + r.h - 0.8; cy += step) {
          const z = cy * CELL;
          for (const x of [xL, xR]) {
            cols.push({ x, y: (elev + spring) / 2, z, sx: 0.58, sy: spring - elev, sz: 0.58 });
            bases.push({ x, y: elev + 0.3, z, sx: 0.9, sy: 0.6, sz: 0.9 });
            caps.push({ x, y: spring - 0.22, z, sx: 0.92, sy: 0.38, sz: 0.92 });
          }
          addBeamXY(xL + 0.2, spring, xC, ceilAbs - 0.18, z, 0.24, 0.28);
          addBeamXY(xR - 0.2, spring, xC, ceilAbs - 0.18, z, 0.24, 0.28);
          addBeamXY(xC - 0.05, ceilAbs - 0.18, xC + 0.05, ceilAbs - 0.18, z);
        }
        ridge.push({ x: xC, y: ceilAbs - 0.16, z: (r.y * CELL + (r.y + r.h) * CELL) / 2, sx: 0.26, sy: 0.24, sz: r.h * CELL - 1.2 });
      } else {
        for (let cx = r.x + 1.2; cx <= r.x + r.w - 0.8; cx += step) {
          const x = cx * CELL;
          for (const z of [zN, zS]) {
            cols.push({ x, y: (elev + spring) / 2, z, sx: 0.58, sy: spring - elev, sz: 0.58 });
            bases.push({ x, y: elev + 0.3, z, sx: 0.9, sy: 0.6, sz: 0.9 });
            caps.push({ x, y: spring - 0.22, z, sx: 0.92, sy: 0.38, sz: 0.92 });
          }
          addBeamZY(x, spring, zN + 0.2, ceilAbs - 0.18, zC, 0.24, 0.28);
          addBeamZY(x, spring, zS - 0.2, ceilAbs - 0.18, zC, 0.24, 0.28);
        }
        ridge.push({ x: (r.x * CELL + (r.x + r.w) * CELL) / 2, y: ceilAbs - 0.16, z: zC, sx: r.w * CELL - 1.2, sy: 0.24, sz: 0.26 });
      }
    }

    // 2. Тронный зал: стрельчатая арка за троном, роза-окно, контровой свет
    if (palKey === 'throne' && zone.roomById.throne) {
      const r = zone.roomById.throne;
      const elev = roomY(r);
      const tr = c.props.find((p) => p.type === 'throne');
      const tx = tr ? tr.x : (r.x + r.w / 2) * CELL;
      const zWall = r.y * CELL + 0.25;
      const top = elev + 8.6;
      for (const sx of [-1, 1]) {
        cols.push({ x: tx + sx * 3.4, y: elev + 3.5, z: zWall + 0.2, sx: 0.7, sy: 7.0, sz: 0.7 });
        bases.push({ x: tx + sx * 3.4, y: elev + 0.35, z: zWall + 0.2, sx: 1.0, sy: 0.7, sz: 1.0 });
        gold.push({ x: tx + sx * 3.4, y: elev + 7.05, z: zWall + 0.2, sx: 0.95, sy: 0.32, sz: 0.95 });
        addBeamXY(tx + sx * 3.4, elev + 7.1, tx, top + 1.9, zWall + 0.2, 0.34, 0.42);
      }
      // роза-окно (тёмно-багровое свечение за алтарём)
      const rose = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24), sharedBasic('arch:rose', { color: 0xff5a2a, transparent: true, opacity: 0.62, side: THREE.DoubleSide }));
      rose.position.set(tx, elev + 9.3, zWall + 0.55);
      this.root.add(rose);
      const roseRing = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.13, 6, 24), goldMat);
      roseRing.position.set(tx, elev + 9.3, zWall + 0.58);
      this.root.add(roseRing);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        gold.push({ x: tx + Math.cos(a) * 1.1, y: elev + 9.3 + Math.sin(a) * 1.1, z: zWall + 0.64, sx: 0.08, sy: 2.1, sz: 0.09, rz: a + Math.PI / 2 });
      }
      const light = new THREE.PointLight(0xff6a3a, 20, 22, 1.25);
      light.position.set(tx, elev + 8.2, zWall + 2.4);
      this.staticLights.push(light); this.scene.add(light);
      this.glows.push({ x: tx, y: elev + 9.2, z: zWall + 0.8, size: 5.5, color: 0xff6a3a, opacity: 0.38, phase: 0.4, speed: 2.2 });
    }

    // 3. Зал духов: ниши четырёх статуй с цветным светом
    if (palKey === 'ruins' && zone.roomById.spirits) {
      const r = zone.roomById.spirits;
      const cx = (r.x + r.w / 2) * CELL, cz = (r.y + r.h / 2) * CELL;
      const colors = { kon: 0xff8a4a, loshad: 0x8fe6a0, medved: 0xff5a3a, sobaka: 0xb08aff };
      let si = 0;
      for (const s of c.statues) {
        const vx0 = s.x - cx, vz0 = s.z - cz;
        const l = Math.hypot(vx0, vz0) || 1;
        let vx = vx0 / l, vz = vz0 / l;
        // ниша позади статуи (ближе к внешней стене), не выходя за комнату
        let nx = s.x + vx * 1.25, nz = s.z + vz * 1.25;
        nx = Math.max(r.x * CELL + 0.8, Math.min((r.x + r.w) * CELL - 0.8, nx));
        nz = Math.max(r.y * CELL + 0.8, Math.min((r.y + r.h) * CELL - 0.8, nz));
        const ry = Math.atan2(vx, vz);
        dark.push({ x: nx, y: (s.y || 0) + 2.2, z: nz, sx: 2.6, sy: 4.0, sz: 0.22, ry });
        for (const sg of [-1, 1]) {
          const px = nx + vz * sg * 1.35, pz = nz - vx * sg * 1.35;
          cols.push({ x: px, y: (s.y || 0) + 2.25, z: pz, sx: 0.32, sy: 4.3, sz: 0.32, ry });
          gold.push({ x: px, y: (s.y || 0) + 4.42, z: pz, sx: 0.48, sy: 0.24, sz: 0.48, ry });
        }
        const color = colors[s.spirit] || 0xffc27a;
        this.glows.push({ x: nx - vx * 0.2, y: (s.y || 0) + 2.6, z: nz - vz * 0.2, size: 2.3, color, opacity: 0.44, phase: si * 1.4, speed: 2.8 + si * 0.4 });
        // стрельчатая арка над нишей
        const archY = (s.y || 0) + 4.45;
        const apexY = archY + 1.05;
        const p1x = nx - vz * 1.35, p1z = nz + vx * 1.35;
        const p2x = nx + vz * 1.35, p2z = nz - vx * 1.35;
        // для простоты — наклонные блоки в локальной плоскости ниши
        for (const sg of [-1, 1]) {
          const bx = nx + vz * sg * 0.68, bz = nz - vx * sg * 0.68;
          const len = Math.hypot(1.35, apexY - archY);
          const ang = Math.atan2(apexY - archY, 1.35) * (sg < 0 ? -1 : 1);
          ribs.push({ x: bx, y: (archY + apexY) / 2, z: bz, sx: len, sy: 0.2, sz: 0.26, ry, rz: ang });
        }
        si++;
      }
      // лёгкий холодный контровой свет в зале духов
      const l = new THREE.PointLight(0x9fd0ff, 10, 20, 1.3);
      l.position.set(cx, (r.elev || 0) + 6.2, cz);
      this.staticLights.push(l); this.scene.add(l);
    }

    // 4. Лаборатория в катакомбах: чаны с зельем, столы, трубы
    if (zone.roomById.lab) {
      const r = zone.roomById.lab;
      const spots = freeCellsInRoom(r, 3, 1);
      for (const sp of spots) {
        const g = new THREE.Group();
        const gy = heightAtWorld(zone, sp.wx, sp.wz);
        g.position.set(sp.wx, gy, sp.wz);
        this.solids.add(sp.wx,sp.wz,1.32,1.32,true);
        const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, 1.9, 10, 1, true), glassMat);
        glass.position.y = 1.15;
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.26, 10), ironMat);
        base.position.y = 0.13;
        const topR = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.16, 10), ironMat);
        topR.position.y = 2.18;
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.55, 8), sharedBasic('arch:vial', { color: 0x8fe6ff }));
        core.position.y = 1.15;
        g.add(base, glass, core, topR);
        this.root.add(g);
        this.glows.push({ x: sp.wx, y: gy + 1.35, z: sp.wz, size: 1.5, color: 0x6fdcff, opacity: 0.4, phase: sp.x * 0.7, speed: 3.4 });
        // медная труба к потолку
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, Math.max(1.2, (r.ceil || 4) - 2.3), 6), ironMat);
        pipe.position.set(sp.wx + 0.42, gy + 2.45 + Math.max(1.2, (r.ceil || 4) - 2.3) / 2, sp.wz);
        this.root.add(pipe);
      }
      const free = freeCellsInRoom(r, 1, 2);
      if (free.length) {
        const sp = free[0];
        wood.push({ x: sp.wx, y: heightAtWorld(zone, sp.wx, sp.wz) + 0.85, z: sp.wz, sx: 2.2, sy: 0.14, sz: 0.9 });
        for (const sx of [-0.9, 0.9]) for (const sz of [-0.32, 0.32]) {
          wood.push({ x: sp.wx + sx, y: heightAtWorld(zone, sp.wx, sp.wz) + 0.42, z: sp.wz + sz, sx: 0.12, sy: 0.84, sz: 0.12 });
        }
      }
    }

    // 5. Темница: стол/post охраны, оружейная стойка, решётки камер
    if (palKey === 'dungeon') {
      if (zone.roomById.guard) {
        const r = zone.roomById.guard;
        const free = freeCellsInRoom(r, 2, 2, new Set(['16,11']));
        if (free[0]) {
          const sp = free[0], gy = heightAtWorld(zone, sp.wx, sp.wz);
          wood.push({ x: sp.wx, y: gy + 0.82, z: sp.wz, sx: 2.4, sy: 0.16, sz: 0.95 });
          for (const sx of [-0.95, 0.95]) for (const sz of [-0.34, 0.34]) wood.push({ x: sp.wx + sx, y: gy + 0.4, z: sp.wz + sz, sx: 0.14, sy: 0.8, sz: 0.14 });
          wood.push({ x: sp.wx - 1.6, y: gy + 0.25, z: sp.wz, sx: 2.0, sy: 0.12, sz: 0.35 });
        }
        if (free[1]) {
          const sp = free[1], gy = heightAtWorld(zone, sp.wx, sp.wz);
          for (let i = -2; i <= 2; i++) iron.push({ x: sp.wx + i * 0.28, y: gy + 0.95, z: sp.wz, sx: 0.045, sy: 1.9, sz: 0.045 });
          iron.push({ x: sp.wx, y: gy + 1.85, z: sp.wz, sx: 1.35, sy: 0.07, sz: 0.07 });
          iron.push({ x: sp.wx - 0.35, y: gy + 1.35, z: sp.wz + 0.02, sx: 0.07, sy: 1.0, sz: 0.04, rz: 0.25 });
          iron.push({ x: sp.wx + 0.2, y: gy + 1.35, z: sp.wz + 0.02, sx: 0.07, sy: 1.0, sz: 0.04, rz: -0.2 });
        }
      }
      // железные прутья у камер (визуальные, не меняют коллизии)
      for (const rid of ['cell', 'lockup', 'cells']) {
        const r = zone.roomById[rid]; if (!r) continue;
        const gy = roomY(r);
        for (let y = r.y + 1; y < r.y + r.h - 1; y += 2) {
          if(zone.grid[y*zone.w+r.x+r.w]===1) continue;
          this.solids.add((r.x+r.w-.12)*CELL,(y+.67)*CELL,.07,2,true);
          for (let i = 0; i < 5; i++) {
            iron.push({ x: (r.x + r.w - 0.12) * CELL, y: gy + 1.5, z: (y + 0.35 + i * 0.16) * CELL, sx: 0.05, sy: 2.8, sz: 0.05 });
          }
        }
      }
    }

    // 6. Ниши склепов/усыпальниц: тёмные арочные углубления по периметру
    if (palKey === 'crypts') {
      const spots = this._decorSpot(zone).spots.filter((s) => (s.side === 'W' || s.side === 'E') && !zone.secretMask[s.cy * zone.w + s.cx]);
      let si = 0;
      for (const s of spots) {
        if (si >= 18 || si % 2) { si++; continue; }
        const gy = roomY(zone.roomById[zone.rooms[zone.roomAt[s.cy * zone.w + s.cx]]?.id] || {});
        const x = s.side === 'W' ? s.cx * CELL + 0.25 : (s.cx + 1) * CELL - 0.25;
        const z = (s.cy + 0.5) * CELL;
        const ry = s.side === 'W' ? Math.PI / 2 : -Math.PI / 2;
        dark.push({ x, y: gy + 1.55, z, sx: 2.2, sy: 3.0, sz: 0.16, ry });
        gold.push({ x, y: gy + 3.12, z, sx: 2.4, sy: 0.16, sz: 0.26, ry });
        for (const sg of [-1, 1]) {
          gold.push({ x: x + (s.side === 'W' ? 0.03 : -0.03), y: gy + 1.55, z: z + sg * 1.14, sx: 0.22, sy: 3.1, sz: 0.24 });
        }
        si++;
      }
    }

    for (const b of bases) this.solids.add(b.x,b.z,b.sx,b.sz,true);
    for (const b of wood) if (b.sx>1.8 && b.sz>.65) this.solids.add(b.x,b.z,b.sx,b.sz);
    for (const b of iron) if (b.sx===1.35) this.solids.add(b.x,b.z,b.sx,.14,true);
    const dressed = finish('wall',0x9b9591,.08,.91);
    this._inst(cube, dressed, cols, false);
    this._inst(cube, ribMat, ribs, false);
    this._inst(cube, colMat, ridge, false);
    this._inst(cube, ribMat, bases, false);
    this._inst(cube, goldMat, caps, false);
    this._inst(cube, darkMat, dark, false);
    this._inst(cube, finish('metal',0x967965,.45,.69), iron, false);
    this._inst(cube, finish('wood',0x996c49,.08,.78), wood, false);
    this._inst(cube, goldMat, gold, false);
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
    // yAbs=true — координата уже абсолютная по миру (факелы), иначе добавляется высота пола клетки.
    const addGlow = (x, y, z, size, color, opacity = 0.45, yAbs = false) => {
      const gy = yAbs ? 0 : heightAtWorld(zone, x, z);
      this.glows.push({ x, y: y + gy, z, size, color, opacity, phase: rng.float() * 6.28, speed: 6 + rng.float() * 5 });
    };

    // ---- балки/рёбра потолка во всех зонах (на фактической высоте потолка комнаты) ----
    const beams = [];
    for (const r of zone.rooms) {
      if (r.w < 6 && r.h < 6) continue;
      const ceilAbs = (r.elev || 0) + (r.ceil || WALL_H);
      const step = palKey === 'throne' ? 3 : (ceilAbs > 4.5 ? 3 : 2);
      for (let cy = r.y + 2; cy < r.y + r.h - 1; cy += step) {
        beams.push({ x: r.x * CELL + r.w * CELL / 2, y: ceilAbs - 0.17, z: cy * CELL + CELL / 2, sx: r.w * CELL, sy: 0.22, sz: palKey === 'throne' ? 0.36 : 0.30 });
      }
    }
    const beamMat = palKey === 'catacombs' ? matIceBeam : palKey === 'throne' ? matStoneDark : matWoodDark;
    this._inst(cube, beamMat, beams, false);
    // светящиеся факелы: мягкие ореолы (y2 уже абсолютный)
    for (const t of zone.content.torches) addGlow(t.x, t.y2 + 0.16, t.z, 1.55, pal.torch, 0.42, true);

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
      for(const b of bT) this.solids.add(b.x,b.z,.65,.65);
      for(const b of cT) this.solids.add(b.x,b.z,b.sx,b.sz);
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
      for(const b of lid) this.solids.add(b.x,b.z,b.ry?b.sz:b.sx,b.ry?b.sx:b.sz);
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
      for(const b of spikes) if(b.rx!==Math.PI) this.solids.add(b.x,b.z,b.sx*1.6,b.sz*1.6,b.sy>1.4);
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
      for(const b of cT) if(b.sy>.5) this.solids.add(b.x,b.z,.68,.68,b.sy>1.4);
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
      for(const b of stands) this.solids.add(b.x,b.z,.57,.57);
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
    geo.setAttribute('position', new THREE.BufferAttribute(base, 3));
    const mat = new THREE.PointsMaterial({
      map: this.dustTex, color: pbr.dust ?? 0xd9c8a8, size: 0.075, transparent: true, opacity: pbr.dustOpacity ?? 0.45,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.root.add(points);
    // Буфер статичен. Шейдер смещает пыль относительно камеры.
    const clock = { value: 0 };
    mat.onBeforeCompile = shader => {
      shader.uniforms.dustTime = clock;
      shader.vertexShader = 'uniform float dustTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed = position;
        float phase = position.x*17. + position.z*4.;
        transformed.x += sin(dustTime*.35+phase)*.55 + sin(dustTime*.12+phase*.7)*.8;
        transformed.z += cos(dustTime*.31+phase)*.55;
        transformed.xz = mod(transformed.xz+12.5,25.)-12.5;
        transformed.y = mod(position.y + sin(dustTime*.22+phase*1.7)*.45,5.6)+.06;
      `);
    };
    this.dust = { points, geo, mat, clock };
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
    if (instant) { c.anim = open ? 1 : 0; c.lidPivot.rotation.x = -(1 - Math.pow(1-c.anim, 3) * Math.cos(c.anim*6)) * 1.9; }
  }

  setPickupVisible(id, visible) {
    const p = this.pickups.get(id);
    if (p) {
      p.collected=!visible;
      p.group.visible=visible;
      this.sightX=NaN;
    }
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

  // Видимость зависит от позиции, поворот камеры обрабатывает Three.
  // Запас вокруг модели учитывает шаг кэша и отступ камеры в кат-сценах.
  updateSight(nav,x,z,cinematic){
    if(cinematic===this.sightMovie && Math.abs(x-this.sightX)<.22 && Math.abs(z-this.sightZ)<.22)return;
    this.sightX=x;this.sightZ=z;this.sightMovie=cinematic;
    for(const obj of this.sightObjects){
      const p=obj.group.position;
      obj.group.visible=!obj.collected && (cinematic || !nav.occluded(x,z,p.x,p.z,1.65));
    }
  }

  updateTorchPool(px, pz, force = false) {
    if (!this.torchPositions.length) {
      for (const l of this.torchLights) l.intensity = 0;
      return;
    }
    // Выбор ближайших K без полной сортировки и аллокаций при каждом проходе.
    if (!force && px === this._lightX && pz === this._lightZ) return;
    this._lightX = px; this._lightZ = pz;
    const sorted = this._nearest || (this._nearest = []);
    sorted.length = 0;
    for (const t of this.torchPositions) {
      t.d = (t.x-px)**2 + (t.z-pz)**2;
      let j = sorted.length;
      while (j > 0 && sorted[j-1].d > t.d) j--;
      if (j >= this.torchLights.length) continue;
      for (let i=Math.min(sorted.length,this.torchLights.length-1); i>j; i--) sorted[i]=sorted[i-1];
      sorted[j]=t;
    }
    for (let k = 0; k < this.torchLights.length; k++) {
      const l = this.torchLights[k];
      if (k < sorted.length) {
        const t = sorted[k];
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
    this.bells?.update(time);
    if(this.galleryTime)this.galleryTime.value=time;
    // мерцание ореолов свечения — в шейдере одного инстансного меша
    if (this.glowMesh) this.glowMesh.mat.uniforms.uTime.value = time;
    // пыль/пепел/ледяная крошка вокруг игрока
    if (this.dust && playerPos) {
      this.dust.clock.value = time;
      this.dust.points.position.set(playerPos.x,playerPos.y || 0,playerPos.z);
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
      const relic=it.group.userData.relic;
      if(relic){
        relic.position.y=it.group.userData.restY+y;
        relic.rotation.y=it.group.userData.restAngle+.27*Math.sin(time*.95+it.phase);
      }
      if (it.group.userData && it.group.userData.spin) {
        it.group.userData.spin.rotation.y = time * 1.2;
        if (it.group.userData.halo) it.group.userData.halo.rotation.z = time * 0.6;
      }
    }
    // сундуки (анимация крышки)
    for (const [, c] of this.chests) {
      if (c.open && c.anim < 1) {
        c.anim = Math.min(1, c.anim + dt * 3.2);
        c.lidPivot.rotation.x = -(1 - Math.pow(1-c.anim, 3) * Math.cos(c.anim*6)) * 1.9;
      }
    }
    // порталы
    for (const g of this.exitGroups) {
      const ud = g.userData;
      ud.veilMat.uniforms.clock.value = time;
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
      this.dust = null;
    }
    this.glows = [];
    this.glowMesh = null;
    for (const l of this.staticLights) this.scene.remove(l);
    this.staticLights = [];
    // очистка геометрий/уникальных материалов/текстур (общие материалы и PBR-текстуры не трогаем)
    const root = this.root;
    root.traverse((o) => {
      if (o.isSprite) {
        if (o.material && !o.material.userData.shared) o.material.dispose();
        return;
      }
      if (o.isMesh || o.isInstancedMesh || o.isPoints) {
        if (o.isInstancedMesh) o.dispose();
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
    this.sightObjects=[];
    this.torchPositions = [];
    for (const l of this.torchLights) { l.intensity = 0; l.userData.on = false; }
  }
}
