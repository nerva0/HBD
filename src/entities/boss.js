// Химера «Конь-лошадь-медведь-собака»: стадии I–IV, охота, фазы, телеграфы, финальная печать.
import * as THREE from '../../vendor/three/three.module.min.js';
import { BOSS, CELL, BOSS_SENSES, BOSS_ALTAR_MARGIN, BOSS_SWIPE_ARC_DEG } from '../data/config.js?v=063';
import { sealIsExposed, bossSeesPlayer, hasRepelled, markRepelled, pickBossSpawn, pickScentPoint,
  altarBlocked, altarAvoidCells } from '../systems/rules.js?v=063';
import { assets } from '../world/assets.js?v=063';
import { attachBlobShadow } from '../world/shadows.js?v=063';

function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function buildBossModel() {
  const root = new THREE.Group();
  const fur = new THREE.MeshLambertMaterial({ color: 0x452b1c });
  const horse = new THREE.MeshLambertMaterial({ color: 0x6b3a22 });
  const dog = new THREE.MeshLambertMaterial({ color: 0x8a5b32 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x1a120d });
  const hoof = new THREE.MeshLambertMaterial({ color: 0x161413 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2211 });
  const fangMat = new THREE.MeshBasicMaterial({ color: 0xf5efe0 });
  const hitMats = [fur, horse, dog];

  const box = (w, h, d, x, y, z, m, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); root.add(mesh); return mesh;
  };
  const cone = (r, h, x, y, z, m, rx = 0, rz = 0) => {
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), m);
    mesh.position.set(x, y, z); mesh.rotation.set(rx, 0, rz); root.add(mesh); return mesh;
  };

  // туловище
  box(1.55, 1.35, 2.1, 0, 1.75, 0, fur);
  box(1.7, 0.5, 1.1, 0, 2.35, -0.25, fur, 0.12);
  box(1.35, 0.9, 0.7, 0, 1.55, 0.95, horse, -0.15);

  // задние лапы (медведь)
  const legs = [];
  for (const lx of [-0.55, 0.55]) {
    const lg = new THREE.Group();
    lg.position.set(lx, 1.2, -0.72);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.2, 0.48), fur);
    m.position.y = -0.6; lg.add(m);
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.6), fur);
    paw.position.set(0, -1.14, 0.12); lg.add(paw);
    for (const cx of [-0.14, 0, 0.14]) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 4), fangMat);
      claw.rotation.x = Math.PI / 2; claw.position.set(cx, -1.16, 0.48); lg.add(claw);
    }
    root.add(lg); legs.push(lg);
  }
  // передние ноги (конь)
  for (const lx of [-0.5, 0.5]) {
    const lg = new THREE.Group();
    lg.position.set(lx, 1.4, 0.78);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.38, 0.28), horse);
    m.position.y = -0.69; lg.add(m);
    const hf = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.36), hoof);
    hf.position.set(0, -1.32, 0.03); lg.add(hf);
    root.add(lg); legs.push(lg);
  }

  // шея
  const neck = new THREE.Group();
  neck.position.set(0, 2.35, 0.95);
  neck.rotation.x = 0.5;
  const nm = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.4, 0.78), horse);
  nm.position.y = 0.65; neck.add(nm);
  for (let i = 0; i < 4; i++) {
    const tf = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.36, 0.5), dark);
    tf.position.set(0, 0.26 + i * 0.3, -0.42); neck.add(tf);
  }
  // голова (собака)
  const head = new THREE.Group();
  head.position.set(0, 1.4, 0.1);
  head.rotation.x = -0.42;
  const hm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.6, 0.84), horse);
  head.add(hm);
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.36, 0.92), dog);
  snout.position.set(0, -0.1, 0.66); head.add(snout);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.14), dark);
  nose.position.set(0, -0.04, 1.15); head.add(nose);
  for (const ex of [-0.24, 0.24]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.46, 4), dog);
    ear.position.set(ex, 0.48, -0.14); ear.rotation.z = ex < 0 ? 0.25 : -0.25; head.add(ear);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.1, 0.12), eyeMat);
    eye.position.set(ex * 0.86, 0.16, 0.4); head.add(eye);
  }
  for (const fx of [-0.14, 0.14]) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 4), fangMat);
    fang.rotation.x = Math.PI; fang.position.set(fx, -0.33, 0.92); head.add(fang);
  }
  neck.add(head);
  root.add(neck);
  // хвост
  const tail = new THREE.Group();
  tail.position.set(0, 2.05, -1.05);
  const tm = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.25, 5), dog);
  tm.rotation.x = -Math.PI * 0.62; tm.position.set(0, 0.42, -0.42); tail.add(tm);
  root.add(tail);

  root.scale.setScalar(0.8);
  root.userData = { legs, tail, neck, head, hitMats, eyeMat };
  return root;
}

