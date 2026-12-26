// Враги HBD: Тени, Гончие, Стражи, Алхимики (дальний бой), Ледяные духи (телепорт/рывок).
import * as THREE from '../../vendor/three/three.module.min.js';
import { ENEMIES } from '../data/config.js?v=045';
import { assets } from '../world/assets.js?v=045';
import { attachBlobShadow } from '../world/shadows.js?v=045';

// GLB-модели врагов 0.4.0: масштаб и одноразовые клипы.
const ENEMY_GLB = {
  shadow: { scale: 0.95, once: ['Reach'] },
  hound: { scale: 0.82, once: ['Crouch', 'Lunge', 'Recover'] },
  guard: { scale: 0.9, once: ['Slash', 'Block'] },
  wraith: { model: 'shadow', scale: 1.0, once: ['Reach'], tint: { color: 0x9fe8ff, emissive: 0x1b6ea0 } },
  alchemist: { model: 'guard', scale: 0.84, once: ['Slash', 'Block'], tint: { color: 0x9fd49a, emissive: 0x1f6a3a } },
};

function lam(c, e) { return new THREE.MeshLambertMaterial(e ? { color: c, emissive: e } : { color: c }); }
function bas(c) { return new THREE.MeshBasicMaterial({ color: c }); }
function addBox(g, w, h, d, x, y, z, m, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); g.add(mesh); return mesh;
}
function addCyl(g, rt, rb, h, x, y, z, m, rx = 0, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 6), m);
  mesh.position.set(x, y, z); mesh.rotation.set(rx, 0, rz); g.add(mesh); return mesh;
}
function addCone(g, r, h, x, y, z, m, rx = 0, rz = 0) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), m);
  mesh.position.set(x, y, z); mesh.rotation.set(rx, 0, rz); g.add(mesh); return mesh;
}
function addSph(g, r, x, y, z, m) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), m);
  mesh.position.set(x, y, z); g.add(mesh); return mesh;
}

export function buildEnemyModel(type) {
  const g = new THREE.Group();
  if (type === 'shadow') {
    const dark = lam(0x0d0b14, 0x130a20);
    const wisp = new THREE.MeshBasicMaterial({ color: 0x6a4bd6, transparent: true, opacity: 0.55 });
    addBox(g, 0.55, 0.9, 0.4, 0, 0.75, 0, dark, 0.18);
    addBox(g, 0.46, 0.55, 0.36, 0, 1.35, 0.12, dark, 0.3);
    addSph(g, 0.21, 0, 1.68, 0.17, dark);
    addSph(g, 0.045, -0.08, 1.7, 0.35, bas(0xb79bff));
    addSph(g, 0.045, 0.08, 1.7, 0.35, bas(0xb79bff));
    addBox(g, 0.16, 0.75, 0.16, -0.26, 0.42, 0.1, dark, -0.5);
    addBox(g, 0.16, 0.75, 0.16, 0.26, 0.42, 0.1, dark, -0.5);
    addCone(g, 0.32, 0.8, 0, 0.45, -0.2, wisp, Math.PI);
  } else if (type === 'hound') {
    const fur = lam(0x3d2a1c);
    const dark = lam(0x1d140e);
    addBox(g, 0.36, 0.36, 0.95, 0, 0.62, 0, fur, 0.08);
    addBox(g, 0.32, 0.16, 0.55, 0, 0.48, -0.22, dark);
    addBox(g, 0.3, 0.34, 0.36, 0, 0.85, 0.52, fur, -0.35);
    addBox(g, 0.17, 0.15, 0.36, 0, 0.76, 0.86, dark, -0.1);
    addCone(g, 0.07, 0.2, -0.1, 1.06, 0.44, dark, -0.2);
    addCone(g, 0.07, 0.2, 0.1, 1.06, 0.44, dark, -0.2);
    addBox(g, 0.1, 0.42, 0.12, -0.14, 0.28, 0.34, fur, 0.12);
    addBox(g, 0.1, 0.42, 0.12, 0.14, 0.28, 0.34, fur, 0.12);
    addBox(g, 0.1, 0.44, 0.12, -0.14, 0.28, -0.36, fur, -0.18);
    addBox(g, 0.1, 0.44, 0.12, 0.14, 0.28, -0.36, fur, -0.18);
    addBox(g, 0.08, 0.1, 0.42, 0, 0.78, -0.65, dark, 0.5);
    addSph(g, 0.035, -0.08, 0.86, 0.72, bas(0xff7a2a));
    addSph(g, 0.035, 0.08, 0.86, 0.72, bas(0xff7a2a));
  } else {
    // Страж
    const armor = lam(0x4b4f52);
    const rust = lam(0x5c4530);
    const bone = lam(0xb8ad92);
    addBox(g, 0.62, 0.8, 0.4, 0, 1.15, 0, armor);
    addBox(g, 0.68, 0.2, 0.44, 0, 1.5, 0, rust);
    addBox(g, 0.3, 0.34, 0.3, 0, 1.8, 0, bone);
    addBox(g, 0.26, 0.1, 0.32, 0, 1.88, 0.03, armor);
    addSph(g, 0.035, -0.07, 1.82, 0.15, bas(0xff5a3a));
    addSph(g, 0.035, 0.07, 1.82, 0.15, bas(0xff5a3a));
    addBox(g, 0.2, 0.82, 0.22, -0.2, 0.48, 0.02, armor);
    addBox(g, 0.2, 0.82, 0.22, 0.2, 0.48, 0.02, armor);
    // рука с мечом
    addBox(g, 0.16, 0.66, 0.16, 0.44, 1.2, 0.05, armor, 0, 0, -0.1);
    addBox(g, 0.06, 1.05, 0.06, 0.58, 1.05, 0.36, lam(0x9aa0a8), 0.5, 0, -0.1);
    addBox(g, 0.2, 0.04, 0.08, 0.5, 1.32, 0.16, rust);
    // щит
    const shield = addBox(g, 0.78, 1.05, 0.09, -0.42, 1.15, 0.34, rust);
    addBox(g, 0.62, 0.88, 0.05, -0.42, 1.15, 0.39, armor);
    addBox(g, 0.1, 0.9, 0.04, -0.42, 1.15, 0.42, rust);
    addBox(g, 0.66, 0.1, 0.04, -0.42, 1.15, 0.42, rust);
    g.userData.shield = shield;
  }
  return g;
}

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

