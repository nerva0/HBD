// Планировщик обстановки и коллизий 0.6.1.
// Чистый JS (без Three.js): используется генератором карты (map.js), навигацией (nav.js) и рендером (build.js).
// PROP_META задаёт габариты/высоту/твёрдость мебели; шаблоны комнат расставляют группы мебели у стен
// и в интерьере, оставляя центральные проходы, двери и клетки игровых объектов свободными.
import { CELL } from '../data/config.js?v=045';

const M = (hw, hd, top, opts = {}) => ({ hw, hd, top, solid: true, sight: top >= 1.25, ...opts });

export const PROP_META = {
  bed: M(0.52, 1.06, 1.05, { sight: false }),
  bunk: M(0.56, 1.06, 1.95, { sight: true }),
  table: M(0.88, 0.53, 0.96, { sight: false }),
  longTable: M(1.64, 0.6, 1.1, { sight: false }),
  bench: M(0.9, 0.22, 0.56, { sight: false }),
  pew: M(0.92, 0.3, 0.98, { sight: false }),
  chair: M(0.25, 0.25, 0.95, { solid: false, sight: false }),
  stool: M(0.22, 0.22, 0.56, { solid: false, sight: false }),
  cupboard: M(0.68, 0.32, 2.15, { sight: true }),
  shelf: M(0.72, 0.26, 2.0, { sight: true }),
  bookcase: M(0.78, 0.26, 2.25, { sight: true }),
  crates: M(0.56, 0.52, 1.2, { sight: false }),
  sacks: M(0.55, 0.5, 1.0, { solid: false, sight: false }),
  firewood: M(0.5, 0.45, 0.72, { sight: false }),
  hearth: M(0.93, 0.5, 2.6, { sight: true }),
  workbench: M(0.98, 0.4, 1.0, { sight: false }),
  interrogationTable: M(1.0, 0.43, 1.02, { sight: false }),
  washbasin: M(0.5, 0.36, 1.02, { sight: false }),
  waterTrough: M(0.92, 0.36, 0.72, { sight: false }),
  desk: M(0.8, 0.4, 1.06, { sight: false }),
  mapTable: M(1.16, 0.58, 1.08, { sight: false }),
  alchemyBench: M(1.06, 0.45, 1.38, { sight: true }),
  weaponRack: M(0.94, 0.3, 1.92, { sight: true }),
  armorStand: M(0.35, 0.3, 2.06, { sight: true }),
  anvil: M(0.36, 0.25, 0.9, { sight: false }),
  pump: M(0.82, 0.74, 1.88, { sight: true }),
  cart: M(0.58, 0.8, 1.24, { sight: false }),
  rails: M(0.5, 1.36, 0.12, { solid: false, sight: false }),
  timber: M(1.5, 0.3, 3.25, { sight: false, colliders: [{ shape: 'circle', x: -1.36, z: 0, r: 0.17, top: 3.2 }, { shape: 'circle', x: 1.36, z: 0, r: 0.17, top: 3.2 }] }),
  timberBroken: M(1.5, 0.85, 2.6, { sight: false, colliders: [{ shape: 'circle', x: -1.3, z: 0.1, r: 0.17, top: 2.6 }, { shape: 'box', x: 0.4, z: 0.15, hx: 0.95, hz: 0.16, top: 1.9 }] }),
  orePile: M(0.62, 0.52, 0.68, { sight: false }),
  lanternPost: M(0.2, 0.2, 2.1, { sight: false, colliders: [{ shape: 'circle', x: 0, z: 0, r: 0.16, top: 2.1 }] }),
  shrine: M(0.5, 0.42, 1.68, { sight: true }),
  vat: M(0.64, 0.64, 2.35, { sight: true, colliders: [{ shape: 'circle', x: 0, z: 0, r: 0.62, top: 2.3 }] }),
  sarcophagus: M(1.04, 0.46, 1.02, { sight: false }),
  barrelStack: M(0.6, 0.52, 1.08, { sight: false }),
  candleStand: M(0.18, 0.18, 1.35, { solid: false, sight: false }),
  sideTable: M(0.3, 0.26, 0.68, { solid: false, sight: false }),
  rubble: M(0.75, 0.55, 0.92, { sight: false, colliders: [{ shape: 'box', x: 0, z: 0, hx: 0.66, hz: 0.46, top: 0.92 }] }),
  ossuaryRack: M(0.78, 0.24, 1.86, { sight: true }),
  iceSpire: M(0.45, 0.45, 2.0, { sight: false, colliders: [{ shape: 'circle', x: 0, z: 0, r: 0.42, top: 2.0 }] }),
};

// Крупные осматриваемые объекты: тоже твёрдые (нельзя пройти сквозь фреску/стелу/стол).
export const LORE_SOLID = {
  plaque: { hw: 0.5, hd: 0.35, top: 1.58, sight: true },
  mural: { hw: 1.36, hd: 0.26, top: 2.34, sight: true },
  portrait: { hw: 0.78, hd: 0.18, top: 2.06, sight: true },
  rack: { hw: 1.04, hd: 0.27, top: 1.96, sight: true },
  hearth: { hw: 0.95, hd: 0.48, top: 1.78, sight: true },
  desk: { hw: 0.86, hd: 0.42, top: 1.0, sight: false },
  shrine: { hw: 0.52, hd: 0.42, top: 1.68, sight: true },
};

export function heightAtRaw(zone, x, z) {
  const cx = Math.floor(x / CELL), cy = Math.floor(z / CELL);
  if (!zone || !zone.floorY || cx < 0 || cy < 0 || cx >= zone.w || cy >= zone.h) return 0;
  const i = cy * zone.w + cx;
  if (zone.grid[i] !== 1) return 0;
  return zone.floorY[i] || 0;
}

// ---------------- Геометрия столкновений ----------------
export function solidLocal(s, x, z) {
  if (!s.ry) return [x - s.x, z - s.z];
  const c = Math.cos(-s.ry), sn = Math.sin(-s.ry);
  const dx = x - s.x, dz = z - s.z;
  return [dx * c + dz * sn, -dx * sn + dz * c];
}

export function solidContainsPoint(s, x, z, pad = 0) {
  const [lx, lz] = solidLocal(s, x, z);
  if (s.shape === 'circle') return lx * lx + lz * lz <= (s.r + pad) * (s.r + pad);
  return Math.abs(lx) <= s.hx + pad && Math.abs(lz) <= s.hz + pad;
}

// Круг радиуса rad против твёрдого тела (для перемещения игрока/врагов).
export function circleHitsSolid(s, x, z, rad) {
  const [lx, lz] = solidLocal(s, x, z);
  if (s.shape === 'circle') { const rr = s.r + rad; return lx * lx + lz * lz <= rr * rr; }
  const nx = Math.max(-s.hx, Math.min(s.hx, lx));
  const nz = Math.max(-s.hz, Math.min(s.hz, lz));
  const dx = lx - nx, dz = lz - nz;
  return dx * dx + dz * dz <= rad * rad;
}