export class Boss {
  constructor(stage) {
    this.stage = stage;
    this.cfg = BOSS[stage] || BOSS[1];
    this.maxHp = this.cfg.hp;
    this.hp = this.cfg.hp;
    this.active = false;
    this.revealed = false;
    this.state = 'inactive'; // inactive | roam | windup | dash | leap | recover | retreat | dying | done
    this.done = false;
    this.x = 0; this.z = 0; this.y = 0; this.yaw = 0;
    this.kind = null;
    this.timer = 0;
    this.spawnTimer = this.cfg.delay;
    this.retreatTimer = 0;
    this.path = [];
    this.pathTimer = 0;
    this.stepTimer = 0;
    this.growlTimer = 2.5;
    this.flashTimer = 0;
    this.hitFlash = 0;
    this.dashCd = 0; this.slamCd = 0; this.leapCd = 0; this.summonCd = 0;
    this.swipeCd = 0;
    this.hitDone = false;
    this.dashDir = { x: 0, z: 1 };
    this.leapFrom = { x: 0, z: 0 }; this.leapTo = { x: 0, z: 0 }; this.leapT = 0;
    this.animT = Math.random() * 10;
    this.moving = false;
    this.phase = 1;
    this._lastPhase = 1;
    this.usingGltf = false;
    this.mixer = null; this.clips = {}; this.activeClip = null; this.gltfMats = {};
    this.lastStrike = null;
    this.windupTime = 0;
    this._forceClipRestart = false;
    this.floorY = 0; this.prevFloorY = 0;
    this.prevX = this.x; this.prevZ = this.z; this.prevY = this.y; this.prevYaw = this.yaw;
    const glb = assets.hasModel('chimera') ? assets.cloneModel('chimera') : null;
    if (glb) {
      // GLB-химера 0.4.0 со скелетными анимациями (Blender). Материалы клонируем для свечения фаз.
      this.usingGltf = true;
      this.model = new THREE.Group();
      this.model.visible = false;
      glb.scene.scale.setScalar(0.82);
      glb.scene.traverse((o) => {
        if (!o.isMesh) return;
        const arr = Array.isArray(o.material) ? o.material : [o.material];
        const cloned = arr.map((m) => { const c = m.clone(); this.gltfMats[m.name] = c; return c; });
        o.material = Array.isArray(o.material) ? cloned : cloned[0];
        o.frustumCulled = false;
      });
      this.model.add(glb.scene);
      this.mixer = new THREE.AnimationMixer(glb.scene);
      for (const clip of glb.animations) {
        const act = this.mixer.clipAction(clip);
        const loop = ['Idle', 'Walk', 'Run', 'Dash'].includes(clip.name);
        act.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
        if (!loop) act.clampWhenFinished = true;
        this.clips[clip.name] = act;
      }
    } else {
      this.model = buildBossModel();
      this.model.visible = false;
      this.model.userData.eyeMat.color.setHex(0xff2211);
    }
    this.blobShadow = attachBlobShadow(this.model, 2.4, 2.1, 0.045);
    this.model.traverse((o) => { if (o.isMesh && !(o.userData && o.userData.noDispose)) { o.castShadow = true; o.receiveShadow = true; } });
    this.rewardGiven = false;
    this.investigate = null;     // точка шума, куда идёт зверь
    this.investigateTimer = 0;
    this.lastKnown = null;       // последнее известное место игрока (след/шум/удар)
    this.seesPlayer = false;
    this.lostTimer = 0;
    this.searching = false;      // активный обыск после потери следа
    this.searchPos = null;       // текущая точка обыска
    this.searchTimer = 0;
    this.searchLeft = 0;         // сколько ещё длится обыск
    this.patrolPos = null;       // точка медленного патруля, когда след потерян
    this.patrolTimer = 0;
    this.avoidCells = null;      // клетки у алтарей, которые маршрут обходит
    this.stuckTime = 0;          // детектор застревания (движение есть, а смещения нет)
    this._stuckRef = { x: 0, z: 0 };
    this._tmp = new THREE.Vector3();
  }

  // Шум (шаги, бег, выстрел, удар, бросок, сундук): если зверь не видит игрока — идёт на звук.
  hearNoise(x, z, ctx, type) {
    if (!this.active || this.state === 'retreat' || this.state === 'dying' || this.state === 'done') return;
    if (this.seesPlayer) return; // видит игрока — шум не отвлекает
    this.investigate = { x, z };
    this.investigateTimer = 5.0 + (type === 'gun' ? 1.5 : 0);
    this.pathTimer = 0;
  }