let nextId = 1;

export class Enemy {
  constructor(spawn, type) {
    this.uid = `en_${nextId++}`;
    this.id = spawn.id;
    this.type = type;
    this.cfg = ENEMIES[type];
    this.x = spawn.x;
    this.z = spawn.z;
    this.home = { x: spawn.x, z: spawn.z };
    this.hp = this.cfg.hp;
    this.maxHp = this.cfg.hp;
    this.alive = true;
    this.aggro = false;
    this.state = 'idle';
    this.timer = 0;
    this.cooldown = 0;
    this.path = [];
    this.pathTimer = 0;
    this.lastKnown = null;
    this.facing = 0;
    this.stagger = 0;
    this.bleed = 0;
    this.bleedTimer = 0;
    this.sawTimer = 0;
    this.safeTimer = 0;
    this.hitDone = false;
    this.lungeDir = { x: 0, z: 1 };
    this.windupTimer = 0;
    this.lungeTimer = 0;
    this.recoverTimer = 0;
    this.animT = Math.random() * 6;
    this.blockTimer = 0;
    this.usingGltf = false;
    this.mixer = null; this.clips = {}; this.curClip = null;
    this.model = null;
    const cfgGlb = ENEMY_GLB[type];
    this._ownMats = null;
    if (cfgGlb && assets.hasModel(cfgGlb.model || type)) {
      const g = assets.cloneModel(cfgGlb.model || type);
      if (g) {
        this.usingGltf = true;
        const wrap = new THREE.Group();
        wrap.userData.sharedAssets = true;
        g.scene.scale.setScalar(cfgGlb.scale);
        g.scene.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
        if (cfgGlb.tint) {
          // Новые типы используют те же GLB-модели, но с собственными тонированными материалами.
          const tint = new THREE.Color(cfgGlb.tint.color);
          this._ownMats = [];
          g.scene.traverse((o) => {
            if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
            const m = o.material.clone();
            m.color.multiply(tint);
            if (cfgGlb.tint.emissive && m.emissive) { m.emissive.setHex(cfgGlb.tint.emissive); m.emissiveIntensity = 1.15; }
            o.material = m;
            this._ownMats.push(m);
          });
        }
        wrap.add(g.scene);
        this.model = wrap;
        this.mixer = new THREE.AnimationMixer(g.scene);
        for (const clip of g.animations) {
          const a = this.mixer.clipAction(clip);
          const once = cfgGlb.once.includes(clip.name);
          a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
          if (once) a.clampWhenFinished = true;
          this.clips[clip.name] = a;
        }
        this._setClip('Idle');
      }
    }
    if (!this.model) this.model = buildEnemyModel(type);
    this.model.traverse((o) => { if (o.isMesh && !(o.userData && o.userData.noDispose)) { o.castShadow = true; o.receiveShadow = true; } });
    const shadowScale = type === 'guard' || type === 'alchemist' ? 1.35 : type === 'hound' ? 1.35 : 1.15;
    this.blobShadow = attachBlobShadow(this.model, shadowScale, shadowScale, 0.035);
    this.groundY = Number.isFinite(spawn.y) ? spawn.y : 0;
    this.model.position.set(this.x, this.groundY, this.z);
    this.prevX = this.x; this.prevZ = this.z; this.prevY = this.groundY; this.prevFacing = this.facing;
    this.heardCooldown = 0;
    // 0.6.0: патруль, фланг, кружение, отход после атаки
    let h = 0; for (const ch of String(spawn.id || 'e')) h += ch.charCodeAt(0);
    this.strafeDir = (h % 2) ? 1 : -1;
    this.patrolTimer = 1.6 + (h % 5) * 0.5;
    this.patrolTarget = null;
    this.retreatTimer = 0;
  }

