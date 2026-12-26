// Процедурные 3D-модели: оружие, статуи духов, сундуки, алтари, барьеры, порталы, трон, печать.
import * as THREE from '../../vendor/three/three.module.min.js';
import { mergeGeometries } from '../../vendor/three/addons/utils/BufferGeometryUtils.js?v=044';

// Общие материалы пропсов (переживают смену зоны вместе с WebGL-программами).
const _matCache = new Map();
function lam(color, extra = {}) {
  const key = 'L|' + color + '|' + JSON.stringify(extra);
  let m = _matCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, ...extra });
    m.userData.shared = true;
    _matCache.set(key, m);
  }
  return m;
}
function basic(color, extra = {}) {
  const key = 'B|' + color + '|' + JSON.stringify(extra);
  let m = _matCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color, ...extra });
    m.userData.shared = true;
    _matCache.set(key, m);
  }
  return m;
}
// Уникальный материал для анимируемых opacity/color (не кэшируется и освобождается при dispose зоны).
function uniqBasic(color, extra = {}) { return new THREE.MeshBasicMaterial({ color, ...extra }); }

// Слияние статических мешей группы по материалам: меньше draw calls, геометрий и загрузок на GPU.
// keep — объекты/поддеревья, которые должны остаться отдельными (анимация, скрытие, смена opacity).
function bakeStatic(root, keep = []) {
  const skip = new Set(keep);
  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  const remove = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    for (let p = o; p && p !== root; p = p.parent) { if (skip.has(p)) return; }
    if (skip.has(o)) return;
    const g = o.geometry;
    if (!g || !g.attributes || !g.attributes.position || !o.material) return;
    const m4 = new THREE.Matrix4().multiplyMatrices(invRoot, o.matrixWorld);
    const cg = g.index ? g.toNonIndexed() : g.clone();
    cg.applyMatrix4(m4);
    let grp = groups.get(o.material.uuid);
    if (!grp) { grp = { mat: o.material, geos: [] }; groups.set(o.material.uuid, grp); }
    grp.geos.push(cg);
    remove.push(o);
  });
  for (const o of remove) {
    if (o.parent) o.parent.remove(o);
    if (o.geometry) o.geometry.dispose();
  }
  for (const { mat, geos } of groups.values()) {
    let merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (!merged) {
      for (const gg of geos) root.add(new THREE.Mesh(gg, mat));
      continue;
    }
    if (geos.length > 1) for (const gg of geos) gg.dispose();
    root.add(new THREE.Mesh(merged, mat));
  }
  return root;
}

function box(parent, w, h, d, x, y, z, material, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}
function cyl(parent, rTop, rBot, h, x, y, z, material, rx = 0, rz = 0, seg = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), material);
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  parent.add(m);
  return m;
}
function cone(parent, r, h, x, y, z, material, rx = 0, rz = 0, seg = 5) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), material);
  m.position.set(x, y, z);
  m.rotation.set(rx, 0, rz);
  parent.add(m);
  return m;
}
function sphere(parent, r, x, y, z, material, ws = 8, hs = 6) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ================== ОРУЖИЕ (вид от первого лица и модель на подставке) ==================
export function createWeaponModel(id, unlit = false) {
  const g = new THREE.Group();
  const mat = (color, extra = {}) => unlit ? new THREE.MeshBasicMaterial({ color, ...extra }) : new THREE.MeshLambertMaterial({ color, ...extra });
  const wood = mat(0x5a3a20);
  const woodDark = mat(0x2e2018);
  const steel = mat(unlit ? 0x7e8790 : 0x9aa3ad);
  const steelDark = mat(0x4a5058);
  const gold = mat(0xb88f3a);
  if (id === 'file') {
    cyl(g, 0.03, 0.026, 0.26, 0, -0.16, 0, wood, 0, 0, 6);
    box(g, 0.065, 0.62, 0.022, 0, 0.28, 0, steel);
    for (let i = 0; i < 7; i++) box(g, 0.05, 0.012, 0.03, 0, 0.02 + i * 0.075, 0, steelDark);
  } else if (id === 'hammer') {
    cyl(g, 0.03, 0.036, 0.95, 0, -0.08, 0, wood, 0, 0, 6);
    box(g, 0.34, 0.2, 0.19, 0, 0.4, 0, steelDark);
    box(g, 0.36, 0.05, 0.2, 0, 0.4, 0, gold);
    box(g, 0.1, 0.22, 0.2, 0.2, 0.4, 0, steel);
    box(g, 0.1, 0.22, 0.2, -0.2, 0.4, 0, steel);
  } else if (id === 'sword') {
    cyl(g, 0.025, 0.028, 0.28, 0, -0.18, 0, woodDark, 0, 0, 6);
    box(g, 0.3, 0.05, 0.06, 0, -0.02, 0, gold);
    box(g, 0.085, 0.95, 0.02, 0, 0.47, 0, steel);
    box(g, 0.03, 0.9, 0.034, 0, 0.45, 0, steelDark);
    cone(g, 0.045, 0.12, 0, 0.98, 0, steel);
  } else if (id === 'katana') {
    cyl(g, 0.024, 0.024, 0.36, 0, -0.2, 0, mat(0x141312), 0, 0, 6);
    cyl(g, 0.07, 0.07, 0.022, 0, -0.02, 0, gold, 0, 0, 10);
    box(g, 0.045, 1.15, 0.014, 0, 0.55, -0.02, mat(unlit ? 0xcfdbe6 : 0xe6f0fa, unlit ? {} : { emissive: 0x1c2d3d }), -0.05);
  } else if (id === 'gun') {
    box(g, 0.12, 0.14, 0.74, 0, -0.05, 0.16, wood);
    cyl(g, 0.04, 0.048, 1.0, 0, 0.045, -0.3, steelDark, Math.PI / 2, 0, 8);
    box(g, 0.05, 0.14, 0.1, 0, -0.17, 0.08, woodDark, 0.35);
    box(g, 0.07, 0.07, 0.14, 0, 0.12, 0.1, gold);
  }
  return bakeStatic(g);
}

