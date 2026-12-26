// Сохранения HBD v2: неймспейс площадки/профиля, версия забега, миграция и честный статус записи.

function safeProfile() {
  try {
    if (typeof location === 'undefined') return '';
    const p = new URLSearchParams(location.search).get('profile') || '';
    return p.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  } catch (e) { return ''; }
}

export function deploymentName() {
  try {
    const p = typeof location !== 'undefined' ? location.pathname : '';
    if (p.includes('/v3/')) return 'v3';
    if (p.includes('/v2/')) return 'v2';
    if (p.includes('/preview/')) return 'preview';
    return 'main';
  } catch (e) {
    return 'main';
  }
}

export const PROFILE = safeProfile();
export const NS = `hbd:${deploymentName()}:${PROFILE ? PROFILE + ':' : ''}`;

export const SAVE_VERSION = 2;

export const DEFAULT_SETTINGS = {
  master: 0.8,
  music: 0.7,
  sfx: 0.85,
  sensitivity: 1.0,
  invertY: false,
  screamer: true,
  flashes: true,
  cameraShake: true,
  fov: 76,
  hints: false,
  quality: 'auto', // auto | low | medium | high
  musicEnabled: true,
};

export function defaultArchive() {
  return {
    notes: {},    // id -> true
    memory: {},   // id -> true
    secret: {},   // id -> true
    endings: [],  // 'destroy' | 'free'
    achievements: {},
    records: { bestTime: null, bestSouls: null, runsFinished: 0 },
  };
}

// Последний сбой записи (для предупреждения «сохранение временное» и повтора).
export const storageState = { ok: true, lastError: null, failedKey: null, failedAt: 0, attempts: 0 };

export function storageErrorKind(err) {
  const name = err && err.name ? String(err.name) : '';
  const msg = err && err.message ? String(err.message) : String(err || '');
  if (/quota|exceeded|полн/i.test(name + ' ' + msg)) return 'quota';
  if (/security|denied|blocked|доступ/i.test(name + ' ' + msg)) return 'blocked';
  return 'unavailable';
}

export function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(NS + key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}

export function saveJSON(key, value) {
  try {
    const raw = JSON.stringify(value);
    if (raw == null) throw new Error('serialize failed');
    localStorage.setItem(NS + key, raw);
    if (typeof localStorage.getItem === 'function' && localStorage.getItem(NS + key) !== raw) {
      throw new Error('write verify failed');
    }
    storageState.ok = true; storageState.lastError = null; storageState.failedKey = null;
    return true;
  } catch (e) {
    storageState.ok = false;
    storageState.lastError = storageErrorKind(e);
    storageState.failedKey = key;
    storageState.failedAt = Date.now();
    storageState.attempts++;
    return false;
  }
}

export function removeKey(key) {
  try { localStorage.removeItem(NS + key); return true; } catch (e) { return false; }
}

export function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...loadJSON('settings', {}) };
}
export function saveSettings(s) { return saveJSON('settings', s); }

function normalizeArchive(saved) {
  const a = defaultArchive();
  if (!saved || typeof saved !== 'object') return a;
  return {
    ...a,
    ...saved,
    notes: { ...a.notes, ...(saved.notes || {}) },
    memory: { ...a.memory, ...(saved.memory || {}) },
    secret: { ...a.secret, ...(saved.secret || {}) },
    endings: Array.isArray(saved.endings) ? saved.endings.slice() : [],
    achievements: { ...(saved.achievements || {}) },
    records: { ...a.records, ...(saved.records || {}) },
  };
}

export function loadArchive() {
  let raw = null, readOk = true;
  try { raw = localStorage.getItem(NS + 'archive'); } catch (e) { readOk = false; }
  let saved = null;
  if (readOk && raw) { try { saved = JSON.parse(raw); } catch (e) { saved = null; } }
  // Резервная копия спасает только повреждённую основную запись, а не отсутствующую (сброс прогресса).
  if (readOk && raw && (!saved || typeof saved !== 'object')) {
    const bak = loadJSON('archive_bak', null);
    if (bak && typeof bak === 'object') saved = bak;
  }
  return normalizeArchive(saved);
}
export function saveArchive(a) {
  const ok = saveJSON('archive', a);
  if (ok) saveJSON('archive_bak', a); // резервная копия только после успешной основной записи
  return ok;
}