  // Переключение клипа GLB с коротким кроссфейдом (повторный вызов с тем же именем — no-op).
  _setClip(name, ts = 1, restart = false) {
    if (!this.mixer) return;
    const act = this.clips[name];
    if (!act) return;
    if (this.curClip === name) {
      if (act.timeScale !== ts) act.timeScale = ts;
      if (!restart) return;
      act.reset(); act.setEffectiveWeight(1); act.play();
      return;
    }
    const prev = this.curClip ? this.clips[this.curClip] : null;
    if (prev) prev.fadeOut(0.12);
    act.reset(); act.timeScale = ts; act.setEffectiveWeight(1); act.fadeIn(0.1); act.play();
    this.curClip = name;
  }

  _clipDuration(name) {
    const act = this.clips[name];
    const clip = act && act.getClip ? act.getClip() : null;
    return clip ? clip.duration : 0;
  }
  // Весь клип укладывается в фазу: Crouch -> lungeWindup, Lunge -> lungeTime, Recover -> recover.
  _durationScale(name, phaseDur) {
    const d = this._clipDuration(name);
    return d > 0 && phaseDur > 0 ? d / phaseDur : 1;
  }
  // Контактный кадр клипа (доля длительности) приходится ровно на конец замаха.
  _contactScale(name, windupDur, contactFrac) {
    const d = this._clipDuration(name);
    return d > 0 && windupDur > 0 ? (d * contactFrac) / windupDur : 1;
  }

  _syncClip() {
    if (!this.mixer) return;
    const cfg = this.cfg;
    if (this.type === 'shadow') {
      if (!this.aggro) this._setClip('Idle');
      // Reach: удар в кадре 10 из 24 (смещение 9 кадров от старта, доля 9/23 длительности).
      else if (this.state === 'windup') this._setClip('Reach', this._contactScale('Reach', cfg.windup, 9 / 23));
      else this._setClip('Move', 1.0);
    } else if (this.type === 'hound') {
      if (!this.aggro) this._setClip('Idle');
      else if (this.state === 'windup') this._setClip('Crouch', this._durationScale('Crouch', cfg.lungeWindup));
      else if (this.state === 'lunge') this._setClip('Lunge', this._durationScale('Lunge', cfg.lungeTime));
      else if (this.state === 'recover') this._setClip('Recover', this._durationScale('Recover', cfg.recover));
      else this._setClip('Run', 1.05);
    } else if (this.type === 'guard') {
      if (this.aggro && this.blockTimer > 0 && this.state !== 'windup') this._setClip('Block', 1.0);
      else if (!this.aggro) this._setClip('Idle', 1.0);
      // Slash: удар в кадре 11 из 24 (смещение 10 кадров, доля 10/23 длительности).
      else if (this.state === 'windup') this._setClip('Slash', this._contactScale('Slash', cfg.windupTime, 10 / 23));
      else this._setClip('Walk', 1.1);
    } else if (this.type === 'wraith') {
      if (!this.aggro) this._setClip('Idle');
      else if (this.state === 'windup') this._setClip('Reach', this._contactScale('Reach', cfg.windupTime, 9 / 23));
      else this._setClip('Move', 1.35);
    } else if (this.type === 'alchemist') {
      if (!this.aggro) this._setClip('Idle', 1.0);
      else if (this.state === 'windup') this._setClip('Slash', this._contactScale('Slash', cfg.windupTime, 10 / 23));
      else this._setClip('Walk', 1.15);
    }
  }