// ================== СУНДУК ==================
export function createChestModel(woodColor = 0x52311a, ironColor = 0xd4a442) {
  const group = new THREE.Group();
  const wood = lam(woodColor);
  const iron = lam(ironColor);
  const glow = basic(0xffd27a);
  box(group, 0.92, 0.5, 0.66, 0, 0.25, 0, wood);
  box(group, 0.96, 0.07, 0.7, 0, 0.38, 0, iron);
  box(group, 0.12, 0.58, 0.7, 0, 0.29, 0, iron);
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.5, -0.33);
  box(lidPivot, 0.96, 0.2, 0.7, 0, 0.1, 0.33, wood);
  box(lidPivot, 1.0, 0.06, 0.74, 0, 0.2, 0.33, iron);
  bakeStatic(lidPivot);
  group.add(lidPivot);
  box(group, 0.2, 0.12, 0.04, 0, 0.42, 0.36, glow); // замок-огонёк
  bakeStatic(group, [lidPivot]);
  return { group, lidPivot };
}

// ================== СТАТУИ ДУХОВ ==================
export function createStatueModel(spirit) {
  const g = new THREE.Group();
  const stone = lam(0x7d786c);
  const stoneDark = lam(0x565248);
  const stoneLight = lam(0x928d7f);
  // постамент
  box(g, 1.15, 0.28, 1.15, 0, 0.14, 0, stoneDark);
  box(g, 0.95, 0.14, 0.95, 0, 0.35, 0, stone);
  box(g, 0.5, 0.16, 0.04, 0, 0.16, 0.585, stoneLight); // табличка

  if (spirit === 'kon') {
    // Конь: вздыбленный
    box(g, 0.95, 0.52, 0.44, 0, 1.35, 0, stone, -0.22);
    box(g, 0.86, 0.52, 0.4, 0, 1.32, -0.05, stoneLight, -0.22);
    // задние ноги
    box(g, 0.16, 0.95, 0.18, -0.26, 0.85, -0.3, stone, 0.15);
    box(g, 0.16, 0.95, 0.18, 0.26, 0.85, -0.3, stone, 0.15);
    // передние подняты
    box(g, 0.15, 0.8, 0.16, -0.26, 1.55, 0.42, stone, -0.85);
    box(g, 0.15, 0.8, 0.16, 0.26, 1.5, 0.36, stone, -0.65);
    // шея и голова
    box(g, 0.3, 0.85, 0.34, 0, 2.0, 0.34, stone, -0.35);
    box(g, 0.28, 0.3, 0.56, 0, 2.42, 0.62, stoneLight, 0.1);
    cone(g, 0.07, 0.24, -0.09, 2.64, 0.5, stone);
    cone(g, 0.07, 0.24, 0.09, 2.64, 0.5, stone);
    box(g, 0.12, 0.5, 0.12, 0, 1.25, -0.44, stoneDark, 0.7); // хвост
  } else if (spirit === 'loshad') {
    // Лошадь: спокойно стоящая
    box(g, 1.05, 0.5, 0.44, 0, 1.32, 0, stone);
    box(g, 0.95, 0.26, 0.46, 0, 1.2, -0.02, stoneLight);
    box(g, 0.15, 0.95, 0.17, -0.3, 0.82, -0.32, stone);
    box(g, 0.15, 0.95, 0.17, 0.3, 0.82, -0.32, stone);
    box(g, 0.15, 0.95, 0.17, -0.3, 0.82, 0.3, stone);
    box(g, 0.15, 0.95, 0.17, 0.3, 0.82, 0.3, stone);
    box(g, 0.28, 0.95, 0.32, 0, 1.98, 0.34, stone, -0.12);
    box(g, 0.26, 0.28, 0.54, 0, 2.44, 0.48, stoneLight, 0.28);
    cone(g, 0.065, 0.22, -0.09, 2.62, 0.38, stone);
    cone(g, 0.065, 0.22, 0.09, 2.62, 0.38, stone);
    box(g, 0.1, 0.78, 0.12, 0, 1.1, -0.42, stoneDark, 0.35);
  } else if (spirit === 'medved') {
    // Медведь: массивный
    box(g, 1.15, 0.95, 0.85, 0, 1.05, 0, stone);
    box(g, 1.18, 0.35, 0.88, 0, 1.42, 0, stoneLight);
    box(g, 0.3, 0.72, 0.34, -0.36, 0.72, -0.18, stone);
    box(g, 0.3, 0.72, 0.34, 0.36, 0.72, -0.18, stone);
    box(g, 0.34, 0.8, 0.4, -0.38, 1.0, 0.4, stone);
    box(g, 0.34, 0.8, 0.4, 0.38, 1.0, 0.4, stone);
    box(g, 0.06, 0.22, 0.08, -0.46, 0.62, 0.62, stoneLight);
    box(g, 0.06, 0.22, 0.08, -0.3, 0.62, 0.62, stoneLight);
    box(g, 0.06, 0.22, 0.08, 0.3, 0.62, 0.62, stoneLight);
    box(g, 0.06, 0.22, 0.08, 0.46, 0.62, 0.62, stoneLight);
    box(g, 0.56, 0.5, 0.52, 0, 1.95, 0.42, stone);
    box(g, 0.26, 0.22, 0.3, 0, 1.86, 0.78, stoneLight);
    sphere(g, 0.1, -0.25, 2.2, 0.36, stoneDark);
    sphere(g, 0.1, 0.25, 2.2, 0.36, stoneDark);
  } else {
    // Собака: сидящая
    box(g, 0.56, 0.55, 0.6, 0, 0.72, -0.12, stone);
    box(g, 0.52, 0.36, 0.5, 0, 0.58, 0.12, stoneLight);
    box(g, 0.42, 0.86, 0.36, 0, 1.24, 0.16, stone, 0.12);
    box(g, 0.18, 0.58, 0.2, -0.2, 0.84, 0.34, stone);
    box(g, 0.18, 0.58, 0.2, 0.2, 0.84, 0.34, stone);
    box(g, 0.36, 0.32, 0.4, 0, 1.82, 0.26, stoneLight);
    box(g, 0.2, 0.16, 0.28, 0, 1.74, 0.54, stone);
    box(g, 0.08, 0.2, 0.12, -0.15, 2.04, 0.18, stone);
    box(g, 0.08, 0.2, 0.12, 0.15, 2.04, 0.18, stone);
    box(g, 0.1, 0.56, 0.12, 0, 1.02, -0.46, stoneDark, -0.5);
  }

  // Свечение активации (скрыто по умолчанию) — уникальный материал (меняется opacity).
  const glowMat = uniqBasic(0xffc860, { transparent: true, opacity: 0.0 });
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.7, 12, 1, true), glowMat);
  glow.position.set(0, 1.6, 0);
  glow.visible = false;
  g.add(glow);
  const eyeMat = basic(0xffb347);
  const eyes = new THREE.Group();
  if (spirit === 'kon' || spirit === 'loshad') {
    sphere(eyes, 0.035, -0.08, 2.46, 0.86, eyeMat);
    sphere(eyes, 0.035, 0.08, 2.46, 0.86, eyeMat);
  } else if (spirit === 'medved') {
    sphere(eyes, 0.035, -0.13, 2.02, 0.66, eyeMat);
    sphere(eyes, 0.035, 0.13, 2.02, 0.66, eyeMat);
  } else {
    sphere(eyes, 0.03, -0.09, 1.86, 0.45, eyeMat);
    sphere(eyes, 0.03, 0.09, 1.86, 0.45, eyeMat);
  }
  eyes.visible = false;
  g.add(eyes);
  bakeStatic(eyes);
  bakeStatic(g, [glow, eyes]);
  g.userData = { glow, eyes, glowMat };
  return g;
}