// Пересечение отрезка (в мировых координатах) с твёрдым телом в 2D (для линии видимости/снарядов).
export function segmentHitsSolid(s, ax, az, bx, bz, pad = 0) {
  // переводим в локальные координаты тела
  const c = Math.cos(-(s.ry || 0)), sn = Math.sin(-(s.ry || 0));
  const adx = ax - s.x, adz = az - s.z, bdx = bx - s.x, bdz = bz - s.z;
  const x0 = adx * c + adz * sn, z0 = -adx * sn + adz * c;
  const x1 = bdx * c + bdz * sn, z1 = -bdx * sn + bdz * c;
  if (s.shape === 'circle') {
    const dx = x1 - x0, dz = z1 - z0;
    const fx = x0, fz = z0;
    const a = dx * dx + dz * dz;
    const t = a > 1e-9 ? Math.max(0, Math.min(1, -(fx * dx + fz * dz) / a)) : 0;
    const px = fx + dx * t, pz = fz + dz * t;
    return px * px + pz * pz <= (s.r + pad) * (s.r + pad);
  }
  // AABB vs segment (slab test)
  const hx = s.hx + pad, hz = s.hz + pad;
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dz = z1 - z0;
  for (const [p, d, h] of [[x0, dx, hx], [z0, dz, hz]]) {
    if (Math.abs(d) < 1e-9) { if (p < -h || p > h) return false; continue; }
    let ta = (-h - p) / d, tb = (h - p) / d;
    if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; }
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return true;
}

// OBB (cx,cz,hx,hz,ry) против AABB [rx0..rx1]×[rz0..rz1] (SAT).
export function obbIntersectsRect(cx, cz, hx, hz, ry, rx0, rz0, rx1, rz1) {
  const c = Math.cos(ry || 0), sn = Math.sin(ry || 0);
  const ux = [c, -sn], uz = [sn, c]; // мировые оси локальных x и z
  const axes = [[1, 0], [0, 1], ux, uz];
  const rcx = (rx0 + rx1) / 2, rcz = (rz0 + rz1) / 2, rhx = (rx1 - rx0) / 2, rhz = (rz1 - rz0) / 2;
  const dx = cx - rcx, dz = cz - rcz;
  for (const [ax, az] of axes) {
    const rA = Math.abs(ax) * rhx + Math.abs(az) * rhz;
    const rB = hx * Math.abs(ax * ux[0] + az * ux[1]) + hz * Math.abs(ax * uz[0] + az * uz[1]);
    if (Math.abs(dx * ax + dz * az) > rA + rB) return false;
  }
  return true;
}

export function obbOverlap(a, b) {
  // a,b: {cx,cz,hx,hz,ry}
  const axes = [];
  for (const o of [a, b]) {
    const c = Math.cos(o.ry || 0), sn = Math.sin(o.ry || 0);
    axes.push([c, -sn], [sn, c]);
  }
  axes.push([1, 0], [0, 1]);
  const ca = Math.cos(a.ry || 0), sa = Math.sin(a.ry || 0), cb = Math.cos(b.ry || 0), sb = Math.sin(b.ry || 0);
  const dx = a.cx - b.cx, dz = a.cz - b.cz;
  for (const [ax, az] of axes) {
    const ra = a.hx * Math.abs(ax * ca - az * sa) + a.hz * Math.abs(ax * sa + az * ca);
    const rb = b.hx * Math.abs(ax * cb - az * sb) + b.hz * Math.abs(ax * sb + az * cb);
    if (Math.abs(dx * ax + dz * az) > ra + rb) return false;
  }
  return true;
}

export function colliderToCapsule(col) {
  if (col.shape === 'circle') return { kind: 'c', cx: col.x, cz: col.z, r: col.r, ry: 0 };
  return { kind: 'b', cx: col.x, cz: col.z, hx: col.hx, hz: col.hz, ry: col.ry || 0 };
}

// Пересечение двух коллайдеров (box/circle) с зазором clear. Используется планировщиком.
export function colliderHits(c1, c2, clear = 0.04) {
  if (c1.shape === 'circle' && c2.shape === 'circle') return Math.hypot(c1.x - c2.x, c1.z - c2.z) < c1.r + c2.r + clear;
  if (c1.shape === 'circle' || c2.shape === 'circle') {
    const c = c1.shape === 'circle' ? c1 : c2, b = c1.shape === 'circle' ? c2 : c1;
    const [lx, lz] = solidLocal(b, c.x, c.z);
    const nx = Math.max(-b.hx, Math.min(b.hx, lx)), nz = Math.max(-b.hz, Math.min(b.hz, lz));
    return (lx - nx) ** 2 + (lz - nz) ** 2 < (c.r + clear) ** 2;
  }
  return obbOverlap({ cx: c1.x, cz: c1.z, hx: c1.hx + clear, hz: c1.hz + clear, ry: c1.ry || 0 }, { cx: c2.x, cz: c2.z, hx: c2.hx, hz: c2.hz, ry: c2.ry || 0 });
}

// Клетка для BFS/поиска пути считается занятой твёрдым телом, если её центр попадает в тело с запасом 0.75 м:
// мебель на границе клеток (койки/шкафы у стен) не должна оставаться «невидимой» для клеточного пути.
export const SOLID_CELL_PAD = 0.75;
export function solidBlocksCell(s, cx, cy) {
  const x = cx * CELL + CELL / 2, z = cy * CELL + CELL / 2;
  return solidContainsPoint(s, x, z, SOLID_CELL_PAD);
}

export function computeSolidCellSet(zone) {
  const w = zone.w, h = zone.h;
  const cells = new Set();
  for (const s of zone.solids || []) {
    if (!s.blocksMove) continue;
    const r = Math.ceil((Math.max(s.shape === 'circle' ? s.r : Math.hypot(s.hx, s.hz)) + 0.6) / CELL);
    const scx = Math.floor(s.x / CELL), scy = Math.floor(s.z / CELL);
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const cx = scx + dx, cy = scy + dy;
      if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
      if (zone.grid[cy * w + cx] !== 1) continue;
      if (solidBlocksCell(s, cx, cy)) cells.add(`${cx},${cy}`);
    }
  }
  return cells;
}

export function isWallCell(zone, cx, cy) {
  if (cx < 0 || cy < 0 || cx >= zone.w || cy >= zone.h) return true;
  return zone.grid[cy * zone.w + cx] !== 1;
}

// ---------------- Архитектурные твёрдые тела ----------------
export function vaultColumnPositions(r) {
  if (!r.vault || r.isSecret) return [];
  const out = [];
  const step = 2;
  if (r.h >= r.w) {
    const xL = r.x * CELL + 0.72, xR = (r.x + r.w) * CELL - 0.72;
    for (let cy = r.y + 1.2; cy <= r.y + r.h - 0.8; cy += step) for (const x of [xL, xR]) out.push({ x, z: cy * CELL });
  } else {
    const zN = r.y * CELL + 0.72, zS = (r.y + r.h) * CELL - 0.72;
    for (let cx = r.x + 1.2; cx <= r.x + r.w - 0.8; cx += step) for (const z of [zN, zS]) out.push({ x: cx * CELL, z });
  }
  return out;
}

export function mineWallPosts(r) {
  if (r.isSecret) return [];
  const out = [];
  const elev = Number.isFinite(r.elev) ? r.elev : 0;
  const ceilAbs = elev + (r.ceil || 3.4);
  const z1 = r.y * CELL + 0.2, z2 = (r.y + r.h) * CELL - 0.2, x1 = r.x * CELL + 0.2, x2 = (r.x + r.w) * CELL - 0.2;
  for (let cx = r.x + 1; cx < r.x + r.w; cx += 2) for (const z of [z1, z2]) out.push({ x: cx * CELL, z, baseY: elev, top: ceilAbs });
  for (let cy = r.y + 1; cy < r.y + r.h; cy += 2) for (const x of [x1, x2]) out.push({ x, z: cy * CELL, baseY: elev, top: ceilAbs });
  return out;
}

