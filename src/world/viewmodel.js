// Вид от первого лица 0.5.0: оружие + освещаемые анимированные руки/хват для всех пяти оружий.
import * as THREE from '../../vendor/three/three.module.min.js';
import { createWeaponModel } from './models.js?v=045';

export const GLB_VM = {
  file:   { pos: [0.33, -0.27, -0.58], rot: [0.24, -0.30, 0.30], scale: 0.74 },
  hammer: { pos: [0.40, -0.40, -0.86], rot: [0.42, -0.42, 0.30], scale: 0.44 },
  sword:  { pos: [0.40, -0.44, -0.86], rot: [0.60, -0.46, 0.34], scale: 0.50 },
  katana: { pos: [0.40, -0.40, -0.84], rot: [0.64, -0.48, 0.38], scale: 0.48 },
  gun:    { pos: [0.27, -0.23, -0.50], rot: [0.04, -0.10, 0.00], scale: 0.60 },
};

// Положение кистей относительно базовой позы оружия в координатах камеры + поворот кисти.
const HANDS = {
  file:   { r: [0.03, -0.05, 0.03, 0.30, -0.25, -0.25], l: [-0.24, -0.37, -0.05, -0.35, 0.35, 0.45] },
  hammer: { r: [0.04, -0.10, 0.07, 0.18, -0.20, -0.30], l: [-0.19, -0.24, -0.02, -0.24, 0.32, 0.26] },
  sword:  { r: [0.03, -0.08, 0.05, 0.22, -0.18, -0.28], l: [-0.17, -0.22, -0.05, -0.22, 0.32, 0.30] },
  katana: { r: [0.03, -0.07, 0.05, 0.28, -0.18, -0.32], l: [-0.19, -0.20, -0.07, -0.24, 0.36, 0.30] },
  gun:    { r: [0.03, -0.08, 0.06, 0.10, -0.15, -0.15], l: [-0.17, -0.16, -0.10, -0.28, 0.38, 0.22] },
};