  mount(scene) { if (!this.model.parent) scene.add(this.model); }
  dispose() {
    const p = this.model.parent;
    if (p) p.remove(this.model);
    if (this.usingGltf) {
      if (this.mixer) {
        this.mixer.stopAllAction();
        try { this.mixer.uncacheRoot(this.mixer.getRoot()); } catch (e) { /* ignore */ }
        this.mixer = null;
      }
      // Скелеты клонов владеют boneTexture; материалы фаз — собственные клоны (не общие с AssetLib).
      const seen = new Set();
      this.model.traverse((o) => {
        if (o.isSkinnedMesh && o.skeleton && !seen.has(o.skeleton)) {
          seen.add(o.skeleton);
          o.skeleton.dispose();
        }
      });
      for (const m of Object.values(this.gltfMats)) { if (m && m.dispose) m.dispose(); }
      this.gltfMats = {}; this.clips = {}; this.activeClip = null;
      this.model.clear();
      return;
    }
    this.model.traverse((o) => {
      if (o === this.blobShadow || (o.userData && o.userData.noDispose)) return;
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }

  get pos() { return { x: this.x, y: this.floorY || 0, z: this.z }; }
  hpFrac() { return Math.max(0, this.hp / this.maxHp); }
  isSealExposed() { return sealIsExposed(this.stage, this.active, this.state, this.hp, this.maxHp); }

  phaseFor(hpFrac) {
    if (this.stage === 4) return hpFrac > 0.66 ? 1 : hpFrac > 0.33 ? 2 : hpFrac > 0.25 ? 3 : 4;
    if (this.stage === 3) return hpFrac > 0.66 ? 1 : hpFrac > 0.33 ? 2 : 3;
    return 1;
  }

  spawn(player, ctx) {
    const cfg = this.cfg;
    this.active = true; this.done = false;
    this.hp = this.maxHp; this.phase = 1; this._lastPhase = 1;
    this.revealed = false; this.state = 'roam'; this.kind = null;
    this.timer = 0; this.y = 0;
    this.dashCd = 2.5; this.slamCd = 3; this.leapCd = 3.5; this.summonCd = 8; this.swipeCd = 1.0;
    this.path = []; this.pathTimer = 0; this.stepTimer = 0; this.growlTimer = 2.5 + Math.random() * 2;
    this.hitFlash = 0; this.moving = false;

    // точка появления — только в области, достижимой от игрока с учётом активных барьеров
    const target = pickBossSpawn(ctx.zone, ctx.nav, player, ctx.rng.spawns);
    this.x = target.x; this.z = target.z;
    // приблизительный след рядом с игроком (не точные координаты): зверь идёт в тот район
    this.lastKnown = pickScentPoint(ctx.zone, ctx.nav, player, ctx.rng.spawns);
    this.seesPlayer = false; this.lostTimer = 0;
    this.investigate = null; this.investigateTimer = 0;
    this.searching = false; this.searchPos = null; this.searchTimer = 0; this.searchLeft = 0;
    this.patrolPos = null; this.patrolTimer = 0;
    this.avoidCells = altarAvoidCells(ctx.zone);
    this.stuckTime = 0; this._stuckRef = { x: this.x, z: this.z };
    this.yaw = Math.atan2(player.x - this.x, player.z - this.z);
    this.model.visible = true;
    this.floorY = ctx.nav && typeof ctx.nav.heightAt === 'function' ? ctx.nav.heightAt(this.x, this.z) : 0;
    this.model.position.set(this.x, this.floorY, this.z);
    this.model.rotation.y = this.yaw;
    this.prevX = this.x; this.prevZ = this.z; this.prevY = 0; this.prevFloorY = this.floorY; this.prevYaw = this.yaw;
    if (this.stage === 4) {
      ctx.audio.bossAwaken(this.pos);
      ctx.screamer('final');
    }
  }

  startRetreat(ctx) {
    const cfg = this.cfg;
    this.active = false;
    this.state = 'retreat';
    this.revealWas = this.revealed;
    this.revealed = false;
    this.model.visible = false;
    this.prevX = this.x; this.prevZ = this.z; this.prevY = this.y; this.prevFloorY = this.floorY || 0; this.prevYaw = this.yaw;
    this.seesPlayer = false;
    this.investigate = null; this.investigateTimer = 0;
    this.searching = false; this.searchPos = null; this.searchTimer = 0; this.searchLeft = 0;
    this.patrolPos = null; this.patrolTimer = 0;
    this.stuckTime = 0;
    this.retreatTimer = this.stage === 4 ? 0 : cfg.retreatTime;
    ctx.audio.bossRetreat(this.pos);
    ctx.onBossRetreat(this);
  }

  takeDamage(amount, weaponId, ctx) {
    if (!this.active || this.state === 'dying' || this.state === 'retreat') return { dealt: 0, killed: false };
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.1;
    // удар выдаёт место игрока, даже если зверь его не видел
    if (ctx.player) {
      this.lastKnown = { x: ctx.player.x, z: ctx.player.z };
      this.lostTimer = 0;
      this.investigate = null; this.investigateTimer = 0;
      this.searching = false; this.searchPos = null; this.searchTimer = 0; this.searchLeft = 0;
      this.patrolPos = null; this.patrolTimer = 0;
      this.pathTimer = 0;
    }
    ctx.audio.bossHurt(this.pos);
    ctx.fx.burst(new THREE.Vector3(this.x, 2.0, this.z), 0xff4422, 8, 4.2, 0.5);
    if (!this.revealed) ctx.revealBoss(this);
    // смена фазы
    const ph = this.phaseFor(this.hpFrac());
    if (ph !== this._lastPhase) {
      this._lastPhase = ph;
      this.phase = ph;
      ctx.onBossPhase(this, ph);
      if (this.stage >= 3) {
        this.state = 'recover'; this.timer = 0.5; this.kind = null; this.lastStrike = null;
        ctx.audio.bossRoar(this.pos);
        ctx.fx.shockwave(this.pos, 0xff5a2e, 4.2, 0.5);
      }
    }
    if (this.hp <= 0) {
      if (this.stage === 1 || this.stage === 2 || this.stage === 3) {
        if (markRepelled(ctx.run, this.stage)) {
          ctx.onBossRepelled(this.stage, this.cfg.retreatReward || 0);
        }
        this.startRetreat(ctx);
      } else {
        // финальный зверь — гибель (концовка «Уничтожение»)
        this.state = 'dying'; this.timer = 2.0; this.model.visible = true;
        ctx.audio.bossDie(this.pos);
        ctx.fx.shockwave(this.pos, 0xff5a2e, 5.5, 0.9);
      }
      return { dealt: amount, killed: this.stage === 4 };
    }
    return { dealt: amount, killed: false };
  }

  update(dt, ctx) {
    if (this.done) return;
    if (this.active && ctx.nav && typeof ctx.nav.heightAt === 'function') this.floorY = ctx.nav.heightAt(this.x, this.z);
    const cfg = this.cfg;
    const player = ctx.player;

    // После победы в руинах Зверь ждёт у трона.
    if (!this.active && this.stage === 3 && hasRepelled(ctx.run, 3)) return;
    if (!this.active) {
      if (this.state === 'dying') return;
      if (this.state === 'retreat') {
        this.retreatTimer -= dt;
        if (this.retreatTimer <= 0) this.spawn(player, ctx);
        return;
      }
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && ctx.state === 'playing') this.spawn(player, ctx);
      return;
    }
    if (this.state === 'dying') {
      this.timer -= dt;
      this.yaw += dt * 0.4;
      this.model.rotation.y = this.yaw;
      if (this.hitFlash > 0) this.hitFlash -= dt;
      this._updateVisual(dt, ctx, false);
      if (this.timer <= 0) { this.active = false; this.done = true; this.model.visible = false; ctx.onBossDyingDone(); }
      return;
    }

    // ---- базовые вычисления ----
    const dist = Math.hypot(player.x - this.x, player.z - this.z);
    const los = ctx.nav.lineOfSight(this.x, this.z, player.x, player.z);
    const fwd = { x: Math.sin(this.yaw), z: Math.cos(this.yaw) };
    const toP = dist > 0.01 ? { x: (player.x - this.x) / dist, z: (player.z - this.z) / dist } : { x: 0, z: 1 };
    const facingDot = fwd.x * toP.x + fwd.z * toP.z;

    // восприятие: вплотную или впереди по линии видимости; иначе — только след, шум и обыск
    const sees = bossSeesPlayer(dist, los, facingDot);
    this.seesPlayer = sees;
    if (sees) {
      if (!this.revealed) ctx.revealBoss(this);
      this.lastKnown = { x: player.x, z: player.z };
      this.lostTimer = 0;
      this.investigate = null; this.investigateTimer = 0;
      this.searching = false; this.searchPos = null; this.searchLeft = 0;
      this.patrolPos = null; this.patrolTimer = 0;
    } else {
      this.lostTimer += dt;
    }

    for (const k of ['dashCd', 'slamCd', 'leapCd', 'summonCd', 'swipeCd']) {
      if (this[k] > 0) this[k] -= dt;
    }
    if (this.hitFlash > 0) this.hitFlash -= dt;

    const rage = this.stage === 4 && this.phase >= 4;
    const rageMul = rage ? cfg.rageSpeedMul : 1;
    const cdMul = rage ? cfg.rageCooldownMul : 1;
    this.moving = false;

    // ---- состояния ----
    if (this.state === 'windup') {
      this.timer -= dt;
      // доворачиваемся к игроку на замахе (кроме слама/прыжка — там цель зафиксирована)
      if (this.kind === 'swipe' || this.kind === 'dash') {
        const targetYaw = Math.atan2(player.x - this.x, player.z - this.z);
        const d = angDiff(targetYaw, this.yaw);
        if (this.kind === 'swipe') this.yaw += d * Math.min(1, dt * 4);
      }
      if (this.timer <= 0) this._executeWindup(ctx, player, dist);
      this._updateVisual(dt, ctx, true);
      this._syncModel();
      return;
    }

    if (this.state === 'dash') {
      this.timer -= dt;
      const sp = cfg.dashSpeed * (rage ? 1.08 : 1);
      const step = sp * dt;
      const nx = this.x + this.dashDir.x * step, nz = this.z + this.dashDir.z * step;
      const r = cfg.radius;
      const bx = this.x, bz = this.z;
      if (!ctx.nav.isWallAt(nx, this.z, r) && !ctx.isNearAltar(nx, this.z, BOSS_ALTAR_MARGIN + 0.2)) this.x = nx;
      if (!ctx.nav.isWallAt(this.x, nz, r) && !ctx.isNearAltar(this.x, nz, BOSS_ALTAR_MARGIN + 0.2)) this.z = nz;
      if (Math.hypot(this.x - bx, this.z - bz) > 1e-4) this.moving = true;
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) { this.stepTimer = 0.16; ctx.audio.bossStep(this.pos); }
      if (!this.hitDone && Math.hypot(player.x - this.x, player.z - this.z) < 1.9) {
        this.hitDone = true;
        ctx.damagePlayer(cfg.dashDamage, this.pos, 'boss');
      }
      if (this.timer <= 0) { this.state = 'recover'; this.timer = 0.8; this.kind = null; }
      this._updateVisual(dt, ctx, false);
      this._syncModel();
      return;
    }

    if (this.state === 'leap') {
      this.timer -= dt;
      const k = 1 - Math.max(0, this.timer) / cfg.leapTime;
      this.x = this.leapFrom.x + (this.leapTo.x - this.leapFrom.x) * Math.min(1, k);
      this.z = this.leapFrom.z + (this.leapTo.z - this.leapFrom.z) * Math.min(1, k);
      this.y = Math.sin(Math.min(1, k) * Math.PI) * 0.42;
      this.moving = true;
      if (this.timer <= 0) {
        this.y = 0;
        ctx.audio.bossSlam(this.pos);
        ctx.addCameraShake(0.28, 0.25);
        ctx.fx.shockwave(this.pos, 0xff7a3a, cfg.leapRadius, 0.35);
        if (Math.hypot(player.x - this.x, player.z - this.z) < cfg.leapRadius && ctx.nav.lineOfSight(this.x, this.z, player.x, player.z)) {
          ctx.damagePlayer(cfg.leapDamage, this.pos, 'boss');
        }
        this.state = 'recover'; this.timer = 0.85; this.kind = null;
      }
      this._updateVisual(dt, ctx, false);
      this._syncModel();
      return;
    }

    if (this.state === 'recover') {
      this.timer -= dt;
      if (this.timer <= 0) { this.state = 'roam'; this.kind = null; }
      this._updateVisual(dt, ctx, false);
      this._syncModel();
      return;
    }

    // ---- roam: охота, слух и выбор атаки ----
    const safe = player.inSafeZone;
    // рык
    this.growlTimer -= dt;
    if (this.growlTimer <= 0 && dist < 22) {
      this.growlTimer = 4.5 + Math.random() * 3.5;
      ctx.audio.bossGrowl(this.pos, this.stage >= 3 ? 0.85 : 1);
    }

    const canAttack = !safe && sees;
    if (canAttack) {
      // выбор действия по стадии/фазе
      if (dist < cfg.swipeRange && this.swipeCd <= 0) {
        this._beginWindup('swipe', cfg.swipeWindup, ctx, player); return;
      }
      if (this.stage >= 2 && this.dashCd <= 0 && dist > 3.2 && dist < 13) {
        if (!(this.stage >= 3 && this.phase === 2 && this.slamCd <= 0 && dist < 5.5)) {
          this._beginWindup('dash', cfg.dashWindup, ctx, player); return;
        }
      }
      if (this.stage >= 3 && this.phase >= 2 && this.slamCd <= 0 && dist < 5.6) {
        this._beginWindup('slam', cfg.slamWindup, ctx, player); return;
      }
      if (this.stage >= 3 && this.phase >= 3 && this.leapCd <= 0 && dist >= 4.5 && dist < 11.5) {
        this._beginWindup('leap', cfg.leapWindup, ctx, player); return;
      }
      if (this.stage >= 3 && this.phase >= 3 && this.summonCd <= 0) {
        this.summonCd = (this.stage === 4 ? 11 : 13) * cdMul;
        ctx.bossSummon(this);
      }
    }

    // ---- цель движения: видимый игрок → шум → обыск → след → патруль ----
    if (this.investigateTimer > 0) {
      this.investigateTimer -= dt;
      if (this.investigateTimer <= 0) this.investigate = null;
    }
    let hunt = null;
    let pace = 0.85;
    if (sees) {
      hunt = { x: player.x, z: player.z };
      pace = 1;
    } else if (this.investigate) {
      if (Math.hypot(this.investigate.x - this.x, this.investigate.z - this.z) < 1.2) {
        // дошёл до источника шума: обследовал место и начинает обыск вокруг него
        this.lastKnown = { x: this.investigate.x, z: this.investigate.z };
        this.investigate = null; this.investigateTimer = 0;
        this._beginSearch();
      } else {
        hunt = { x: this.investigate.x, z: this.investigate.z };
        pace = 0.9;
      }
    } else if (this.searching) {
      // обыск — самостоятельное состояние: идёт от точки к точке, не возвращаясь к старому следу
      this.searchLeft -= dt;
      if (this.searchLeft <= 0) {
        // не нашёл — теряет интерес и переходит к медленному патрулю
        this.searching = false; this.searchPos = null;
        this.lastKnown = null;
        this.patrolPos = null; this.patrolTimer = 0;
      } else {
        pace = 0.75;
        this.searchTimer -= dt;
        const reached = !this.searchPos || Math.hypot(this.searchPos.x - this.x, this.searchPos.z - this.z) < 1.0;
        if (reached || this.searchTimer <= 0) {
          this.searchPos = this._pickSearchPoint(ctx);
          this.searchTimer = BOSS_SENSES.searchInterval;
        }
        hunt = this.searchPos;
      }
    } else if (this.lastKnown) {
      if (Math.hypot(this.lastKnown.x - this.x, this.lastKnown.z - this.z) < 1.2) {
        this._beginSearch();
      } else {
        hunt = { x: this.lastKnown.x, z: this.lastKnown.z };
        pace = 0.85;
      }
    }
    if (!sees && !hunt && !this.investigate && !this.searching) {
      // патруль: медленно бродит рядом, пока не увидит или не услышит игрока
      pace = 0.55;
      this.patrolTimer -= dt;
      const reachedP = !this.patrolPos || Math.hypot(this.patrolPos.x - this.x, this.patrolPos.z - this.z) < 1.0;
      if (reachedP || this.patrolTimer <= 0) {
        this.patrolPos = this._pickSearchPoint(ctx, this.x, this.z);
        this.patrolTimer = BOSS_SENSES.patrolInterval;
      }
      hunt = this.patrolPos;
    }

    if (!safe) {
      if (hunt) {
        this.pathTimer -= dt;
        if (this.pathTimer <= 0) {
          this.pathTimer = 0.45;
          // маршрут обходит запретные зоны алтарей (там химера двигаться не может)
          const avoid = this.avoidCells && this.avoidCells.size ? this.avoidCells : null;
          this.path = ctx.nav.findPath(this.x, this.z, hunt.x, hunt.z, avoid);
        }
        let tx = hunt.x, tz = hunt.z;
        while (this.path.length) {
          const wp = this.path[0];
          if (Math.hypot(wp.x - this.x, wp.z - this.z) < 0.7) { this.path.shift(); continue; }
          tx = wp.x; tz = wp.z; break;
        }
        const dx = tx - this.x, dz = tz - this.z;
        const l = Math.hypot(dx, dz);
        const stop = sees ? cfg.swipeRange - 0.7 : 0.4;
        const toHunt = Math.hypot(hunt.x - this.x, hunt.z - this.z);
        if (l > 0.05 && (!sees ? toHunt > 0.6 : dist > stop)) {
          const bx = this.x, bz = this.z;
          const sp = cfg.speed * rageMul * (sees ? 1 : pace);
          const step = Math.min(l, sp * dt);
          const nx = this.x + (dx / l) * step, nz = this.z + (dz / l) * step;
          const r = cfg.radius;
          if (!ctx.nav.isWallAt(nx, this.z, r) && !ctx.isNearAltar(nx, this.z, BOSS_ALTAR_MARGIN)) this.x = nx;
          if (!ctx.nav.isWallAt(this.x, nz, r) && !ctx.isNearAltar(this.x, nz, BOSS_ALTAR_MARGIN)) this.z = nz;
          // moving — только если реально сдвинулись (заблокированный шаг не считается движением)
          if (Math.hypot(this.x - bx, this.z - bz) > 1e-4) this.moving = true;
          const targetYaw = Math.atan2(dx, dz);
          this.yaw += angDiff(targetYaw, this.yaw) * Math.min(1, dt * 4.5);
        }
      }
      if (this.moving) {
        this.stepTimer -= dt;
        if (this.stepTimer <= 0) { this.stepTimer = 0.5; ctx.audio.bossStep(this.pos); }
      }
    } else {
      // у алтаря зверь ждёт снаружи
      const targetYaw = Math.atan2(player.x - this.x, player.z - this.z);
      this.yaw += angDiff(targetYaw, this.yaw) * Math.min(1, dt * 3);
    }

    // детектор застревания: цель есть, попытки идти есть, а смещения нет — меняем цель
    const trying = !safe && !sees && !!hunt;
    if (trying) {
      if (Math.hypot(this.x - this._stuckRef.x, this.z - this._stuckRef.z) > 0.6) {
        this._stuckRef = { x: this.x, z: this.z };
        this.stuckTime = 0;
      } else {
        this.stuckTime += dt;
        if (this.stuckTime >= 1.6) {
          this.stuckTime = 0;
          this._stuckRef = { x: this.x, z: this.z };
          this.path = []; this.pathTimer = 0;
          if (this.searching) {
            this.searchPos = null; this.searchTimer = 0;
          } else if (this.investigate) {
            this.investigate = null; this.investigateTimer = 0;
            this._beginSearch();
          } else if (this.lastKnown) {
            this.lastKnown = { x: this.x, z: this.z };
          } else {
            this.patrolPos = null; this.patrolTimer = 0;
          }
        }
      }
    } else {
      this.stuckTime = 0;
      this._stuckRef = { x: this.x, z: this.z };
    }

    this._updateVisual(dt, ctx, false);
    this._syncModel();
  }