// Собирает неподвижные твёрдые тела архитектуры до расстановки контента (колонны, крепи, престол).
export function collectStructural(zone, def) {
  const solids = [];
  let n = 1;
  const push = (o) => { solids.push({ id: `st${n++}`, kind: 'structural', source: 'architecture', ...o }); };
  for (const r of zone.rooms) {
    if (r.isSecret) continue;
    const elev = Number.isFinite(r.elev) ? r.elev : 0;
    for (const c of vaultColumnPositions(r)) {
      push({ shape: 'circle', x: c.x, z: c.z, r: 0.44, ry: 0, baseY: elev, top: elev + (r.ceil || 4), blocksMove: true, blocksSight: true, blocksProjectile: true });
    }
    if (def.palette === 'mines' && r.kind !== 'stairs') {
      for (const p of mineWallPosts(r)) {
        push({ shape: 'circle', x: p.x, z: p.z, r: 0.13, ry: 0, baseY: p.baseY, top: p.top, blocksMove: true, blocksSight: false, blocksProjectile: true });
      }
    }
  }
  // Часовня: каменный престол у северной стены.
  const ch = zone.roomById.chapel;
  if (zone.id === 1 && ch) {
    const elev = Number.isFinite(ch.elev) ? ch.elev : 0;
    const wx = (ch.x + ch.w / 2) * CELL, wz = ch.y * CELL + 0.64;
    push({ shape: 'box', kind: 'chapel_altar', x: wx, z: wz + 1.3, hx: 1.02, hz: 0.4, ry: 0, baseY: elev, top: elev + 1.2, blocksMove: true, blocksSight: false, blocksProjectile: true });
  }
  // Тронный зал: колонны за троном.
  if (zone.id === 4) {
    const tr = (zone.content && zone.content.props || []).find((p) => p.type === 'throne');
    const trRoom = zone.roomById.throne;
    if (tr && trRoom) {
      const elev = Number.isFinite(trRoom.elev) ? trRoom.elev : 0;
      const zWall = trRoom.y * CELL + 0.25;
      for (const sx of [-1, 1]) push({ shape: 'circle', kind: 'throne_column', x: tr.x + sx * 3.4, z: zWall + 0.2, r: 0.5, ry: 0, baseY: elev, top: elev + 7.2, blocksMove: true, blocksSight: true, blocksProjectile: true });
    }
  }
  return solids;
}