// ================== АЛТАРЬ ==================
export function createAltarModel() {
  const g = new THREE.Group();
  const stone = lam(0x5c574e);
  const stoneLight = lam(0x7c7668);
  const gold = lam(0xc59a48);
  box(g, 1.3, 0.25, 1.3, 0, 0.125, 0, stone);
  box(g, 1.0, 0.2, 1.0, 0, 0.35, 0, stoneLight);
  cyl(g, 0.36, 0.46, 0.85, 0, 0.86, 0, stone, 0, 0, 10);
  cyl(g, 0.52, 0.4, 0.2, 0, 1.34, 0, stoneLight, 0, 0, 12);
  cyl(g, 0.44, 0.44, 0.06, 0, 1.45, 0, gold, 0, 0, 12);
  const orb = sphere(g, 0.2, 0, 1.72, 0, basic(0x7fe6ff), 12, 8);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.035, 6, 24), uniqBasic(0x7fe6ff, { transparent: true, opacity: 0.65 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  g.add(ring);
  bakeStatic(g, [orb, ring]);
  g.userData = { orb, ring };
  return g;
}

// ================== ПОРТАЛ ВЫХОДА ==================
export function createExitModel(veilColor = 0x9fd8ff, lightColor = 0xa8ddff) {
  const g = new THREE.Group();
  const stone = lam(0x4a443c);
  const gold = lam(0xb98c3a);
  box(g, 0.35, 2.7, 0.35, -0.85, 1.35, 0, stone);
  box(g, 0.35, 2.7, 0.35, 0.85, 1.35, 0, stone);
  box(g, 2.15, 0.35, 0.42, 0, 2.75, 0, stone);
  box(g, 2.0, 0.12, 0.2, 0, 2.95, 0, gold);
  const veilMat = uniqBasic(veilColor, { transparent: true, opacity: 0.28, side: THREE.DoubleSide });
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.5), veilMat);
  veil.position.set(0, 1.3, 0);
  g.add(veil);
  const light = new THREE.Mesh(new THREE.CircleGeometry(0.85, 20), basic(lightColor, { transparent: true, opacity: 0.22 }));
  light.rotation.x = -Math.PI / 2; light.position.y = 0.02;
  g.add(light);
  bakeStatic(g, [veil]);
  g.userData = { veil, veilMat };
  return g;
}