  _beginSearch() {
    this.searching = true;
    this.searchLeft = BOSS_SENSES.searchDuration;
    this.searchPos = null;
    this.searchTimer = 0;
    this.patrolPos = null;
    this.patrolTimer = 0;
  }

  // Точка обыска/патруля: случайная достижимая клетка пола в радиусе обыска от якоря
  // (якорь — последний след, либо переданная точка; для патруля — текущая позиция).
  _pickSearchPoint(ctx, ax, az) {
    const anchor = (ax != null && az != null) ? { x: ax, z: az } : (this.lastKnown || { x: this.x, z: this.z });
    const rng = ctx.rng && ctx.rng.ai;
    const nav = ctx.nav;
    const w = nav && nav.w;
    const reach = nav && typeof nav.reachableMask === 'function' ? nav.reachableMask(this.x, this.z) : null;
    const canReach = (c) => !reach || !!(w && reach[c.y * w + c.x]);
    const cells = ctx.zone && ctx.zone.floorCells;
    if (rng && cells && cells.length) {
      const acx = Math.floor(anchor.x / CELL), acz = Math.floor(anchor.z / CELL);
      const R = BOSS_SENSES.searchRadiusCells;
      const MAXD = BOSS_SENSES.searchMaxDist;
      const cands = [];
      for (let i = 0; i < 64 && cands.length < 8; i++) {
        const c = cells[Math.floor(rng.float() * cells.length)];
        if (Math.abs(c.x - acx) > R || Math.abs(c.y - acz) > R) continue;
        if (!canReach(c)) continue;
        if (nav.isBlockedCell && nav.isBlockedCell(c.x, c.y)) continue;
        const p = { x: c.x * CELL + CELL / 2, z: c.y * CELL + CELL / 2 };
        if (altarBlocked(ctx.zone, p.x, p.z)) continue;
        const db = Math.hypot(p.x - this.x, p.z - this.z);
        if (db < 2.5 || db > MAXD) continue;
        cands.push(p);
      }
      if (cands.length) return cands[Math.floor(rng.float() * cands.length)];
      // детерминированный запасной вариант: ближайшая подходящая достижимая клетка рядом с якорем
      let best = null, bd = 1e9;
      for (const c of cells) {
        if (Math.abs(c.x - acx) > R || Math.abs(c.y - acz) > R) continue;
        if (!canReach(c)) continue;
        if (nav.isBlockedCell && nav.isBlockedCell(c.x, c.y)) continue;
        const p = { x: c.x * CELL + CELL / 2, z: c.y * CELL + CELL / 2 };
        if (altarBlocked(ctx.zone, p.x, p.z)) continue;
        const db = Math.hypot(p.x - this.x, p.z - this.z);
        if (db < 2.5 || db > MAXD) continue;
        const da = Math.hypot(p.x - anchor.x, p.z - anchor.z);
        if (da < bd) { bd = da; best = p; }
      }
      if (best) return best;
      // и совсем запасной: любая достижимая клетка в радиусе обыска не вплотную
      let far = null, fd = 1e9;
      for (const c of cells) {
        if (Math.abs(c.x - acx) > R || Math.abs(c.y - acz) > R) continue;
        if (!canReach(c)) continue;
        if (nav.isBlockedCell && nav.isBlockedCell(c.x, c.y)) continue;
        const p = { x: c.x * CELL + CELL / 2, z: c.y * CELL + CELL / 2 };
        if (altarBlocked(ctx.zone, p.x, p.z)) continue;
        const db = Math.hypot(p.x - this.x, p.z - this.z);
        if (db < 2.5) continue;
        const da = Math.hypot(p.x - anchor.x, p.z - anchor.z);
        if (da < fd) { fd = da; far = p; }
      }
      if (far) return far;
    }
    // без карты/клеток — остаёмся на месте (лучше, чем уходить в стену)
    return { x: this.x, z: this.z };
  }