// ---------------- Шаблоны комнат ----------------
function buildTemplate(r, zoneId) {
  const W = r.w * CELL, H = r.h * CELL, hw = W / 2, hh = H / 2;
  const groups = [];
  const wall = (kind, side, along, opts = {}) => {
    const m = PROP_META[kind]; if (!m) return;
    const gap = opts.gap ?? 0.16;
    let dx, dz, ry;
    if (side === 'N') { dx = along; dz = -hh + gap + m.hd; ry = 0; }
    else if (side === 'S') { dx = along; dz = hh - gap - m.hd; ry = Math.PI; }
    else if (side === 'W') { dx = -hw + gap + m.hd; dz = along; ry = Math.PI / 2; }
    else { dx = hw - gap - m.hd; dz = along; ry = -Math.PI / 2; }
    groups.push({ items: [{ kind, dx, dz, ry }], shift: (side === 'N' || side === 'S') ? 'x' : 'z' });
  };
  const cluster = (dx, dz, items, shift = 'xy') => {
    groups.push({ items: items.map(([kind, ox, oz, ry = 0]) => ({ kind, dx: dx + ox, dz: dz + oz, ry })), shift });
  };
  const fixed = (kind, dx, dz, ry = 0) => { groups.push({ items: [{ kind, dx, dz, ry }], fixed: true }); };
  const longTableSet = (dx, dz, chairs = false) => {
    if (chairs) {
      cluster(dx, dz, [['longTable', 0, 0, 0], ['chair', -1.0, -0.93, Math.PI], ['chair', 0, -0.93, Math.PI], ['chair', 1.0, -0.93, Math.PI], ['chair', -1.0, 0.93, 0], ['chair', 0, 0.93, 0], ['chair', 1.0, 0.93, 0]]);
    } else {
      cluster(dx, dz, [['longTable', 0, 0, 0], ['bench', 0, -0.94, 0], ['bench', 0, 0.94, 0]]);
    }
  };
  const tableSet = (dx, dz) => {
    cluster(dx, dz, [['table', 0, 0, 0], ['chair', -0.42, -0.87, Math.PI], ['chair', 0.42, -0.87, Math.PI], ['chair', -0.42, 0.87, 0], ['chair', 0.42, 0.87, 0]]);
  };
  const kind = r.kind || '';
  switch (kind) {
    case 'cell':
      wall('bed', 'W', -hh + 1.8);
      wall('sacks', 'E', 2.2);
      wall('sideTable', 'N', hw - 2.0);
      break;
    case 'cells':
      wall('bed', 'W', -3.3); wall('bed', 'W', 2.8);
      wall('bed', 'E', -3.3); wall('bed', 'E', 2.8);
      wall('shelf', 'N', hw - 2.6);
      wall('sacks', 'S', -hw + 2.6);
      break;
    case 'guard':
      wall('weaponRack', 'N', 4.6); wall('cupboard', 'N', -5.4);
      wall('shelf', 'S', -5.6); wall('firewood', 'S', 5.6);
      wall('crates', 'W', -4.4); wall('barrelStack', 'W', 4.5);
      tableSet(-4.6, -1.4); tableSet(4.4, 4.6);
      wall('sideTable', 'E', 4.6);
      break;
    case 'interrogation':
      cluster(-2.2, -2.0, [['interrogationTable', 0, 0, 0], ['stool', -0.35, 0.78, 0], ['stool', 0.35, 0.78, 0]]);
      wall('shelf', 'N', hw - 2.6); wall('cupboard', 'E', 2.4); wall('crates', 'S', -hw + 2.4); wall('firewood', 'W', -hh + 2.0);
      break;
    case 'vault':
      wall('shelf', 'N', hw - 2.6); wall('cupboard', 'W', -2.8); wall('crates', 'E', 2.8); wall('sacks', 'S', -hw + 2.6);
      wall('barrelStack', 'S', hw - 2.6);
      break;
    case 'storage':
      wall('shelf', 'N', -hw + 2.6); wall('shelf', 'N', hw - 2.6);
      wall('crates', 'E', -hh + 2.6); wall('crates', 'W', hh - 2.6);
      wall('sacks', 'S', -hw + 2.8); wall('barrelStack', 'W', -hh + 2.8);
      wall('crates', 'S', hw - 2.8);
      break;
    case 'kitchen': {
      wall('hearth', 'S', 0);
      wall('workbench', 'E', 2.6);
      wall('cupboard', 'N', -hw + 2.2);
      wall('cupboard', 'W', 2.6); wall('shelf', 'W', -3.0);
      wall('firewood', 'S', -hw + 2.0); wall('sacks', 'E', -hh + 2.2);
      wall('sideTable', 'N', hw - 1.8);
      break;
    }
    case 'mess':
      wall('hearth', 'N', -1.2);
      wall('cupboard', 'N', -6.6); wall('cupboard', 'N', 5.0); wall('shelf', 'N', 9.0);
      wall('cupboard', 'S', -9.2); wall('firewood', 'S', 8.8);
      wall('shelf', 'E', -5.2); wall('shelf', 'E', 5.2);
      wall('shelf', 'W', -6.6); wall('firewood', 'W', -2.6);
      wall('barrelStack', 'W', 6.8);
      longTableSet(-6.8, -4.7); longTableSet(6.8, -4.7); longTableSet(-6.8, 4.9); longTableSet(6.8, 4.9);
      cluster(0.6, -7.6, [['sideTable', 0, 0, 0], ['candleStand', 1.1, 0.1, 0]], 'x');
      break;
    case 'cistern':
      wall('waterTrough', 'N', -4.2); wall('waterTrough', 'N', 4.2);
      wall('washbasin', 'E', -3.4); wall('washbasin', 'E', 2.8);
      wall('washbasin', 'W', -3.6); wall('shelf', 'W', 1.0);
      wall('crates', 'S', 4.8);
      cluster(1.8, 1.0, [['waterTrough', 0, 0, 0]]);
      break;
    case 'watch':
      tableSet(-1.6, 1.2);
      wall('shelf', 'S', -3.6); wall('crates', 'E', 2.6); wall('weaponRack', 'W', -1.4); wall('firewood', 'W', 3.2);
      wall('barrelStack', 'S', 3.8);
      break;
    case 'barracks':
      if (zoneId === 3) { // казармы руин: койки у стен, ящики, стойка
        wall('bunk', 'E', -6.4); wall('bunk', 'E', -3.2); wall('bunk', 'E', 1.6); wall('bunk', 'E', 5.4);
        wall('bunk', 'W', 4.4); wall('bunk', 'W', 7.2);
        wall('weaponRack', 'S', 4.4); wall('crates', 'S', -7.2); wall('cupboard', 'N', -7.0);
        wall('barrelStack', 'N', 7.0);
        cluster(-2.0, 3.6, [['crates', 0, 0, 0.2], ['sacks', 1.2, 0.2, 0]], 'xy');
      } else {
        wall('bunk', 'W', -7.2); wall('bunk', 'W', -4.2); wall('bunk', 'W', 4.2); wall('bunk', 'W', 7.4);
        wall('bunk', 'E', -7.2); wall('bunk', 'E', -4.2); wall('bunk', 'E', 4.2); wall('bunk', 'E', 7.4);
        wall('cupboard', 'N', -7.6); wall('weaponRack', 'N', 7.6);
        wall('crates', 'S', -8.2); wall('firewood', 'S', 8.2);
        cluster(-2.8, 0.2, [['sideTable', 0, 0, 0], ['stool', 0.75, 0.1, 0]], 'xy');
        cluster(2.9, 0.2, [['sideTable', 0, 0, 0], ['stool', -0.75, 0.1, 0]], 'xy');
        wall('barrelStack', 'W', 0.0);
      }
      break;
    case 'captain':
      wall('bed', 'N', 6.2);
      wall('desk', 'N', -0.8);
      cluster(-0.8, -hh + 1.55, [['chair', 0, 0, 0]]);
      wall('cupboard', 'E', -2.6);
      wall('shelf', 'W', -2.8);
      wall('crates', 'S', 6.6); wall('firewood', 'S', 3.2);
      wall('sideTable', 'E', 3.6);
      break;
    case 'armory':
      if (zoneId === 2) { // оружейная катакомб
        wall('weaponRack', 'S', -5.6); wall('weaponRack', 'S', 1.8); wall('workbench', 'S', 6.4);
        wall('armorStand', 'W', -4.4); wall('anvil', 'W', 3.8);
        wall('crates', 'E', -4.8); wall('cupboard', 'N', 5.6);
      } else {
        wall('weaponRack', 'S', -5.6); wall('weaponRack', 'S', 1.8);
        wall('workbench', 'N', 5.6); wall('armorStand', 'W', -4.2); wall('anvil', 'W', 3.8);
        wall('weaponRack', 'E', -4.4); wall('crates', 'E', 4.6);
      }
      wall('barrelStack', 'N', -4.8);
      break;
    case 'chapel':
      for (const dz of [0.6, 4.2]) {
        cluster(0, dz, [
          ['pew', -10.2, 0, 0], ['pew', -6.6, 0, 0], ['pew', -3.0, 0, 0],
          ['pew', 3.0, 0, 0], ['pew', 6.6, 0, 0], ['pew', 10.2, 0, 0],
        ], 'x');
      }
      wall('shrine', 'N', -8.6); wall('shrine', 'N', 8.6);
      cluster(-11.6, -5.6, [['candleStand', 0, 0, 0]], 'xy');
      cluster(11.6, -5.6, [['candleStand', 0, 0, 0]], 'xy');
      wall('candleStand', 'W', 4.6); wall('candleStand', 'E', 4.6);
      break;
    case 'embalm':
      wall('workbench', 'S', -3.8); wall('workbench', 'S', 1.4); wall('cupboard', 'S', 5.4);
      wall('shelf', 'E', 7.0); wall('cupboard', 'W', -6.4); wall('shelf', 'N', -5.2); wall('shelf', 'N', 5.2);
      wall('candleStand', 'E', -5.8);
      break;
    case 'tomb':
      if (zoneId === 1) { // усыпальница склепов
        wall('sarcophagus', 'W', -5.2); wall('sarcophagus', 'W', 5.0);
        wall('sarcophagus', 'E', -5.2); wall('sarcophagus', 'E', 5.0);
        cluster(-4.9, -2.6, [['sarcophagus', 0, 0, 0]]);
        cluster(4.9, -2.6, [['sarcophagus', 0, 0, 0]]);
        cluster(-4.9, 2.8, [['sarcophagus', 0, 0, 0]]);
        cluster(4.9, 2.8, [['sarcophagus', 0, 0, 0]]);
        wall('candleStand', 'N', -5.2); wall('candleStand', 'N', 5.2); wall('shrine', 'N', 0);
      } else { // крипта алхимика
        wall('sarcophagus', 'W', -5.4); wall('sarcophagus', 'E', -5.2);
        cluster(-5.4, -3.2, [['sarcophagus', 0, 0, 0]]);
        cluster(5.4, 2.6, [['sarcophagus', 0, 0, 0]]);
        wall('alchemyBench', 'N', -4.6); wall('shrine', 'S', 5.4); wall('shelf', 'S', -5.0);
        wall('candleStand', 'N', 5.6); wall('cupboard', 'W', 5.2);
      }
      break;
    case 'niches':
      if (zoneId === 1) {
        wall('ossuaryRack', 'N', -5.8); wall('ossuaryRack', 'N', 0); wall('ossuaryRack', 'N', 5.8);
        wall('shrine', 'W', 3.8); wall('shrine', 'E', -4.0);
        wall('candleStand', 'S', 5.4); wall('candleStand', 'S', -5.4);
        cluster(0, 3.4, [['ossuaryRack', 0, 0, 0]], 'x');
        cluster(4.4, 3.8, [['candleStand', 0, 0, 0]], 'xy');
      } else { // погребальные ниши
        wall('ossuaryRack', 'W', -5.2); wall('ossuaryRack', 'W', 5.0);
        wall('ossuaryRack', 'E', -5.2); wall('ossuaryRack', 'E', 5.0);
        wall('ossuaryRack', 'N', 0); wall('shrine', 'S', 0);
        wall('candleStand', 'N', -4.6); wall('candleStand', 'N', 4.6);
        cluster(0, 3.4, [['candleStand', 0, 0, 0]]);
      }
      break;
    case 'lab':
      cluster(-6.8, -4.6, [['alchemyBench', 0, 0, 0], ['stool', 0.2, 0.85, 0]]);
      cluster(6.8, -4.6, [['alchemyBench', 0, 0, Math.PI], ['stool', -0.2, -0.85, 0]]);
      cluster(-6.8, 4.8, [['alchemyBench', 0, 0, 0], ['stool', 0.2, 0.85, 0]]);
      cluster(6.8, 4.8, [['alchemyBench', 0, 0, Math.PI], ['stool', -0.2, -0.85, 0]]);
      wall('shelf', 'N', -7.6); wall('shelf', 'N', 7.6);
      wall('cupboard', 'W', -7.2); wall('cupboard', 'W', 3.4);
      wall('vat', 'N', -3.4); wall('vat', 'N', 3.6);
      wall('shelf', 'E', -8.6); wall('vat', 'E', 6.2);
      break;
    case 'library':
      wall('bookcase', 'W', -6.6); wall('bookcase', 'W', -3.2); wall('bookcase', 'W', 1.4);
      wall('bookcase', 'E', -6.6); wall('bookcase', 'E', -3.2); wall('bookcase', 'E', 5.8);
      wall('bookcase', 'N', -3.2); wall('bookcase', 'N', 3.2);
      wall('bookcase', 'S', 3.0);
      cluster(1.8, 3.0, [['sideTable', 0, 0, 0], ['stool', 0, 0.6, 0]], 'xy');
      cluster(-2.2, -1.2, [['candleStand', 0, 0, 0]], 'xy');
      break;
    case 'cold':
      wall('workbench', 'N', -3.8); wall('workbench', 'N', 3.6);
      wall('workbench', 'S', 0); wall('shelf', 'E', -4.8); wall('crates', 'W', -4.2);
      wall('shelf', 'W', 7.4); wall('candleStand', 'N', 6.2);
      break;
    case 'icehall':
      cluster(-10.6, -5.0, [['iceSpire', 0, 0, 0]], 'xy');
      cluster(10.8, -5.2, [['iceSpire', 0, 0, 0]], 'xy');
      cluster(-10.6, 5.6, [['iceSpire', 0, 0, 0]], 'xy');
      cluster(10.8, 5.4, [['iceSpire', 0, 0, 0]], 'xy');
      cluster(-4.6, -7.4, [['iceSpire', 0, 0, 0]], 'xy');
      cluster(5.6, 7.6, [['iceSpire', 0, 0, 0]], 'xy');
      cluster(14.6, 0.4, [['iceSpire', 0, 0, 0]], 'xy');
      cluster(-14.6, 0.2, [['iceSpire', 0, 0, 0]], 'xy');
      cluster(-13.8, -9.2, [['lanternPost', 0, 0, 0]], 'xy');
      cluster(13.6, 9.4, [['lanternPost', 0, 0, 0]], 'xy');
      break;
    case 'hall':
      if (zoneId === 2) {
        cluster(-10.6, -5.0, [['iceSpire', 0, 0, 0]]); cluster(10.8, -5.2, [['iceSpire', 0, 0, 0]]);
        cluster(-10.6, 5.6, [['iceSpire', 0, 0, 0]]); cluster(10.8, 5.4, [['iceSpire', 0, 0, 0]]);
        cluster(-4.6, -7.4, [['iceSpire', 0, 0, 0]]); cluster(5.6, 7.6, [['iceSpire', 0, 0, 0]]);
        cluster(14.6, 0.4, [['iceSpire', 0, 0, 0]]); cluster(-14.6, 0.2, [['iceSpire', 0, 0, 0]]);
        cluster(-13.8, -9.2, [['lanternPost', 0, 0, 0]]); cluster(13.6, 9.4, [['lanternPost', 0, 0, 0]]);
      } else {
        wall('sarcophagus', 'N', -8.2); wall('sarcophagus', 'N', 8.8);
        wall('sarcophagus', 'S', -8.4); wall('sarcophagus', 'S', 8.6);
        wall('sarcophagus', 'W', -5.2); wall('sarcophagus', 'E', -6.2);
        cluster(-8.2, -5.4, [['sarcophagus', 0, 0, 0]]);
        cluster(8.4, -5.2, [['sarcophagus', 0, 0, 0]]);
        cluster(-8.2, 5.6, [['sarcophagus', 0, 0, 0]]);
        cluster(8.4, 5.8, [['sarcophagus', 0, 0, 0]]);
        cluster(-14.6, 3.8, [['candleStand', 0, 0, 0]]); cluster(14.6, -3.8, [['candleStand', 0, 0, 0]]);
        cluster(-14.8, -6.0, [['candleStand', 0, 0, 0]]); cluster(14.8, 6.2, [['candleStand', 0, 0, 0]]);
      }
      break;
    case 'spirits':
      wall('shrine', 'N', -9.4); wall('shrine', 'N', 9.4);
      wall('shrine', 'W', -9.4); wall('shrine', 'W', -4.6); wall('shrine', 'W', 2.0);
      wall('shrine', 'E', -9.4); wall('shrine', 'E', -4.6); wall('shrine', 'E', 5.2);
      cluster(-13.6, -12.2, [['candleStand', 0, 0, 0]]); cluster(13.6, -12.2, [['candleStand', 0, 0, 0]]);
      cluster(-13.6, 10.4, [['candleStand', 0, 0, 0]]); cluster(13.6, 10.4, [['candleStand', 0, 0, 0]]);
      wall('candleStand', 'S', -8.0); wall('candleStand', 'S', 8.0);
      break;
    case 'ruined': // разрушенные покои
      wall('cupboard', 'N', -6.6); wall('rubble', 'N', 6.8);
      wall('shelf', 'W', -5.8); wall('crates', 'W', 5.2);
      wall('firewood', 'S', 5.8); wall('barrelStack', 'S', -6.4);
      tableSet(4.6, -4.8);
      cluster(-3.6, 4.4, [['rubble', 0, 0, 0.3]], 'xy');
      break;
    case 'bedroom':
      wall('bed', 'N', 5.6); wall('cupboard', 'N', -5.8);
      wall('desk', 'E', -3.2); wall('chair', 'E', -2.2); wall('sideTable', 'N', 2.6);
      wall('firewood', 'S', 6.6); wall('shelf', 'W', 5.8); wall('crates', 'W', -4.6);
      wall('candleStand', 'E', 5.2);
      break;
    case 'study':
      wall('bookcase', 'W', -6.6); wall('bookcase', 'W', -3.6); wall('bookcase', 'W', 2.4); wall('bookcase', 'W', 5.6);
      wall('bookcase', 'N', -6.4); wall('bookcase', 'N', 6.4);
      wall('bookcase', 'E', 4.4); wall('crates', 'S', -6.8);
      cluster(-5.2, 2.4, [['mapTable', 0, 0, 0], ['chair', 0.2, 0.95, Math.PI]]);
      cluster(5.6, -3.2, [['sideTable', 0, 0, 0], ['candleStand', 0.7, -0.3, 0]], 'xy');
      break;
    case 'dining':
      longTableSet(2.6, 0.4, true);
      wall('cupboard', 'E', -4.8); wall('cupboard', 'E', 4.8);
      wall('cupboard', 'N', 6.8); wall('firewood', 'N', 3.6);
      wall('cupboard', 'W', -5.8); wall('crates', 'S', 6.6);
      wall('candleStand', 'N', -6.8); wall('shrine', 'S', -6.2);
      break;
    case 'ante':
      wall('shrine', 'W', -4.4); wall('shrine', 'W', 3.8); wall('shrine', 'N', -7.0);
      wall('shrine', 'E', 3.8); wall('shrine', 'S', 6.4);
      wall('firewood', 'N', 7.0); wall('crates', 'S', -6.6);
      wall('candleStand', 'S', -2.4); wall('candleStand', 'N', -3.8);
      cluster(-5.6, 2.8, [['rubble', 0, 0, 0.2]]);
      break;
    case 'mine':
      // рельсовая линия от южного въезда к северной части зала (визуальная, без коллизий)
      for (const z of [-5.0, -2.3, 0.4, 3.1, 5.8, 8.4]) fixed('rails', 1.5, z, 0);
      cluster(1.5, 6.2, [['cart', 0, 0, 0]]);
      cluster(-8.2, -5.4, [['cart', 0, 0, Math.PI / 2]]);
      cluster(-4.8, -4.0, [['timber', 0, 0, 0]]);
      cluster(7.2, -5.2, [['timber', 0, 0, 0]]);
      cluster(-10.6, -6.6, [['orePile', 0, 0, 0]]);
      cluster(9.8, -7.4, [['orePile', 0, 0, 0]]);
      cluster(-10.4, 4.8, [['orePile', 0, 0, 0]]);
      cluster(9.2, 5.2, [['orePile', 0, 0, 0]]);
      cluster(-11.6, 1.4, [['crates', 0, 0, 0.1]]);
      cluster(-5.6, 7.0, [['lanternPost', 0, 0, 0]]);
      cluster(6.2, -7.2, [['lanternPost', 0, 0, 0]]);
      cluster(-13.2, -3.2, [['timberBroken', 0, 0, 0]]);
      cluster(12.4, 2.4, [['barrelStack', 0, 0, 0]]);
      break;
    case 'flooded':
      fixed('rails', -9.4, 2.0, 0);
      cluster(5.8, -3.8, [['cart', 0, 0, 0.25]]);
      cluster(-7.4, -4.6, [['crates', 0, 0, 0.1]]);
      cluster(-8.6, 0.8, [['timber', 0, 0, Math.PI / 2]]);
      cluster(8.4, 5.2, [['timber', 0, 0, Math.PI / 2]]);
      cluster(-11.8, -6.2, [['lanternPost', 0, 0, 0]]);
      cluster(-3.6, -5.2, [['lanternPost', 0, 0, 0]]);
      cluster(7.8, -5.6, [['orePile', 0, 0, 0]]);
      cluster(-10.2, 4.6, [['orePile', 0, 0, 0]]);
      cluster(10.2, 1.8, [['barrelStack', 0, 0, 0]]);
      break;
    case 'foreman':
      wall('desk', 'N', 4.4); wall('chair', 'N', 4.4, { gap: 0.95 });
      wall('bed', 'E', 2.8); wall('shelf', 'W', -2.4); wall('bookcase', 'N', -4.8);
      wall('crates', 'S', 4.2); wall('firewood', 'W', 3.2); wall('sideTable', 'E', -2.4);
      break;
    case 'pump':
      cluster(3.0, 0.2, [['pump', 0, 0, 0]]);
      wall('shelf', 'E', -4.8); wall('shelf', 'E', 4.6);
      wall('crates', 'S', 4.8); wall('cupboard', 'N', 4.8); wall('crates', 'W', -5.2);
      wall('barrelStack', 'W', 6.0);
      break;
    case 'cartshed':
      for (const x of [-2.0, 2.8]) for (const z of [-6.4, -3.7, 2.4, 5.1]) fixed('rails', x, z, 0);
      cluster(-2.0, -4.4, [['cart', 0, 0, 0]]);
      cluster(2.8, 2.4, [['cart', 0, 0, 0]]);
      wall('workbench', 'N', -3.8); wall('cupboard', 'N', 4.2);
      wall('crates', 'E', -2.4); wall('barrelStack', 'E', 5.2);
      cluster(-6.8, 6.8, [['orePile', 0, 0, 0]]); cluster(6.8, -6.6, [['orePile', 0, 0, 0]]);
      cluster(-6.2, -7.2, [['lanternPost', 0, 0, 0]]);
      break;
    case 'vestibule':
      wall('armorStand', 'N', -9.0); wall('armorStand', 'N', 9.0);
      wall('shrine', 'W', 0); wall('shrine', 'E', 0);
      for (const x of [-12.0, -6.2, 6.2, 12.0]) wall('bench', 'S', x);
      wall('candleStand', 'N', -4.2); wall('candleStand', 'N', 4.2);
      wall('candleStand', 'S', -15.0); wall('candleStand', 'S', 15.0);
      break;
    case 'throne':
      wall('shrine', 'N', -15.9); wall('shrine', 'N', 15.9);
      wall('shrine', 'S', -15.9); wall('shrine', 'S', 15.9);
      wall('armorStand', 'N', -9.9); wall('armorStand', 'N', 14.1);
      wall('shrine', 'W', -8.2); wall('shrine', 'W', 8.4);
      wall('shrine', 'E', -8.4); wall('shrine', 'E', 7.6);
      break;
    case 'shrine':
      wall('shrine', 'N', 0); wall('shrine', 'S', 0);
      wall('candleStand', 'N', 1.8); wall('candleStand', 'S', 1.8);
      break;
    default:
      break;
  }
  return groups;
}

