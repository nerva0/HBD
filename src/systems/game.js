// Ядро игры: состояния, зоны, взаимодействия, бой, сохранения, финалы.
import * as THREE from '../../vendor/three/three.module.min.js';
import {
  APP_VERSION, ENEMY_CULL_RADIUS, CELL, EYE_H, PLAYER, PLAYER_RADIUS, WEAPON_BY_ID, NOISE, PALETTES,
  ALTAR_UPGRADES, ALTAR_SERVICES, ALTAR_STOCK, ALTAR_MAX_PURCHASES, ALTAR_SAFE_RADIUS,
  SUBTITLES, SEAL_LOCKED_LINES, MEMORY_LOCKED_LINE, ZONE_LIGHTS,
  CHESTS_TOTAL, BOSS_SENSES,
} from '../data/config.js?v=063';
import { NOTES, MEMORY, MAIN_NOTE_IDS, OPTIONAL_NOTE_IDS, SECRET_NOTE_IDS, MEMORY_IDS } from '../data/notes.js?v=063';
import { sealGateState, unlockAchievements } from './rules.js?v=063';
import { ZONE_BY_ID, STATUE_ORDER } from '../data/zones.js?v=063';
import { makeZoneStreams, Rng } from '../core/rng.js?v=063';
import {
  loadSettings, saveSettings, loadArchive, saveArchive, loadRun, saveRun, clearRun, clearAllProgress,
  defaultArchive, clone, deploymentName, freshRun as makeFreshRun, SAVE_VERSION,
} from '../core/save.js?v=063';
import { Progress } from './progress.js?v=063';
import { generateZone } from '../world/map.js?v=063';
import { Nav } from '../world/nav.js?v=063';
import { WorldView } from '../world/build.js?v=063';
import { createWeaponModel } from '../world/models.js?v=063';
import { MOTION, PARRY } from '../data/motion.js?v=063';
import { createViewModel, animateWeapon } from '../world/viewmodel.js?v=063';
import { makeBlobShadow } from '../world/shadows.js?v=063';
import { assets } from '../world/assets.js?v=063';
import { Enemy } from '../entities/enemies.js?v=063';
import { Boss } from '../entities/boss.js?v=063';
import { FX } from './fx.js?v=063';
import { RandomEvents } from './events.js?v=063';
import { SCENES } from '../data/scenes.js?v=063';

import { tide, level } from '../world/quay.js?v=063';
import { gain, invoke } from './spirits.js?v=063';
import { SPIRITS, FAVOR, CITY_BALANCE, has, nextPact, EXTRA_FOES, ABSENT, LAST_WORDS, aftermath } from '../data/city.js?v=063';
import { offer, resolve, rescue, canRescue, sign, answer } from './city.js?v=063';
import { RESCUE, CHAPTERS, WARDEN, ROUTE } from '../data/bells.js?v=063';
import { activate, castEcho, complete, makeWarden, objective, updateBells } from './bells.js?v=063';

