// Контактные «мягкие» тени под персонажами (всегда) + общий модуль для быстрых blob-теней.
import * as THREE from '../../vendor/three/three.module.min.js';

let _tex = null, _mat = null, _geo = null;

function ensureShared() {
  if (_tex) return;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 31);
  g.addColorStop(0, 'rgba(0,0,0,0.62)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  _tex = new THREE.CanvasTexture(c);
  _mat = new THREE.MeshBasicMaterial({ map: _tex, transparent: true, opacity: 0.72, depthWrite: false, color: 0x000000, fog: true });
  _mat.userData.shared = true;
  _geo = new THREE.PlaneGeometry(1, 1);
  _geo.userData.shared = true;
}

export function makeBlobShadow(sx = 1, sz = 1) {
  ensureShared();
  const m = new THREE.Mesh(_geo, _mat);
  m.rotation.x = -Math.PI / 2;
  m.scale.set(sx, sz, 1);
  m.renderOrder = 2;
  m.userData.noDispose = true;
  m.userData.sharedAssets = true;
  return m;
}

// Прикрепляет контактную тень к корню модели персонажа (следует за x/z и высотой пола).
export function attachBlobShadow(model, sx = 1, sz = sx, y = 0.03) {
  if (!model) return null;
  const b = makeBlobShadow(sx, sz);
  b.position.y = y;
  model.add(b);
  return b;
}