  _beginWindup(kind, time, ctx, player) {
    const cfg = this.cfg;
    this.state = 'windup'; this.kind = kind; this.timer = time; this.windupTime = time;
    this.lastStrike = null;
    this.hitDone = false;
    this._forceClipRestart = true;
    // цель для прыжка/рывка
    if (kind === 'leap') {
      let tx = player.x, tz = player.z;
      const lim = cfg.leapSpeed * cfg.leapTime * 0.85;
      const d = Math.hypot(tx - this.x, tz - this.z);
      if (d > lim) { tx = this.x + (tx - this.x) / d * lim; tz = this.z + (tz - this.z) / d * lim; }
      if (ctx.nav.isWallAt(tx, tz, 0.6) || ctx.isNearAltar(tx, tz, BOSS_ALTAR_MARGIN + 0.5)) { tx = this.x; tz = this.z; }
      this.leapFrom = { x: this.x, z: this.z };
      this.leapTo = { x: tx, z: tz };
    }
    const snd = kind === 'dash' || kind === 'leap' ? 'roar' : kind === 'slam' ? 'growl' : 'growl';
    if (snd === 'roar') ctx.audio.bossRoar(this.pos); else ctx.audio.bossGrowl(this.pos, 1.15);
    if (ctx.audio.bossTelegraph) ctx.audio.bossTelegraph(kind, this.pos);
    if (ctx.settings.hints) {
      if (kind === 'slam') ctx.fx.hintCircle(this.pos, cfg.slamRadius, time, 0xff3a22);
      if (kind === 'leap') ctx.fx.hintCircle(this.leapTo, cfg.leapRadius, cfg.leapWindup + 0.5, 0xff7a3a);
      if (kind === 'dash') {
        const dx = player.x - this.x, dz = player.z - this.z;
        const l = Math.hypot(dx, dz) || 1;
        const len = cfg.dashSpeed * cfg.dashTime;
        ctx.fx.hintLine(this.pos, { x: this.x + dx / l * (l + len), z: this.z + dz / l * (l + len) }, 1.8, time + 0.5, 0xff3a22);
      }
    }
  }

