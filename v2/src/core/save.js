// Сохранения: неймспейс по площадке (main / preview / v2) — сборки на одном домене не пересекаются.

export function deploymentName() {
  try {
    const p = typeof location !== 'undefined' ? location.pathname : '';
    if (p.includes('/v2/')) return 'v2';
    if (p.includes('/preview/')) return 'preview';
    return 'main';
  } catch (e) {
    return 'main';
  }
}

export const NS = `hbd:${deploymentName()}:`;

export const DEFAULT_SETTINGS = {
  master: 0.8,
  music: 0.7,
  sfx: 0.85,
  sensitivity: 1.0,
  invertY: false,
  screamer: true,
  flashes: true,
  hints: false,
  quality: 'medium', // low | medium | high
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
    localStorage.setItem(NS + key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

export function removeKey(key) {
  try { localStorage.removeItem(NS + key); } catch (e) { /* ignore */ }
}

export function loadSettings() {
  return { ...DEFAULT_SETTINGS, ...loadJSON('settings', {}) };
}
export function saveSettings(s) { saveJSON('settings', s); }

export function loadArchive() {
  const a = defaultArchive();
  const saved = loadJSON('archive', null);
  if (saved && typeof saved === 'object') {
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
  return a;
}
export function saveArchive(a) { saveJSON('archive', a); }

export function loadRun() { return loadJSON('run', null); }
export function saveRun(run) { return saveJSON('run', run); }
export function clearRun() { removeKey('run'); }

export function clearAllProgress() {
  removeKey('run');
  removeKey('archive');
}

export function clone(v) {
  return JSON.parse(JSON.stringify(v));
}
