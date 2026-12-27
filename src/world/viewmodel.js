// Вид от первого лица 0.5.0: оружие + освещаемые анимированные руки/хват для всех пяти оружий.
import * as THREE from '../../vendor/three/three.module.min.js';
import { createWeaponModel, bakeStatic } from './models.js?v=063';

export const GLB_VM = {
  file:   { pos: [0.33, -0.27, -0.58], rot: [0.24, -0.30, 0.30], scale: 0.74 },
  hammer: { pos: [0.40, -0.40, -0.86], rot: [0.42, -0.42, 0.30], scale: 0.44 },
  sword:  { pos: [0.40, -0.44, -0.86], rot: [0.60, -0.46, 0.34], scale: 0.50 },
  katana: { pos: [0.40, -0.40, -0.84], rot: [0.64, -0.48, 0.38], scale: 0.48 },
  gun:    { pos: [0.27, -0.23, -0.50], rot: [0.04, -0.10, 0.00], scale: 0.60 },
};

// Точки хвата в локальных координатах оружия, в метрах после масштабирования.
const HANDS = {
  file:   { r:[.025,-.11,.043], l:[-.35,-.52,.04] },
  hammer: { r:[.033,.026,.043], l:[-.035,-.112,.045] },
  sword:  { r:[.03,-.034,.044], l:[-.036,-.119,.043] },
  katana: { r:[.031,.03,.044], l:[-.033,-.074,.042] },
  gun:    { r:[.033,-.066,.072], l:[-.034,-.042,-.205] },
};

const _handMats = new Map();
function hmat(key, opts) {
  let m = _handMats.get(key);
  if (!m) { m = new THREE.MeshStandardMaterial(opts); m.userData.shared = true; _handMats.set(key, m); }
  return m;
}
function addBox(parent, w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
  const finger = w < .04;
  const geo = finger ? new THREE.CapsuleGeometry(.5,.8,3,7) : new THREE.SphereGeometry(.5,12,8);
  geo.scale(w, finger ? h/1.8 : h*1.06, d);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m;
}

// Кисть в перчатке: ладонь, 4 согнутых пальца, большой палец, наруч и предплечье.
function buildHand(side) {
  const g = new THREE.Group();
  const skin = hmat('glove', { color: 0x5a4030, roughness: 0.78, metalness: 0.02 });
  const skinDark = hmat('gloveDark', { color: 0x38271d, roughness: 0.82, metalness: 0.02 });
  const cuff = hmat('cuff', { color: 0x6d6558, roughness: 0.48, metalness: 0.45 });
  const piping = hmat('piping', {color:0xad8048, roughness:.52, metalness:.54});
  const s = side === 'r' ? 1 : -1;
  // ладонь
  addBox(g, 0.095, 0.105, 0.10, 0, 0, 0, skin);
  // Фаланги огибают рукоять с внешней стороны ладони.
  for(let i=0;i<4;i++){
    const y=.035-i*.023;
    addBox(g,.023,.066,.026,.007*s,y,-.041,skin,Math.PI/2,.27*s,0);
    addBox(g,.022,.064,.026,-.026*s,y,-.073,skinDark,0,0,Math.PI/2);
    addBox(g,.021,.043,.023,-.053*s,y,-.054,skinDark,Math.PI/2,.22*s,0);
  }
  addBox(g,.033,.081,.034,-.043*s,.034,-.032,skin,-1.2,.53*s,.38*s);
  // манжета и предплечье (уходят к камере вниз-назад)
  addBox(g, 0.11, 0.09, 0.075, 0, 0.0, 0.085, cuff, 0.1, 0, 0);

  addBox(g, 0.12, 0.115, 0.11, 0, -0.025, 0.17, cuff, 0.32, 0, 0.06 * s);
  for(let i=0;i<3;i++) {
    addBox(g,.133,.125,.061,0,-.013-i*.017,.128+i*.044,i===1? piping:cuff,.36,0,0);
  }
  bakeStatic(g);
  // Локоть остаётся за нижним краем экрана при любом угле замаха.
  const arm=new THREE.Mesh(new THREE.CylinderGeometry(.076,.056,1,12),skinDark);
  g.add(arm);
  const wrist=new THREE.Vector3(0,-.013,.115);
  const elbow=new THREE.Vector3(), axis=new THREE.Vector3(0,1,0);
  const inv=new THREE.Matrix4();
  g.userData.reach=()=>{
    g.updateMatrix();
    inv.multiplyMatrices(g.parent.matrix,g.matrix).invert();
    elbow.set(s*.39,-.72,.035).applyMatrix4(inv);
    arm.position.lerpVectors(wrist,elbow,.5);
    elbow.sub(wrist);
    arm.scale.y=elbow.length();
    arm.quaternion.setFromUnitVectors(axis,elbow.normalize());
  };
  return g;
}