  _executeWindup(ctx, player, dist) {
    const cfg = this.cfg;
    const kind = this.kind;
    this.lastStrike = kind === 'swipe' || kind === 'slam' ? kind : null;
    const rage = this.stage === 4 && this.phase >= 4;
    const cdMul = rage ? cfg.rageCooldownMul : 1;
    if (kind === 'swipe') {
      this.swipeCd = cfg.swipeCooldown * cdMul;
      const los = ctx.nav.lineOfSight(this.x, this.z, player.x, player.z);
      const dx = player.x - this.x, dz = player.z - this.z;
      const d = Math.hypot(dx, dz);
      // Фронтальная дуга лапы: за спиной/сбоку на 168°/90° взмах не достаёт. Slam остаётся круговым.
      const facing = d > 0.05 ? (dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw)) / d : 1;
      const inArc = facing >= Math.cos((BOSS_SWIPE_ARC_DEG * Math.PI / 180) / 2);
      if (d < cfg.swipeRange + 0.9 && los && inArc) {
        ctx.damagePlayer(cfg.swipeDamage, this.pos, 'boss');
      }
      ctx.audio.bossGrowl(this.pos, 1.3);
      this.state = 'recover'; this.timer = 0.45; this.kind = null;
    } else if (kind === 'dash') {
      this.dashCd = cfg.dashCooldown * cdMul;
      const dx = player.x - this.x, dz = player.z - this.z;
      const l = Math.hypot(dx, dz) || 1;
      this.dashDir = { x: dx / l, z: dz / l };
      this.yaw = Math.atan2(this.dashDir.x, this.dashDir.z);
      this.state = 'dash'; this.timer = cfg.dashTime; this.hitDone = false; this.stepTimer = 0.1;
      ctx.audio.bossDash(this.pos);
    } else if (kind === 'slam') {
      this.slamCd = (this.stage === 4 ? 4.6 : 5.2) * cdMul;
      ctx.audio.bossSlam(this.pos);
      ctx.addCameraShake(0.4, 0.35);
      ctx.fx.shockwave(this.pos, 0xff5a2e, cfg.slamRadius, 0.5);
      ctx.fx.burst(new THREE.Vector3(this.x, 0.3, this.z), 0xd8b070, 14, 5, 0.6);
      if (Math.hypot(player.x - this.x, player.z - this.z) < cfg.slamRadius && ctx.nav.lineOfSight(this.x, this.z, player.x, player.z)) {
        ctx.damagePlayer(cfg.slamDamage, this.pos, 'boss');
        ctx.addCameraShake(0.5, 0.4);
      }
      this.state = 'recover'; this.timer = 0.95; this.kind = null;
    } else if (kind === 'leap') {
      this.leapCd = (this.stage === 4 ? 5.5 : 6.5) * cdMul;
      this.state = 'leap'; this.timer = cfg.leapTime;
      ctx.audio.bossDash(this.pos);
    }
  }

  _syncModel() {
    this.model.position.set(this.x, (this.floorY || 0) + this.y, this.z);
    this.model.rotation.y = this.yaw;
  }

  _clipDuration(name) {
    const act = this.clips[name];
    const clip = act && act.getClip ? act.getClip() : null;
    return clip ? clip.duration : 0;
  }

  // Контактный кадр клипа Blender (24 fps): Swipe — кадр 9 из 17 (доля 0.5),
  // Slam — кадр 11 из 21 (доля 0.5). Масштаб подгоняет контакт ровно к концу замаха,
  // поэтому урон наносится в момент визуального удара, а не до него.
  _strikeScale(name, kind) {
    const frac = kind === 'slam' ? 10 / 20 : 8 / 16;
    const d = this._clipDuration(name);
    return d > 0 && this.windupTime > 0 ? (d * frac) / this.windupTime : 1;
  }

  _playClip(name, ts = 1, restart = false) {
    if (!this.mixer) return;
    const act = this.clips[name];
    if (!act) return;
    if (this.activeClip === name) {
      if (!restart) {
        if (act.timeScale !== ts) act.timeScale = ts;
        return;
      }
      act.reset();
      act.timeScale = ts;
      act.setEffectiveWeight(1);
      act.fadeIn(0.08);
      act.play();
      return;
    }
    const prev = this.activeClip ? this.clips[this.activeClip] : null;
    if (prev) prev.fadeOut(0.14);
    act.reset();
    act.timeScale = ts;
    act.setEffectiveWeight(1);
    act.fadeIn(0.12);
    act.play();
    this.activeClip = name;
  }

  _updateVisual(dt, ctx, telegraph) {
    if (this.usingGltf) {
      this.animT += dt * (this.moving ? (this.state === 'dash' ? 14 : 6.5) : 2.2);
      let clip = 'Idle', ts = 1;
      const st = this.state;
      if (st === 'dying') { clip = 'Dying'; ts = this._clipDuration('Dying') / 2.0 || 1; }
      else if (st === 'windup') {
        if (this.kind === 'swipe') { clip = 'Swipe'; ts = this._strikeScale('Swipe', 'swipe'); }
        else if (this.kind === 'slam') { clip = 'Slam'; ts = this._strikeScale('Slam', 'slam'); }
        else { clip = 'Roar'; ts = this._clipDuration('Roar') / Math.max(0.05, this.windupTime) || 1; }
      } else if (st === 'dash') { clip = 'Dash'; ts = this._clipDuration('Dash') / Math.max(0.05, this.cfg.dashTime) || 1; }
      else if (st === 'leap') { clip = 'Leap'; ts = this._clipDuration('Leap') / Math.max(0.05, this.cfg.leapTime) || 1; }
      else if (st === 'recover') {
        if (this.lastStrike === 'slam') { clip = 'Slam'; ts = this._strikeScale('Slam', 'slam'); }
        else if (this.lastStrike === 'swipe') { clip = 'Swipe'; ts = this._strikeScale('Swipe', 'swipe'); }
      } else if (st === 'roam' && this.moving) {
        clip = this.seesPlayer ? 'Run' : 'Walk';
        ts = this.seesPlayer ? 1.15 : 0.95;
      }
      const force = this._forceClipRestart;
      this._forceClipRestart = false;
      this._playClip(clip, ts, force);
      this.mixer.update(dt);
      // свечение фаз: глаза и раскалённые трещины (без смены геометрии); уровни ниже, без белого пересвета
      const rage = this.stage === 4 && this.phase >= 4;
      const pulse = 0.86 + 0.14 * Math.sin(this.animT * (rage ? 9 : 3.4));
      const eyeM = this.gltfMats['ChimeraEye'];
      const emberM = this.gltfMats['ChimeraEmber'];
      if (eyeM) {
        eyeM.emissiveIntensity = (rage ? 3.4 : 1.25 + this.phase * 0.28) * pulse * (this.hitFlash > 0 ? 1.3 : 1);
        eyeM.color.setHex(rage ? 0xff2a08 : 0xff5a1a);
      }
      if (emberM) emberM.emissiveIntensity = (rage ? 1.45 : 0.45 + this.phase * 0.16) * pulse;
      // Угрожающее дыхание/напряжение силуэта: чуть крупнее в ярости и на замахе
      const windup = st === 'windup' ? 0.035 : 0;
      const breathe = 1 + 0.012 * Math.sin(this.animT * (rage ? 8 : 3.2)) + windup;
      this.model.scale.setScalar(0.9 * breathe);
      return;
    }
    this.animT += dt * (this.moving ? (this.state === 'dash' ? 14 : 6.5) : 2.2);
    const ud = this.model.userData;
    const gait = this.moving ? 0.55 : 0.05;
    ud.legs[0].rotation.x = Math.sin(this.animT) * gait;
    ud.legs[1].rotation.x = Math.sin(this.animT + Math.PI) * gait;
    ud.legs[2].rotation.x = Math.sin(this.animT + 0.6) * gait;
    ud.legs[3].rotation.x = Math.sin(this.animT + Math.PI + 0.6) * gait;
    ud.tail.rotation.y = Math.sin(this.animT * 1.8) * 0.55;
    ud.head.rotation.x = -0.42 + Math.sin(this.animT * 0.7) * 0.05;
    // телеграф/вспышка: свечение глаз и шкуры
    const glow = telegraph || this.hitFlash > 0;
    if (glow) {
      const c = this.hitFlash > 0 ? 0xff5533 : (this.kind === 'dash' || this.kind === 'leap' ? 0xff3300 : 0xbb2200);
      for (const m of ud.hitMats) m.emissive.setHex(c);
      ud.eyeMat.color.setHex(0xffaa44);
    } else {
      for (const m of ud.hitMats) m.emissive.setHex(this.stage === 4 && this.phase >= 4 ? 0x2a0805 : 0x000000);
      ud.eyeMat.color.setHex(this.stage === 4 && this.phase >= 4 ? 0xff5533 : 0xff2211);
    }
    // наклон вперёд при рывке/прыжке/замахе
    let lean = 0;
    if (this.state === 'dash') lean = 0.22;
    else if (this.state === 'windup') lean = this.kind === 'dash' || this.kind === 'leap' ? -0.16 : 0.12;
    else if (this.state === 'leap') lean = 0.18;
    this.model.rotation.x = lean;
  }
}
