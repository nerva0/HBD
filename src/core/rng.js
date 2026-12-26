// Детерминированный RNG. Потоки map/loot/spawns — от сида; ai/fx/audio — независимые.

export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rng {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.next = mulberry32(this.seed);
  }
  float() { return this.next(); }
  range(a, b) { return a + (b - a) * this.next(); }
  int(min, maxInclusive) { return Math.floor(this.range(min, maxInclusive + 1)); }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}

export function makeStreams(runSeed) {
  return {
    map: new Rng(hashSeed(`${runSeed}:map`)),
    loot: new Rng(hashSeed(`${runSeed}:loot`)),
    spawns: new Rng(hashSeed(`${runSeed}:spawns`)),
    ai: new Rng(hashSeed(`${runSeed}:ai:${Date.now()}`)),
    fx: new Rng((Math.random() * 0xffffffff) >>> 0),
    audio: new Rng((Math.random() * 0xffffffff) >>> 0),
  };
}

// Потоки зоны зависят только от сида и id зоны — порядок загрузки зон не влияет.
export function makeZoneStreams(runSeed, zoneId) {
  return {
    map: new Rng(hashSeed(`${runSeed}:map:${zoneId}`)),
    loot: new Rng(hashSeed(`${runSeed}:loot:${zoneId}`)),
    spawns: new Rng(hashSeed(`${runSeed}:spawns:${zoneId}`)),
    ai: new Rng(hashSeed(`${runSeed}:ai:${zoneId}:${Date.now()}`)),
    fx: new Rng((Math.random() * 0xffffffff) >>> 0),
    audio: new Rng((Math.random() * 0xffffffff) >>> 0),
  };
}