// ================== БАРЬЕРЫ ==================
export function createBarrierModel(type) {
  const g = new THREE.Group();
  if (type === 'chain') {
    const iron = lam(0x4d4a45);
    const rust = lam(0x6e4a2c);
    for (let i = -3; i <= 3; i++) {
      box(g, 0.07, 2.9, 0.07, i * 0.36, 1.45, 0, i % 2 ? rust : iron);
    }
    for (const y of [0.55, 1.45, 2.35]) box(g, 2.7, 0.08, 0.09, 0, y, 0, iron);
  } else if (type === 'cracked') {
    const wall = lam(0x3a352e);
    const crack = lam(0x141210);
    box(g, 2.95, 3.55, 0.55, 0, 1.78, 0, wall);
    box(g, 0.08, 1.4, 0.6, -0.3, 2.3, 0, crack, 0, 0, 0.35);
    box(g, 0.07, 1.1, 0.6, 0.1, 1.5, 0, crack, 0, 0, -0.3);
    box(g, 0.06, 0.8, 0.6, 0.45, 0.8, 0, crack, 0, 0, 0.25);
    box(g, 0.06, 0.6, 0.6, -0.55, 0.7, 0, crack, 0, 0, -0.45);
  } else if (type === 'lock') {
    // Запертая дверь: дубовые доски, железные полосы и большой замок.
    const wood = lam(0x4a3524);
    const woodDark = lam(0x2a1d13);
    const iron = lam(0x55524c);
    const gold = lam(0xc59a46);
    box(g, 2.95, 3.55, 0.18, 0, 1.78, -0.06, woodDark);
    box(g, 2.65, 3.2, 0.14, 0, 1.68, 0.06, wood);
    for (const px of [-1.05, 0, 1.05]) box(g, 0.66, 3.0, 0.08, px, 1.66, 0.14, px === 0 ? wood : woodDark);
    for (const y of [0.55, 1.72, 2.9]) box(g, 2.75, 0.13, 0.1, 0, y, 0.19, iron);
    box(g, 0.22, 0.26, 0.09, -0.86, 1.62, 0.24, iron);
    box(g, 0.22, 0.26, 0.09, 0.86, 1.62, 0.24, iron);
    // замок и замочная скважина
    box(g, 0.34, 0.42, 0.12, 0, 1.72, 0.25, gold);
    box(g, 0.1, 0.2, 0.14, 0, 1.64, 0.28, lam(0x17120e));
    for (const sx of [-1, 1]) box(g, 0.14, 3.6, 0.32, sx * 1.44, 1.8, 0.02, woodDark);
  } else {
    // seal
    const dark = lam(0x231a16);
    const gold = lam(0xb08a3c);
    box(g, 2.9, 3.55, 0.35, 0, 1.78, 0, dark);
    const ringMat = basic(0xff5a2e);
    for (const r of [1.05, 0.72]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 28), ringMat);
      ring.position.set(0, 1.85, 0.24);
      g.add(ring);
    }
    const diamond = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.08), ringMat);
    diamond.position.set(0, 1.85, 0.26);
    diamond.rotation.z = Math.PI / 4;
    g.add(diamond);
    for (const x of [-1.2, 1.2]) box(g, 0.16, 3.4, 0.42, x, 1.7, 0, gold);
    box(g, 2.9, 0.16, 0.42, 0, 3.3, 0, gold);
    const eye = basic(0xffb347);
    sphere(g, 0.06, -0.35, 2.15, 0.3, eye);
    sphere(g, 0.06, 0.35, 2.15, 0.3, eye);
  }
  return bakeStatic(g);
}