// Ограничение вклада света для материалов рук/оружия: фонарь у камеры светит в упор (0.3–0.9 м)
// и выжигает ближние поверхности. Клампим линейные компоненты освещения в шейдере — материал
// остаётся освещаемым (реагирует на зону/фонарь), но не уходит в белый.
export const VM_LIGHT_LIMITS = { directDiffuse: 0.07, indirectDiffuse: 0.05, directSpecular: 0.018, indirectSpecular: 0.012 };
export function limitViewModelLight(mat) {
  if (!mat || mat.userData._vmLimited) return mat;
  mat.userData._vmLimited = true;
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      reflectedLight.directDiffuse = min(reflectedLight.directDiffuse, vec3(${VM_LIGHT_LIMITS.directDiffuse}));
      reflectedLight.indirectDiffuse = min(reflectedLight.indirectDiffuse, vec3(${VM_LIGHT_LIMITS.indirectDiffuse}));
      reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(${VM_LIGHT_LIMITS.directSpecular}));
      reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular, vec3(${VM_LIGHT_LIMITS.indirectSpecular}));`
    );
  };
  mat.needsUpdate = true;
  return mat;
}

const _handMats = new Map();
function hmat(key, opts) {
  let m = _handMats.get(key);
  if (!m) { m = limitViewModelLight(new THREE.MeshStandardMaterial(opts)); m.userData.shared = true; _handMats.set(key, m); }
  return m;
}
function addBox(parent, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
}

// Кисть в перчатке: ладонь, 4 согнутых пальца, большой палец, наруч и предплечье.
function buildHand(side) {
  const g = new THREE.Group();
  const skin = hmat('glove', { color: 0x40301f, roughness: 0.86, metalness: 0.0 });
  const skinDark = hmat('gloveDark', { color: 0x2a1f17, roughness: 0.88, metalness: 0.0 });
  const cuff = hmat('cuff', { color: 0x4c463c, roughness: 0.62, metalness: 0.22 });
  const s = side === 'r' ? 1 : -1;
  // ладонь
  addBox(g, 0.095, 0.105, 0.10, 0, 0, 0, skin);
  // четыре пальца, обхватывающие рукоять (согнуты вперёд-вниз)
  for (let i = 0; i < 4; i++) {
    const fx = (i - 1.5) * 0.022 * s;
    addBox(g, 0.019, 0.075, 0.032, fx, -0.025, -0.075, skin, -0.75, 0, 0.08 * s);
    addBox(g, 0.018, 0.062, 0.03, fx, 0.01, -0.098, skinDark, -1.35, 0, 0.04 * s);
  }
  // большой палец
  addBox(g, 0.028, 0.07, 0.032, -0.062 * s, 0.012, -0.045, skin, -0.55, 0.35 * s, 0.35 * s);
  addBox(g, 0.026, 0.055, 0.028, -0.074 * s, 0.04, -0.075, skinDark, -1.0, 0.25 * s, 0.2 * s);
  // манжета и предплечье (уходят к камере вниз-назад)
  addBox(g, 0.11, 0.09, 0.075, 0, 0.0, 0.085, cuff, 0.1, 0, 0);
  addBox(g, 0.105, 0.10, 0.36, 0, -0.075, 0.255, skinDark, 0.42, -0.12 * s, 0.10 * s);
  addBox(g, 0.12, 0.115, 0.11, 0, -0.025, 0.17, cuff, 0.32, 0, 0.06 * s);
  return g;
}

function placeInContainer(group, pose, baseQ, invQ, camPos, camRot, side) {
  const rel = new THREE.Vector3(camPos[0] - pose.pos[0], camPos[1] - pose.pos[1], camPos[2] - pose.pos[2]).applyQuaternion(invQ);
  const qCam = new THREE.Quaternion().setFromEuler(new THREE.Euler(camRot[0], camRot[1], camRot[2]));
  const qLocal = invQ.clone().multiply(qCam);
  group.position.copy(rel);
  group.quaternion.copy(qLocal);
  group.userData.baseQ = qLocal.clone();
  group.userData.side = side;
}

export function createViewModel(id, glbWeapon = null) {
  const pose = GLB_VM[id] || GLB_VM.file;
  if (!pose) return null;
  const group = new THREE.Group();
  group.userData.sharedAssets = true;
  group.userData.pose = pose;
  group.userData.weaponId = id;
  // Оружие: GLB (освещаемые материалы) или процедурный фолбэк (Lambert).
  const isGlb = !!glbWeapon;
  const weapon = glbWeapon || createWeaponModel(id, false);
  if (weapon) {
    weapon.scale.setScalar(pose.scale);
    weapon.position.set(0, 0, 0);
    weapon.rotation.set(0, 0, 0);
    weapon.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false; o.castShadow = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const lim = mats.map((m) => limitViewModelLight(m));
      o.material = Array.isArray(o.material) ? lim : lim[0];
    });
    group.add(weapon);
  }
  // Руки в пространстве камеры пересчитываются в локальные координаты контейнера.
  const baseQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(pose.rot[0], pose.rot[1], pose.rot[2]));
  const invQ = baseQ.clone().invert();
  const hc = HANDS[id] || HANDS.file;
  const rHand = buildHand('r'), lHand = buildHand('l');
  placeInContainer(rHand, pose, baseQ, invQ, [pose.pos[0] + hc.r[0], pose.pos[1] + hc.r[1], pose.pos[2] + hc.r[2]], hc.r.slice(3), 'r');
  placeInContainer(lHand, pose, baseQ, invQ, [pose.pos[0] + hc.l[0], pose.pos[1] + hc.l[1], pose.pos[2] + hc.l[2]], hc.l.slice(3), 'l');
  group.add(rHand, lHand);
  group.userData.hands = { r: rHand, l: lHand, rBase: rHand.quaternion.clone(), lBase: lHand.quaternion.clone() };
  group.userData.animate = (t, bob, swinging) => {
    const h = group.userData.hands; if (!h) return;
    const flex = swinging ? 0.05 : 0;
    const q = new THREE.Quaternion(), e = new THREE.Euler(Math.sin(t * 1.7 + 0.4) * 0.018 + flex, Math.sin(t * 1.3) * 0.012, Math.cos(t * 1.9) * 0.014 - flex * 0.5);
    q.setFromEuler(e); h.r.quaternion.copy(h.rBase).multiply(q);
    e.set(Math.sin(t * 1.5 + 1.1) * 0.014 - flex, Math.sin(t * 1.2 + 0.5) * 0.015, Math.cos(t * 1.7 + 0.3) * 0.014 + flex);
    q.setFromEuler(e); h.l.quaternion.copy(h.lBase).multiply(q);
  };
  group.userData.dispose = () => {
    // Геометрия рук уникальна; материалы рук общие; геометрия GLB-оружия общая с AssetLib.
    for (const hand of [rHand, lHand]) {
      hand.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
    if (weapon && !isGlb) {
      // Процедурный фолбэк: геометрии уникальны, материалы общие из кэша models.js — их не трогаем.
      weapon.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
  };
  return group;
}