  dispose() {
    this.model.parent && this.model.parent.remove(this.model);
    if (this.usingGltf) {
      if (this.mixer) {
        this.mixer.stopAllAction();
        try { this.mixer.uncacheRoot(this.mixer.getRoot()); } catch (e) { /* ignore */ }
        this.mixer = null;
      }
      // Клоны получили собственные скелеты и boneTexture — освобождаем их; геометрии и материалы общие с AssetLib.
      const seen = new Set();
      this.model.traverse((o) => {
        if (o.isSkinnedMesh && o.skeleton && !seen.has(o.skeleton)) {
          seen.add(o.skeleton);
          o.skeleton.dispose();
        }
      });
      if (this._ownMats) { for (const m of this._ownMats) { try { m.dispose(); } catch (e) { /* ignore */ } } this._ownMats = null; }
      this.clips = {}; this.curClip = null;
      return;
    }
    this.model.traverse((o) => {
      if (o === this.blobShadow || (o.userData && o.userData.noDispose)) return;
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }

  hearNoise(x, z, ctx = null) {
    if (!this.alive || this.aggro) {
      if (this.alive && this.aggro) { this.lastKnown = { x, z }; }
      return;
    }
    this.aggro = true;
    this.lastKnown = { x, z };
    this.sawTimer = 0;
    this.state = 'chase';
    this.pathTimer = 0;
    this.patrolTarget = null;
    if (ctx && ctx.alertAllies) ctx.alertAllies(this, x, z);
  }

  canSee(player, ctx) {
    const dist = Math.hypot(player.x - this.x, player.z - this.z);
    if (dist > this.cfg.detect) return false;
    return ctx.nav.lineOfSight(this.x, this.z, player.x, player.z);
  }

  faceTo(x, z, dt, speed = 8) {
    const target = Math.atan2(x - this.x, z - this.z);
    const d = angDiff(target, this.facing);
    this.facing += d * Math.min(1, dt * speed);
  }

  moveToward(tx, tz, speed, dt, ctx, stopDist = 0) {
    const dx = tx - this.x, dz = tz - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist < Math.max(0.05, stopDist)) return true;
    const nx = dx / dist, nz = dz / dist;
    const step = speed * dt;
    const r = this.cfg.radius;
    const px = this.x + nx * step;
    if (!ctx.nav.isWallAt(px, this.z, r)) this.x = px;
    const pz = this.z + nz * step;
    if (!ctx.nav.isWallAt(this.x, pz, r)) this.z = pz;
    this.faceTo(tx, tz, dt, 7);
    return false;
  }

  followPath(target, speed, dt, ctx, stopDist = 0.2) {
    this.pathTimer -= dt;
    if (this.pathTimer <= 0) {
      this.pathTimer = 0.5;
      this.path = ctx.nav.findPath(this.x, this.z, target.x, target.z);
    }
    // целимся в следующую точку пути
    let tx = target.x, tz = target.z;
    while (this.path.length) {
      const wp = this.path[0];
      if (Math.hypot(wp.x - this.x, wp.z - this.z) < 0.55) { this.path.shift(); continue; }
      tx = wp.x; tz = wp.z;
      break;
    }
    return this.moveToward(tx, tz, speed, dt, ctx, stopDist);
  }

  _syncGround(ctx) {
    if (ctx && ctx.nav && typeof ctx.nav.heightAt === 'function') {
      this.groundY = ctx.nav.heightAt(this.x, this.z);
    }
  }

  update(dt, ctx) {
    if (!this.alive) return;
    this._syncGround(ctx);
    if (this.blockTimer > 0) this.blockTimer -= dt;
    if (this.mixer) { this._syncClip(); this.mixer.update(dt); }
    const cfg = this.cfg;
    const player = ctx.player;
    this.animT += dt;
    if (this.heardCooldown > 0) this.heardCooldown -= dt;
    if (this.cooldown > 0) this.cooldown -= dt;

    // кровотечение
    if (this.bleedTimer > 0) {
      this.bleedTimer -= dt;
      this._applyRawDamage(this.bleed * dt, ctx, true);
      if (!this.alive) return;
    }
    // оглушение
    if (this.stagger > 0) {
      this.stagger -= dt;
      this.model.rotation.x = Math.sin(this.animT * 18) * 0.05;
      return;
    }
    this.model.rotation.x = 0;

    const dist = Math.hypot(player.x - this.x, player.z - this.z);
    const los = ctx.nav.lineOfSight(this.x, this.z, player.x, player.z);

    // обнаружение
    if (!this.aggro) {
      if (!player.inSafeZone && this.canSee(player, ctx)) {
        this.aggro = true; this.lastKnown = { x: player.x, z: player.z };
        this.sawTimer = 3; this.state = 'chase'; this.pathTimer = 0; this.patrolTarget = null;
        ctx.audio.enemyAlert(this.type, { x: this.x, z: this.z });
        if (ctx.alertAllies) ctx.alertAllies(this, player.x, player.z);
      } else {
        // Патруль/лёгкое покачивание дома: враг не стоит столбом, а обходит ближние клетки.
        this._patrol(dt, ctx);
        this.model.position.set(this.x, this.groundY + Math.sin(this.animT * 1.3) * 0.015, this.z);
        this.model.rotation.y = this.facing;
        return;
      }
    }

    // безопасная зона у алтаря
    if (player.inSafeZone) {
      this.safeTimer += dt;
      if (this.safeTimer > 1.2) {
        this.aggro = false; this.state = 'idle'; this.path = [];
        this._syncGround(ctx);
        this.model.position.set(this.x, this.groundY, this.z);
        return;
      }
      return;
    }
    this.safeTimer = 0;

    if (los && dist < cfg.detect * 1.4) {
      this.lastKnown = { x: player.x, z: player.z };
      this.sawTimer = 2.5;
    } else {
      this.sawTimer -= dt;
    }
    // потеряли цель
    if (this.sawTimer <= 0 && this.lastKnown && Math.hypot(this.lastKnown.x - this.x, this.lastKnown.z - this.z) < 0.7) {
      this.aggro = false; this.state = 'idle'; this.path = [];
      return;
    }
    const target = this.lastKnown || { x: player.x, z: player.z };

    if (this.type === 'shadow') {
      this._updateShadow(dt, ctx, player, dist, los, target);
    } else if (this.type === 'hound') {
      this._updateHound(dt, ctx, player, dist, los, target);
    } else if (this.type === 'wraith') {
      this._updateWraith(dt, ctx, player, dist, los, target);
    } else if (this.type === 'alchemist') {
      this._updateAlchemist(dt, ctx, player, dist, los, target);
    } else {
      this._updateGuard(dt, ctx, player, dist, los, target);
    }
    this._separate(dt, ctx);
    this._syncGround(ctx);
    this.model.position.set(this.x, this.groundY, this.z);
    this.model.rotation.y = this.facing;
  }

  // Патруль без агра: блуждание по ближним клеткам зоны (если передан ctx.zone; в юнит-тестах без зоны — стоит).
  _patrol(dt, ctx) {
    if (!ctx || !ctx.zone || !ctx.zone.floorCells || !ctx.nav) return;
    this.patrolTimer -= dt;
    const t = this.patrolTarget;
    if (t && Math.hypot(t.x - this.x, t.z - this.z) < 0.6) { this.patrolTarget = null; this.patrolTimer = 1.5 + this._rnd(ctx) * 2.5; }
    if (this.patrolTimer <= 0 && !this.patrolTarget) {
      this.patrolTimer = 3.0 + this._rnd(ctx) * 3.5;
      const cells = ctx.zone.floorCells;
      const altars = (ctx.zone.content && ctx.zone.content.altars) || [];
      // Собираем все ближние свободные клетки в кольце патруля и выбираем случайную (стабильно на компактных картах).
      const cands = [];
      for (const c of cells) {
        if (ctx.nav.isBlockedCell(c.x, c.y)) continue;
        const wx = c.x * 3 + 1.5, wz = c.y * 3 + 1.5;
        const dh = Math.hypot(wx - this.home.x, wz - this.home.z);
        if (dh < 2.2 || dh > 9.5) continue;
        if (altars.some((a) => Math.hypot(a.x - wx, a.z - wz) < 4.2)) continue;
        cands.push({ x: wx, z: wz });
      }
      if (cands.length) {
        const t = cands[Math.floor(this._rnd(ctx) * cands.length)];
        this.patrolTarget = t;
        this.path = []; this.pathTimer = 0;
      }
    }
    if (this.patrolTarget) this.followPath(this.patrolTarget, this.cfg.speed * 0.42, dt, ctx, 0.4);
  }
  _rnd(ctx) {
    const r = ctx && (ctx.rng && ctx.rng.ai ? ctx.rng.ai : ctx.rng);
    return r && typeof r.float === 'function' ? r.float() : 0.5;
  }
  // Расталкивание союзников, чтобы не слипались в одну точку.
  _separate(dt, ctx) {
    const allies = ctx && ctx.allies;
    if (!allies || allies.length < 2) return;
    let px = 0, pz = 0;
    for (const o of allies) {
      if (!o || o === this || !o.alive) continue;
      const dx = this.x - o.x, dz = this.z - o.z, d = Math.hypot(dx, dz);
      if (d > 0.001 && d < 1.35) { const w = (1.35 - d) / 1.35; px += dx / d * w; pz += dz / d * w; }
    }
    if (!px && !pz) return;
    const l = Math.hypot(px, pz) || 1, sp = 1.3 * dt;
    const nx = this.x + px / l * sp, nz = this.z + pz / l * sp;
    if (!ctx.nav.isWallAt(nx, this.z, this.cfg.radius)) this.x = nx;
    if (!ctx.nav.isWallAt(this.x, nz, this.cfg.radius)) this.z = nz;
  }
  // Кружение/фланг вокруг игрока: касательная + подтягивание/отход к желаемой дистанции.
  _orbit(dt, ctx, player, speed, dir = 1, radius = 4, inward = 0.55) {
    const dx = this.x - player.x, dz = this.z - player.z, d = Math.hypot(dx, dz) || 1;
    const nx = dx / d, nz = dz / d;
    let mx = -nz * this.strafeDir * dir, mz = nx * this.strafeDir * dir;
    if (d < radius) { mx += nx * 0.7; mz += nz * 0.7; }
    else if (d > radius + 1.8) { mx -= nx * 0.85; mz -= nz * 0.85; }
    else if (inward > 0) { mx -= nx * inward; mz -= nz * inward; }
    const l = Math.hypot(mx, mz) || 1;
    this.moveToward(this.x + mx / l * 2.0, this.z + mz / l * 2.0, speed, dt, ctx);
    this.faceTo(player.x, player.z, dt, 7);
  }
  // Отход в темноту от света факелов (Ледяной дух/Тень).
  _fleeLight(dt, ctx, player) {
    if (!ctx.isInTorchLight) return;
    const r = this.cfg.radius;
    for (let k = 0; k < 8; k++) {
      const a = this.facing + 0.4 + k * (Math.PI * 2 / 8) * ((k % 2) ? 1 : -1) * 0.5;
      for (const dd of [3.2, 2.2]) {
        const nx = this.x + Math.sin(a) * dd, nz = this.z + Math.cos(a) * dd;
        if (ctx.nav.isWallAt(nx, nz, r)) continue;
        if (ctx.isInTorchLight(nx, nz)) continue;
        this.moveToward(nx, nz, this.cfg.speed * 1.05, dt, ctx, 0.2);
        this.faceTo(player.x, player.z, dt, 6);
        return true;
      }
    }
    // вокруг всё светло — отступаем от игрока
    const dx = this.x - player.x, dz = this.z - player.z, l = Math.hypot(dx, dz) || 1;
    this.moveToward(this.x + dx / l * 2, this.z + dz / l * 2, this.cfg.speed, dt, ctx);
    this.faceTo(player.x, player.z, dt, 6);
    return true;
  }

  _updateShadow(dt, ctx, player, dist, los, target) {
    const cfg = this.cfg;
    const inLight = ctx.isInTorchLight(this.x, this.z);
    if (this.state === 'windup') {
      this.timer -= dt;
      this.faceTo(player.x, player.z, dt, 6);
      if (this.timer <= 0) {
        if (dist < cfg.attackRange + 0.7 && los && !inLight) {
          ctx.damagePlayer(cfg.damage, { x: this.x, z: this.z }, 'shadow');
          ctx.audio.enemyAttack('shadow', { x: this.x, z: this.z });
        }
        this.state = 'chase'; this.cooldown = cfg.cooldown;
      }
      return;
    }
    // Свет факела: Тень не лезет в освещённый круг, а отходит/кружит в тени.
    if (inLight) {
      if (dist < 6.5) this._orbit(dt, ctx, player, cfg.speed * 0.95, 1, 5.2);
      else this._fleeLight(dt, ctx, player);
      return;
    }
    const speed = cfg.speed;
    if (dist < cfg.attackRange && los && this.cooldown <= 0) {
      this.state = 'windup'; this.timer = cfg.windup;
      ctx.audio.enemyTelegraph('shadow', { x: this.x, z: this.z });
      return;
    }
    // После удара или на средней дистанции — заход с фланга/кружение, а не лоб в лоб.
    if (los && dist < 6.2 && (this.cooldown > 0 || dist > cfg.attackRange + 1.2)) {
      this._orbit(dt, ctx, player, speed * 0.9, 1, cfg.orbitDist);
      return;
    }
    this.followPath(target, speed, dt, ctx, cfg.attackRange - 0.4);
  }

  _updateHound(dt, ctx, player, dist, los, target) {
    const cfg = this.cfg;
    if (this.state === 'windup') {
      this.timer -= dt;
      this.faceTo(player.x, player.z, dt, 10);
      this.model.position.y = -Math.abs(Math.sin(this.animT * 20)) * 0.06; // присед
      if (this.timer <= 0) {
        const dx = player.x - this.x, dz = player.z - this.z;
        const l = Math.hypot(dx, dz) || 1;
        this.lungeDir = { x: dx / l, z: dz / l };
        this.state = 'lunge'; this.lungeTimer = cfg.lungeTime; this.hitDone = false;
        this.model.position.y = 0;
        ctx.audio.enemyAttack('hound', { x: this.x, z: this.z });
      }
      return;
    }
    if (this.state === 'lunge') {
      this.lungeTimer -= dt;
      const step = cfg.lungeSpeed * dt;
      const nx = this.x + this.lungeDir.x * step, nz = this.z + this.lungeDir.z * step;
      if (!ctx.nav.isWallAt(nx, this.z, cfg.radius)) this.x = nx;
      if (!ctx.nav.isWallAt(this.x, nz, cfg.radius)) this.z = nz;
      if (!this.hitDone && Math.hypot(player.x - this.x, player.z - this.z) < 1.25) {
        this.hitDone = true;
        ctx.damagePlayer(cfg.damage, { x: this.x, z: this.z }, 'hound');
      }
      if (this.lungeTimer <= 0) { this.state = 'recover'; this.recoverTimer = cfg.recover; this.cooldown = cfg.lungeCooldown; }
      return;
    }
    if (this.state === 'recover') {
      this.recoverTimer -= dt;
      // отскок после рывка: первые 60% восстановления Гончая отходит назад
      if (this.recoverTimer > cfg.recover * 0.4) {
        const dx = this.x - player.x, dz = this.z - player.z, l = Math.hypot(dx, dz) || 1;
        this.moveToward(this.x + dx / l * 2, this.z + dz / l * 2, 2.4, dt, ctx);
        this.faceTo(player.x, player.z, dt, 8);
      }
      if (this.recoverTimer <= 0) this.state = 'chase';
      return;
    }
    if (dist < 3.8 && los && this.cooldown <= 0) {
      this.state = 'windup'; this.timer = cfg.lungeWindup;
      ctx.audio.enemyAlert('hound', { x: this.x, z: this.z }, 0.8);
      ctx.audio.enemyTelegraph('hound', { x: this.x, z: this.z });
      return;
    }
    // Перезарядка или средняя дистанция: кружит по дуге, заходя сбоку (не бежит по прямой).
    if (los && (this.cooldown > 0 || dist < 7.5)) {
      this._orbit(dt, ctx, player, cfg.speed * 0.82, 1, cfg.orbitDist || 4.6);
      return;
    }
    this.followPath(target, cfg.speed, dt, ctx, 2.4);
  }

  _updateGuard(dt, ctx, player, dist, los, target) {
    const cfg = this.cfg;
    if (this.state === 'windup') {
      this.timer -= dt;
      this.faceTo(player.x, player.z, dt, 5);
      this.model.rotation.x = -Math.sin((1 - Math.max(0, this.timer) / cfg.windupTime) * Math.PI) * 0.25;
      if (this.timer <= 0) {
        if (dist < cfg.attackRange + 0.5 && los) {
          ctx.damagePlayer(cfg.damage, { x: this.x, z: this.z }, 'guard');
          ctx.audio.enemyAttack('guard', { x: this.x, z: this.z });
        }
        this.state = 'chase'; this.cooldown = cfg.cooldown;
      }
      return;
    }
    if (dist < cfg.attackRange && los && this.cooldown <= 0) {
      this.blockTimer = 0;
      this.state = 'windup'; this.timer = cfg.windupTime;
      ctx.audio.enemyTelegraph('guard', { x: this.x, z: this.z });
      return;
    }
    // Ветеран: после взмаха не стоит, а переступает по дуге, держа щит к игроку.
    if (los && this.cooldown > 0 && dist < 4.6) {
      this._orbit(dt, ctx, player, cfg.speed * 0.62, 1, cfg.orbitDist || 3.2);
      return;
    }
    this.followPath(target, cfg.speed, dt, ctx, cfg.attackRange - 0.5);
  }

  _updateWraith(dt, ctx, player, dist, los, target) {
    const cfg = this.cfg;
    const inLight = ctx.isInTorchLight ? ctx.isInTorchLight(this.x, this.z) : false;
    if (this.state === 'windup') {
      this.timer -= dt;
      this.faceTo(player.x, player.z, dt, 8);
      if (this.timer <= 0) {
        if (dist < cfg.attackRange + 0.35 && los) {
          ctx.damagePlayer(cfg.damage, { x: this.x, z: this.z }, 'wraith');
        }
        ctx.audio.enemyAttack('wraith', { x: this.x, z: this.z });
        ctx.fx.burst(new THREE.Vector3(this.x, (this.groundY || 0) + 1.1, this.z), 0x8fe6ff, 10, 4.2, 0.45);
        // Телепорт-рывок в сторону от игрока (если есть свободный пол) — меняет рисунок боя.
        const rngAi = ctx.rng && (ctx.rng.ai || ctx.rng);
        const baseA = Math.atan2(this.x - player.x, this.z - player.z);
        for (let k = 0; k < 8; k++) {
          const a = baseA + (k - 3.5) * 0.34 + (rngAi ? (rngAi.float() - 0.5) * 0.3 : 0);
          const nx = player.x + Math.sin(a) * cfg.blinkDist, nz = player.z + Math.cos(a) * cfg.blinkDist;
          if (ctx.nav.isWallAt(nx, nz, cfg.radius)) continue;
          this.x = nx; this.z = nz;
          this._syncGround(ctx);
          this.prevX = this.x; this.prevZ = this.z; this.prevY = this.groundY;
          ctx.fx.burst(new THREE.Vector3(nx, this.groundY + 1.1, nz), 0xb8f0ff, 9, 3.6, 0.4);
          break;
        }
        this.state = 'chase'; this.cooldown = cfg.cooldown;
      }
      return;
    }
    // Свет факела: дух уходит в темноту и не начинает замах.
    if (inLight) { this._fleeLight(dt, ctx, player); return; }
    const speed = cfg.speed;
    if (dist < cfg.attackRange && los && this.cooldown <= 0) {
      this.state = 'windup'; this.timer = cfg.windupTime;
      ctx.audio.enemyAlert('wraith', { x: this.x, z: this.z }, 0.8);
      ctx.audio.enemyTelegraph('wraith', { x: this.x, z: this.z });
      return;
    }
    if (los && this.cooldown > 0 && dist < 6.5) {
      this._orbit(dt, ctx, player, speed * 0.85, 1, cfg.orbitDist || 3.4);
      return;
    }
    this.followPath(target, speed, dt, ctx, cfg.attackRange - 0.45);
  }

  _updateAlchemist(dt, ctx, player, dist, los, target) {
    const cfg = this.cfg;
    if (this.state === 'windup') {
      this.timer -= dt;
      this.faceTo(player.x, player.z, dt, 4);
      if (this.timer <= 0) {
        if (los && dist <= cfg.range + 1.6) {
          if (ctx.spawnProjectile) ctx.spawnProjectile(this.x, this.z, player.x, player.z, cfg.damage, cfg.projectileSpeed, 'alchemist');
          else if (dist < cfg.range) ctx.damagePlayer(cfg.damage, { x: this.x, z: this.z }, 'alchemist');
          ctx.audio.enemyAttack('alchemist', { x: this.x, z: this.z });
        }
        this.state = 'chase'; this.cooldown = cfg.cooldown;
      }
      return;
    }
    if (this.cooldown <= 0 && los && dist <= cfg.range) {
      this.state = 'windup'; this.timer = cfg.windupTime;
      ctx.audio.enemyAlert('alchemist', { x: this.x, z: this.z }, 0.8);
      ctx.audio.enemyTelegraph('alchemist', { x: this.x, z: this.z });
      return;
    }
    // Потерял линию огня — меняет позицию, чтобы снова видеть игрока.
    if (!los && this.cooldown <= 0) {
      this.followPath(target, cfg.speed * 1.1, dt, ctx, 2.0);
      return;
    }
    if (dist < cfg.minRange) {
      const dx = this.x - player.x, dz = this.z - player.z, l = Math.hypot(dx, dz) || 1;
      // отход по диагонали, а не строго спиной
      const sx = -dz / l * this.strafeDir * 0.55, sz = dx / l * this.strafeDir * 0.55;
      const ax = player.x + (dx / l) * cfg.minRange * 1.18 + sx * cfg.minRange * 0.5, az = player.z + (dz / l) * cfg.minRange * 1.18 + sz * cfg.minRange * 0.5;
      if (!ctx.nav.isWallAt(ax, az, cfg.radius)) this.moveToward(ax, az, cfg.retreatSpeed, dt, ctx);
      else {
        const bx = this.x - (dz / l) * 1.6 * this.strafeDir, bz = this.z + (dx / l) * 1.6 * this.strafeDir;
        if (!ctx.nav.isWallAt(bx, bz, cfg.radius)) { this.x = bx; this.z = bz; }
      }
      this.faceTo(player.x, player.z, dt, 6);
    } else if (dist > cfg.preferredMax) {
      this.followPath(target, cfg.speed, dt, ctx, cfg.preferredMax - 0.5);
    } else if (los && this.cooldown > 0) {
      // в удобной зоне на перезарядке — смещается по дуге, не давая себя обойти
      this._orbit(dt, ctx, player, cfg.speed * 0.7, 1, cfg.orbitDist || 6.2, 0);
    } else {
      this.faceTo(player.x, player.z, dt, 5);
    }
  }

  _applyRawDamage(amount, ctx, silent = false) {
    if (!this.alive) return 0;
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp = 0; this.alive = false;
      if (!silent) ctx.audio.enemyDie(this.type, { x: this.x, z: this.z });
      else ctx.audio.enemyDie(this.type, { x: this.x, z: this.z }, 0.7);
      ctx.onEnemyDied(this);
      return amount;
    }
    return amount;
  }