// ================== ТРОН И ПЕЧАТЬ ==================
export function createThroneModel() {
  const g = new THREE.Group();
  const dark = lam(0x2a1d16);
  const gold = lam(0xb98c3a);
  const red = lam(0x6a1814);
  box(g, 3.2, 0.3, 2.2, 0, 0.15, 0, dark);
  box(g, 2.6, 0.25, 1.7, 0, 0.42, 0, dark);
  box(g, 1.35, 0.85, 1.0, 0, 0.95, 0.1, red);
  box(g, 1.5, 0.2, 1.15, 0, 1.45, 0.1, gold);
  box(g, 1.5, 2.2, 0.28, 0, 2.05, -0.48, dark);
  box(g, 1.62, 0.22, 0.34, 0, 3.15, -0.48, gold);
  cone(g, 0.2, 0.5, -0.62, 3.45, -0.48, gold);
  cone(g, 0.2, 0.5, 0.62, 3.45, -0.48, gold);
  box(g, 0.28, 0.9, 0.95, -0.85, 1.25, 0.05, dark);
  box(g, 0.28, 0.9, 0.95, 0.85, 1.25, 0.05, dark);
  return bakeStatic(g);
}

export function createSealModel() {
  const g = new THREE.Group();
  const matOuter = uniqBasic(0xff4a26, { transparent: true, opacity: 0.75, side: THREE.DoubleSide });
  const matInner = uniqBasic(0xffb347, { transparent: true, opacity: 0.5, side: THREE.DoubleSide });
  const outer = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.6, 40), matOuter);
  outer.rotation.x = -Math.PI / 2; outer.position.y = 0.035; g.add(outer);
  const inner = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 32), matInner);
  inner.rotation.x = -Math.PI / 2; inner.position.y = 0.04; g.add(inner);
  const spokes = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.72), matOuter);
    const a = (i / 8) * Math.PI * 2;
    b.position.set(Math.sin(a) * 1.8, 0.04, Math.cos(a) * 1.8);
    b.rotation.y = a;
    spokes.add(b);
  }
  bakeStatic(spokes);
  g.add(spokes);
  g.userData = { outer, inner, matOuter, matInner, spokes };
  return g;
}

