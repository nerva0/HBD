// Визуальные эффекты: частицы, ударные волны, подсказки атак, брошенный камень.
import * as THREE from '../../vendor/three/three.module.min.js';

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.items = []; // {mesh, life, maxLife, vel, type, ...}
    this.rocks = [];
  }

  burst(pos, color = 0xffaa33, count = 10, speed = 4.5, life = 0.55) {
    const geo = new THREE.BoxGeometry(0.07, 0.07, 0.07);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat.clone());
      m.position.copy(pos);
      const a = Math.random() * Math.PI * 2;
      const up = Math.random() * 1.3 + 0.3;
      const sp = speed * (0.35 + Math.random() * 0.75);
      const vel = new THREE.Vector3(Math.cos(a) * sp * 0.7, up * sp, Math.sin(a) * sp * 0.7);
      this.root.add(m);
      this.items.push({ type: 'particle', mesh: m, vel, life, maxLife: life, gravity: 9 });
    }
  }

  shockwave(pos, color = 0xff5a2e, maxR = 3.8, dur = 0.5) {
    const geo = new THREE.RingGeometry(0.86, 1.0, 36);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, (Number.isFinite(pos.y) ? pos.y : 0) + 0.07, pos.z);
    this.root.add(m);
    this.items.push({ type: 'wave', mesh: m, life: dur, maxLife: dur, maxR, dur });
  }

  hintCircle(pos, radius = 3.8, dur = 0.7, color = 0xff3a22) {
    const geo = new THREE.RingGeometry(0.94, 1.0, 40);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(pos.x, (Number.isFinite(pos.y) ? pos.y : 0) + 0.06, pos.z);
    m.scale.setScalar(radius);
    this.root.add(m);
    this.items.push({ type: 'hint', mesh: m, life: dur, maxLife: dur });
  }

  hintLine(from, to, width = 1.6, dur = 0.65, color = 0xff3a22) {
    const dx = to.x - from.x, dz = to.z - from.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.1) return;
    const geo = new THREE.PlaneGeometry(width, len);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -Math.atan2(dx, dz);
    const gy = Number.isFinite(from.y) ? from.y : 0;
    m.position.set((from.x + to.x) / 2, gy + 0.05, (from.z + to.z) / 2);
    this.root.add(m);
    this.items.push({ type: 'hint', mesh: m, life: dur, maxLife: dur });
  }

  // Бросок камня по дуге; onLand(x,z) вызовется при приземлении.
  throwRock(from, to, dur, onLand) {
    const geo = new THREE.DodecahedronGeometry(0.1, 0);
    const mat = new THREE.MeshLambertMaterial({ color: 0x8d8a82 });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(from);
    this.root.add(m);
    this.rocks.push({ mesh: m, from: from.clone(), to: to.clone(), t: 0, dur, onLand });
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      if (it.life <= 0) {
        this._disposeItem(it);
        this.items.splice(i, 1);
        continue;
      }
      if (it.type === 'particle') {
        it.vel.y -= it.gravity * dt;
        it.mesh.position.addScaledVector(it.vel, dt);
        it.mesh.rotation.x += dt * 6; it.mesh.rotation.y += dt * 5;
        it.mesh.material.opacity = Math.min(1, it.life / (it.maxLife * 0.6));
      } else if (it.type === 'wave') {
        const k = 1 - it.life / it.maxLife;
        const r = 0.6 + (it.maxR - 0.6) * k;
        it.mesh.scale.setScalar(r);
        it.mesh.material.opacity = Math.max(0, 0.85 * (1 - k));
      } else if (it.type === 'hint') {
        it.mesh.material.opacity = Math.max(0, 0.45 * (it.life / it.maxLife));
      }
    }
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      r.t += dt / r.dur;
      const k = Math.min(1, r.t);
      r.mesh.position.x = r.from.x + (r.to.x - r.from.x) * k;
      r.mesh.position.z = r.from.z + (r.to.z - r.from.z) * k;
      r.mesh.position.y = r.from.y + (r.to.y - r.from.y) * k + Math.sin(k * Math.PI) * 2.0;
      r.mesh.rotation.x += dt * 9; r.mesh.rotation.z += dt * 7;
      if (r.t >= 1) {
        const cb = r.onLand;
        this._disposeMesh(r.mesh);
        this.root.remove(r.mesh);
        this.rocks.splice(i, 1);
        if (cb) cb(r.to.x, r.to.z);
      }
    }
  }

  _disposeItem(it) {
    this.root.remove(it.mesh);
    this._disposeMesh(it.mesh);
    if (it.type === 'particle' && it.mesh.material) it.mesh.material.dispose();
  }

  _disposeMesh(m) {
    if (m.geometry) m.geometry.dispose();
    if (m.material) m.material.dispose();
  }

  clear() {
    for (const it of this.items) this._disposeItem(it);
    this.items = [];
    for (const r of this.rocks) { this._disposeMesh(r.mesh); this.root.remove(r.mesh); }
    this.rocks = [];
  }
}
