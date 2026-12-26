// Процедурный звук: WebAudio-синтез, без ассетов. Позиционные эффекты — pan + затухание.

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.settings = { master: 0.8, music: 0.7, sfx: 0.85, musicEnabled: true };
    this.mode = 'calm';
    this.listener = { x: 0, z: 0, yaw: 0 };
    this._calmNotesTimer = 1.2;
    this._bossBeatTimer = 0;
    this._bossStep = 0;
    this._heartTimer = 0;
    this._heartbeat = false;
    this._heartbeatGain = 0;
    this.zoneKey = null;
    this._ambient = null;
    this._ambientTime = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.ctx = new AC();
    } catch (e) {
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.settings.master;
    this.master.connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0;
    this.musicBus.connect(this.master);
    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = this.settings.sfx;
    this.sfxBus.connect(this.master);
    // Канал эффектов (сердцебиение и т.п.): идёт через SFX, не зависит от выключателя музыки.
    this.fxBus = ctx.createGain();
    this.fxBus.gain.value = 1;
    this.fxBus.connect(this.sfxBus);

    // Шумовой буфер
    const len = Math.floor(ctx.sampleRate * 1.5);
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this._buildMusic();
    this.ready = true;
    this.applySettings(this.settings);
    if (this.zoneKey) this._buildAmbient();
  }

  // Атмосфера зоны на канале эффектов: гул/ветер/капель/лёд/пламя (не зависит от выключателя музыки).
  setZone(key) {
    this.zoneKey = key || 'crypts';
    if (this.ready) this._buildAmbient();
  }

  _buildAmbient() {
    if (!this.ready || !this.ctx) return;
    if (this._ambient) {
      try {
        for (const src of this._ambient.sources) { try { src.stop(); } catch (e) { /* ignore */ } }
        this._ambient.gain.disconnect();
      } catch (e) { /* ignore */ }
      this._ambient = null;
    }
    const ctx = this.ctx;
    const key = this.zoneKey || 'crypts';
    const presets = {
      tide: { freq: 410, q: 1.6, gain: .052, drone: 48, droneGain: .021, mod: .16 },
      forge: { freq: 190, q: .6, gain: .075, drone: 73, droneGain: .024, mod: .29 },
      astral: { freq: 820, q: 2, gain: .032, drone: 96, droneGain: .016, mod: .07 },
      dungeon: { freq: 150, q: 0.7, gain: 0.055, drone: 52, droneGain: 0.022, mod: 0.11 },
      crypts: { freq: 260, q: 0.9, gain: 0.045, drone: 61, droneGain: 0.018, mod: 0.08 },
      catacombs: { freq: 620, q: 1.4, gain: 0.06, drone: 82, droneGain: 0.016, mod: 0.19 },
      ruins: { freq: 340, q: 0.8, gain: 0.055, drone: 46, droneGain: 0.02, mod: 0.13 },
      throne: { freq: 190, q: 0.6, gain: 0.05, drone: 41, droneGain: 0.03, mod: 0.07 },
    };
    const pr = presets[key] || presets.crypts;
    const gain = ctx.createGain(); gain.gain.value = pr.gain; gain.connect(this.fxBus);
    const sources = [];
    const wind = ctx.createBufferSource(); wind.buffer = this.noiseBuf; wind.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = pr.freq; f.Q.value = pr.q;
    const wg = ctx.createGain(); wg.gain.value = 0.7;
    wind.connect(f); f.connect(wg); wg.connect(gain); wind.start(); sources.push(wind);
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = pr.drone;
    const og = ctx.createGain(); og.gain.value = pr.droneGain / Math.max(0.001, pr.gain);
    o.connect(og); og.connect(gain); o.start(); sources.push(o);
    this._ambient = { gain, sources, base: pr.gain, mod: pr.mod, filter: f, baseFreq: pr.freq };
  }

  _buildMusic() {
    const ctx = this.ctx;
    this.calm = ctx.createGain();
    this.calm.gain.value = 0.55;
    this.boss = ctx.createGain();
    this.boss.gain.value = 0.0;
    this.calm.connect(this.musicBus);
    this.boss.connect(this.musicBus);

    // Спокойный эмбиент: дроны + редкие ноты
    const calmFilter = ctx.createBiquadFilter();
    calmFilter.type = 'lowpass';
    calmFilter.frequency.value = 320;
    calmFilter.connect(this.calm);
    [55, 82.4, 110, 164.8].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'sine' : 'triangle';
      o.frequency.value = f;
      o.detune.value = (i - 1.5) * 4;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.22 : 0.09;
      o.connect(g); g.connect(calmFilter); o.start();
    });
    // Тихий ветер/гул пещеры
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuf; wind.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 180; wf.Q.value = 0.6;
    const wg = ctx.createGain(); wg.gain.value = 0.05;
    wind.connect(wf); wf.connect(wg); wg.connect(this.calm); wind.start();

    // Тревожная музыка: диссонансные саво + фильтр
    const bossFilter = ctx.createBiquadFilter();
    bossFilter.type = 'bandpass';
    bossFilter.frequency.value = 420; bossFilter.Q.value = 0.8;
    bossFilter.connect(this.boss);
    [73.42, 77.78, 146.83].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = i === 2 ? 0.05 : 0.12;
      o.connect(g); g.connect(bossFilter); o.start();
    });
  }

  applySettings(s) {
    this.settings = { ...this.settings, ...s };
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.settings.master, now, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfx, now, 0.05);
    const mv = Math.max(0.0001, this.settings.music * (this.settings.musicEnabled ? 1 : 0));
    this.musicBus.gain.setTargetAtTime(mv, now, 0.08);
  }

  setListener(x, z, yaw) { this.listener.x = x; this.listener.z = z; this.listener.yaw = yaw; }

  spatial(pos, maxDist = 26) {
    if (!pos) return null;
    const dx = pos.x - this.listener.x, dz = pos.z - this.listener.z;
    const dist = Math.hypot(dx, dz);
    if (dist > maxDist) return null;
    const yaw = this.listener.yaw;
    const rx = Math.cos(yaw), rz = -Math.sin(yaw); // правый вектор
    const pan = dist > 0.01 ? clamp(((dx * rx + dz * rz) / dist) * 0.85, -1, 1) : 0;
    const gain = Math.pow(Math.max(0, 1 - dist / maxDist), 1.5);
    return { pan, gain, dist };
  }

  setMode(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    if (!this.ready) return;
    const now = this.ctx.currentTime;
    if (mode === 'boss') {
      this.calm.gain.setTargetAtTime(0.12, now, 0.5);
      this.boss.gain.setTargetAtTime(0.85, now, 0.45);
    } else if (mode === 'silent') {
      this.calm.gain.setTargetAtTime(0.0, now, 0.4);
      this.boss.gain.setTargetAtTime(0.0, now, 0.4);
    } else {
      this.calm.gain.setTargetAtTime(0.55, now, 0.7);
      this.boss.gain.setTargetAtTime(0.0, now, 0.6);
    }
  }

  setHeartbeat(active, level = 0) {
    if (!active && this._heartbeat) this._heartTimer = 0;
    this._heartbeat = !!active;
    this._heartbeatGain = Math.max(0, Math.min(1, level));
  }

  update(dt) {
    if (!this.ready) return;
    const musicOn = !!this.settings.musicEnabled;
    // Спокойные ноты
    if (musicOn && this.mode === 'calm') {
      this._calmNotesTimer -= dt;
      if (this._calmNotesTimer <= 0) {
        this._calmNotesTimer = 2.6 + Math.random() * 2.4;
        const scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
        const f = scale[(Math.random() * scale.length) | 0];
        this._tone({ freq: f, type: 'sine', dur: 3.2, gain: 0.035, attack: 0.5, release: 2.4, bus: this.calm, filter: 'lowpass', filterFreq: 1400 });
      }
    }
    // Босс-бит
    if (musicOn && this.mode === 'boss') {
      this._bossBeatTimer -= dt;
      if (this._bossBeatTimer <= 0) {
        this._bossBeatTimer = 0.215;
        const pattern = [55, 55, 58.27, 55, 65.41, 55, 49.0, 55];
        const f = pattern[this._bossStep & 7];
        this._bossStep++;
        this._tone({ freq: f, freqEnd: 32, type: 'sawtooth', dur: 0.19, gain: 0.2, bus: this.boss, filter: 'lowpass', filterFreq: 220 });
        if ((this._bossStep & 3) === 0) this._noise({ dur: 0.05, gain: 0.05, type: 'highpass', freq: 3200, bus: this.boss });
      }
    }
    // Дыхание зоны (атмосфера) — на канале эффектов, не зависит от музыки
    if (this._ambient) {
      this._ambientTime += dt;
      const a = this._ambient;
      a.gain.gain.value = a.base * (0.82 + 0.18 * Math.sin(this._ambientTime * a.mod * 6.28));
      if (a.filter) a.filter.frequency.value = a.baseFreq * (0.9 + 0.1 * Math.sin(this._ambientTime * 0.23));
    }
    // Сердцебиение
    if (this._heartbeat) {
      this._heartTimer -= dt;
      if (this._heartTimer <= 0) {
        this._heartTimer = 0.82 - 0.25 * this._heartbeatGain;
        const g = 0.16 + 0.16 * this._heartbeatGain;
        this._tone({ freq: 58, freqEnd: 38, type: 'sine', dur: 0.12, gain: g, bus: this.fxBus });
        this._tone({ freq: 50, freqEnd: 34, type: 'sine', dur: 0.11, gain: g * 0.7, delay: 0.16, bus: this.fxBus });
      }
    }
  }

  // ---------- примитивы ----------
  _out(pan, bus) {
    const ctx = this.ctx;
    let node = bus || this.sfxBus;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      p.connect(node);
      node = p;
    }
    return node;
  }

  bell(index) {
    const base = [113, 173, 221][index];
    for (const [ratio, gain, dur] of [[1,.23,2.7],[2.03,.12,1.9],[2.71,.075,1.4],[5.41,.03,.72]]) {
      this._tone({freq:base*ratio, gain, dur, release:dur, bus:this.fxBus});
    }
  }

  _tone({ freq, freqEnd = null, type = 'sine', dur = 0.2, gain = 0.2, pan = 0, attack = 0.005, release = null, delay = 0, bus = null, filter = null, filterFreq = 800, q = 1, detune = 0 }) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(1, freq), t0);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
    if (detune) o.detune.value = detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + attack);
    const rel = release == null ? Math.min(0.25, dur * 0.5) : release;
    g.gain.setValueAtTime(gain, Math.max(t0 + attack, t0 + dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.02);
    let last = o;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = filter; f.frequency.value = filterFreq; f.Q.value = q;
      o.connect(f); last = f;
    }
    last.connect(g);
    g.connect(this._out(pan, bus));
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  _noise({ dur = 0.2, gain = 0.2, pan = 0, type = 'bandpass', freq = 800, freqEnd = null, q = 0.8, delay = 0, bus = null, attack = 0.004, offset = null }) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(this._out(pan, bus));
    const off = offset == null ? Math.random() * 0.9 : offset;
    src.start(t0, off, dur + 0.05);
  }

  // ---------- игрок ----------
  footstep(running, surface = 'stone', pan = 0, vol = 1) {
    if (!this.ready) return;
    const base = surface === 'ice' ? 1200 : surface === 'wood' ? 240 : 170;
    this._noise({ dur: 0.09, gain: (running ? 0.11 : 0.07) * vol, freq: base + Math.random() * 60, q: 1.2, pan });
    if (surface === 'stone') this._tone({ freq: 64 + Math.random() * 12, freqEnd: 40, type: 'sine', dur: 0.08, gain: 0.05 * vol, pan });
    if (surface === 'ice') this._noise({ dur: 0.06, gain: 0.03 * vol, type: 'highpass', freq: 2600, pan, delay: 0.01 });
  }
  swing(weaponId, pan = 0) {
    if (!this.ready) return;
    if (weaponId === 'hammer') {
      this._noise({ dur: 0.22, gain: 0.16, freq: 320, freqEnd: 120, q: 0.7, pan });
      this._tone({ freq: 85, freqEnd: 45, type: 'triangle', dur: 0.2, gain: 0.1, pan });
    } else if (weaponId === 'katana' || weaponId === 'sword') {
      this._noise({ dur: 0.16, gain: 0.13, freq: 1600, freqEnd: 380, q: 1.1, pan });
    } else {
      this._noise({ dur: 0.1, gain: 0.09, freq: 900, freqEnd: 420, q: 1, pan });
    }
  }
  hit(heavy = false, pan = 0) {
    if (!this.ready) return;
    this._tone({ freq: heavy ? 110 : 150, freqEnd: heavy ? 38 : 55, type: 'triangle', dur: 0.16, gain: heavy ? 0.3 : 0.22, pan });
    this._noise({ dur: 0.07, gain: heavy ? 0.18 : 0.12, freq: 700, q: 0.7, pan });
  }
  block(pan = 0) {
    if (!this.ready) return;
    this._tone({ freq: 1900, freqEnd: 1400, type: 'triangle', dur: 0.12, gain: 0.1, pan });
    this._tone({ freq: 2700, freqEnd: 2300, type: 'sine', dur: 0.09, gain: 0.06, pan, delay: 0.005 });
    this._noise({ dur: 0.05, gain: 0.08, type: 'highpass', freq: 2400, pan });
  }
  dodge() {
    if (!this.ready) return;
    this._noise({ dur: 0.22, gain: 0.14, freq: 760, freqEnd: 220, q: 1.1 });
  }
  gunshot(pan = 0) {
    if (!this.ready) return;
    this._noise({ dur: 0.38, gain: 0.5, type: 'lowpass', freq: 3400, freqEnd: 260, q: 0.6, pan });
    this._tone({ freq: 160, freqEnd: 42, type: 'square', dur: 0.22, gain: 0.22, pan });
    this._noise({ dur: 0.12, gain: 0.2, type: 'highpass', freq: 2800, pan, delay: 0.01 });
  }
  empty() { this._tone({ freq: 900, freqEnd: 500, type: 'square', dur: 0.05, gain: 0.07 }); }
  hurt() {
    if (!this.ready) return;
    this._tone({ freq: 180, freqEnd: 60, type: 'sawtooth', dur: 0.24, gain: 0.22 });
    this._noise({ dur: 0.16, gain: 0.16, type: 'lowpass', freq: 900 });
  }
  death() {
    if (!this.ready) return;
    this._tone({ freq: 220, freqEnd: 40, type: 'sawtooth', dur: 1.6, gain: 0.25, filter: 'lowpass', filterFreq: 500 });
    this._noise({ dur: 1.5, gain: 0.12, type: 'lowpass', freq: 400, freqEnd: 80 });
  }
  heal() {
    if (!this.ready) return;
    this._tone({ freq: 392, freqEnd: 523, type: 'sine', dur: 0.3, gain: 0.12 });
    this._tone({ freq: 523, freqEnd: 659, type: 'sine', dur: 0.32, gain: 0.08, delay: 0.08 });
  }
  pickup(pan = 0) { this._tone({ freq: 620, freqEnd: 880, type: 'sine', dur: 0.12, gain: 0.12, pan }); }
  note(pan = 0) {
    if (!this.ready) return;
    this._noise({ dur: 0.22, gain: 0.08, type: 'highpass', freq: 2800, pan });
    this._tone({ freq: 440, type: 'sine', dur: 0.35, gain: 0.05, pan });
  }
  memory() {
    if (!this.ready) return;
    [392, 493.88, 587.33, 783.99].forEach((f, i) => this._tone({ freq: f, type: 'sine', dur: 1.5, gain: 0.06, attack: 0.25, release: 1.1, delay: i * 0.11 }));
  }
  chest(pan = 0) {
    if (!this.ready) return;
    this._noise({ dur: 0.35, gain: 0.12, freq: 300, freqEnd: 520, q: 2.5, pan });
    this._tone({ freq: 523.25, type: 'triangle', dur: 0.5, gain: 0.06, pan, delay: 0.2 });
    this._tone({ freq: 659.25, type: 'triangle', dur: 0.55, gain: 0.05, pan, delay: 0.3 });
  }
  altar() {
    if (!this.ready) return;
    [130.81, 196, 261.63].forEach((f, i) => this._tone({ freq: f, type: 'sine', dur: 1.4, gain: 0.09, attack: 0.05, release: 1.0, delay: i * 0.05 }));
  }
  seal(pan = 0) {
    if (!this.ready) return;
    this._noise({ dur: 1.1, gain: 0.22, type: 'lowpass', freq: 220, freqEnd: 60, pan });
    this._tone({ freq: 82, freqEnd: 41, type: 'triangle', dur: 1.2, gain: 0.22, pan });
  }
  throwStone() { this._noise({ dur: 0.14, gain: 0.08, freq: 700, freqEnd: 1500, q: 1, pan: 0 }); }
  stoneLand(pan = 0, gain = 1) {
    if (!this.ready) return;
    this._noise({ dur: 0.12, gain: 0.16 * gain, freq: 520, q: 0.8, pan });
    this._tone({ freq: 110, freqEnd: 55, type: 'triangle', dur: 0.12, gain: 0.1 * gain, pan });
  }
  cut(pan = 0) { this._noise({ dur: 0.09, gain: 0.09, freq: 2100, freqEnd: 1400, q: 3, pan }); }
  breakWall(pan = 0) {
    if (!this.ready) return;
    this._noise({ dur: 0.4, gain: 0.26, type: 'lowpass', freq: 700, freqEnd: 120, pan });
    this._tone({ freq: 75, freqEnd: 35, type: 'triangle', dur: 0.35, gain: 0.2, pan });
  }
  zoneTransition() {
    if (!this.ready) return;
    this._noise({ dur: 1.4, gain: 0.12, type: 'lowpass', freq: 160, freqEnd: 420 });
    this._tone({ freq: 55, freqEnd: 82, type: 'sine', dur: 1.5, gain: 0.12, attack: 0.4, release: 0.8 });
  }
  victory(free = false) {
    if (!this.ready) return;
    const chord = free ? [261.63, 329.63, 392, 523.25] : [220, 261.63, 329.63, 440];
    chord.forEach((f, i) => this._tone({ freq: f, type: 'triangle', dur: 2.6, gain: 0.09, attack: 0.15, release: 2.0, delay: i * 0.18 }));
  }

  // ---------- враги и босс (позиционно) ----------
  enemyAlert(type, pos, gainMul = 1) {
    const s = this.spatial(pos, 20); if (!s) return;
    const pan = s.pan, g = s.gain * gainMul;
    if (type === 'shadow') {
      this._noise({ dur: 0.5, gain: 0.1 * g, freq: 900, freqEnd: 350, q: 2, pan });
    } else if (type === 'alchemist') {
      this._tone({ freq: 640, freqEnd: 900, type: 'sine', dur: 0.3, gain: 0.08 * g, pan });
    } else if (type === 'wraith') {
      this._noise({ dur: 0.5, gain: 0.11 * g, freq: 2000, freqEnd: 900, q: 3.2, pan });
    } else if (type === 'hound') {
      this._tone({ freq: 320, freqEnd: 130, type: 'square', dur: 0.18, gain: 0.11 * g, pan });
      this._tone({ freq: 300, freqEnd: 110, type: 'square', dur: 0.14, gain: 0.08 * g, pan, delay: 0.14 });
    } else {
      this._noise({ dur: 0.28, gain: 0.12 * g, freq: 240, freqEnd: 140, q: 1.5, pan });
    }
  }
  enemyAttack(type, pos, gainMul = 1) {
    const s = this.spatial(pos, 20); if (!s) return;
    const pan = s.pan, g = s.gain * gainMul;
    if (type === 'shadow') this._noise({ dur: 0.25, gain: 0.12 * g, freq: 700, freqEnd: 200, q: 1.6, pan });
    else if (type === 'alchemist') { this._tone({ freq: 880, freqEnd: 420, type: 'sine', dur: 0.28, gain: 0.11 * g, pan }); this._noise({ dur: 0.22, gain: 0.07 * g, freq: 1900, freqEnd: 700, q: 2, pan }); }
    else if (type === 'wraith') { this._noise({ dur: 0.28, gain: 0.12 * g, freq: 2400, freqEnd: 700, q: 2.6, pan }); }
    else if (type === 'hound') this._noise({ dur: 0.22, gain: 0.13 * g, freq: 1200, freqEnd: 320, q: 1.3, pan });
    else { this._tone({ freq: 190, freqEnd: 120, type: 'sawtooth', dur: 0.22, gain: 0.09 * g, pan }); this._noise({ dur: 0.16, gain: 0.09 * g, freq: 500, pan }); }
  }
  enemyHurt(type, pos, gainMul = 1) {
    const s = this.spatial(pos, 20); if (!s) return;
    const pan = s.pan, g = s.gain * gainMul;
    if (type === 'hound') this._tone({ freq: 420, freqEnd: 180, type: 'square', dur: 0.16, gain: 0.1 * g, pan });
    else if (type === 'alchemist' || type === 'wraith') this._tone({ freq: type === 'wraith' ? 620 : 300, freqEnd: 140, type: 'triangle', dur: 0.18, gain: 0.1 * g, pan });
    else if (type === 'guard') { this._tone({ freq: 130, freqEnd: 70, type: 'sawtooth', dur: 0.18, gain: 0.1 * g, pan }); this._noise({ dur: 0.08, gain: 0.07 * g, type: 'highpass', freq: 1800, pan }); }
    else this._noise({ dur: 0.22, gain: 0.11 * g, freq: 620, freqEnd: 260, q: 2.2, pan });
  }
  enemyDie(type, pos, gainMul = 1) {
    const s = this.spatial(pos, 18); if (!s) return;
    const pan = s.pan, g = s.gain * gainMul;
    this._tone({ freq: type === 'hound' ? 260 : type === 'wraith' ? 520 : 140, freqEnd: 45, type: 'sawtooth', dur: 0.45, gain: 0.12 * g, pan });
    this._noise({ dur: 0.3, gain: 0.08 * g, freq: 400, freqEnd: 130, q: 1, pan });
  }

  bossStep(pos) {
    const s = this.spatial(pos, 24); if (!s) return;
    this._tone({ freq: 72, freqEnd: 36, type: 'sine', dur: 0.16, gain: 0.24 * s.gain, pan: s.pan });
    this._noise({ dur: 0.09, gain: 0.09 * s.gain, type: 'lowpass', freq: 240, pan: s.pan });
  }
  bossGrowl(pos, pitch = 1) {
    const s = this.spatial(pos, 28); if (!s) return;
    const g = Math.min(1, s.gain * 1.1);
    this._tone({ freq: 92 * pitch, freqEnd: 58 * pitch, type: 'sawtooth', dur: 0.9, gain: 0.2 * g, attack: 0.08, filter: 'lowpass', filterFreq: 400, pan: s.pan });
    this._tone({ freq: 138 * pitch, freqEnd: 76 * pitch, type: 'sawtooth', dur: 0.8, gain: 0.1 * g, attack: 0.1, filter: 'bandpass', filterFreq: 600, q: 2, pan: s.pan });
  }
  bossRoar(pos) {
    const s = this.spatial(pos, 40); if (!s) return;
    const g = Math.min(1, s.gain * 1.15 + 0.1);
    this._tone({ freq: 380, freqEnd: 120, type: 'sawtooth', dur: 1.1, gain: 0.24 * g, attack: 0.05, filter: 'bandpass', filterFreq: 700, q: 1.2, pan: s.pan });
    this._tone({ freq: 70, freqEnd: 35, type: 'sine', dur: 1.5, gain: 0.35 * g, pan: s.pan });
    this._noise({ dur: 1.0, gain: 0.12 * g, freq: 500, freqEnd: 180, q: 0.9, pan: s.pan });
  }
  bossDash(pos) {
    const s = this.spatial(pos, 28); if (!s) return;
    this._noise({ dur: 0.42, gain: 0.2 * s.gain, freq: 240, freqEnd: 900, q: 0.9, pan: s.pan });
  }
  bossSlam(pos) {
    const s = this.spatial(pos, 34); if (!s) return;
    const g = Math.min(1, s.gain * 1.2 + 0.08);
    this._tone({ freq: 95, freqEnd: 24, type: 'sine', dur: 0.6, gain: 0.5 * g, pan: s.pan });
    this._noise({ dur: 0.5, gain: 0.26 * g, type: 'lowpass', freq: 500, freqEnd: 80, pan: s.pan });
  }
  bossHurt(pos) {
    const s = this.spatial(pos, 26); if (!s) return;
    this._tone({ freq: 160, freqEnd: 70, type: 'sawtooth', dur: 0.3, gain: 0.2 * s.gain, pan: s.pan, filter: 'lowpass', filterFreq: 600 });
  }
  bossRetreat(pos) {
    const s = this.spatial(pos, 34); if (!s) return;
    this._tone({ freq: 240, freqEnd: 48, type: 'sawtooth', dur: 1.6, gain: 0.25 * Math.min(1, s.gain + 0.15), filter: 'lowpass', filterFreq: 700, pan: s.pan });
    this._tone({ freq: 60, freqEnd: 28, type: 'sine', dur: 1.8, gain: 0.3 * Math.min(1, s.gain + 0.15), pan: s.pan });
  }
  bossDie(pos) {
    const s = this.spatial(pos, 40); if (!s) return;
    const g = Math.min(1, s.gain + 0.2);
    this._tone({ freq: 300, freqEnd: 30, type: 'sawtooth', dur: 2.6, gain: 0.3 * g, attack: 0.05, filter: 'lowpass', filterFreq: 800, pan: s.pan });
    this._tone({ freq: 80, freqEnd: 22, type: 'sine', dur: 2.8, gain: 0.4 * g, pan: s.pan });
    this._noise({ dur: 2.0, gain: 0.18 * g, type: 'lowpass', freq: 400, freqEnd: 60, pan: s.pan });
  }
  bossAwaken(pos) {
    const s = this.spatial(pos, 40);
    const pan = s ? s.pan : 0;
    const g = s ? Math.min(1, s.gain * 1.1 + 0.12) : 0.5;
    this._tone({ freq: 55, freqEnd: 26, type: 'sawtooth', dur: 2.0, gain: 0.32 * g, attack: 0.2, filter: 'lowpass', filterFreq: 260, pan });
    this._tone({ freq: 720, freqEnd: 340, type: 'sawtooth', dur: 1.4, gain: 0.1 * g, attack: 0.1, filter: 'bandpass', filterFreq: 900, q: 3, pan });
  }
  whisper(pos) {
    const s = this.spatial(pos, 16); if (!s) return;
    this._noise({ dur: 0.9, gain: 0.08 * s.gain, freq: 1300, freqEnd: 900, q: 5, pan: s.pan });
  }
  chaseStart() {
    if (!this.ready) return;
    this._tone({ freq: 220, freqEnd: 440, type: 'sawtooth', dur: 0.7, gain: 0.12, filter: 'lowpass', filterFreq: 700 });
    this._noise({ dur: 0.6, gain: 0.08, freq: 600, q: 1, pan: 0 });
  }
  newNoteChime() {
    if (!this.ready) return;
    this._tone({ freq: 659.25, type: 'sine', dur: 0.25, gain: 0.06 });
    this._tone({ freq: 783.99, type: 'sine', dur: 0.30, gain: 0.05, delay: 0.07 });
  }
  // Новые враги и читаемые телеграфы атак
  enemyTelegraph(type, pos) {
    const s = this.spatial(pos, 22); if (!s) return;
    const pan = s.pan, g = Math.max(0.12, Math.min(1, s.gain * 1.15));
    if (type === 'alchemist') {
      this._tone({ freq: 520, freqEnd: 880, type: 'sine', dur: 0.6, gain: 0.09 * g, attack: 0.18, pan });
      this._noise({ dur: 0.5, gain: 0.05 * g, freq: 2200, freqEnd: 3000, q: 2.2, pan });
    } else if (type === 'wraith') {
      this._noise({ dur: 0.45, gain: 0.1 * g, freq: 1600, freqEnd: 2800, q: 3.0, pan });
      this._tone({ freq: 760, freqEnd: 1180, type: 'sine', dur: 0.42, gain: 0.06 * g, attack: 0.12, pan });
    } else if (type === 'shadow') {
      this._noise({ dur: 0.4, gain: 0.08 * g, freq: 900, freqEnd: 420, q: 2.4, pan });
    } else if (type === 'hound') {
      this._tone({ freq: 240, freqEnd: 360, type: 'sawtooth', dur: 0.35, gain: 0.06 * g, filter: 'lowpass', filterFreq: 900, pan });
    } else {
      this._noise({ dur: 0.35, gain: 0.08 * g, freq: 700, freqEnd: 1200, q: 1.4, pan });
    }
  }
  bossTelegraph(kind, pos) {
    const s = this.spatial(pos, 32); if (!s) return;
    const pan = s.pan, g = Math.max(0.18, Math.min(1, s.gain * 1.15 + 0.06));
    if (kind === 'slam') {
      this._tone({ freq: 110, freqEnd: 58, type: 'triangle', dur: 0.55, gain: 0.13 * g, attack: 0.08, pan });
      this._noise({ dur: 0.5, gain: 0.08 * g, freq: 300, freqEnd: 700, q: 1.1, pan });
    } else if (kind === 'swipe') {
      this._noise({ dur: 0.4, gain: 0.1 * g, freq: 1200, freqEnd: 380, q: 1.6, pan });
    } else if (kind === 'leap') {
      this._tone({ freq: 70, freqEnd: 140, type: 'sawtooth', dur: 0.5, gain: 0.1 * g, filter: 'lowpass', filterFreq: 500, pan });
    } else {
      this._noise({ dur: 0.5, gain: 0.1 * g, freq: 400, freqEnd: 1400, q: 0.9, pan });
    }
  }
  heartbeatOnce() {
    if (!this.ready) return;
    this._tone({ freq: 58, freqEnd: 38, type: 'sine', dur: 0.12, gain: 0.18 });
    this._tone({ freq: 50, freqEnd: 34, type: 'sine', dur: 0.11, gain: 0.12, delay: 0.16 });
  }
}