// Версия 2 (0.5.0): счётчик смертей, открытые комнаты/события, версия формата.
export function freshRun(seed) {
  return {
    version: SAVE_VERSION,
    seed: String(seed), zone: 0, time: 0,
    hp: 100, maxHp: 100, stamina: 100, staminaMax: 100,
    exhausted: false, timeSinceDamage: 99,
    souls: 0, weapon: null, owned: [], ammo: 0, medkits: 1, wardCharges: 0,
    upgrades: { hp: false, stamina: false, damage: false, medkit: false, hearing: false, total: 0 },
    altarsUsed: {}, deaths: 0,
    flags: {
      bells: [], notes: [], secret: [], memory: [], pickups: [], chests: [], barriers: [], statues: [],
      puzzleSolved: false, cacheOpened: false, sealOpened: false, rewards: [],
      screamer1: false, screamerFinal: false, discovered: [], events: [], cutscenes: [],
    },
    deadEnemies: [],
    pos: { x: 0, z: 0 }, yaw: 0,
  };
}

export function migrateRun(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const base = freshRun(String(raw.seed ?? 'legacy'));
  const arr = (v) => (Array.isArray(v) ? v.slice() : []);
  const flags = { ...base.flags, ...(raw.flags && typeof raw.flags === 'object' ? raw.flags : {}) };
  for (const k of ['bells', 'notes', 'secret', 'memory', 'pickups', 'chests', 'barriers', 'statues', 'rewards', 'events', 'cutscenes']) {
    flags[k] = arr(flags[k]);
  }
  flags.discovered = arr(flags.discovered);
  const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const run = {
    ...base,
    ...raw,
    version: SAVE_VERSION,
    seed: String(raw.seed ?? base.seed),
    zone: Math.max(0, Math.min(7, Math.floor(num(raw.zone, 0)))),
    time: Math.max(0, num(raw.time, 0)),
    hp: num(raw.hp, base.hp), maxHp: Math.max(1, num(raw.maxHp, base.maxHp)),
    stamina: num(raw.stamina, base.stamina), staminaMax: Math.max(1, num(raw.staminaMax, base.staminaMax)),
    exhausted: !!raw.exhausted, timeSinceDamage: num(raw.timeSinceDamage, 99),
    souls: Math.max(0, num(raw.souls, 0)), weapon: raw.weapon || null,
    owned: arr(raw.owned), ammo: Math.max(0, num(raw.ammo, 0)), medkits: Math.max(0, num(raw.medkits, 1)),
    wardCharges: Math.max(0, Math.min(2, Math.floor(num(raw.wardCharges, 0)))),
    upgrades: { ...base.upgrades, ...(raw.upgrades && typeof raw.upgrades === 'object' ? raw.upgrades : {}) },
    altarsUsed: { ...(raw.altarsUsed && typeof raw.altarsUsed === 'object' ? raw.altarsUsed : {}) },
    deaths: Math.max(0, Math.floor(num(raw.deaths, 0))),
    flags,
    deadEnemies: arr(raw.deadEnemies),
    pos: raw.pos && Number.isFinite(Number(raw.pos.x)) && Number.isFinite(Number(raw.pos.z)) ? { x: Number(raw.pos.x), z: Number(raw.pos.z) } : null,
    yaw: num(raw.yaw, 0),
    _migratedFrom: raw.version == null ? 1 : num(raw.version, 1),
  };
  if (run.hp > run.maxHp) run.hp = run.maxHp;
  return run;
}

export function loadRun() {
  const raw = loadJSON('run', null);
  return raw ? migrateRun(raw) : null;
}
export function saveRun(run) { return saveJSON('run', run); }
export function clearRun() { return removeKey('run'); }

export function clearAllProgress() {
  removeKey('run');
  removeKey('archive');
  removeKey('archive_bak');
}

export function clone(v) {
  return JSON.parse(JSON.stringify(v));
}