// ================== ПРЕДМЕТЫ-НАХОДКИ ==================
export function createPickupModel(kind, ref) {
  const g = new THREE.Group();
  if (kind === 'weapon') {
    const w = createWeaponModel(ref);
    w.scale.setScalar(1.25);
    w.position.y = 1.0;
    w.rotation.set(0.25, 0.6, -0.35);
    g.add(w);
    cyl(g, 0.22, 0.28, 0.8, 0, 0.4, 0, lam(0x40382e), 0, 0, 8);
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 6, 20), basic(0xffd27a, { transparent: true, opacity: 0.8 }));
    ringM.rotation.x = -Math.PI / 2; ringM.position.y = 0.83; g.add(ringM);
    bakeStatic(g);
  } else if (kind === 'memory') {
    const spinMat = basic(0x8fe8ff);
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), spinMat);
    m.position.y = 1.05; g.add(m);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.018, 6, 24), basic(0x8fe8ff, { transparent: true, opacity: 0.65 }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 1.05; g.add(halo);
    const ped = cyl(g, 0.2, 0.26, 0.55, 0, 0.27, 0, lam(0x4a4338), 0, 0, 8);
    bakeStatic(g, [m, halo]);
    g.userData = { spin: m, halo };
    void ped;
  } else if (kind === 'souls') {
    const spinMat = basic(0xaef0ff);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), spinMat);
    core.position.y = 1.05; g.add(core);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.022, 6, 22), basic(0x8fe8ff, { transparent: true, opacity: 0.7 }));
    halo.rotation.x = Math.PI / 2 - 0.35; halo.position.y = 1.05; g.add(halo);
    const glowM = basic(0x8fe8ff, { transparent: true, opacity: 0.16, side: THREE.DoubleSide });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 20), glowM);
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.03; g.add(disc);
    cyl(g, 0.15, 0.23, 0.42, 0, 0.21, 0, lam(0x2f3a42), 0, 0, 8);
    bakeStatic(g, [core, halo]);
    g.userData = { spin: core, halo };
  } else if (kind === 'key') {
    // Ключ на подставке: железный стержень с кольцом и бородкой.
    const gold = lam(0xd8b056, { emissive: 0x2a1c06, emissiveIntensity: 0.7 });
    const dark = lam(0x8a6a2c);
    const spin = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 16), gold);
    ring.position.set(-0.2, 0, 0); spin.add(ring);
    box(spin, 0.24, 0.065, 0.065, 0.08, 0, 0, gold);
    box(spin, 0.07, 0.13, 0.06, 0.32, 0.04, 0, gold);
    box(spin, 0.07, 0.1, 0.06, 0.2, 0.04, 0, dark);
    spin.position.y = 1.1;
    g.add(spin);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.02, 6, 22), basic(0xffd27a, { transparent: true, opacity: 0.7 }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 1.1; g.add(halo);
    cyl(g, 0.2, 0.26, 0.7, 0, 0.35, 0, lam(0x40342a), 0, 0, 8);
    box(g, 0.34, 0.06, 0.34, 0, 0.72, 0, lam(0x6a5a48));
    bakeStatic(g, [spin, halo]);
    g.userData = { spin, halo };
  } else if (kind === 'relic') {
    // Реликвия: мерцающий медальон в оправе на постаменте.
    const metal = lam(0xd8b056, { emissive: 0x3a2808, emissiveIntensity: 0.8 });
    const gem = basic(0x9fe8ff);
    const spin = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 14), metal);
    disc.rotation.x = Math.PI / 2; spin.add(disc);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), gem);
    core.position.z = 0.05; spin.add(core);
    spin.position.y = 1.15; g.add(spin);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.022, 6, 24), basic(0x9fe8ff, { transparent: true, opacity: 0.72 }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 1.15; g.add(halo);
    cyl(g, 0.24, 0.34, 0.24, 0, 0.12, 0, lam(0x43382d), 0, 0, 8);
    cyl(g, 0.13, 0.22, 0.74, 0, 0.6, 0, lam(0x5a4c3c), 0, 0, 8);
    bakeStatic(g, [spin, halo]);
    g.userData = { spin, halo };
  } else {
    // записка / секрет
    const isSecret = kind === 'secret';
    const paper = lam(isSecret ? 0xe8cf9a : 0xe6dcc2, { emissive: isSecret ? 0x3a2a10 : 0x1c1a12, emissiveIntensity: 0.6 });
    const scroll = cyl(g, 0.09, 0.09, 0.52, 0, 0.62, 0, paper, 0, 0, 10);
    scroll.rotation.z = Math.PI / 2.6;
    const seal = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.024, 6, 16), basic(isSecret ? 0xff6a3a : 0xffc860));
    seal.position.set(0, 0.62, 0.02);
    seal.rotation.y = 0.3;
    g.add(seal);
    const glowM = basic(isSecret ? 0xff7a44 : 0xffd98a, { transparent: true, opacity: 0.14, side: THREE.DoubleSide });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), glowM);
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.03; g.add(disc);
    const ped = cyl(g, 0.16, 0.24, 0.45, 0, 0.22, 0, lam(0x3c352c), 0, 0, 8);
    bakeStatic(g);
    void ped;
  }
  return g;
}