const STEP = 1 / 60;
const WEAPON_SLOTS = ['file', 'hammer', 'sword', 'katana', 'gun'];
// Положение GLB-оружия в руках (камера): подобобрано под масштаб моделей Blender.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Game {
  constructor({ engine, input, audio, ui }) {
    this.engine = engine;
    this.input = input;
    this.audio = audio;
    this.ui = ui;
    this.scene = engine.scene;
    this.camera = engine.camera;
    this.world = new WorldView(this.scene, engine.ambient);
    this.fx = new FX(this.scene);
    this.settings = loadSettings();
    this.archive = loadArchive();
    this.state = 'menu';
    this.zone = null; this.zoneDef = null; this.zoneId = -1; this.nav = null;
    this.enemies = []; this.boss = null; this.viewmodel = null;
    this.player = { x: 0, z: 0, yaw: 0, pitch: 0, dodgeTimer: 0, dodgeCooldown: 0, dodgeDir: { x: 0, z: -1 }, attackCooldown: 0, swingTimer: 0, swingDur: 0.4, invulnTimer: 0, staminaDelay: 0, healCooldown: 0, throwCooldown: 0, headBob: 0, stepTimer: 0, shakeTime: 0, shakeIntensity: 0, hitFlash: 0 };
    this.chainProgress = 0;
    this.currentInteract = null;
    this.altarId = null;
    this.regenerating = false;
    this.deaths = 0;
    this.run = null; this.lastCheckpoint = null; this.hasSave = false;
    this.animTime = 0; this.acc = 0; this.hudTimer = 0; this.minimapTimer = 0;
    this.fps = 60; this.fpsFrames = 0; this.fpsAccum = 0;
    this._stepCount = 0;
    this.autoPause = true;
    this.isTouch = false;
    this._subTimeouts = [];
    this._lastT = 0;
    this._ctx = null;
    this.assetsReady = false;
    this.assetsProgress = 0;
    this.booted = false;
    this._forceRender = false;
    this.cinematic = null;
    this._cinematicT = 0; this._cinematicDur = 0;
    this.skipCinematics = false;
    this.events = new RandomEvents(this);
    this.tempMods = { lanternMul: 1, coldTimer: 0 };
    this.baseLanternI = 17;
    this.projectiles = [];
    this._projGeo = null;
    this.playerShadow = makeBlobShadow(1.15, 1.15);
    this.playerShadow.visible = false;
    this.scene.add(this.playerShadow);
    this.progress = new Progress(this);
    this.resetInterpolation();
  }

  boot() {
    this.ui.attach(this);
    this.audio.applySettings(this.settings);
    this.engine.setQuality(this.settings.quality || 'medium');
    this.applyFov();

    // отладочные параметры URL
    const qs = new URLSearchParams(location.search);
    if (qs.has('test')) { this.autoPause = false; this.skipCinematics = true; }
    if (qs.has('debug')) document.body.classList.add('debug');

    this.isTouch = (('ontouchstart' in window) || navigator.maxTouchPoints > 0) && window.matchMedia('(pointer: coarse)').matches;
    window.__HBD__ = this;

    // обработчики ввода
    this.input.onAction = (code) => this.onKey(code);
    this.input.onMouseDown = button => {
      if(this.state!=='playing')return;
      if(button===0)this.playerAttack();
      if(button===2)this.parry();
    };
    // Колесо обрабатывается только в applyFrameInput (одно накопленное событие за кадр), без onWheel-дубля.
    this.input.onLockLost = () => { if (this.state === 'playing') this.pause(true); };
    this.booted = true;
    window.addEventListener('resize', () => { this._forceRender = true; });
    window.addEventListener('pagehide', () => { this.progress.retry(); });
    window.addEventListener('blur', () => { if (this.state === 'playing' && this.autoPause) this.pause(true); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing' && this.autoPause) this.pause(true);
      if (document.hidden) this.progress.retry();
    });

    if (this.isTouch) {
      document.getElementById('mobile-stub').classList.remove('hidden');
      return;
    }
    document.body.dataset.state = 'menu';
    this.refreshStartMenu();
    // Предзагрузка ассетов 0.4.0 (PBR-текстуры и GLB) в фоне; клики меню дожидаются её.
    assets.load((p) => { this.assetsProgress = p; }).then(() => {
      this.prewarmTextures();
      this.assetsReady = true;
      window.dispatchEvent(new CustomEvent('hbd-assets-ready'));
    }).catch(() => { this.assetsReady = true; });
    this._lastT = performance.now();
    const loop = (t) => {
      requestAnimationFrame(loop);
      let dt = (t - this._lastT) / 1000;
      this._lastT = t;
      if (dt > 0.1) dt = 0.1;
      if (dt < 0) dt = 0;
      try {
        this.update(dt);
      } catch (e) {
        console.error('[HBD] update error', e);
        this.ui.showFatalError('Ошибка игры: ' + (e && e.message ? e.message : e));
        throw e;
      }
    };
    requestAnimationFrame(loop);
  }

  isTestBuild() {
    return deploymentName() !== 'main' || location.hostname === 'localhost' || location.protocol === 'file:';
  }

  refreshStartMenu() {
    const saved = this.progress.savedSummary();
    this.hasSave = !!saved;
    this.ui.showStart({ hasSave: this.hasSave, version: APP_VERSION, isTest: this.isTestBuild(), musicOn: this.settings.musicEnabled });
    document.body.dataset.state = 'menu';
  }
  getSaveSummary() { return this.progress.savedSummary(); }
  zoneDefFor(id) { return ZONE_BY_ID[id] || null; }
  _persistArchive() { return this.progress.archive(this.archive); }

  // ===================== НАСТРОЙКИ И МУЗЫКА =====================
  applyFov() {
    this.settings.fov=clamp(Number(this.settings.fov)||76,64,96);
    this.camera.fov=this.settings.fov;
    this.camera.updateProjectionMatrix();
  }

  applySettings(patch) {
    if(patch.cameraShake===false)this.player.shakeTime=this.player.shakeIntensity=0;
    this.settings = { ...this.settings, ...patch };
    if('fov' in patch)this.applyFov();
    if (typeof this.settings.sensitivity !== 'number') this.settings.sensitivity = 1;
    this.settings.sensitivity = clamp(this.settings.sensitivity, 0.3, 2.5);
    saveSettings(this.settings);
    this.audio.applySettings(this.settings);
    if (patch.quality) this.engine.setQuality(patch.quality);
    if ('musicEnabled' in patch) this.ui.updateMusicLabel(this.settings.musicEnabled);
  }

  toggleMusic() {
    this.audio.init();
    const on = !this.settings.musicEnabled;
    this.applySettings({ musicEnabled: on });
    this.ui.updateMusicLabel(on);
    this.ui.toast(on ? 'Музыка включена' : 'Музыка выключена', 1100);
  }

  resetAllProgress() {
    clearAllProgress();
    this.archive = defaultArchive();
    const ok = saveArchive(this.archive);
    this.progress.pendingRun = false; this.progress.pendingArchive = !ok;
    this.run = null; this.lastCheckpoint = null; this.hasSave = false; this.deaths = 0;
    this.state = 'menu'; document.body.dataset.state = 'menu';
    this.input.enabled = false; this.input.exitLock(); this.input.reset();
    this.audio.setHeartbeat(false, 0);
    if (this.world) this.world.root.visible = false;
    if (this.fx) this.fx.root.visible = false;
    this.resetInterpolation();
    this.ui.hideAllOverlays(); this.ui.setHudVisible(false);
    this.refreshStartMenu();
  }

  // ===================== НОВАЯ ИГРА / ПРОДОЛЖЕНИЕ =====================
  freshRun(seed) {
    return makeFreshRun(seed);
  }

  startOrContinue() {
    this.audio.init();
    if (loadRun()) this.continueGame(); else this.startNewGame();
  }

  async ensureAssets() {
    if (this.assetsReady) return;
    try { await assets.load((p) => { this.assetsProgress = p; }); } catch (e) { /* работаем на процедурном фолбэке */ }
    this.prewarmTextures();
    this.assetsReady = true;
  }
  // Загрузка PBR-текстур в GPU заранее (в меню), чтобы не ловить её на первом переходе зоны.
  prewarmTextures() {
    const r = this.engine && this.engine.renderer;
    if (!r || !r.initTexture) return;
    try {
      for (const set of Object.values(assets.textures || {})) {
        for (const t of Object.values(set || {})) {
          if (t && t.isTexture) r.initTexture(t);
        }
      }
    } catch (e) { /* ignore */ }
  }
  async startOrContinueFromMenu() {
    await this.ensureAssets();
    this.startOrContinue();
  }
  async startNewFromMenu() {
    await this.ensureAssets();
    this.audio.init();
    this.startNewGame();
  }

  startNewGame(seedArg) {
    this.audio.init();
    const urlSeed = new URLSearchParams(location.search).get('seed');
    const seed = String(seedArg || urlSeed || Math.floor(Math.random() * 1e9));
    this.run = makeFreshRun(seed);
    this.deaths = 0;
    this.enterZone(0, {});
    this.saveCheckpoint();
    this.beginPlay();
    if (this.booted && !this.run.flags.cutscenes.includes('awake')) {
      this.run.flags.cutscenes.push('awake');
      this.saveCheckpoint();
      this.startCinematic('awake');
    }
  }

  continueGame() {
    const saved = loadRun();
    if (!saved) { this.startNewGame(); return; }
    this.audio.init();
    this.run = clone(saved);
    // сохранённый забег — это и есть последний чекпоинт: после «Продолжить» смерть должна откатывать к нему, а не в меню
    this.lastCheckpoint = clone(saved);
    this.hasSave = true;
    this.deaths = Math.max(0, Number(saved.deaths) || 0);
    this.run.deaths = this.deaths;
    const zoneId = this.run.zone;
    this.enterZone(zoneId, { atPos: this.run.pos, yaw: this.run.yaw });
    this.beginPlay();
  }

  beginPlay() {
    this.state = 'playing';
    document.body.dataset.state = 'playing';
    this.ui.hideAllOverlays();
    this.ui.setHudVisible(true);
    if (this.world) this.world.root.visible = true;
    if (this.fx) this.fx.root.visible = true;
    if (this.playerShadow) this.playerShadow.visible = true;
    this.input.enabled = true;
    this.input.reset();
    this.input.requestLock();
    this.audio.setMode('calm');
    this.acc = 0;
    this.hudTimer = 0; this.minimapTimer = 0;
    this._forceRender = true;
    this.resetInterpolation();
    this.updateHudNow();
    this.updateHeartbeat();
  }

  toMenu() {
    this.state = 'menu';
    document.body.dataset.state = 'menu';
    this.input.enabled = false;
    this.input.exitLock();
    this.input.reset();
    this.audio.setHeartbeat(false, 0);
    if (this.world) this.world.root.visible = false;
    if (this.fx) this.fx.root.visible = false;
    if (this.playerShadow) this.playerShadow.visible = false;
    this.resetInterpolation();
    this.acc = 0;
    this._forceRender = false;
    this.audio.setMode('calm');
    this.ui.setHudVisible(false);
    this.refreshStartMenu();
    this.ui.hideAllOverlays();
    const startEl = document.getElementById('screen-start');
    if (startEl) startEl.classList.remove('hidden');
  }

  pause(fromLock = false) {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    document.body.dataset.state = 'paused';
    this.input.enabled = false;
    this.input.reset();
    this.audio.setHeartbeat(false, 0);
    this.resetInterpolation();
    this.ui.setHudVisible(false);
    if (!fromLock) this.input.exitLock();
    this.ui.showPause();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    document.body.dataset.state = 'playing';
    this.ui.hideAllOverlays();
    this.ui.setHudVisible(true);
    if (this.world) this.world.root.visible = true;
    if (this.fx) this.fx.root.visible = true;
    if (this.playerShadow) this.playerShadow.visible = true;
    this.input.enabled = true;
    this.input.reset();
    this.acc = 0;
    this._forceRender = true;
    this.resetInterpolation();
    this.input.requestLock();
    this.updateHeartbeat();
  }

  backToPauseFromSettings() {
    this.ui.showPause();
  }

  // ===================== ЗОНЫ =====================
  applyLighting() {
    const mul = (this.tempMods && this.tempMods.lanternMul) || 1;
    if (this.engine && this.engine.playerLight) this.engine.playerLight.intensity = this.baseLanternI * mul * (this.run && has(this.run.flags,"quiet") ? CITY_BALANCE.oil : 1);
  }

  applyBarriersNav() {
    const blocked = [];
    for (const b of this.zone.content.barriers) {
      if (!this.run.flags.barriers.includes(b.id)) blocked.push(`${b.cx},${b.cy}`);
    }
    this.nav.setBlocked(blocked);
  }

  enterZone(zoneId, opts = {}) {
    const def = ZONE_BY_ID[zoneId];
    if (!def) return;
    this.zoneId = zoneId; this.zoneDef = def; this.run.zone = zoneId;
    this.streams = makeZoneStreams(this.run.seed, zoneId);
    const extra=EXTRA_FOES[zoneId];
    this.decision=null;
    this.ui.clearZoneMessages?.();
    for(const t of this._subTimeouts)clearTimeout(t);
    this._subTimeouts=[];
    this.zone = generateZone(extra && has(this.run.flags,extra.if)
      ? {...def,enemies:[...def.enemies,{...extra,id:'watch_'+zoneId}]} : def, this.streams);
    this.nav = new Nav(this.zone);
    this.applyBarriersNav();

    // очистка старых сущностей
    this._clearProjectiles();
    for (const e of this.enemies) e.dispose();
    this.enemies = [];
    if (this.boss) { this.boss.dispose(); this.boss = null; }
    this.fx.clear();

    this.world.buildZone(this.zone, def.palette);
    this.nav.solids = this.world.solids;
    if(this.world.sea)this.world.sea.position.y=level(this.run);
    this.marker = null;
    this.world.root.visible = true;
    this.fx.root.visible = true;
    this.world.applyRunVisuals(this.run);
    this.world.bells.sync(this.run.flags);
    this.warden = null; this.echoTime = 0;
    if (this.world.bells.crown) this.world.bells.crown.visible = false;
    this.fx.clear();

    // игрок: точка прибытия (портал/координаты) или обычный спавн зоны
    const spawn = this.zone.content.spawn;
    let pos = opts.atPos || null;
    let yaw = opts.yaw != null ? opts.yaw : null;
    if (!pos && opts.portal) {
      const portal = this.zone.content[opts.portal];
      if (portal) {
        const arrival = this.portalArrival(portal);
        pos = arrival.pos;
        if (yaw == null) yaw = arrival.yaw;
      }
    }
    if (!pos) pos = { x: spawn.x, z: spawn.z };
    // Миграция/изменённая карта: сохранённая точка может оказаться в стене/за барьером/вне карты.
    if (opts.atPos) {
      const bad = !Number.isFinite(pos.x) || !Number.isFinite(pos.z) || this.nav.isWallAt(pos.x, pos.z, PLAYER_RADIUS);
      if (bad) {
        const safe = this.nav.nearestFree(pos.x, pos.z);
        pos = safe ? { x: safe.x, z: safe.z } : { x: spawn.x, z: spawn.z };
        yaw = this.defaultArrivalYaw(zoneId, pos.x, pos.z);
        if (this.ui && this.ui.toast) this.ui.toast('Точка сохранения перенесена на свободный пол.', 2200);
      }
    }
    this.arrivalPortal = opts.portal ? this.zone.content[opts.portal] : null;
    this.arrivalLeft = !this.arrivalPortal;
    const p = this.player;
    p.x = pos.x; p.z = pos.z;
    p.y = this.nav.heightAt(p.x, p.z);
    p.yaw = yaw != null ? yaw : this.defaultArrivalYaw(zoneId, p.x, p.z);
    p.pitch = 0; p.stride = 0; p.sway = 0;
    this.deaths = Math.max(0, Math.floor(Number(this.run.deaths) || 0));
    this.run.deaths = this.deaths;
    if (!Array.isArray(this.run.flags.discovered)) this.run.flags.discovered = [];
    p.guardLeft=p.guardCooldown=p.counterLeft=0;
    p.dodgeTimer = 0; p.dodgeCooldown = 0; p.attackCooldown = 0; p.swingTimer = 0;
    p.invulnTimer = 0; p.staminaDelay = 0; p.healCooldown = 0; p.throwCooldown = 0;
    p.headBob = 0; p.stepTimer = 0; p.shakeTime = 0; p.shakeIntensity = 0; p.hitFlash = 0;
    this.chainProgress = 0; this.currentInteract = null;

    // оружие во viewmodel
    this.equipWeapon(this.run.weapon || null, true);

    // враги
    for (const sp of this.zone.content.enemies) {
      if (this.run.deadEnemies.includes(sp.id)) continue;
      if(sp.id===WARDEN.id && has(this.run.flags,RESCUE.flag))continue;
      const absent=ABSENT[zoneId];
      if(absent && has(this.run.flags,absent[0]) && [sp.id,sp.type].includes(absent[1]))continue;
      const e = new Enemy(sp, sp.type);
      if (sp.id === WARDEN.id) this.warden = makeWarden(e);
      this.scene.add(e.model);
      this.enemies.push(e);
    }
    // босс
    if (def.bossStage > 0) {
      this.boss = new Boss(def.bossStage);
      this.boss.mount(this.scene);
    }
    const pal = PALETTES[def.palette];
    const zl = ZONE_LIGHTS[def.palette] || ZONE_LIGHTS.crypts;
    this.engine.playerLight.color.setHex(pal.lantern);
    this.baseLanternI = zl.lanternI;
    this.engine.playerLight.distance = zl.lanternD;
    this.tempMods = { lanternMul: 1, coldTimer: 0 };
    this.applyLighting();
    // Случайное событие зоны (по сиду; не заменяет сюжетные объекты)
    if (!opts.skipEvent && !CHAPTERS[zoneId]) this._pendingZoneEvent = true;
    this.zoneClass = def.palette === 'catacombs' ? 'cold' : def.palette === 'ruins' ? 'ruins' : '';
    if (this._pendingZoneEvent) {
      this._pendingZoneEvent = false;
      try { this.events.onEnterZone(zoneId); } catch (e) { console.warn('[HBD event]', e); }
    }
    this.audio.setMode('calm');
    if (this.audio.setZone) this.audio.setZone(def.palette);
    this.audio.setListener(p.x, p.z, p.yaw);
    if (!this.booted || this.skipCinematics || (!CHAPTERS[zoneId] && zoneId !== 0) || this.run.flags.cutscenes.includes('bells'+zoneId)) {
      this.ui.zoneCard(def.zoneTitle);
    }
    this.hudTimer = 0; this.minimapTimer = 0;
    this.acc = 0;
    this.resetInterpolation();
  }

  saveCheckpoint() {
    if (!this.run) return false;
    this.run.version = SAVE_VERSION;
    this.run.pos = { x: this.player.x, z: this.player.z };
    this.run.yaw = this.player.yaw;
    this.run.deaths = Math.max(0, Math.floor(Number(this.deaths) || 0));
    delete this.run._migratedFrom;
    this.lastCheckpoint = clone(this.run);
    const ok = this.progress.checkpoint(this.lastCheckpoint);
    this.hasSave = !!loadRun();
    return ok;
  }

  // Ориентир зоны для взгляда на входе: выход дальше, печать/трон в финале, иначе центр зала.
  zoneTargetPoint(zoneId, x, z) {
    const zone = this.zone;
    if (!zone) return { x: x || 0, z: (z || 0) - 5 };
    const c = zone.content;
    if (zoneId === 4) {
      const seal = c.props.find((p) => p.type === 'seal');
      if (seal) return { x: seal.x, z: seal.z };
    }
    const r = zone.roomById.guard || zone.roomById.hall || zone.roomById.lab || zone.roomById.spirits || zone.roomById.throne || zone.rooms[0];
    return r ? { x: (r.x + r.w / 2) * CELL, z: (r.y + r.h / 2) * CELL } : { x: x || 0, z: (z || 0) - 5 };
  }

  defaultArrivalYaw(zoneId, x, z) {
    const t = this.zoneTargetPoint(zoneId, x, z);
    return Math.atan2(-(t.x - x), -(t.z - z));
  }

  // Точка появления у портала: чуть впереди в сторону продолжения/ориентира, не в стене.
  portalArrival(portal) {
    const c = this.zone.content;
    const forwardArrival = portal === c.backExit;
    let target = forwardArrival ? this.zoneTargetPoint(this.zoneId, portal.x, portal.z) : null;
    if (!target) {
      // Возврат наверх из глубин: развернуться вглубь зоны (к центру/следующей комнате), а не в стену.
      const r = this.zone.rooms.find((rm) => portal.cx >= rm.x && portal.cx < rm.x + rm.w && portal.cy >= rm.y && portal.cy < rm.y + rm.h);
      if (r) target = { x: (r.x + r.w / 2) * CELL, z: (r.y + r.h / 2) * CELL };
      if (!target || Math.hypot(target.x - portal.x, target.z - portal.z) < 1.5) target = this.zoneTargetPoint(this.zoneId, portal.x, portal.z);
    }
    const yaw = Math.atan2(-(target.x - portal.x), -(target.z - portal.z));
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    for (const d of [1.9, 1.2, 0.5, 0]) {
      const x = portal.x + fx * d, z = portal.z + fz * d;
      if (d === 0 || !this.nav.isWallAt(x, z, PLAYER_RADIUS)) return { pos: { x, z }, yaw };
    }
    return { pos: { x: portal.x, z: portal.z }, yaw };
  }

  goToZone(nextZone, opts = {}) {
    const from = opts.from || null; // 'forward' — вниз по подземелью, 'back' — возврат наверх
    const def = ZONE_BY_ID[nextZone];
    if (!def) return;
    this.run.zone = nextZone;
    this.run.pos = null;
    // Вниз: выходим из портала зоны-назначения (её backExit). Наверх: возвращаемся к её exit.
    this.enterZone(nextZone, { portal: from === 'forward' ? 'backExit' : from === 'back' ? 'exit' : null });
    this.saveCheckpoint();
    this.audio.zoneTransition();
    const scene = 'bells' + nextZone;
    if (this.booted && CHAPTERS[nextZone] && !this.run.flags.cutscenes.includes(scene)) {
      this.run.flags.cutscenes.push(scene);
      this.saveCheckpoint();
      this.startCinematic(scene);
    }
    this.audio.setMode('calm');
    this.hudTimer = 0; this.minimapTimer = 0;
  }

  // ===================== ОРУЖИЕ =====================
  equipWeapon(id, silent = false) {
    this.player.guardLeft=this.player.counterLeft=0;
    this.player.pendingStrike = null;
    this.player.swingTimer = 0;
    this.run.weapon = id && WEAPON_BY_ID[id] ? id : null;
    if (this.viewmodel) {
      this.camera.remove(this.viewmodel);
      if (this.viewmodel.userData && typeof this.viewmodel.userData.dispose === 'function') this.viewmodel.userData.dispose();
      else disposeObject(this.viewmodel);
      this.viewmodel = null;
    }
    if (this.run.weapon) {
      // GLB-оружие (освещаемые материалы) + анимированные руки/хват; фолбэк — процедурная модель.
      const glb = assets.hasModel('weapons') ? assets.weapon(this.run.weapon) : null;
      const vm = createViewModel(this.run.weapon, glb);
      if (vm) {
        const pose = vm.userData.pose;
        vm.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
        vm.rotation.set(pose.rot[0], pose.rot[1], pose.rot[2]);
        this.camera.add(vm);
        this.viewmodel = vm;
      }
    }
    if (!silent) this.audio.pickup(0);
    this.hudTimer = 0;
  }

  switchWeapon(dir) {
    const owned = WEAPON_SLOTS.filter((id) => this.run.owned.includes(id));
    if (owned.length <= 1) return;
    let idx = owned.indexOf(this.run.weapon);
    idx = (idx + dir + owned.length) % owned.length;
    this.equipWeapon(owned[idx]);
    this.player.attackCooldown = Math.max(this.player.attackCooldown, 0.2);
  }

  selectSlot(slot) {
    const id = WEAPON_SLOTS[slot - 1];
    if (!id || !this.run.owned.includes(id) || this.run.weapon === id) return;
    this.equipWeapon(id);
    this.player.attackCooldown = Math.max(this.player.attackCooldown, 0.2);
  }

  damageMul() { return 1 + (this.run.upgrades.damage ? 0.2 : 0) + (has(this.run.flags,"heat")?CITY_BALANCE.edge:0); }
  medkitCap() { return 2 + (this.run.upgrades.medkit ? 1 : 0); }
  hasAllMain() { return MAIN_NOTE_IDS.every((id) => this.run.flags.notes.includes(id)); }
  knowsRelease() { return this.hasAllMain() && MEMORY_IDS.every((id) => this.run.flags.memory.includes(id)) && SECRET_NOTE_IDS.every((id) => this.run.flags.secret.includes(id)); }
  mainCount() { return MAIN_NOTE_IDS.filter((id) => this.run.flags.notes.includes(id)).length; }

  // ===================== ВВОД =====================
  onKey(code) {
    if (this.state === 'map') {
      if (code === 'Tab' || code === 'Escape') this.closeMap();
      return;
    }
    if (this.state === 'cinematic') {
      if (code === 'Escape' || code === 'Space' || code === 'Enter') this.skipCinematic();
      return;
    }
    if (this.state === 'playing') {
      if (code === 'Escape') { this.pause(false); return; }
      if (code === 'Tab') {
        this.state = 'map'; document.body.dataset.state = 'map';
        this.input.enabled = false; this.input.exitLock(); this.input.reset();
        this.ui.setHudVisible(false); this.ui.showMap(this);
        return;
      }
      if (code === 'KeyJ') { this.openJournal(); return; }
      if (code === 'KeyE') { this.tryInteract(); return; }
      if (code === 'KeyM') { this.toggleMusic(); return; }
      if (code === 'KeyC') { this.parry(); return; }
      if (code === 'KeyR') { if(!answer(this))castEcho(this); return; }
      if (code === 'KeyG') { invoke(this); return; }
      if (code === 'KeyF') { this.useMedkit(); return; }
      if (code === 'KeyQ') { this.throwStone(); return; }
      if (code === 'Space') { this.performDodge(); return; }
      if (code.startsWith('Digit')) { const n = Number(code.slice(5)); if (n >= 1 && n <= 5) this.selectSlot(n); return; }
    } else if (this.state === 'journal') {
      if (code === 'Escape' || code === 'KeyJ') this.closeJournal();
    } else if (this.state === 'altar') {
      if (code === 'Escape') this.closeAltar();
    } else if (this.state === 'narration') {
      if(this.decision){
        if(code==='Digit1'||code==='Digit2')resolve(this,Number(code.at(-1))-1);
        if(code==='Escape')resolve(this,null);
        return;
      }
      if (code === 'Escape' || code === 'Enter' || code === 'Space') this.closeNarration();
    } else if (this.state === 'paused') {
      if (code === 'Escape') {
        const st = document.getElementById('screen-settings');
        if (st && !st.classList.contains('hidden')) this.ui.closeSettings(this);
        else this.resume();
      }
    }
  }

  // ===================== ВЗАИМОДЕЙСТВИЯ =====================
  playerInSafeZone() {
    if (!this.zone) return false;
    return this.isNearAltar(this.player.x, this.player.z, 0);
  }
  isNearAltar(x, z, extra = 0) {
    if (!this.zone) return false;
    for (const a of this.zone.content.altars) {
      if (Math.hypot(a.x - x, a.z - z) < ALTAR_SAFE_RADIUS + extra) return true;
    }
    return false;
  }
  isInTorchLight(x, z) {
    if (!this.zone) return false;
    for (const t of this.zone.content.torches) {
      if (Math.hypot(t.x - x, t.z - z) < 3.6) return true;
    }
    return false;
  }

  findInteract() {
    const p = this.player, run = this.run, zone = this.zone;
    if (!zone) return null;
    const cands = [];
    const add = (type, obj, d, label, limit = 2.4) => { if (d <= limit && label) cands.push({ type, obj, d, label }); };

    for (const pk of zone.content.pickups) {
      if (run.flags.pickups.includes(pk.id)) continue;
      const d = Math.hypot(pk.x - p.x, pk.z - p.z);
      let label = null;
      if (pk.kind === 'weapon') label = `[ E ] Взять оружие: ${WEAPON_BY_ID[pk.ref].name}`;
      else if (pk.kind === 'memory') label = `[ E ] Обрывок памяти: ${MEMORY[pk.ref].title}`;
      else if (pk.kind === 'souls') label = `[ E ] Собрать блуждающие души (+${pk.amount || 25})`;
      else if (pk.kind === 'secret') label = `[ E ] Секретный документ: ${NOTES[pk.ref].title}`;
      else label = `[ E ] Прочесть записку: ${NOTES[pk.ref].title}`;
      add('pickup', pk, d, label, 2.3);
    }
    for (const ch of zone.content.chests) {
      if (run.flags.chests.includes(ch.id)) continue;
      add('chest', ch, Math.hypot(ch.x - p.x, ch.z - p.z), '[ E ] Открыть сундук', 2.3);
    }
    for (const a of zone.content.altars) {
      add('altar', a, Math.hypot(a.x - p.x, a.z - p.z), '[ E ] Алтарь душ', 2.9);
    }
    if (this.zoneId === 3 && zone.content.cache) {
      for (const s of zone.content.statues || []) {
        if (run.flags.statues.includes(s.spirit)) continue;
        add('statue', s, Math.hypot(s.x - p.x, s.z - p.z), `[ E ] Активировать статую: ${s.name} (${s.attr})`, 2.6);
      }
    }
    if (zone.content.cache) {
      const c = zone.content.cache;
      if (!run.flags.cacheOpened) {
        const d = Math.hypot(c.x - p.x, c.z - p.z);
        if (d <= 2.6) {
          if (run.flags.puzzleSolved) add('cache', c, d, '[ E ] Открыть Тайник короля', 2.6);
          else cands.push({ type: 'info', d, label: 'Тайник запечатан. Четыре души должны вспомнить порядок.' });
        }
      }
    }
    if(canRescue(this))return {type:'rescue',label:'[ E ] Отстучать отбой',d:0};
    const oath=nextPact(run.flags);
    for (const pr of zone.content.props) {
      if(oath && oath.zone===this.zoneId && pr.index===oath.index && (this.zoneId!==8 || complete(run,8))){
        add('oath',pr,Math.hypot(pr.x-p.x,pr.z-p.z),'[ E ] Принять клятву · '+oath.name,2.8);
        continue;
      }
      if (pr.type !== 'resonator' || run.flags.bells.includes(this.zoneId + ':' + pr.index)) continue;
      add('resonator', pr, Math.hypot(pr.x-p.x, pr.z-p.z), '[ E ] ' + pr.name, 2.8);
    }
    const canShowExit = (ex) => {
      if (!this.arrivalPortal || ex !== this.arrivalPortal || this.arrivalLeft) return true;
      const dx = ex.x - p.x, dz = ex.z - p.z, d = Math.hypot(dx, dz) || 1;
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      return (dx * fx + dz * fz) / d > 0.2; // подсказка появится, только если развернуться к порталу
    };
    if (zone.content.exit && canShowExit(zone.content.exit)) {
      const ex = zone.content.exit;
      add('exit', ex, Math.hypot(ex.x - p.x, ex.z - p.z), `[ E ] ${ex.label}`, 2.6);
    }
    if (zone.content.backExit && canShowExit(zone.content.backExit)) {
      const ex = zone.content.backExit;
      // нельзя уйти из тронного зала, пока гибнет Пятый зверь (запущена концовка «Уничтожение»)
      const leaving = this.boss && this.boss.stage === 4 && this.boss.state === 'dying';
      if (!leaving) add('exit', ex, Math.hypot(ex.x - p.x, ex.z - p.z), `[ E ] ${ex.label}`, 2.6);
    }
    for (const b of zone.content.barriers) {
      if (run.flags.barriers.includes(b.id)) continue;
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (b.type === 'chain' && d <= 2.7) {
        if (!run.owned.includes('file')) cands.push({ type: 'info', d, label: 'Ржавая цепь. Нужен напильник.' });
        else if (run.weapon !== 'file') cands.push({ type: 'info', d, label: 'Ржавая цепь. Возьми напильник [1] и удерживай [ E ].' });
        else cands.push({ type: 'chainHold', obj: b, d, label: `Удерживай [ E ] — перепилить цепь · ${Math.round(Math.min(1, this.chainProgress / 1.2) * 100)}%` });
      } else if (b.type === 'cracked' && d <= 2.8) {
        cands.push({ type: 'info', d: d + 0.4, label: 'Треснувшая стена. Ломается молотом.' });
      } else if (b.type === 'seal' && d <= 2.9) {
        add('sealGate', b, d, '[ E ] Прикоснуться к печати', 2.9);
      }
    }
    // финальная печать
    if (this.boss && this.boss.stage === 4 && this.boss.active && this.boss.isSealExposed()) {
      const sealProp = zone.content.props.find((pr) => pr.type === 'seal');
      if (sealProp) {
        const d = Math.hypot(sealProp.x - p.x, sealProp.z - p.z);
        if (d <= 3.6) {
          add('finalSeal', sealProp, d, this.knowsRelease() ? '[ E ] Разорвать печать' : '[ E ] Прикоснуться к печати', 3.6);
        }
      }
    }
    if (!cands.length) return null;
    cands.sort((a, b) => a.d - b.d);
    return cands[0];
  }

  updateInteraction(dt) {
    const cur = this.findInteract();
    this.currentInteract = cur;
    // перепиливание цепи
    const hold = cur && cur.type === 'chainHold' ? cur : null;
    if (hold && this.input.isDown('KeyE')) {
      this.chainProgress += dt;
      if (!this._cutSfx || this.animTime - this._cutSfx > 0.16) {
        this._cutSfx = this.animTime;
        this.audio.cut(0);
      }
      if (this.chainProgress >= 1.2) {
        this.removeBarrierById(hold.obj.id, 'Цепь перепилена.');
        this.chainProgress = 0;
        this.currentInteract = null;
        this.ui.setPrompt(null);
        return;
      }
    } else if (this.chainProgress > 0) {
      this.chainProgress = Math.max(0, this.chainProgress - dt * 1.6);
    }
    if (cur) {
      const label = cur.label;
      this.ui.setPrompt(label.includes('[ E ]') ? label.replace('[ E ]', '<b>[ E ]</b>') : label);
    } else {
      this.ui.setPrompt(null);
    }
  }

  removeBarrierById(id, toastText) {
    if (this.run.flags.barriers.includes(id)) return;
    this.run.flags.barriers.push(id);
    this.applyBarriersNav();
    this.world.removeBarrier(id);
    const b = this.zone.content.barriers.find((x) => x.id === id);
    if (b) {
      this.fx.burst(new THREE.Vector3(b.x, 1.4, b.z), 0xd8c8a0, 12, 4.2, 0.5);
    }
    if (toastText) this.ui.toast(toastText, 1800);
    this.hudTimer = 0;
  }

  tryInteract() {
    const cur = this.currentInteract || this.findInteract();
    if (!cur) return;
    const run = this.run;
    switch (cur.type) {
      case 'pickup': {
        const pk = cur.obj;
        if (run.flags.pickups.includes(pk.id)) return;
        if (pk.kind === 'weapon') {
          const w = WEAPON_BY_ID[pk.ref];
          run.flags.pickups.push(pk.id);
          this.world.setPickupVisible(pk.id, false);
          if (!run.owned.includes(pk.ref)) run.owned.push(pk.ref);
          if (pk.ref === 'gun') run.ammo = (run.ammo || 0) + 6;
          this.equipWeapon(pk.ref, true);
          this.audio.pickup(0);
          const tip=pk.ref==='file'?' · ПКМ перед ударом врага, затем ЛКМ для контратаки':'';
          this.ui.toast(w.name+tip,tip?4400:2200);
          this.saveCheckpoint();
        } else if (pk.kind === 'souls') {
          run.flags.pickups.push(pk.id);
          const amount = pk.amount || 25;
          run.souls += amount;
          this.world.setPickupVisible(pk.id, false);
          this.audio.memory();
          this.ui.toast(`Блуждающие души: +${amount}`, 2200);
          this.saveCheckpoint();
        } else if (pk.kind === 'memory') {
          const mem = MEMORY[pk.ref];
          run.flags.pickups.push(pk.id);
          run.flags.memory.push(pk.ref);
          this.archive.memory[pk.ref] = true;
          this._persistArchive();
          this.world.setPickupVisible(pk.id, false);
          this.audio.memory();
          this.saveCheckpoint();
          this.openNarration(mem.title, mem.text);
        } else if (pk.kind === 'secret') {
          const nt = NOTES[pk.ref];
          run.flags.pickups.push(pk.id);
          run.flags.secret.push(pk.ref);
          this.archive.secret[pk.ref] = true;
          this._persistArchive();
          this.world.setPickupVisible(pk.id, false);
          this.audio.note(0);
          this.ui.toast(`Секретный документ: ${nt.title}`, 2400);
          this.saveCheckpoint();
        } else {
          const nt = NOTES[pk.ref];
          run.flags.pickups.push(pk.id);
          run.flags.notes.push(pk.ref);
          this.archive.notes[pk.ref] = true;
          this._persistArchive();
          this.world.setPickupVisible(pk.id, false);
          this.audio.note(0);
          this.ui.toast(`Записка: ${nt.title}`, 2300);
          if (nt.cat === 'main' || CHAPTERS[this.zoneId]) this.saveCheckpoint();
          if (CHAPTERS[this.zoneId]) this.openNarration(nt.title, nt.text);
        }
        this.hudTimer = 0;
        break;
      }
      case 'chest': {
        const ch = cur.obj;
        if (run.flags.chests.includes(ch.id)) return;
        run.flags.chests.push(ch.id);
        this.world.setChestOpen(ch.id, true);
        const loot = ch.loot;
        run.souls += loot.souls;
        let msg = `+${loot.souls} душ`;
        if (loot.item === 'medkit') {
          if (run.medkits < this.medkitCap()) { run.medkits++; msg += ' · аптечка'; }
          else { run.souls += 10; msg += ' · +10 душ (аптечка не помещается)'; }
        } else if (loot.item === 'ammo') {
          run.ammo = Math.min(60, (run.ammo || 0) + loot.amount);
          msg += ` · патроны ×${loot.amount}`;
        }
        this.audio.chest(0);
        this.fx.burst(new THREE.Vector3(ch.x, 0.9, ch.z), 0xffd27a, 9, 3.4, 0.55);
        this.emitNoise(ch.x, ch.z, NOISE.chest, 'chest');
        let achText = '';
        let toastMs = 2000;
        for (const a of unlockAchievements(run, this.archive)) {
          this._persistArchive();
          run.souls += a.souls || 0;
          achText += ` · Достижение «${a.title}»` + (a.souls ? ` (+${a.souls} душ)` : '');
          toastMs = 3800;
        }
        // награда за достижение — часть текущего забега: фиксируем чекпоинт, чтобы смерть не забрала души
        // (само достижение хранится в постоянном архиве и повторно не награждается)
        if (achText) this.saveCheckpoint();
        this.ui.toast(msg + achText, toastMs);
        this.hudTimer = 0;
        break;
      }
      case 'altar':
        this.openAltar(cur.obj.id);
        break;
      case 'statue':
        this.handleStatue(cur.obj);
        break;
      case 'cache': {
        if (!run.flags.puzzleSolved || run.flags.cacheOpened) return;
        run.flags.cacheOpened = true;
        this.world.setCacheState('opened');
        this.archive.memory.mem_crown = true;
        this.archive.secret.s2 = true;
        this._persistArchive();
        if (!run.flags.memory.includes('mem_crown')) run.flags.memory.push('mem_crown');
        if (!run.flags.secret.includes('s2')) run.flags.secret.push('s2');
        this.audio.memory();
        this.saveCheckpoint();
        this.openNarration(MEMORY.mem_crown.title, `${MEMORY.mem_crown.text}\n\nВ тайнике также лежал свиток «${NOTES.s2.title}» — он добавлен в журнал.`);
        break;
      }
      case 'rescue': rescue(this); break;
      case 'oath': sign(this,cur.obj); break;
      case 'resonator':
        activate(this, cur.obj);
        break;
      case 'exit': {
        const ex = cur.obj;
        if(ex.dir==='forward' && this.zoneId===3 && !run.flags.sealOpened){this.ui.toast(objective(this));break}
        if (ex.dir === 'forward' && this.zoneId!==8 && !complete(run,this.zoneId)) {
          this.ui.toast(objective(this), 2600);
          break;
        }
        if(ex.dir==='forward' && offer(this,ex))break;
        this.goToZone(ex.toZone, { from: ex.dir === 'back' ? 'back' : 'forward' });
        break;
      }
      case 'sealGate': {
        const gate = sealGateState(run);
        if (gate === 'open') {
          run.flags.sealOpened = true;
          this.removeBarrierById(cur.obj.id, null);
          this.audio.seal(0);
          this.ui.toast('Печать поддаётся. Ты помнишь, кто ты.', 2800);
          this.saveCheckpoint();
        } else {
          this.audio.empty();
          this.ui.toast('Печать не поддаётся. Зверь ещё не отступил.', 2800);
        }
        break;
      }
      case 'finalSeal': {
        // печать доступна только у живого Пятого зверя, пока он не перешёл в dying
        if (!this.boss || !this.boss.isSealExposed()) return;
        if (this.knowsRelease()) {
          this.audio.seal(0);
          this.endGame('free');
        } else {
          this.audio.empty();
          this.ui.toast(MEMORY_LOCKED_LINE, 2800);
        }
        break;
      }
      default:
        break;
    }
  }

  handleStatue(statue) {
    const run = this.run;
    const spirit = statue.spirit;
    if (run.flags.statues.includes(spirit)) return;
    const expected = STATUE_ORDER[run.flags.statues.length];
    if (spirit !== expected) {
      run.flags.statues = [];
      for (const s of this.zone.content.statues) this.world.setStatueActive(s.id, false);
      this.audio.block(0);
      this.ui.toast('Статуи замирают. Порядок неверный.', 2000);
      return;
    }
    run.flags.statues.push(spirit);
    this.world.setStatueActive(statue.id, true);
    this.audio.pickup(0);
    this.ui.toast(`Статуя отзывается: ${statue.name} — ${statue.attr}.`, 1700);
    if (run.flags.statues.length >= STATUE_ORDER.length && !run.flags.puzzleSolved) {
      run.flags.puzzleSolved = true;
      this.world.setCacheState('unlocked');
      this.audio.seal(0);
      this.ui.toast('Тайник короля открыт.', 2600);
      this.saveCheckpoint();
    }
  }

  // ===================== ЖУРНАЛ / АЛТАРЬ / ВОСПОМИНАНИЕ =====================
  closeMap() {
    if (this.state !== 'map') return;
    this.state = 'paused';
    this.resume();
  }

  openJournal() {
    if (this.state !== 'playing') return;
    this.state = 'journal'; document.body.dataset.state = 'journal';
    this.input.enabled = false; this.input.exitLock(); this.input.reset();
    this.resetInterpolation();
    this.ui.setHudVisible(false);
    this.ui.showJournal(this.archive, this.run);
  }
  closeJournal() {
    if (this.state !== 'journal') return;
    this.ui.hideJournal();
    this.state = 'playing'; document.body.dataset.state = 'playing';
    this.ui.setHudVisible(true);
    this.input.enabled = true; this.input.reset(); this.input.requestLock();
    this.acc = 0; this.resetInterpolation();
    this.hudTimer = 0;
  }

  openAltar(id) {
    this.altarId = id;
    this.state = 'altar'; document.body.dataset.state = 'altar';
    this.input.enabled = false; this.input.exitLock(); this.input.reset();
    this.resetInterpolation();
    this.ui.setHudVisible(false);
    this.audio.altar();
    this.refreshAltarUI();
  }
  chooseSpirit(id){
    if(this.state!=='altar' || !Object.hasOwn(SPIRITS,id))return;
    this.run.spirit=id;
    this.saveCheckpoint();
    this.refreshAltarUI();
  }
  refreshAltarUI() {
    const run = this.run;
    const stockUsed = run.altarsUsed[this.altarId] || 0;
    const a = this.zone.content.altars.find((x) => x.id === this.altarId);
    this.ui.showAltar({
      spirit:run.spirit, spirits:SPIRITS,
      title: a ? a.name.toUpperCase() : 'АЛТАРЬ ДУШ',
      souls: run.souls, stockUsed, total: run.upgrades.total, wardCharges: run.wardCharges || 0,
      fullHp: run.hp >= run.maxHp && run.stamina >= run.staminaMax && !run.exhausted,
      upgrades: ALTAR_UPGRADES.map((up) => ({ id: up.id, name: up.name, desc: up.desc, cost: up.cost, owned: !!run.upgrades[up.id] })),
      services: ALTAR_SERVICES.map((sv) => ({ ...sv, charges: sv.id === 'ward' ? (run.wardCharges || 0) : undefined })),
    });
  }

  // Расходники/восстановление у алтаря: применение избытку душ после постоянных улучшений.
  buyService(id) {
    const sv = ALTAR_SERVICES.find((x) => x.id === id);
    if (!sv || !this.run) return false;
    const run = this.run;
    if (run.souls < sv.cost) { this.ui.toast('Не хватает душ.', 1300); return false; }
    if (id === 'rest') {
      if (run.hp >= run.maxHp && run.stamina >= run.staminaMax && !run.exhausted) { this.ui.toast('Силы уже восстановлены.', 1300); return false; }
      run.souls -= sv.cost;
      run.hp = run.maxHp; run.stamina = run.staminaMax; run.exhausted = false;
      this.audio.heal();
      this.ui.toast(`Отдых у алтаря: здоровье и выносливость восстановлены (−${sv.cost})`, 1800);
    } else if (id === 'ward') {
      const max = sv.max || 2;
      if ((run.wardCharges || 0) >= max) { this.ui.toast('Оберег уже заряжен полностью.', 1300); return false; }
      run.souls -= sv.cost;
      run.wardCharges = (run.wardCharges || 0) + 1;
      this.audio.altar();
      this.ui.toast(`Оберег алтаря: заряд защиты ${run.wardCharges}/${max}`, 1700);
    } else return false;
    this.saveCheckpoint();
    this.refreshAltarUI();
    this.hudTimer = 0;
    return true;
  }
  buyUpgrade(id) {
    const up = ALTAR_UPGRADES.find((u) => u.id === id);
    if (!up) return;
    const run = this.run;
    const stockUsed = run.altarsUsed[this.altarId] || 0;
    if (run.upgrades[id]) return;
    if (stockUsed >= ALTAR_STOCK || run.upgrades.total >= ALTAR_MAX_PURCHASES || run.souls < up.cost) return;
    run.souls -= up.cost;
    run.upgrades[id] = true;
    run.upgrades.total += 1;
    run.altarsUsed[this.altarId] = stockUsed + 1;
    if (id === 'hp') { run.maxHp += 25; run.hp = Math.min(run.maxHp, run.hp + 25); }
    else if (id === 'stamina') { run.staminaMax += 20; run.stamina = Math.min(run.staminaMax, run.stamina + 20); }
    else if (id === 'medkit') { run.medkits = Math.min(this.medkitCap(), run.medkits + 1); }
    this.audio.altar();
    this.ui.toast(`Куплено: ${up.name}`, 1700);
    this.saveCheckpoint();
    this.refreshAltarUI();
    this.hudTimer = 0;
  }
  closeAltar() {
    if (this.state !== 'altar') return;
    this.ui.hideAltar();
    this.state = 'playing'; document.body.dataset.state = 'playing';
    this.ui.setHudVisible(true);
    this.input.enabled = true; this.input.reset(); this.input.requestLock();
    this.acc = 0; this.resetInterpolation();
    this.hudTimer = 0;
  }

  openNarration(title, text) {
    this.state = 'narration'; document.body.dataset.state = 'narration';
    this.input.enabled = false; this.input.exitLock(); this.input.reset();
    this.resetInterpolation();
    this.ui.setHudVisible(false);
    this.ui.showNarration(title, text);
  }
  closeNarration() {
    if (this.state !== 'narration' || this.decision) return;
    this.ui.hideNarration();
    this.state = 'playing'; document.body.dataset.state = 'playing';
    this.ui.setHudVisible(true);
    this.input.enabled = true; this.input.reset(); this.input.requestLock();
    this.acc = 0; this.resetInterpolation();
    this.hudTimer = 0;
  }

  // ===================== ДЕЙСТВИЯ ИГРОКА =====================
  performDodge() {
    const p = this.player, run = this.run;
    if (p.guardLeft>0 || p.dodgeCooldown > 0 || run.exhausted || run.stamina < PLAYER.dodgeCost) return;
    run.stamina = Math.max(0, run.stamina - PLAYER.dodgeCost);
    if (run.stamina <= 0) run.exhausted = true;
    p.staminaDelay = 0.6;
    p.dodgeTimer = PLAYER.dodgeTime;
    p.dodgeCooldown = PLAYER.dodgeCooldown;
    const keys = this.input.keys;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    let dx = 0, dz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) { dx += fx; dz += fz; }
    if (keys.has('KeyS') || keys.has('ArrowDown')) { dx -= fx; dz -= fz; }
    if (keys.has('KeyD') || keys.has('ArrowRight')) { dx += rx; dz += rz; }
    if (keys.has('KeyA') || keys.has('ArrowLeft')) { dx -= rx; dz -= rz; }
    if (!dx && !dz) { dx = fx; dz = fz; }
    const l = Math.hypot(dx, dz) || 1;
    p.dodgeDir = { x: dx / l, z: dz / l };
    this.audio.dodge();
    this.emitNoise(p.x, p.z, NOISE.dodge, 'dodge');
    this.hudTimer = 0;
  }

  useMedkit() {
    const p = this.player, run = this.run;
    if (p.healCooldown > 0) return;
    if (run.medkits <= 0) { this.ui.toast('Нет аптечек.', 1100); return; }
    if (run.hp >= run.maxHp) { this.ui.toast('Здоровье в порядке.', 1100); return; }
    run.medkits -= 1;
    run.hp = Math.min(run.maxHp, run.hp + PLAYER.medkitHeal);
    p.healCooldown = PLAYER.medkitTime;
    this.audio.heal();
    this.ui.toast(`+${PLAYER.medkitHeal} HP`, 1200);
    this.hudTimer = 0;
  }

  throwStone() {
    const p = this.player;
    if (p.throwCooldown > 0) return;
    p.throwCooldown = PLAYER.throwCooldown;
    const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw);
    const start = new THREE.Vector3(p.x + dx * 0.5, (p.y || 0) + EYE_H - 0.15, p.z + dz * 0.5);
    let lx = p.x + dx, lz = p.z + dz;
    for (let t = 1; t <= PLAYER.throwRange; t += 0.5) {
      const x = p.x + dx * t, z = p.z + dz * t;
      if (this.nav.isWallAt(x, z, 0.2)) break;
      lx = x; lz = z;
    }
    const land = new THREE.Vector3(lx, this.nav.heightAt(lx, lz) + 0.28, lz);
    this.audio.throwStone();
    this.fx.throwRock(start, land, 0.55, (x, z) => {
      this.audio.stoneLand(0, 0.8);
      this.fx.burst(new THREE.Vector3(x, 0.3, z), 0xbfb49a, 6, 2.4, 0.4);
      this.emitNoise(x, z, NOISE.throwLand, 'throw');
    });
  }

  parry() {
    const p=this.player,r=this.run;
    if(this.state!=='playing'||WEAPON_BY_ID[r.weapon]?.kind!=='melee')return;
    if(p.guardCooldown>0||p.dodgeTimer>0||p.attackCooldown>0||this.playerInSafeZone())return;
    if(r.exhausted||r.stamina<PARRY.cost){ this.ui.toast('Не хватает выносливости.',900);return; }
    r.stamina-=PARRY.cost;
    if(r.stamina<=0)r.exhausted=true;
    p.staminaDelay=PARRY.cooldown;
    p.guardLeft=PARRY.window;
    p.guardCooldown=PARRY.cooldown;
    p.swingTimer=0;
    this.audio.swing(r.weapon,0);
    this.hudTimer=0;
  }

  playerAttack() {
    if (this.state !== 'playing') return;
    const p = this.player, run = this.run;
    if (this.playerInSafeZone()) { this.ui.toast('У алтаря оружие не поднимается.', 1200); return; }
    if (!run.weapon) { this.ui.toast('Нет оружия.', 1000); return; }
    if (p.attackCooldown > 0 || p.guardLeft>0) return;
    const w = WEAPON_BY_ID[run.weapon];
    const dmg = w.damage * this.damageMul();
    const px = p.x, pz = p.z;
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);

    if (w.kind === 'ranged') {
      if ((run.ammo || 0) <= 0) { this.audio.empty(); this.ui.toast('Патронов нет.', 1100); p.attackCooldown = 0.3; return; }
      run.ammo -= 1;
      p.attackCooldown = w.cooldown;
      p.swingTimer = p.swingDur = MOTION.gun.duration;
      this.audio.gunshot(0);
      this.addCameraShake(0.24, 0.16);
      this.emitNoise(px, pz, NOISE.gun, 'gun');
      const muzzle = new THREE.Vector3(px + fx * 1.0, p.y + EYE_H - 0.18, pz + fz * 1.0);
      this.fx.burst(muzzle, 0xffd27a, 5, 4.5, 0.18);
      // хитскан: ближайшая цель в узком конусе
      let best = null;
      const cosArc = Math.cos((w.arc * Math.PI / 180) / 2);
      for (const e of [...this.enemies]) {
        if (!e.alive) continue;
        const dx = e.x - px, dz = e.z - pz; const dist = Math.hypot(dx, dz);
        if (dist > w.range + e.cfg.radius) continue;
        const dot = dist < 0.6 ? 1 : (dx * fx + dz * fz) / dist;
        if (dot < cosArc) continue;
        if (!this.nav.lineOfSight(px, pz, e.x, e.z)) continue;
        if (!best || dist < best.dist) best = { kind: 'enemy', obj: e, dist };
      }
      if (this.boss && this.boss.active && this.boss.state !== 'retreat' && this.boss.state !== 'dying') {
        const dx = this.boss.x - px, dz = this.boss.z - pz; const dist = Math.hypot(dx, dz);
        if (dist <= w.range + 1.0) {
          const dot = dist < 0.8 ? 1 : (dx * fx + dz * fz) / dist;
          if (dot >= cosArc && this.nav.lineOfSight(px, pz, this.boss.x, this.boss.z)) {
            if (!best || dist < best.dist) best = { kind: 'boss', obj: this.boss, dist };
          }
        }
      }
      if (best) this._hitTarget(best, dmg, w);
      this.hudTimer = 0;
      return;
    }

    // ближний бой
    if (run.exhausted || run.stamina < w.stamina) { this.ui.toast('Не хватает выносливости.', 900); return; }
    run.stamina = Math.max(0, run.stamina - w.stamina);
    p.staminaDelay = 0.6;
    if (run.stamina <= 0) run.exhausted = true;
    p.attackCooldown = w.cooldown;
    p.swingTimer = p.swingDur = MOTION[w.id].duration;
    p.pendingStrike = p.counterLeft>0 ? {...w, damage:w.damage*PARRY.multiplier} : w;
    p.counterLeft=0;
    this.audio.swing(w.id, 0);
    this.emitNoise(px, pz, w.noise, 'swing');

  }

  resolveMelee(w) {
    if(this.playerInSafeZone()) return;
    const run=this.run, p=this.player, px=p.x, pz=p.z;
    const fx=-Math.sin(p.yaw), fz=-Math.cos(p.yaw), dmg=w.damage*this.damageMul();
    const halfAngle = (w.arc * Math.PI / 180) / 2;
    let hitAny = false;
    for (const e of [...this.enemies]) {
      if (!e.alive) continue;
      const dx = e.x - px, dz = e.z - pz; const dist = Math.hypot(dx, dz);
      if (dist > w.range + e.cfg.radius) continue;
      const dot = dist < 0.6 ? 1 : (dx * fx + dz * fz) / dist;
      if (dot < Math.cos(halfAngle + (dist < 1.2 ? 0.7 : 0))) continue;
      if (!this.nav.lineOfSight(px, pz, e.x, e.z)) continue;
      const res = e.takeDamage(dmg, w.id, this._enemyCtx());
      if (res.dealt>0) {
        this.ui.combatCue(res.blocked?'block':res.killed?'kill':'hit');
        e.recoil=.2;
        this.fx.burst(new THREE.Vector3(e.x,e.groundY+1.12,e.z),res.blocked?0xffba57:0xffe6bc,res.blocked?11:6,2.7,.26);
      }
      if (res.dealt > 0) {
        hitAny = true;
        this.audio.hit(w.id === 'hammer', 0);
        if (w.bleed && !res.blocked && e.alive) { e.bleed = w.bleed; e.bleedTimer = w.bleedTime; }
        if (w.stun && res.dealt > 0) e.stagger = Math.max(e.stagger, e.type === 'guard' ? 1.5 : w.stun);
        this.addCameraShake(0.12, 0.12);
      }
    }
    if (this.boss && this.boss.active && this.boss.state !== 'retreat' && this.boss.state !== 'dying') {
      const dx = this.boss.x - px, dz = this.boss.z - pz; const dist = Math.hypot(dx, dz);
      if (dist <= w.range + 0.85) {
        const dot = dist < 0.8 ? 1 : (dx * fx + dz * fz) / dist;
        if (dot >= Math.cos(Math.min(Math.PI, halfAngle + 0.35)) && this.nav.lineOfSight(px, pz, this.boss.x, this.boss.z)) {
          const res = this.boss.takeDamage(dmg, w.id, this._bossCtx());
          if (res.dealt > 0) {
            this.ui.combatCue('hit');
            hitAny = true;
            this.audio.hit(w.id === 'hammer', 0);
            this.addCameraShake(0.14, 0.14);
          }
        }
      }
    }
    // треснувшие преграды
    if (w.breaksCracked) {
      for (const b of this.zone.content.barriers) {
        if (b.type !== 'cracked' || run.flags.barriers.includes(b.id)) continue;
        const dx = b.x - px, dz = b.z - pz; const dist = Math.hypot(dx, dz);
        if (dist > w.range + 1.9) continue;
        const dot = dist < 0.8 ? 1 : (dx * fx + dz * fz) / dist;
        if (dot < 0.3) continue;
        this.audio.breakWall(0);
        this.removeBarrierById(b.id, 'Преграда разрушена.');
        hitAny = true;
      }
    }
    if (hitAny) this.addCameraShake(0.14, 0.14);
    this.hudTimer = 0;
  }

  _enemyCtx() {
    const p = this.player;
    return {
      nav: this.nav, player: { x: p.x, z: p.z, inSafeZone: this.playerInSafeZone() },
      audio: this.audio, fx: this.fx, rng: this.streams ? this.streams.ai : null,
      damagePlayer: (a, s, t) => this.damagePlayer(a, s, t),
      spawnProjectile: (x, z, tx, tz, dmg, speed, type) => this.spawnProjectile(x, z, tx, tz, dmg, speed, type),
      isInTorchLight: (x, z) => this.isInTorchLight(x, z),
      onEnemyDied: (e) => this.onEnemyDied(e),
      now: this.animTime, run: this.run,
    };
  }

  // Снаряды Алхимиков: медленный светящийся шар, который можно переждать рывком или обойти стеной.
  spawnProjectile(x, z, tx, tz, dmg, speed = 8.5, type = 'alchemist') {
    const dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz) || 1;
    if (!this._projGeo) this._projGeo = new THREE.SphereGeometry(0.16, 8, 6);
    const mat = new THREE.MeshBasicMaterial({ color: type === 'wraith' ? 0x8fe6ff : 0x8fe6a0 });
    const mesh = new THREE.Mesh(this._projGeo, mat);
    const gy = this.nav && typeof this.nav.heightAt === 'function' ? this.nav.heightAt(x, z) : 0;
    mesh.position.set(x, gy + 1.25, z);
    this.scene.add(mesh);
    this.projectiles.push({ mesh, mat, x, z, dx: dx / l, dz: dz / l, speed, dmg, life: 4.5, type });
  }

  _clearProjectiles() {
    for (const p of this.projectiles) {
      if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
      if (p.mat) p.mat.dispose();
    }
    this.projectiles = [];
  }

  updateProjectiles(dt) {
    if (!this.projectiles.length) return;
    const pl = this.player;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.x += p.dx * p.speed * dt; p.z += p.dz * p.speed * dt;
      const gy = this.nav && typeof this.nav.heightAt === 'function' ? this.nav.heightAt(p.x, p.z) : 0;
      p.mesh.position.set(p.x, gy + 1.25, p.z);
      let remove = false;
      if (p.life <= 0 || this.nav.isWallAt(p.x, p.z, 0.14, true)) {
        this.fx.burst(new THREE.Vector3(p.x, gy + 1.2, p.z), 0x9fe6a8, 6, 2.6, 0.35);
        remove = true;
      } else if (Math.hypot(p.x - pl.x, p.z - pl.z) < 0.68) {
        this.damagePlayer(p.dmg, { x: p.x, z: p.z }, p.type);
        this.fx.burst(new THREE.Vector3(p.x, gy + 1.2, p.z), 0x9fe6a8, 8, 3.2, 0.4);
        remove = true;
      }
      if (remove) {
        if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
        p.mat.dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  _bossCtx() {
    const p = this.player;
    return {
      nav: this.nav, player: { x: p.x, z: p.z, inSafeZone: this.playerInSafeZone() },
      audio: this.audio, fx: this.fx, rng: this.streams || { spawns: new Rng(1), ai: new Rng(1) },
      settings: this.settings, state: this.state, run: this.run, zone: this.zone,
      damagePlayer: (a, s, t) => this.damagePlayer(a, s, t),
      isNearAltar: (x, z, e) => this.isNearAltar(x, z, e),
      addCameraShake: (i, d) => this.addCameraShake(i, d),
      revealBoss: (b) => this.revealBoss(b),
      screamer: (k) => this.screamer(k),
      onBossRetreat: (b) => this.onBossRetreat(b),
      onBossRepelled: (s, r) => this.onBossRepelled(s, r),
      onBossPhase: (b, ph) => this.onBossPhase(b, ph),
      onBossDyingDone: () => this.onBossDyingDone(),
      bossSummon: (b) => this.bossSummon(b),
    };
  }

  _hitTarget(best, dmg, w) {
    if (best.kind === 'enemy') {
      const e = best.obj;
      const res = e.takeDamage(dmg, w.id, this._enemyCtx());
      if (res.dealt>0) {
        this.ui.combatCue(res.blocked?'block':res.killed?'kill':'hit');
        e.recoil=.2;
        this.fx.burst(new THREE.Vector3(e.x,e.groundY+1.12,e.z),res.blocked?0xffba57:0xffe6bc,res.blocked?11:6,2.7,.26);
      }
      if (res.dealt > 0) {
        this.audio.hit(false, 0);
        if (w.bleed && !res.blocked && e.alive) { e.bleed = w.bleed; e.bleedTimer = w.bleedTime; }
      }
    } else {
      const res = best.obj.takeDamage(dmg, w.id, this._bossCtx());
      if (res.dealt > 0) { this.ui.combatCue('hit'); this.audio.hit(false,0); }
    }
  }

  emitNoise(x, z, radius, type) {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - x, e.z - z) <= radius) e.hearNoise(x, z);
    }
    if (this.boss && this.boss.active && this.boss.state !== 'retreat' && this.boss.state !== 'dying') {
      const d = Math.hypot(this.boss.x - x, this.boss.z - z);
      const hearRadius = radius + BOSS_SENSES.hearingBonus + (type === 'throw' ? BOSS_SENSES.throwBonus : 0);
      if (d <= hearRadius) this.boss.hearNoise(x, z, this._bossCtx(), type);
    }
  }

  addCameraShake(intensity, duration) {
    const p = this.player;
    if(this.settings.cameraShake===false)return;
    p.shakeIntensity = Math.max(p.shakeIntensity, intensity);
    p.shakeTime = Math.max(p.shakeTime, duration);
  }

  damagePlayer(amount, sourcePos, sourceType) {
    if (this.state !== 'playing') return false;
    const p = this.player, run = this.run;
    if (p.dodgeTimer > 0 || p.invulnTimer > 0) return false;
    if (this.playerInSafeZone()) return false;
    const dx=(sourcePos?.x??p.x)-p.x,dz=(sourcePos?.z??p.z)-p.z;
    const angle=Math.atan2(dx,-dz)+p.yaw;
    if(p.guardLeft>0 && sourcePos?.alive && this.enemies.includes(sourcePos)
        && Math.cos(angle)>=Math.cos(PARRY.arc*Math.PI/360)
        && this.nav.lineOfSight(p.x,p.z,sourcePos.x,sourcePos.z)) {
      p.guardLeft=0;
      p.counterLeft=PARRY.counter;
      gain(run,FAVOR.parry);
      p.invulnTimer=PARRY.grace;
      sourcePos.stagger=Math.max(sourcePos.stagger,PARRY.stagger);
      sourcePos.recoil=.26;
      this.audio.block(.25);
      this.fx.burst(new THREE.Vector3(p.x+dx*.5,p.y+EYE_H-.22,p.z+dz*.5),0xffcf78,16,3,.32);
      this.ui.combatCue('parry');
      this.hudTimer=0;
      return false;
    }
    if ((run.wardCharges || 0) > 0) {
      run.wardCharges -= 1;
      p.invulnTimer = 0.55;
      p.hitFlash = 0.2;
      this.audio.block(0.6);
      const gy = (p.y || 0) + EYE_H - 0.2;
      this.fx.burst(new THREE.Vector3(p.x, gy, p.z), 0x8fe6ff, 10, 3.4, 0.5);
      this.ui.toast(`Оберег поглощает удар (осталось ${run.wardCharges}).`, 1500);
      this.hudTimer = 0;
      return false;
    }
    if(dx||dz)this.ui.combatCue('damage',angle);
    run.hp = Math.max(0, run.hp - amount);
    p.invulnTimer = PLAYER.invulnAfterHit;
    run.timeSinceDamage = 0;
    this.regenerating = false;
    p.hitFlash = 0.25;
    this.addCameraShake(0.26, 0.22);
    this.audio.hurt();
    if (this.settings.flashes) this.ui.damageFlash(0.9);
    this.hudTimer = 0;
    if (run.hp <= 0) this.die();
    return true;
  }

  onEnemyDied(enemy) {
    const idx = this.enemies.indexOf(enemy);
    if (idx >= 0) this.enemies.splice(idx, 1);
    if (!this.run.deadEnemies.includes(enemy.id)) this.run.deadEnemies.push(enemy.id);
    this.run.souls += enemy.cfg.souls;
    gain(this.run,FAVOR.kill);
    this.fx.burst(new THREE.Vector3(enemy.x, enemy.groundY + 0.9, enemy.z), 0xa47bff, 9, 3.2, 0.55);
    if (enemy === this.warden) {
      this.warden = null;
      this.world.bells.warning.visible = false;
      this.world.bells.crown.visible = false;
      this.ui.toast(CHAPTERS[7].reward, 3400);
      this.saveCheckpoint();
    }
    enemy.dispose();
    this.hudTimer = 0;
  }

  bossSummon(boss) {
    const type = boss.stage === 4 ? 'hound' : 'shadow';
    const aliveAdds = this.enemies.filter((e) => e.id.startsWith('summon_')).length;
    if (aliveAdds >= 2) return;
    const bcx = Math.floor(boss.x / CELL), bcz = Math.floor(boss.z / CELL);
    const spots = [];
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const cx = bcx + dx, cz = bcz + dy;
        if (this.nav.isBlockedCell(cx, cz)) continue;
        const x = cx * CELL + 1.5, z = cz * CELL + 1.5;
        const d = Math.hypot(x - boss.x, z - boss.z);
        if (d < 1.4 || d > 6) continue;
        if (this.isNearAltar(x, z, 0.8)) continue;
        spots.push({ x, z, cx, cz });
      }
    }
    const sh = this.streams.ai.shuffle(spots);
    let n = 0;
    for (const sp of sh) {
      if (aliveAdds + n >= 2) break;
      const id = `summon_${this.animTime.toFixed(2)}_${n}_${Math.floor(Math.random() * 99999)}`;
      const e = new Enemy({ id, x: sp.x, z: sp.z }, type);
      this.scene.add(e.model);
      this.enemies.push(e);
      this.fx.burst(new THREE.Vector3(sp.x, 0.7, sp.z), 0x7a4bd6, 8, 3, 0.5);
      this.audio.enemyAlert(type, { x: sp.x, z: sp.z });
      n++;
    }
    this.hudTimer = 0;
  }

  revealBoss(boss) {
    if (boss.revealed) return;
    boss.revealed = true;
    this.audio.setMode('boss');
    this.audio.bossRoar(boss.pos);
    if (boss.stage === 1) {
      if (this.booted && !this.run.flags.cutscenes.includes('meet')) {
        this.run.flags.cutscenes.push('meet');
        this.startCinematic('meet', () => { this.subtitleLines(SUBTITLES.reveal1); this.screamer('first'); this.hudTimer = 0; });
      } else { this.subtitleLines(SUBTITLES.reveal1); this.screamer('first'); }
    }
    else if (boss.stage === 2) this.subtitleLines(SUBTITLES.reveal2);
    else if (boss.stage === 3) this.subtitleLines(SUBTITLES.reveal3);
    else if (boss.stage === 4) this.subtitleLines(SUBTITLES.finalIntro);
    this.hudTimer = 0;
  }

  screamer(kind) {
    if (!this.settings.screamer) return;
    const flags = this.run.flags;
    if (kind === 'first') {
      if (flags.screamer1) return;
      flags.screamer1 = true;
      this.ui.screamer('ОТЕЦ…', this.settings.flashes);
    } else if (kind === 'final') {
      if (flags.screamerFinal) return;
      flags.screamerFinal = true;
      this.ui.screamer('ОН УЖЕ ЗДЕСЬ', this.settings.flashes);
    }
  }

  subtitleLines(lines, msEach = 2100) {
    if (!lines || !lines.length) return;
    for (const t of this._subTimeouts) clearTimeout(t);
    this._subTimeouts = [];
    lines.forEach((ln, i) => {
      const id = setTimeout(() => {
        if (this.state === 'playing') this.ui.subtitle(ln, Math.max(1200, msEach - 150), true);
      }, i * msEach);
      this._subTimeouts.push(id);
    });
  }

  // ===================== ПОСТАНОВОЧНЫЕ СЦЕНЫ =====================
  startCinematic(id, onDone = null) {
    const sc = SCENES[id];
    if (!sc || this.skipCinematics) { if (onDone) onDone(); return; }
    const lineSec = (sc.lineMs || 2300) / 1000;
    this.cinematic = { id, lines: sc.lines, lineSec, t: 0, onDone, dur: sc.lines.length * lineSec };
    this._cinematicLastLine = -1;
    this.state = 'cinematic'; document.body.dataset.state = 'cinematic';
    this.input.enabled = false; this.input.reset();
    this.audio.setHeartbeat(false, 0);
    this.ui.showCinematic({ kicker: sc.kicker, title: sc.title, art: sc.art || null, text: sc.lines[0] });
    this.updateCinematic(0);
  }
  skipCinematic() { if (this.cinematic) this.finishCinematic(); }
  finishCinematic() {
    if (!this.cinematic) return;
    const cb = this.cinematic.onDone;
    this.cinematic = null;
    this.ui.hideCinematic();
    this.state = 'playing'; document.body.dataset.state = 'playing';
    this.input.enabled = true; this.input.reset(); this.input.requestLock();
    this.ui.setHudVisible(true);
    this.acc = 0; this._forceRender = true; this.resetInterpolation();
    this.updateHeartbeat();
    if (cb) { try { cb(); } catch (e) { console.error('[HBD scene]', e); } }
  }
  updateCinematic(dt) {
    const c = this.cinematic; if (!c) return;
    c.t += dt;
    const idx = Math.min(c.lines.length - 1, Math.floor(c.t / c.lineSec));
    if (idx !== this._cinematicLastLine) this._cinematicLastLine = idx;
    this.ui.setCinematicText(c.lines[idx], c.t / c.dur);
    if (c.t >= c.dur) this.finishCinematic();
  }

  onBossPhase(boss, phase) {
    if (boss.stage === 4) {
      if (phase === 4) {
        this.subtitleLines(SUBTITLES.finalPhase4, 1900);
        this.ui.toast('Печать обнажена. Ты можешь оборвать её — если помнишь как.', 3600);
      } else if (phase === 2) this.subtitleLines(['МЕДВЕДЬ…', 'ЯРОСТЬ…'], 1700);
      else if (phase === 3) this.subtitleLines(['СОБАКА…', 'ХОРОШИЙ ПЁС…'], 1700);
    } else if (boss.stage === 3) {
      if (phase === 2) this.subtitleLines(['МЕДВЕДЬ…', 'ЯРОСТЬ…'], 1700);
      else if (phase === 3) this.subtitleLines(['СОБАКА…', 'ХОРОШИЙ ПЁС…'], 1700);
    }
    this.hudTimer = 0;
  }

  onBossRepelled(stage, reward) {
    if (reward > 0) {
      this.run.souls += reward;
      this.ui.toast(`Зверь отступает… +${reward} душ`, 2600);
    } else {
      this.ui.toast('Зверь отступает…', 1800);
    }
    this.hudTimer = 0;
  }

  onBossRetreat(boss) {
    this.audio.setMode('calm');
    this.saveCheckpoint();
    this.hudTimer = 0;
  }

  onBossDyingDone() {
    this.endGame('destroy');
  }

  // ===================== СМЕРТЬ / КОНЦОВКИ =====================
  captureStats(forDeath = false) {
    const run = this.run;
    const mmss = (s) => { const m = Math.floor(s / 60), ss = Math.floor(s % 60); return `${m}:${String(ss).padStart(2, '0')}`; };
    const rows = [
      ['Время в подземелье', mmss(run.time)],
      ['Души', String(run.souls)],
      ['Сундуки', `${run.flags.chests.length}/${CHESTS_TOTAL}`],
      ['Основные записки', `${this.mainCount()}/${MAIN_NOTE_IDS.length}`],
      ['Обрывки памяти', `${run.flags.memory.length}/${MEMORY_IDS.length}`],
      ['Секретные материалы', `${run.flags.secret.length}/${SECRET_NOTE_IDS.length}`],
    ];
    if (forDeath) rows.push(['Смертей в забеге', String((run.deaths != null ? run.deaths : this.deaths) || 0)]);
    return rows;
  }

  die() {
    if (this.state === 'dead') return;
    this.state = 'dead'; document.body.dataset.state = 'dead';
    if (this.run) {
      this.run.deaths = (this.run.deaths || 0) + 1;
      this.deaths = this.run.deaths;
      if (this.lastCheckpoint) {
        this.lastCheckpoint.deaths = this.run.deaths;
        this.progress.checkpoint(this.lastCheckpoint);
        this.hasSave = !!loadRun();
      }
    } else this.deaths = (this.deaths || 0) + 1;
    this.input.enabled = false; this.input.exitLock(); this.input.reset();
    this._clearProjectiles();
    this.audio.setHeartbeat(false, 0);
    this.resetInterpolation();
    this.audio.death();
    this.audio.setMode('calm');
    for (const t of this._subTimeouts) clearTimeout(t);
    this._forceRender = true;
    this.ui.showDeath(this.captureStats(true),LAST_WORDS[(this.deaths-1)%LAST_WORDS.length]);
  }

  respawn() {
    if (!this.lastCheckpoint) { this.toMenu(); return; }
    const deaths = Math.max(0, Number(this.lastCheckpoint.deaths) || 0);
    this.run = clone(this.lastCheckpoint);
    this.run.deaths = deaths;
    this.deaths = deaths;
    const run = this.run;
    this.enterZone(run.zone, { atPos: run.pos, yaw: run.yaw });
    this.state = 'playing'; document.body.dataset.state = 'playing';
    this.ui.hideAllOverlays(); this.ui.setHudVisible(true);
    if (this.world) this.world.root.visible = true;
    if (this.fx) this.fx.root.visible = true;
    if (this.playerShadow) this.playerShadow.visible = true;
    this.input.enabled = true; this.input.reset(); this.input.requestLock();
    this.audio.setMode('calm');
    this.hudTimer = 0; this.minimapTimer = 0;
    this.acc = 0; this._forceRender = true;
    this.updateHeartbeat();
  }

  endGame(endingId) {
    if (this.state === 'victory') return;
    const run = this.run;
    this.state = 'victory'; document.body.dataset.state = 'victory';
    this.input.enabled = false; this.input.exitLock(); this.input.reset();
    this.audio.setHeartbeat(false, 0);
    this.resetInterpolation();
    // архив и рекорды
    if (!this.archive.endings.includes(endingId)) this.archive.endings.push(endingId);
    const rec = this.archive.records;
    rec.runsFinished = (rec.runsFinished || 0) + 1;
    if (rec.bestTime == null || run.time < rec.bestTime) rec.bestTime = run.time;
    if (rec.bestSouls == null || run.souls > rec.bestSouls) rec.bestSouls = run.souls;
    const archiveOk = this._persistArchive();
    if (archiveOk) { clearRun(); this.hasSave = false; this.lastCheckpoint = null; }
    this.audio.victory(endingId === 'free');
    this.audio.setMode('calm');
    for (const t of this._subTimeouts) clearTimeout(t);
    const rows = this.captureStats(false);
    if (this.archive.achievements && this.archive.achievements.crypt_keeper) rows.push(['Достижение', '«Хранитель крипты»']);
    rows.push(['Лучшее время', `${Math.floor(rec.bestTime / 60)}:${String(Math.floor(rec.bestTime % 60)).padStart(2, '0')}`]);
    rows.push(['Лучшие души', String(rec.bestSouls)]);
    this._forceRender = true;
    this.ui.showVictory(endingId, rows, aftermath(run.flags));
  }

  // ===================== СИМУЛЯЦИЯ =====================
  stepSim(dt) {
    const run = this.run, p = this.player, input = this.input;
    if (!run) return;
    this._snapshotPrev();
    run.time += dt;
    this._stepCount++;
    this.events.update(dt);

    // обзор и колесо обрабатываются каждый кадр рендера в applyFrameInput (без двойного consume)

    if (this.arrivalPortal && !this.arrivalLeft && Math.hypot(p.x - this.arrivalPortal.x, p.z - this.arrivalPortal.z) > 3.5) this.arrivalLeft = true;

    // таймеры
    if(p.guardLeft>0)p.guardLeft=Math.max(0,p.guardLeft-dt);
    if(p.guardCooldown>0)p.guardCooldown=Math.max(0,p.guardCooldown-dt);
    if(p.counterLeft>0)p.counterLeft=Math.max(0,p.counterLeft-dt);
    if (p.dodgeCooldown > 0) p.dodgeCooldown -= dt;
    if (p.attackCooldown > 0) p.attackCooldown -= dt;
    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.healCooldown > 0) p.healCooldown -= dt;
    if (p.throwCooldown > 0) p.throwCooldown -= dt;
    if (p.staminaDelay > 0) p.staminaDelay -= dt;
    if (p.swingTimer > 0) p.swingTimer -= dt;
    if (p.pendingStrike && p.swingTimer <= p.swingDur*(1-MOTION[p.pendingStrike.id].contact)) {
      const strike=p.pendingStrike;
      p.pendingStrike=null;
      this.resolveMelee(strike);
    }
    p.sway=(p.sway||0)*Math.exp(-dt*11);
    if (p.hitFlash > 0) p.hitFlash -= dt;

    // движение
    const keys = input.keys;
    const fwdX = -Math.sin(p.yaw), fwdZ = -Math.cos(p.yaw);
    const rightX = Math.cos(p.yaw), rightZ = -Math.sin(p.yaw);
    let mx = 0, mz = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) { mx += fwdX; mz += fwdZ; }
    if (keys.has('KeyS') || keys.has('ArrowDown')) { mx -= fwdX; mz -= fwdZ; }
    if (keys.has('KeyD') || keys.has('ArrowRight')) { mx += rightX; mz += rightZ; }
    if (keys.has('KeyA') || keys.has('ArrowLeft')) { mx -= rightX; mz -= rightZ; }
    const moving = (mx !== 0 || mz !== 0);
    const sneak = keys.has('ControlLeft') || keys.has('ControlRight');
    const wantSprint = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && moving && !sneak && p.dodgeTimer <= 0;
    const running = wantSprint && !run.exhausted && run.stamina > 0;
    p.stride=(p.stride||0)+((moving ? running ? 1.4 : sneak ? .32 : .78 : 0)-(p.stride||0))*(1-Math.exp(-dt*10));
    let stepX = 0, stepZ = 0, movingNow = false;

    if (p.dodgeTimer > 0) {
      p.dodgeTimer -= dt;
      stepX = p.dodgeDir.x * PLAYER.dodgeSpeed * dt;
      stepZ = p.dodgeDir.z * PLAYER.dodgeSpeed * dt;
      movingNow = true;
    } else if (moving) {
      const l = Math.hypot(mx, mz) || 1;
      const speed = running ? PLAYER.speedSprint*(run.gallopUntil>run.time?SPIRITS.horse.speed:1) : sneak ? PLAYER.speedSneak : PLAYER.speedWalk;
      stepX = (mx / l) * speed * dt;
      stepZ = (mz / l) * speed * dt;
      movingNow = true;
      p.headBob += dt * (running ? 13 : sneak ? 6 : 9);
      p.stepTimer -= dt;
      if (p.stepTimer <= 0) {
        p.stepTimer = running ? 0.33 : sneak ? 0.62 : 0.47;
        const surface = this.zoneDef.palette === 'catacombs' ? 'ice' : 'stone';
        this.audio.footstep(running, surface, 0, sneak ? 0.5 : 1);
        this.emitNoise(p.x, p.z, running ? NOISE.sprint : sneak ? NOISE.sneak : NOISE.walk, 'step');
      }
    }
    if (stepX || stepZ) {
      this.nav.slide(p,stepX,stepZ,PLAYER_RADIUS);
    }
    p.y = this.nav.heightAt(p.x, p.z);
    // Секретная комната/проход: открываем на миникарте при входе
    if (this.zone.secretRooms && this.zone.secretRooms.length) {
      const ccx = Math.floor(p.x / CELL), ccy = Math.floor(p.z / CELL);
      if (ccx >= 0 && ccy >= 0 && ccx < this.zone.w && ccy < this.zone.h) {
        const si = this.zone.cellSecret ? this.zone.cellSecret[ccy * this.zone.w + ccx] : -1;
        if (si >= 0 && this.zone.secretRooms[si]) {
          const sr = this.zone.secretRooms[si];
          if (!this.run.flags.discovered.includes(sr.id)) {
            this.run.flags.discovered.push(sr.id);
            this.audio.note(0);
            this.ui.toast(`Скрытое место: ${sr.name}`, 2400);
            this.hudTimer = 0; this.minimapTimer = 0;
          }
        }
      }
    }

    // выносливость
    if (running && movingNow && !(run.gallopUntil>run.time)) {
      run.stamina = Math.max(0, run.stamina - PLAYER.sprintDrain * dt);
      p.staminaDelay = 0.6;
      if (run.stamina <= 0) run.exhausted = true;
    } else if (p.dodgeTimer <= 0 && p.staminaDelay <= 0) {
      if (run.stamina < run.staminaMax) run.stamina = Math.min(run.staminaMax, run.stamina + PLAYER.staminaRegen * dt);
      if (run.exhausted && run.stamina >= PLAYER.exhaustedUntil) run.exhausted = false;
    }

    // реген
    run.timeSinceDamage += dt;
    this.regenerating = false;
    if (run.hp < run.maxHp * PLAYER.regenCap && run.timeSinceDamage >= PLAYER.regenDelay) {
      run.hp = Math.min(run.maxHp * PLAYER.regenCap, run.hp + PLAYER.regenRate * dt);
      this.regenerating = true;
    }

    // взаимодействие/подсказки
    this.updateInteraction(dt);

    // враги и босс
    const ectx = this._enemyCtx();
    for (const e of [...this.enemies]) {
      if (this.state !== 'playing') break;
      if (e.recoil>0) e.recoil-=dt;
      e.update(dt, ectx);
    }
    if (this.state === 'playing' && this.boss) {
      this.boss.update(dt, this._bossCtx());
    }
    if (this.state === 'playing') updateBells(this,dt);
    if(this.state==='playing' && this.zoneId===9 && !complete(run,9))tide(this,dt);
    if (this.state === 'playing') this.updateProjectiles(dt);
  }

  updateHeartbeat() {
    const run = this.run;
    const frac = run ? run.hp / run.maxHp : 1;
    const active = this.state === 'playing' && !!run && run.hp > 0 && frac < 0.3;
    const level = active ? clamp(1 - frac / 0.3, 0, 1) : 0;
    this.audio.setHeartbeat(active, level);
  }

  // Обзор и смена оружия колесом — один раз за кадр рендера (не на фиксированных шагах симуляции).
  applyFrameInput() {
    if (this.state !== 'playing') return;
    const p = this.player, input = this.input;
    const look = input.consumeLook ? input.consumeLook() : null;
    if (look && (look.dx || look.dy)) {
      const sens = this.settings.sensitivity || 1;
      p.sway=clamp((p.sway||0)+look.dx*.00035,-.067,.067);
      p.yaw -= look.dx * 0.0022 * sens;
      const inv = this.settings.invertY ? -1 : 1;
      p.pitch = clamp(p.pitch - look.dy * 0.0020 * sens * inv, -1.05, 1.05);
    }
    const wheel = input.consumeWheel ? input.consumeWheel() : 0;
    if (wheel) this.switchWeapon(wheel > 0 ? 1 : -1);
  }

  _snapshotPrev() {
    const p = this.player;
    p.prevX = p.x; p.prevZ = p.z; p.prevY = p.y || 0; p.prevHeadBob = p.headBob;
    for (const e of this.enemies) {
      if (!e) continue;
      e.prevX = e.x; e.prevZ = e.z; e.prevY = e.groundY || 0; e.prevFacing = e.facing;
    }
    const b = this.boss;
    if (b) { b.prevX = b.x; b.prevZ = b.z; b.prevY = b.y; b.prevFloorY = b.floorY || 0; b.prevYaw = b.yaw; }
  }

  // Сброс интерполяции: телепорты, смена зоны, паузы, открытие оверлеев, респавн, меню.
  resetInterpolation() {
    if (!this.player) return;
    this._snapshotPrev();
  }

  // Позиции рендера = lerp(состояние прошлого шага, состояние текущего шага, alpha).
  // Сама симуляция и логика остаются на фиксированном шаге 60 Гц.
  applyRenderPose(alpha) {
    const a = clamp(alpha, 0, 1);
    const p = this.player;
    const px = lerp(p.prevX ?? p.x, p.x, a), pz = lerp(p.prevZ ?? p.z, p.z, a);
    this.world.updateSight(this.nav,px,pz,!!this.cinematic);
    const py = lerp(p.prevY ?? (p.y || 0), p.y || 0, a);
    const hb = lerp(p.prevHeadBob ?? p.headBob, p.headBob, a);
    for (const e of this.enemies) {
      if (!e || !e.model) continue;
      const ex = e.prevX != null ? lerp(e.prevX, e.x, a) : e.x;
      const ez = e.prevZ != null ? lerp(e.prevZ, e.z, a) : e.z;
      e.model.visible = !!this.cinematic || !this.nav?.occluded?.(px,pz,ex,ez,ENEMY_CULL_RADIUS);
      e.model.position.x = ex;
      e.model.position.z = ez;
      e.model.position.y = lerp(e.prevY ?? 0, e.groundY ?? 0, a);
      if (e.recoil>0) e.model.rotation.z = .17*Math.sin(e.recoil*Math.PI/.2);
      else e.model.rotation.z = 0;
      if (e === this.warden) {
        const c = this.world.bells.crown;
        c.visible = e.model.visible;
        c.position.set(ex - Math.sin(e.facing)*.38, e.model.position.y + 2.4, ez - Math.cos(e.facing)*.38);
        c.rotation.set(0,e.facing,this.animTime*.35,'YXZ');
      }
      if (e.prevFacing != null) e.model.rotation.y = lerpAngle(e.prevFacing, e.facing, a);
    }
    const b = this.boss;
    if (b && b.model && b.prevX != null) {
      b.model.position.x = lerp(b.prevX, b.x, a);
      b.model.position.y = lerp(b.prevFloorY ?? 0, b.floorY ?? 0, a) + lerp(b.prevY ?? 0, b.y, a);
      b.model.position.z = lerp(b.prevZ, b.z, a);
      b.model.rotation.y = lerpAngle(b.prevYaw ?? b.yaw, b.yaw, a);
    }
    return { x: px, y: py, z: pz, headBob: hb };
  }

  updateCamera(dt, rp = null) {
    const p = this.player;
    const rx = rp ? rp.x : p.x, rz = rp ? rp.z : p.z;
    const ry = rp ? (rp.y ?? p.y ?? 0) : (p.y || 0);
    const hb = rp ? rp.headBob : p.headBob;
    const bob = Math.sin(hb) * 0.035;
    let sx = 0, sy = 0;
    if (p.shakeTime > 0) {
      p.shakeTime -= dt;
      const envelope=Math.min(1,Math.max(0,p.shakeTime)*7)*p.shakeIntensity;
      sx = Math.sin(this.animTime*61)*envelope*.34;
      sy = Math.sin(this.animTime*83+.8)*envelope*.43;
      if (p.shakeTime <= 0) p.shakeIntensity = 0;
    }
    this.camera.position.set(rx, ry + EYE_H + bob + sy * 0.12, rz);
    this.camera.rotation.y = p.yaw + sx * 0.3;
    this.camera.rotation.x = p.pitch + sy * 0.3;
    this.camera.rotation.z = 0;
    // Камера возвращается в точку глаз к последней реплике.
    if (this.cinematic && (this.zoneDef.landmark || this.cinematic.id === 'awake')) {
      const t = 1 - this.cinematic.t / this.cinematic.dur;
      const ease = t*t*(3-2*t);
      if (this.zoneDef.landmark) {
        this.camera.position.z -= ease * 6;
        this.camera.position.x += ease * 1.8;
        this.camera.rotation.x += ease * .38;
        this.camera.rotation.y += ease * .16;
      } else {
        this.camera.position.y -= .93 * ease;
        this.camera.rotation.z = .13 * ease;
        this.camera.rotation.x -= .32 * ease;
      }
    }
    this.engine.playerLight.position.set(rx, ry + EYE_H + 0.15, rz);
    if (this.playerShadow) {
      this.playerShadow.visible = this.state === 'playing' || this.state === 'cinematic';
      this.playerShadow.position.set(rx, ry + 0.035, rz);
    }
    if (this.engine.updateShadowLight) this.engine.updateShadowLight(rx, ry, rz);

    if (this.viewmodel) {
      this.viewmodel.visible = !this.cinematic;
      animateWeapon(this.viewmodel,p,this.animTime,dt,hb,this.chainProgress>0,this.echoTime);
    }
  }

  update(dt) {
    this.animTime += dt;
    this.fpsFrames++; this.fpsAccum += dt;
    if (this.fpsAccum >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0; this.fpsAccum = 0;
    }
    this.audio.update(dt);
    this.progress.update(dt);
    this.updateHeartbeat();

    // В меню мир не обновляется и не рисуется: статичный фон, ноль draw calls подземелья.
    if (this.state === 'menu' || !this.zone) return;

    if (this.state === 'cinematic') {
      this.updateCinematic(dt);
      if (this.state === 'cinematic') {
        const rp = this.applyRenderPose(0);
        this.world.update(dt, this.animTime, rp, this.camera, this.engine.renderer);
        this.fx.update(dt);
        this.updateCamera(dt, rp);
        this.engine.render();
      }
      return;
    }

    if (this.state !== 'playing') {
      // Пауза/оверлеи/финал держат последний кадр; перерисовываем только после resize/входа.
      if (this._forceRender) {
        const rp = this.applyRenderPose(0);
        this.updateCamera(0, rp);
        this.world.update(0, this.animTime, rp, this.camera, this.engine.renderer);
        this.engine.render();
        this._forceRender = false;
      }
      return;
    }

    this.engine.adapt?.(dt);
    this.applyFrameInput();
    this.acc += Math.min(dt, 0.12);
    let steps = 0;
    while (this.acc >= STEP && steps < 5 && this.state === 'playing') {
      this.stepSim(STEP);
      this.acc -= STEP;
      steps++;
    }
    if (steps >= 5) this.acc = 0;
    const alpha = clamp(this.acc / STEP, 0, 1);

    const rp = this.applyRenderPose(alpha);
    this.world.update(dt, this.animTime, rp, this.camera, this.engine.renderer, this.state);
    this.fx.update(dt);
    this.updateCamera(dt, rp);
    this.audio.setListener(rp.x, rp.z, this.player.yaw);
    this.hudTimer -= dt;
    if (this.hudTimer <= 0) { this.hudTimer = 0.07; this.updateHudNow(); }
    this.minimapTimer -= dt;
    if (this.minimapTimer <= 0) { this.minimapTimer = 0.18; this.updateMinimap(); }
    this.engine.render();
    this._forceRender = false;
  }

  updateHudNow() {
    if (!this.run || !this.zone) return;
    const run = this.run;
    const weapon = run.weapon ? WEAPON_BY_ID[run.weapon] : null;
    const dmg = weapon ? Math.round(weapon.damage * this.damageMul()) : 0;
    const p=this.player;
    this.ui.guardStatus(p.counterLeft>0?'КОНТРАТАКА  ×'+PARRY.multiplier+'  [ЛКМ]':
      p.guardLeft>0?'ПАРИРОВАНИЕ':'');
    let weaponSub = weapon ? `УРОН ${dmg}` : 'Подбери оружие';
    let weaponExtra = '';
    if (weapon) weaponExtra = weapon.id === 'gun' ? `ПАТРОНЫ: ${run.ammo || 0} · [1–5]` : (p.guardCooldown>0?'ЗАЩИТА · '+p.guardCooldown.toFixed(1)+' с':'[ПКМ / C] парировать');
    let bossVisible = false, bossFrac = 1, bossName = 'ХИМЕРА', bossSub = '';
    const boss = this.boss;
    if (boss && boss.active && boss.revealed && boss.cfg.bar && boss.state !== 'dying') {
      bossVisible = true; bossFrac = boss.hpFrac();
      if (boss.stage === 4) {
        bossName = 'ПЯТЫЙ ЗВЕРЬ';
        bossSub = `СТАДИЯ IV · ${['КОНЬ', 'МЕДВЕДЬ', 'СОБАКА', 'ЯРОСТЬ'][boss.phase - 1] || 'ЯРОСТЬ'}`;
      } else if (boss.stage === 3) {
        bossName = 'ХИМЕРА';
        bossSub = `СТАДИЯ III · ${['КОНЬ', 'МЕДВЕДЬ', 'СОБАКА'][boss.phase - 1] || 'СОБАКА'}`;
      } else {
        bossName = 'ХИМЕРА'; bossSub = 'СТАДИЯ II · ОХОТА';
      }
    }
    let hearingActive = false, hearingAngle = 0;
    if (run.upgrades.hearing && boss && boss.active && boss.state !== 'retreat' && boss.state !== 'dying') {
      const dx = boss.x - this.player.x, dz = boss.z - this.player.z;
      const dist = Math.hypot(dx, dz) || 1;
      if (dist < 24 && dist > 2.5) {
        const yaw = this.player.yaw;
        const r = (dx * Math.cos(yaw) + dz * -Math.sin(yaw)) / dist;
        const f = (dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) / dist;
        hearingAngle = Math.atan2(r, f);
        hearingActive = true;
      }
    }
    if (this.warden) {
      bossVisible = true; bossName = 'СМОТРИТЕЛЬ'; bossFrac = this.warden.hp / WARDEN.hp;
      bossSub = this.warden.shock > 0 ? 'УДАР · ВЫЙДИ ИЗ КРУГА' : bossFrac < .5 ? 'ЯРОСТЬ' : 'СТРАЖ ВОРОТ';
    }
    this.ui.updateHud({
      spirit: SPIRITS[run.spirit] ? '[ G ]  '+SPIRITS[run.spirit].skill+'  ·  '+run.favor+'%' : '',
      objective: objective(this), oath:nextPact(run.flags)?.name, chapter: ROUTE.indexOf(this.zoneId)+1,
      echo: complete(run,5) ? Math.max(0,Math.ceil((run.echoReady || 0)-run.time)) : null,
      hp: run.hp, maxHp: run.maxHp, stamina: run.stamina, staminaMax: run.staminaMax,
      exhausted: run.exhausted, regenerating: this.regenerating,
      souls: run.souls, chestsOpened: run.flags.chests.length, chestsTotal: CHESTS_TOTAL,
      mainNotes: this.mainCount(), totalMain: MAIN_NOTE_IDS.length,
      weaponName: weapon ? weapon.name : 'БЕЗ ОРУЖИЯ', weaponSub, weaponExtra,
      medkits: run.medkits, wardCharges: run.wardCharges || 0, fps: this.fps || 0,
      zoneName: this.zoneDef.zoneTitle, zoneClass: this.zoneClass,
      bossVisible, bossFrac, bossName, bossSub, hearingActive, hearingAngle,
    });
  }

  updateMinimap() {
    if (!this.zone) return;
    const bossShow = this.boss && this.boss.active && this.boss.revealed && this.boss.state !== 'retreat';
    this.ui.drawMinimap(this.zone, { flags: this.run.flags, chestsPos: this.zone.content.chests }, { x: this.player.x, z: this.player.z }, this.player.yaw, bossShow ? { x: this.boss.x, z: this.boss.z } : null, bossShow);
  }
}

function disposeObject(obj) {
  obj.traverse((o) => {
    if (o.userData && o.userData.noDispose) return;
    if (o.geometry && !o.userData.sharedAssets) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) { if (m && !m.userData.shared) m.dispose(); }
    }
  });
}

const lerp = (a, b, t) => a + (b - a) * t;
function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