// ---------------- Планировщик зоны ----------------
export function planZoneLayout(zone, def, structural) {
  // контентные твёрдые тела (сундуки, алтари, статуи, тайник, трон, лор-объекты)
  const contentSolids = [];
  let cn = 1;
  const cpush = (o) => contentSolids.push({ id: `cs${cn++}`, kind: 'content', source: 'content', blocksMove: true, blocksSight: false, blocksProjectile: true, ry: 0, ...o });
  const c = zone.content;
  for (const ch of c.chests) cpush({ shape: 'circle', source: 'chest', x: ch.x, z: ch.z, r: 0.34, baseY: ch.y || 0, top: (ch.y || 0) + 0.7, blocksSight: false });
  for (const a of c.altars) cpush({ shape: 'circle', source: 'altar', x: a.x, z: a.z, r: 0.48, baseY: a.y || 0, top: (a.y || 0) + 1.85, blocksSight: true });
  for (const s of c.statues) cpush({ shape: 'circle', source: 'statue', x: s.x, z: s.z, r: 0.48, baseY: s.y || 0, top: (s.y || 0) + 1.78, blocksSight: true });
  if (c.cache) cpush({ shape: 'box', source: 'cache', x: c.cache.x, z: c.cache.z, hx: 0.78, hz: 0.56, baseY: c.cache.y || 0, top: (c.cache.y || 0) + 1.2, blocksSight: false });
  for (const pr of c.props) {
    if (pr.type === 'throne') cpush({ shape: 'box', source: 'throne', x: pr.x, z: pr.z, hx: 1.62, hz: 1.08, baseY: pr.y || 0, top: (pr.y || 0) + 3.4, blocksSight: true });
  }
  for (const lo of c.lore || []) {
    const m = LORE_SOLID[lo.kind] || LORE_SOLID.plaque;
    const ri = zone.roomAt[lo.cy * zone.w + lo.cx];
    const r = ri >= 0 ? zone.rooms[ri] : null;
    if (r) lo.ry = Math.atan2((r.x + r.w / 2) * CELL - lo.x, (r.y + r.h / 2) * CELL - lo.z);
    else lo.ry = 0;
    cpush({ shape: 'box', source: 'lore', x: lo.x, z: lo.z, hx: m.hw, hz: m.hd, ry: lo.ry, baseY: lo.y || 0, top: (lo.y || 0) + m.top, blocksSight: m.sight });
  }

  // запретные клетки для мебели: объекты игры, двери комнат, старт босса
  const reserved = new Set();
  const addCell = (o) => { if (o && o.cx != null) reserved.add(`${o.cx},${o.cy}`); };
  [c.spawn, c.exit, c.backExit, ...c.pickups, ...c.chests, ...c.altars, ...c.statues, c.cache, ...c.props, ...c.barriers, ...c.enemies, ...(c.lore || [])].forEach(addCell);
  if (zone.bossStart) addCell(zone.bossStart);
  // Дверные клетки и их 8 соседей — свободная зона прохода (мебель туда не ставится).
  for (const r of zone.rooms) {
    for (let cy = r.y; cy < r.y + r.h; cy++) for (let cx = r.x; cx < r.x + r.w; cx++) {
      let door = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx >= r.x && nx < r.x + r.w && ny >= r.y && ny < r.y + r.h) continue;
        if (nx >= 0 && ny >= 0 && nx < zone.w && ny < zone.h && zone.grid[ny * zone.w + nx] === 1) { door = true; break; }
      }
      if (!door) continue;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) reserved.add(`${cx + dx},${cy + dy}`);
    }
  }
  const torchPts = (c.torches || []).map((t) => ({ x: t.x, z: t.z }));
  const isFixedSmallKind = (k) => ['rails', 'candleStand', 'sideTable', 'stool', 'chair', 'sacks'].includes(k);

  const allBaseSolids = [...structural, ...contentSolids];
  const basePrep = allBaseSolids.map((s) => ({ s, reach: s.shape === 'circle' ? s.r : Math.hypot(s.hx || 0, s.hz || 0) }));

  // Проверка допустимости предмета в точке (x,z).
  const itemFits = (it, x, z, placed, ignoreContent) => {
    const meta = PROP_META[it.kind]; if (!meta) return null;
    const room = it.room;
    const rx0 = room.x * CELL, rz0 = room.y * CELL, rx1 = (room.x + room.w) * CELL, rz1 = (room.y + room.h) * CELL;
    const cs = Math.cos(it.ry), sn = Math.sin(it.ry);
    const rFoot = Math.hypot(meta.hw, meta.hd);
    const corners = [[meta.hw, meta.hd], [meta.hw, -meta.hd], [-meta.hw, meta.hd], [-meta.hw, -meta.hd]].map(([lx, lz]) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs]);
    for (const [px, pz] of corners) if (px < rx0 + 0.06 || px > rx1 - 0.06 || pz < rz0 + 0.06 || pz > rz1 - 0.06) return null;
    const solid = meta.solid !== false;
    const cxs = corners.map((q) => q[0]), czs = corners.map((q) => q[1]);
    const minCx = Math.max(0, Math.floor(Math.min(...cxs) / CELL)), maxCx = Math.min(zone.w - 1, Math.floor(Math.max(...cxs) / CELL));
    const minCy = Math.max(0, Math.floor(Math.min(...czs) / CELL)), maxCy = Math.min(zone.h - 1, Math.floor(Math.max(...czs) / CELL));
    if (solid && !ignoreContent) {
      for (let cy = minCy; cy <= maxCy; cy++) for (let cx = minCx; cx <= maxCx; cx++) {
        if (!reserved.has(`${cx},${cy}`)) continue;
        if (obbIntersectsRect(x, z, meta.hw, meta.hd, it.ry, cx * CELL, cy * CELL, (cx + 1) * CELL, (cy + 1) * CELL)) return null;
      }
    }
    // столкновение с архитектурой/контентом и уже поставленной мебелью (с быстрым отсевом по габаритам)
    const foot = { shape: 'box', x, z, hx: meta.hw, hz: meta.hd, ry: it.ry };
    const colliders = meta.colliders ? meta.colliders.map((cl) => {
      if (cl.shape === 'circle') { const c = Math.cos(it.ry), s = Math.sin(it.ry); return { shape: 'circle', x: x + cl.x * c + cl.z * s, z: z - cl.x * s + cl.z * c, r: cl.r, ry: 0 }; }
      return { shape: 'box', x: x + cl.x * cs + cl.z * sn, z: z - cl.x * sn + cl.z * cs, hx: cl.hx, hz: cl.hz, ry: it.ry + (cl.ry || 0) };
    }) : [foot];
    const clear = solid ? 0.06 : 0.02;
    for (const e of basePrep) {
      const s = e.s, lim = e.reach + rFoot + clear;
      if (Math.abs(x - s.x) > lim || Math.abs(z - s.z) > lim) continue;
      if (colliderHits(foot, s, clear)) return null;
    }
    for (const e of placed) {
      const s = e.s, lim = e.reach + rFoot + 0.06;
      if (Math.abs(x - s.x) > lim || Math.abs(z - s.z) > lim) continue;
      if (colliderHits(foot, s, solid || e.strong ? 0.05 : 0.01)) return null;
    }
    // факелы на стенах: не ставить мебель вплотную к факелу
    if (solid) for (const tp of torchPts) if (Math.abs(x - tp.x) < rFoot + 0.4 && Math.abs(z - tp.z) < rFoot + 0.4 && solidContainsPoint(foot, tp.x, tp.z, 0.22)) return null;
    return { solid, colliders, foot, reach: rFoot };
  };

  // Собственно расстановка.
  const placedProps = [];
  const placedFeet = [];
  const propSolids = [];
  let pn = 1;
  const applyGroup = (group, sx, sz, room, roomCX, roomCZ) => {
    // подготовить записи
    const items = group.items.map((it) => ({ ...it, room, x: roomCX + it.dx + sx, z: roomCZ + it.dz + sz }));
    const checks = [];
    for (const it of items) {
      const meta = PROP_META[it.kind]; if (!meta) return null;
      const fits = itemFits(it, it.x, it.z, placedFeet, group.fixed);
      if (!fits) return null;
      checks.push({ it, ...fits });
    }
    // проверить и внутри группы (мелкие стулья/лавки не должны пересекаться с собственной мебелью)
    for (let i = 0; i < checks.length; i++) for (let j = i + 1; j < checks.length; j++) {
      if (colliderHits(checks[i].foot, checks[j].foot, 0.005)) return null;
    }
    return checks;
  };

  const groupsByRoom = [];
  for (const r of zone.rooms) {
    if (r.isSecret) continue;
    const groups = buildTemplate(r, zone.id);
    const roomCX = (r.x + r.w / 2) * CELL, roomCZ = (r.y + r.h / 2) * CELL;
    for (const g of groups) {
      const shiftModes = g.shift || 'xy';
      let shifts;
      if (g.fixed) shifts = [[0, 0]];
      else {
        const ax = [0, -3, 3, -1.5, 1.5, -4.5, 4.5, -6, 6];
        if (shiftModes === 'x') shifts = ax.map((v) => [v, 0]);
        else if (shiftModes === 'z') shifts = ax.map((v) => [0, v]);
        else {
          shifts = [];
          for (const a of [0, -3, 3, -1.5, 1.5, -4.5, 4.5]) for (const b of [0, -3, 3, -1.5, 1.5]) shifts.push([a, b]);
          shifts.sort((p, q) => Math.abs(p[0]) + Math.abs(p[1]) - (Math.abs(q[0]) + Math.abs(q[1])));
        }
      }
      let chosen = null;
      for (const [sx, sz] of shifts) {
        const checks = applyGroup(g, sx, sz, r, roomCX, roomCZ);
        if (checks) { chosen = checks; break; }
      }
      if (!chosen) continue;
      for (const chk of chosen) {
        const it = chk.it;
        const prop = { id: `pr_${zone.id}_${pn++}`, kind: it.kind, x: it.x, z: it.z, ry: it.ry, room: r.id, solid: chk.solid };
        placedProps.push(prop);
        for (const cl of chk.colliders) {
          const col = { ...cl, baseY: heightAtRaw(zone, it.x, it.z), top: heightAtRaw(zone, it.x, it.z) + (PROP_META[it.kind].top || 1), blocksMove: chk.solid, blocksSight: chk.solid && !!PROP_META[it.kind].sight, blocksProjectile: true, kind: 'prop', source: it.kind, propId: prop.id, groupId: groupsByRoom.length };
          propSolids.push({ id: `ps_${zone.id}_${propSolids.length + 1}`, ...col });
        }
        placedFeet.push({ s: chk.foot, reach: chk.reach, strong: chk.solid, propId: prop.id, groupId: groupsByRoom.length });
      }
      groupsByRoom.push(placedProps.slice(-chosen.length).map((p) => p.id));
    }
  }

  // Проверка связности с твёрдыми телами; при редкой блокировке снимаем последние группы с твёрдыми предметами.
  const spawn = c.spawn;
  // Враги не входят в проверку связности: их точки при необходимости переносятся в свободные клетки после расстановки.
  const targetObjs = [c.exit, c.backExit, ...c.pickups, ...c.chests, ...c.altars, ...c.statues, c.cache, ...c.props, ...(c.lore || [])].filter(Boolean);
  let finalProps = placedProps, finalSolids = [...allBaseSolids, ...propSolids];
  const groupIds = groupsByRoom.map((ids) => new Set(ids));
  const propsByGroup = new Map();
  for (const p of placedProps) {
    const gid = propSolids.find((s) => s.propId === p.id)?.groupId ?? -1;
    if (gid >= 0) { if (!propsByGroup.has(gid)) propsByGroup.set(gid, []); propsByGroup.get(gid).push(p.id); }
  }
  let debugMissing = [];
  const validLayout = (props, solids) => {
    debugMissing = [];
    const tmp = { ...zone, solids };
    const blocked = computeSolidCellSet(tmp);
    const w = zone.w, h = zone.h;
    const okCell = (cx, cy) => cx >= 0 && cy >= 0 && cx < w && cy < h && zone.grid[cy * w + cx] === 1 && !blocked.has(`${cx},${cy}`);
    const sc = [spawn.cx, spawn.cy];
    if (!okCell(sc[0], sc[1])) { debugMissing.push('spawn'); return false; }
    const seen = new Uint8Array(w * h); const st = [sc[1] * w + sc[0]]; seen[st[0]] = 1;
    while (st.length) {
      const cur = st.pop(), cx = cur % w, cy = (cur / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy; if (!okCell(nx, ny)) continue;
        const n = ny * w + nx; if (!seen[n]) { seen[n] = 1; st.push(n); }
      }
    }
    for (const o of targetObjs) {
      let found = false;
      for (let dy = -1; dy <= 1 && !found; dy++) for (let dx = -1; dx <= 1 && !found; dx++) {
        const nx = o.cx + dx, ny = o.cy + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (seen[n] && (dx === 0 && dy === 0 ? !blocked.has(`${nx},${ny}`) : true)) found = true;
      }
      if (!found) { debugMissing.push((o.id || o.type || '?') + '@' + o.cx + ',' + o.cy); return false; }
    }
    return true;
  };
  let guard = 0;
  const removedProps = [];
  while (guard++ < 80) {
    if (validLayout(finalProps, finalSolids)) break;
    // Адресное удаление: сначала группа в комнате проблемного объекта, иначе последняя группа с твёрдым предметом.
    const missId = (debugMissing[0] || '').split('@')[0];
    let missRoom = null;
    const target = targetObjs.find((o) => (o.id || o.type || '?') === missId);
    if (target) {
      const ri = zone.roomAt[target.cy * zone.w + target.cx];
      if (ri >= 0 && zone.rooms[ri]) missRoom = zone.rooms[ri].id;
    }
    let pickGid = -1;
    for (const pass of [missRoom, null]) {
      for (let gid = groupsByRoom.length - 1; gid >= 0 && pickGid < 0; gid--) {
        const ids = propsByGroup.get(gid); if (!ids || !ids.length) continue;
        if (!finalSolids.some((s) => s.propId && ids.includes(s.propId))) continue;
        if (pass && !finalProps.some((p) => ids.includes(p.id) && p.room === pass)) continue;
        pickGid = gid;
      }
      if (pickGid >= 0) break;
    }
    if (pickGid < 0) break;
    const ids = propsByGroup.get(pickGid);
    const idSet = new Set(ids);
    for (const p of finalProps) if (idSet.has(p.id)) removedProps.push(p.room + ':' + p.kind);
    finalProps = finalProps.filter((p) => !idSet.has(p.id));
    finalSolids = finalSolids.filter((s) => !(s.propId && idSet.has(s.propId)));
    propsByGroup.delete(pickGid);
  }
  zone.props = finalProps;
  zone.solids = finalSolids;
  zone.solidCells = computeSolidCellSet(zone);
  // Враги не должны стоять в клетках, занятых центрами твёрдых объектов (мебель/койки у стен): переносим в ближайшую свободную клетку своей комнаты.
  for (const e of c.enemies) {
    if (!zone.solidCells.has(`${e.cx},${e.cy}`)) continue;
    const r = zone.roomById[e.room];
    let best = null, bd = Infinity;
    if (r) {
      for (let cy = r.y; cy < r.y + r.h; cy++) for (let cx = r.x; cx < r.x + r.w; cx++) {
        if (zone.solidCells.has(`${cx},${cy}`)) continue;
        const d = (cx - e.cx) * (cx - e.cx) + (cy - e.cy) * (cy - e.cy);
        if (d < bd) { bd = d; best = [cx, cy]; }
      }
    }
    if (best) {
      e.cx = best[0]; e.cy = best[1];
      e.x = e.cx * CELL + CELL / 2; e.z = e.cy * CELL + CELL / 2;
      e.y = zone.floorY ? (zone.floorY[e.cy * zone.w + e.cx] || 0) : 0;
    }
  }
  return { props: finalProps, solids: finalSolids, removed: removedProps, placedCount: placedProps.length };
}