// ================== ТАЙНИК КОРОЛЯ ==================
export function createCacheModel() {
  const g = new THREE.Group();
  const gold = lam(0xc09a48);
  const dark = lam(0x2b211a);
  box(g, 1.5, 0.35, 1.1, 0, 0.18, 0, dark);
  box(g, 1.3, 0.62, 0.92, 0, 0.72, 0, dark);
  box(g, 1.36, 0.1, 0.98, 0, 0.55, 0, gold);
  box(g, 1.36, 0.1, 0.98, 0, 0.92, 0, gold);
  const lid = new THREE.Group();
  lid.position.set(0, 1.03, -0.46);
  box(lid, 1.34, 0.22, 0.96, 0, 0.11, 0.46, dark);
  box(lid, 1.4, 0.07, 1.0, 0, 0.22, 0.46, gold);
  bakeStatic(lid);
  g.add(lid);
  const crown = new THREE.Group();
  crown.position.set(0, 1.25, 0);
  const crownMat = basic(0xffcf5a);
  cyl(crown, 0.24, 0.26, 0.14, 0, 0, 0, crownMat, 0, 0, 10);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    cone(crown, 0.07, 0.26, Math.sin(a) * 0.2, 0.18, Math.cos(a) * 0.2, crownMat);
  }
  bakeStatic(crown);
  crown.visible = false;
  g.add(crown);
  const orb = sphere(g, 0.12, 0, 1.0, 0, uniqBasic(0xffd27a));
  bakeStatic(g, [lid, crown, orb]);
  g.userData = { lid, crown, orb };
  return g;
}