  // Урон от игрока. Возвращает {dealt, blocked, killed}
  takeDamage(amount, weaponId, ctx) {
    if (!this.alive) return { dealt: 0, blocked: false, killed: false };
    const cfg = this.cfg;
    let dmg = amount;
    let blocked = false;
    if (this.type === 'guard' && this.stagger <= 0) {
      // угол между "лицом" стража (на игрока при агре) и направлением на игрока
      const toPlayer = Math.atan2(ctx.player.x - this.x, ctx.player.z - this.z);
      const diff = Math.abs(angDiff(toPlayer, this.facing));
      const half = (cfg.blockArc * Math.PI / 180) / 2;
      if (diff < half) {
        if (weaponId === 'hammer') {
          this.stagger = Math.max(this.stagger, cfg.stunBreak);
          ctx.audio.block(0.4);
          ctx.fx.burst(new THREE.Vector3(this.x, 1.4, this.z), 0xffc86a, 6, 3.5, 0.4);
        } else {
          blocked = true;
          dmg = amount * cfg.blockFactor;
          ctx.audio.block(0.3);
        }
      }
    }
    this.aggro = true;
    if (!this.lastKnown) this.lastKnown = { x: ctx.player.x, z: ctx.player.z };
    this.sawTimer = 2.5;
    if (this.state === 'windup' && this.type !== 'guard') {
      // сбиваем замах
      this.state = 'recover'; this.recoverTimer = 0.5;
    }
    // Клип Block у Стража — визуальный отклик на заблокированный удар, без изменения состояния/баланса.
    if (blocked && this.type === 'guard' && this.mixer && this.state !== 'windup') {
      this.blockTimer = 0.5;
      this._setClip('Block', 1.0, true);
    }
    this._applyRawDamage(dmg, ctx);
    ctx.fx.burst(new THREE.Vector3(this.x, 1.2, this.z), blocked ? 0xcfd6dd : 0xb9332a, blocked ? 4 : 7, 3.2, 0.4);
    if (this.alive) ctx.audio.enemyHurt(this.type, { x: this.x, z: this.z });
    return { dealt: dmg, blocked, killed: !this.alive };
  }
}