// Сжимаем глубину только у рук и оружия. Сохраняем взаимное перекрытие
// частей модели даже вплотную к стене, без второго прохода рендера.
export const VM_LIGHT_LIMITS = { directDiffuse: 0.07, indirectDiffuse: 0.05, directSpecular: 0.018, indirectSpecular: 0.012 };
function nearDepth(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
      reflectedLight.directDiffuse = min(reflectedLight.directDiffuse, vec3(${VM_LIGHT_LIMITS.directDiffuse}));
      reflectedLight.indirectDiffuse = min(reflectedLight.indirectDiffuse, vec3(${VM_LIGHT_LIMITS.indirectDiffuse}));
      reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(${VM_LIGHT_LIMITS.directSpecular}));
      reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular, vec3(${VM_LIGHT_LIMITS.indirectSpecular}));`
    );

  shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    gl_Position.z = mix(-gl_Position.w, gl_Position.z, .35);
  `);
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
    weapon.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
    group.add(weapon);
  }
  const hc = HANDS[id] || HANDS.file;
  const rHand = buildHand('r'), lHand = buildHand('l');
  rHand.position.fromArray(hc.r);
  lHand.position.fromArray(hc.l);
  rHand.rotation.set(.26,-.32,-.13);
  lHand.rotation.set(.37,.68,.26);
  if(id==='gun')lHand.rotation.z=1.22;
  group.add(rHand, lHand);
  group.traverse(o=>{
    if(!o.isMesh)return;
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      m.onBeforeCompile=nearDepth;
    }
  });
  group.userData.hands = { r: rHand, l: lHand, rBase: rHand.quaternion.clone(), lBase: lHand.quaternion.clone() };
  const q = new THREE.Quaternion(), e = new THREE.Euler();
  group.userData.animate = (t, bob, swinging) => {
    const h = group.userData.hands; if (!h) return;
    const flex = swinging ? 0.05 : 0;
    e.set(Math.sin(t * 1.7 + 0.4) * 0.018 + flex, Math.sin(t * 1.3) * 0.012, Math.cos(t * 1.9) * 0.014 - flex * 0.5);
    q.setFromEuler(e); h.r.quaternion.copy(h.rBase).multiply(q);
    e.set(Math.sin(t * 1.5 + 1.1) * 0.014 - flex, Math.sin(t * 1.2 + 0.5) * 0.015, Math.cos(t * 1.7 + 0.3) * 0.014 + flex);
    q.setFromEuler(e); h.l.quaternion.copy(h.lBase).multiply(q);
    group.updateMatrix();
    h.r.userData.reach();
    h.l.userData.reach();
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

import { MOTION, PARRY } from '../data/motion.js?v=063';
import { PLAYER } from '../data/config.js?v=063';
const rest=[0,0,0,0,0,0];
const smooth=t=>t*t*(3-2*t);
const mix=(a,b,t)=>a+(b-a)*t;

export function animateWeapon(vm,p,time,dt,bob,filing,echo) {
  const ud=vm.userData, clip=MOTION[ud.weaponId], pose=ud.pose;
  const swinging=p.swingTimer>0;
  let a=rest,b=rest,k=0;
  if(swinging) {
    const t=Math.max(0,1-p.swingTimer/p.swingDur);
    const start=clip.contact*.56,end=clip.contact+.19;
    if(t<start) { b=clip.draw;k=t/start; }
    else if(t<clip.contact){a=clip.draw;b=clip.strike;k=(t-start)/(clip.contact-start);}
    else if(t<end){a=clip.strike;b=clip.follow;k=(t-clip.contact)/(end-clip.contact);}
    else {a=clip.follow;k=(t-end)/(1-end);}
    k=smooth(k);
  }
  ud.lift=Math.max(0,(ud.lift??1)-dt*3.8);
  const raise=smooth(ud.lift), dodge=Math.sin(Math.PI*Math.max(0,p.dodgeTimer)/PLAYER.dodgeTime);
  const sway=p.sway||0, stride=p.stride||0;
  const saw=filing && ud.weaponId==='file' ? 1:0;
  const arm=echo>0?Math.sin(echo/.6*Math.PI):0;
  vm.position.set(
    pose.pos[0]+mix(a[0],b[0],k)+Math.cos(bob*.5)*stride*.034+sway-.16*saw,
    pose.pos[1]+mix(a[1],b[1],k)+Math.sin(bob)*stride*.024+Math.sin(time*1.94)*.006-raise*.42-dodge*.13+arm*.14+.1*saw,
    pose.pos[2]+mix(a[2],b[2],k)+raise*.15+dodge*.085+.096*saw*Math.sin(time*29));
  vm.rotation.set(
    pose.rot[0]+mix(a[3],b[3],k)-raise*.84-.87*saw+.03*Math.sin(time*1.63),
    pose.rot[1]+mix(a[4],b[4],k)+sway*1.85+arm*.47,
    pose.rot[2]+mix(a[5],b[5],k)-.51*dodge+.44*raise+.64*saw+.51*arm+.045*stride*Math.cos(bob*.5));
  const guard=p.guardLeft>0?Math.min(1,p.guardLeft*16,(PARRY.window-p.guardLeft)*18):0;
  ud.guard=(ud.guard||0)+(guard-(ud.guard||0))*(1-Math.exp(-dt*38));
  vm.position.x-=ud.guard*.14;
  vm.position.y+=ud.guard*.27;
  vm.rotation.z+=ud.guard*.91;
  vm.rotation.x-=ud.guard*.67;
  ud.animate(time,bob,swinging);
}