// ================== ОСМАТРИВАЕМЫЕ ОБЪЕКТЫ ЛОРА 0.6.0 ==================
export function createLoreModel(kind) {
  const g = new THREE.Group();
  const wood = lam(0x4b3522), woodDark = lam(0x2c1e14), stone = lam(0x6c6558), stoneDark = lam(0x3a352e);
  const gold = lam(0xbd9546), iron = lam(0x56534e), paper = lam(0xe2d2ae, { emissive: 0x2a2416, emissiveIntensity: 0.5 });
  const canvas = lam(0x252a2c), canvasWarm = lam(0x3a2c22);
  if (kind === 'mural') {
    // Большое панно/фреска на каменном основании (стоит у стены).
    box(g, 2.7, 0.22, 0.34, 0, 0.11, 0, stoneDark);
    box(g, 2.6, 2.0, 0.12, 0, 1.2, 0, stone);
    box(g, 2.35, 1.72, 0.06, 0, 1.2, 0.09, canvasWarm);
    box(g, 2.55, 0.14, 0.18, 0, 2.26, 0.02, gold);
    box(g, 2.55, 0.14, 0.18, 0, 0.16, 0.02, gold);
    // четыре фигуры-силуэта и корона
    for (let i = 0; i < 4; i++) box(g, 0.3, 0.72 + (i % 2) * 0.22, 0.05, -0.72 + i * 0.48, 1.18, 0.14, i % 2 ? gold : canvas);
    box(g, 0.42, 0.2, 0.05, 0, 1.86, 0.14, gold);
    cone(g, 0.09, 0.2, -0.12, 2.04, 0.14, gold); cone(g, 0.09, 0.2, 0.12, 2.04, 0.14, gold); box(g, 0.12, 0.16, 0.05, 0, 2.02, 0.14, gold);
  } else if (kind === 'portrait') {
    box(g, 1.3, 1.75, 0.1, 0, 1.15, 0, woodDark);
    box(g, 1.08, 1.52, 0.06, 0, 1.15, 0.06, canvas);
    box(g, 1.28, 0.14, 0.16, 0, 1.98, 0.02, gold); box(g, 1.28, 0.14, 0.16, 0, 0.32, 0.02, gold);
    box(g, 0.14, 1.8, 0.16, -0.62, 1.15, 0.02, gold); box(g, 0.14, 1.8, 0.16, 0.62, 1.15, 0.02, gold);
    // фигура с короной
    box(g, 0.52, 0.72, 0.04, 0, 1.02, 0.1, lam(0x3d2a20));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lam(0x8a7156)); head.position.set(0, 1.56, 0.1); g.add(head);
    box(g, 0.36, 0.1, 0.08, 0, 1.76, 0.1, gold); cone(g, 0.05, 0.16, -0.12, 1.88, 0.1, gold); cone(g, 0.05, 0.2, 0, 1.9, 0.1, gold); cone(g, 0.05, 0.16, 0.12, 1.88, 0.1, gold);
    box(g, 1.5, 0.16, 0.5, 0, 0.08, 0, woodDark);
  } else if (kind === 'rack') {
    const back = lam(0x3a2617);
    box(g, 2.0, 1.85, 0.1, 0, 1.0, -0.1, back);
    for (const x of [-0.92, 0.92]) box(g, 0.12, 1.95, 0.34, x, 1.0, 0, woodDark);
    box(g, 2.05, 0.14, 0.38, 0, 1.92, 0, woodDark); box(g, 2.05, 0.1, 0.38, 0, 0.16, 0, woodDark);
    // алебарды
    for (let i = 0; i < 4; i++) {
      const x = -0.62 + i * 0.42;
      cyl(g, 0.035, 0.035, 1.9, x, 1.06, 0.16, wood, 0, 0, 0, 6);
      if (i % 2 === 0) { box(g, 0.3, 0.08, 0.04, x + 0.12, 2.02, 0.16, iron); box(g, 0.1, 0.34, 0.04, x + 0.25, 1.9, 0.16, iron); }
      else { box(g, 0.16, 0.1, 0.05, x, 2.06, 0.16, iron); cone(g, 0.05, 0.22, x, 2.22, 0.16, iron); }
    }
    // железная маска с вмятиной
    box(g, 0.34, 0.42, 0.14, 0.56, 1.32, 0.22, iron); box(g, 0.28, 0.08, 0.16, 0.56, 1.4, 0.24, lam(0x1c1a18));
  } else if (kind === 'hearth') {
    box(g, 1.8, 0.22, 0.9, 0, 0.11, 0, stoneDark);
    for (const x of [-0.72, 0.72]) box(g, 0.36, 1.35, 0.72, x, 0.88, 0, stone);
    box(g, 1.86, 0.28, 0.8, 0, 1.66, 0, stoneDark); box(g, 1.5, 1.2, 0.16, 0, 0.9, -0.34, stoneDark);
    cyl(g, 0.42, 0.34, 0.46, 0, 0.4, 0.04, lam(0x27221e), 0, 0, 8);
    for (const i of [-1, 1]) box(g, 0.7, 0.12, 0.14, i * 0.14, 0.2, 0.06, woodDark, 0, 0.3 * i, 0.15 * i);
    box(g, 1.4, 0.08, 0.36, 0, 0.72, 0.42, wood); box(g, 1.2, 0.08, 0.3, 0, 0.62, 0.42, woodDark);
  } else if (kind === 'desk') {
    box(g, 1.7, 0.09, 0.8, 0, 0.78, 0, wood);
    for (const [x, z] of [[-0.74, -0.32], [0.74, -0.32], [-0.74, 0.32], [0.74, 0.32]]) box(g, 0.12, 0.76, 0.12, x, 0.38, z, woodDark);
    box(g, 0.5, 0.5, 0.66, 0.52, 0.5, 0, woodDark); box(g, 1.42, 0.08, 0.06, 0, 0.62, -0.36, woodDark);
    // бумаги, чернильница, свеча
    box(g, 0.46, 0.012, 0.32, -0.26, 0.832, 0.05, paper, 0, 0.18); box(g, 0.32, 0.012, 0.24, 0.04, 0.842, -0.06, paper, 0, -0.22);
    cyl(g, 0.055, 0.06, 0.09, -0.56, 0.87, -0.22, iron, 0, 0, 0, 6); cyl(g, 0.014, 0.014, 0.28, -0.54, 1.02, -0.22, paper, 0.35, 0, 0.2, 6);
    cyl(g, 0.04, 0.045, 0.2, 0.6, 0.93, 0.2, lam(0xd8ccb0), 0, 0, 0, 6);
    box(g, 0.24, 0.34, 0.04, -0.68, 0.98, 0.12, lam(0x2e2a24));
  } else if (kind === 'shrine') {
    box(g, 1.0, 0.16, 0.8, 0, 0.08, 0, stoneDark);
    box(g, 0.8, 0.86, 0.62, 0, 0.6, 0, stone);
    box(g, 0.96, 0.12, 0.74, 0, 1.08, 0, gold);
    cyl(g, 0.36, 0.26, 0.24, 0, 1.26, 0, gold, 0, 0, 0, 10);
    cyl(g, 0.3, 0.3, 0.04, 0, 1.36, 0, lam(0x1c5a70, { emissive: 0x0e3a4a, emissiveIntensity: 0.7 }), 0, 0, 0, 10);
    for (const x of [-0.34, 0.34]) { cyl(g, 0.04, 0.05, 0.28, x, 1.28, 0.2, lam(0xd8ccb0), 0, 0, 0, 6); }
    box(g, 0.56, 0.5, 0.04, 0, 0.62, 0.33, lam(0x6a1c1c));
  } else {
    // plaque — каменная стела с табличкой
    box(g, 0.92, 0.24, 0.6, 0, 0.12, 0, stoneDark);
    box(g, 0.78, 1.16, 0.4, 0, 0.82, 0, stone);
    box(g, 0.94, 0.12, 0.46, 0, 1.44, 0, stoneDark);
    box(g, 0.62, 0.56, 0.06, 0, 0.92, 0.21, lam(0x9a927f));
    for (let i = 0; i < 4; i++) box(g, 0.44 - (i % 2) * 0.12, 0.03, 0.03, 0, 1.1 - i * 0.11, 0.25, lam(0x2e2a22));
  }
  bakeStatic(g);
  return g;
}
