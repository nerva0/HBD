// Генерация карты HBD 0.5.0: комнаты с высотами/потолками, сдвиги по сиду, коридоры-рампы,
// обходные связи, секретные комнаты, барьеры на коридорах, факелы и лут.
import { CELL, WALL_H } from '../data/config.js?v=045';
import { roomCell } from '../data/zones.js?v=045';
import { LORE } from '../data/lore.js?v=045';
import { collectStructural, planZoneLayout } from './layout.js?v=045';

export const SOLID = 0;
export const FLOOR = 1;

export function idxOf(w, cx, cy) { return cy * w + cx; }

function roomsOverlap(a, b, margin = 1) {
  return a.x < b.x + b.w + margin && a.x + a.w + margin > b.x && a.y < b.y + b.h + margin && a.y + a.h + margin > b.y;
}

function roomElev(r) { return Number.isFinite(r.elev) ? r.elev : 0; }
function roomCeilAbs(r) { return roomElev(r) + (Number.isFinite(r.ceil) ? r.ceil : WALL_H); }

// Сдвиг не-фиксированных комнат на ±1 клетку по сиду (с зазором в стену между комнатами).
function layoutRooms(def, streams) {
  const rooms = def.rooms.map((r) => ({ ...r }));
  const shifts = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    if (r.fixed || r.locked || r.w >= (def.w - 6) || r.h >= (def.h - 6)) continue;
    // Перемешиваем порядок сдвигов сидом.
    const order = shifts.slice();
    for (let k = order.length - 1; k > 0; k--) {
      const j = Math.floor(streams.map.float() * (k + 1));
      [order[k], order[j]] = [order[j], order[k]];
    }
    const base = { x: r.x, y: r.y };
    for (const [dx, dy] of order) {
      if (!dx && !dy) continue;
      const nx = base.x + dx, ny = base.y + dy;
      if (nx < 1 || ny < 1 || nx + r.w > def.w - 1 || ny + r.h > def.h - 1) continue;
      const cand = { ...r, x: nx, y: ny };
      let clash = false;
      for (let j = 0; j < rooms.length; j++) {
        if (j === i) continue;
        if (roomsOverlap(cand, rooms[j], 1)) { clash = true; break; }
      }
      if (!clash) { r.x = nx; r.y = ny; break; }
    }
  }
  return rooms;
}

// До двух секретных комнат из списка кандидатов: выбор по сиду, без пересечений с уже размещёнными.
function chooseSecretRooms(def, rooms, streams, maxCount = 2) {
  const cands = def.secretRooms || [];
  if (!cands.length) return [];
  const start = Math.floor(streams.map.float() * cands.length);
  const picked = [];
  for (let k = 0; k < cands.length && picked.length < maxCount; k++) {
    const c = cands[(start + k) % cands.length];
    if (c.x < 1 || c.y < 1 || c.x + c.w > def.w - 1 || c.y + c.h > def.h - 1) continue;
    if (rooms.some((r) => roomsOverlap(c, r, 1))) continue;
    const added = { ...c, isSecret: true };
    picked.push(added);
    rooms.push(added); // чтобы следующая секретная комната не пересеклась с этой
  }
  return picked;
}

export function generateZone(def, streams) {
  const w = def.w, h = def.h;
  const grid = new Uint8Array(w * h);
  const floorY = new Float32Array(w * h);
  const ceilY = new Float32Array(w * h);
  const gradX = new Float32Array(w * h);
  const gradZ = new Float32Array(w * h);
  const roomAt = new Int16Array(w * h).fill(-1);
  const secretMask = new Uint8Array(w * h);
  const cellSecret = new Int16Array(w * h).fill(-1);
  for (let i = 0; i < w * h; i++) ceilY[i] = WALL_H;

  const warnings = [];
  const rooms = layoutRooms(def, streams);
  const roomById = {};
  for (const r of rooms) roomById[r.id] = r;

  const inBounds = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const idx = (x, y) => y * w + x;
  const isFloor = (x, y) => inBounds(x, y) && grid[idx(x, y)] === FLOOR;
  const roomAtCell = (x, y) => (inBounds(x, y) ? roomAt[idx(x, y)] : -1);

  function carveRoom(r, ri, isSecret = false, sIdx = -1) {
    const gy = roomElev(r), cy = roomCeilAbs(r);
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (!inBounds(x, y) || x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1) continue;
        const i = idx(x, y);
        grid[i] = FLOOR;
        roomAt[i] = ri;
        floorY[i] = gy;
        ceilY[i] = cy;
        gradX[i] = 0; gradZ[i] = 0;
        if (isSecret) { secretMask[i] = 1; cellSecret[i] = sIdx; }
      }
    }
  }

  // 1. Основные комнаты
  rooms.forEach((r, i) => carveRoom(r, i));

  const pathCells = (a, b, pref) => {
    const ax = a.x + Math.floor(a.w / 2), ay = a.y + Math.floor(a.h / 2);
    const bx = b.x + Math.floor(b.w / 2), by = b.y + Math.floor(b.h / 2);
    const hFirst = pref === 'h' ? true : pref === 'v' ? false : streams.map.chance(0.5);
    const path = [];
    if (hFirst) {
      const sx = Math.sign(bx - ax), sy = Math.sign(by - ay);
      for (let x = ax; ; x += sx) { path.push([x, ay]); if (x === bx) break; }
      for (let y = ay + sy; ; y += sy) { if (sy === 0) break; path.push([bx, y]); if (y === by) break; }
    } else {
      const sx = Math.sign(bx - ax), sy = Math.sign(by - ay);
      for (let y = ay; ; y += sy) { path.push([ax, y]); if (y === by) break; }
      for (let x = ax + sx; ; x += sx) { if (sx === 0) break; path.push([x, by]); if (x === bx) break; }
    }
    return path;
  };

  const carvedLinks = [];
  const linkCells = new Map();

  function carveLink(a, b, pref, key, secret = false, sIdx = -1) {
    if (!a || !b) return [];
    const path = pathCells(a, b, pref);
    const n = Math.max(1, path.length - 1);
    const eA = roomElev(a), eB = roomElev(b);
    const cA = roomCeilAbs(a), cB = roomCeilAbs(b);
    const cells = [];
    path.forEach(([x, y], k) => {
      if (!inBounds(x, y) || x <= 0 || y <= 0 || x >= w - 1 || y >= h - 1) return;
      const i = idx(x, y);
      if (roomAtCell(x, y) >= 0) return; // внутри комнаты — её собственный пол/высота
      const t = k / n;
      cells.push({ x, y });
      if (grid[i] !== FLOOR) {
        grid[i] = FLOOR;
        const fy = eA + (eB - eA) * t;
        const cy = Math.max(fy + 2.6, cA + (cB - cA) * t);
        floorY[i] = fy; ceilY[i] = cy;
        if (secret) { secretMask[i] = 1; cellSecret[i] = sIdx; }
      }
    });
    if (key) linkCells.set(key, cells);
    return cells;
  }

  // 2. Коридоры основных связей (часть связей — обходные, включаются по сиду)
  const activeLinks = [];
  for (const lk of def.links) {
    const [aId, bId, pref, chance] = lk;
    if (chance != null && streams.map.float() >= chance) continue;
    const a = roomById[aId], b = roomById[bId];
    if (!a || !b) continue;
    carveLink(a, b, pref, `${aId}|${bId}`, false);
    activeLinks.push([aId, bId]);
  }

  // 3. Секретные комнаты (1–2 по сиду) + узкие скрытые проходы
  const secretRooms = [];
  // Базовая раскладка комнат нужна для проверки пересечений; секретные добавляем поверх.
  const layoutRoomsList = rooms.slice();
  const picks = chooseSecretRooms(def, layoutRoomsList, streams, 2);
  for (const secretPick of picks) {
    const ri = rooms.length;
    rooms.push(secretPick);
    roomById[secretPick.id] = secretPick;
    const sIdx = secretRooms.length;
    carveRoom(secretPick, ri, true, sIdx);
    const parent = roomById[secretPick.parent];
    if (parent) carveLink(parent, secretPick, undefined, `${parent.id}|${secretPick.id}`, true, sIdx);
    secretRooms.push({
      index: sIdx, id: secretPick.id, name: secretPick.name || 'Секретная комната',
      parent: secretPick.parent, cx: secretPick.x + Math.floor(secretPick.w / 2), cy: secretPick.y + Math.floor(secretPick.h / 2),
      x: secretPick.x, y: secretPick.y, w: secretPick.w, h: secretPick.h,
    });
  }

  // 4. Градиенты пола в коридорах-рампах
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = idx(x, y);
      if (grid[i] !== FLOOR || roomAt[i] >= 0) continue;
      const hC = floorY[i];
      const hL = isFloor(x - 1, y) ? floorY[idx(x - 1, y)] : null;
      const hR = isFloor(x + 1, y) ? floorY[idx(x + 1, y)] : null;
      const hN = isFloor(x, y - 1) ? floorY[idx(x, y - 1)] : null;
      const hS = isFloor(x, y + 1) ? floorY[idx(x, y + 1)] : null;
      if (hL != null && hR != null) gradX[i] = (hR - hL) / (2 * CELL);
      else if (hR != null) gradX[i] = (hR - hC) / CELL;
      else if (hL != null) gradX[i] = (hC - hL) / CELL;
      if (hN != null && hS != null) gradZ[i] = (hS - hN) / (2 * CELL);
      else if (hS != null) gradZ[i] = (hS - hC) / CELL;
      else if (hN != null) gradZ[i] = (hC - hN) / CELL;
      if (Math.abs(gradX[i]) < 1e-5) gradX[i] = 0;
      if (Math.abs(gradZ[i]) < 1e-5) gradZ[i] = 0;
    }
  }

  function heightAt(x, z) {
    const cx = Math.floor(x / CELL), cy = Math.floor(z / CELL);
    if (!isFloor(cx, cy)) return 0;
    const i = idx(cx, cy);
    let y = floorY[i];
    if (gradX[i] || gradZ[i]) {
      const fx = x - (cx * CELL + CELL / 2), fz = z - (cy * CELL + CELL / 2);
      y += gradX[i] * fx + gradZ[i] * fz;
    }
    return y;
  }

  const occupied = new Set();
  const inRoom = (r, cx, cy) => cx >= r.x && cx < r.x + r.w && cy >= r.y && cy < r.y + r.h;

  // Особые пропсы занимают клетки заранее
  for (const pr of def.props || []) {
    const [px, py] = pr.cell;
    occupied.add(`${px},${py}`);
  }

  // Клетка комнаты в зоне двери: 3×3 вокруг каждой дверной клетки (соседней с коридором вне комнаты).
  // Контент и планировочная мебель не должны перекрывать дверь и шаг от неё.
  function isDoorCell(r, x, y) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const qx = x + dx, qy = y + dy;
        if (!inRoom(r, qx, qy)) continue;
        for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = qx + ex, ny = qy + ey;
          if (inRoom(r, nx, ny)) continue;
          if (isFloor(nx, ny) && roomAtCell(nx, ny) < 0) return true;
        }
      }
    }
    return false;
  }
  const cellFree = (r, x, y) => !occupied.has(`${x},${y}`) && !isDoorCell(r, x, y);

  // Свободная клетка внутри комнаты рядом с желаемой (без пересечений с другими объектами и дверями).
  function freeCell(roomId, fx, fy, label) {
    const r = roomById[roomId];
    if (!r) { warnings.push(`нет комнаты ${roomId} (${label})`); return [1, 1]; }
    const [tx, ty] = roomCell(r, fx, fy);
    if (cellFree(r, tx, ty)) { occupied.add(`${tx},${ty}`); return [tx, ty]; }
    let best = null;
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (!cellFree(r, x, y)) continue;
        const d = Math.abs(x - tx) * 4 + Math.abs(y - ty) * 3;
        if (!best || d < best.d) best = { x, y, d };
      }
    }
    if (!best) { warnings.push(`нет места в комнате ${roomId} (${label})`); return [tx, ty]; }
    occupied.add(`${best.x},${best.y}`);
    return [best.x, best.y];
  }
  function pos(cx, cy) {
    const x = cx * CELL + CELL * 0.5, z = cy * CELL + CELL * 0.5;
    return { cx, cy, x, z, y: heightAt(x, z) };
  }

  const content = {
    spawn: null, exit: null, backExit: null, pickups: [], chests: [], enemies: [], altars: [],
    statues: [], cache: null, props: [], barriers: [], torches: [], lore: [],
  };

  // 5. Спавн
  {
    const [cx, cy] = freeCell(def.spawn.room, def.spawn.fx, def.spawn.fy, 'spawn');
    content.spawn = { ...pos(cx, cy), room: def.spawn.room };
  }

  // 6. Выходы
  if (def.exit) {
    const [cx, cy] = freeCell(def.exit.room, def.exit.fx, def.exit.fy, 'exit');
    content.exit = { ...pos(cx, cy), room: def.exit.room, toZone: def.exit.toZone, label: def.exit.label, dir: 'forward' };
  }
  if (def.backExit) {
    const [cx, cy] = freeCell(def.backExit.room, def.backExit.fx, def.backExit.fy, 'backExit');
    content.backExit = { ...pos(cx, cy), room: def.backExit.room, toZone: def.backExit.toZone, label: def.backExit.label, dir: 'back' };
  }

  // 7. Находки
  for (const p of def.pickups) {
    const [cx, cy] = freeCell(p.room, p.fx, p.fy, p.id);
    content.pickups.push({ ...p, ...pos(cx, cy) });
  }

  // 7b. Осматриваемые объекты лора
  for (const l of def.lore || []) {
    const [cx, cy] = freeCell(l.room, l.fx, l.fy, l.id);
    const loreMeta = LORE[l.id] || {};
    content.lore.push({ ...l, kind: loreMeta.kind || l.kind || 'plaque', ...pos(cx, cy) });
  }

  // 8. Сундуки + лут (по сиду)
  let chestCounter = 0;
  for (const c of def.chests) {
    const [cx, cy] = freeCell(c.room, c.fx, c.fy, c.id);
    chestCounter++;
    const roll = streams.loot.float();
    let item = 'none', amount = 0;
    if (roll < 0.32) { item = 'medkit'; amount = 1; }
    else if (roll < 0.64) { item = 'ammo'; amount = streams.loot.int(2, 4); }
    const souls = streams.loot.int(12, 28);
    content.chests.push({ ...c, ...pos(cx, cy), loot: { souls, item, amount } });
  }

  // 9. Алтари
  for (const a of def.altars) {
    const [cx, cy] = freeCell(a.room, a.fx, a.fy, a.id);
    content.altars.push({ ...a, ...pos(cx, cy) });
  }

  // 10. Статуи
  for (const s of def.statues) {
    const [cx, cy] = freeCell(s.room, s.fx, s.fy, s.id);
    content.statues.push({ ...s, ...pos(cx, cy), active: false });
  }

  // 11. Тайник короля
  if (def.cache) {
    const [cx, cy] = freeCell(def.cache.room, def.cache.fx, def.cache.fy, def.cache.id);
    content.cache = { ...def.cache, ...pos(cx, cy) };
  }

  // 12. Особые пропсы (трон, печать)
  for (const pr of def.props || []) {
    const [cx, cy] = pr.cell;
    content.props.push({ ...pr, ...pos(cx, cy) });
  }

  // 13. Враги
  for (const e of def.enemies) {
    const [cx, cy] = freeCell(e.room, e.fx, e.fy, e.id);
    content.enemies.push({ ...e, ...pos(cx, cy) });
  }

  // 14. Барьеры: явная клетка или коридор связи (первая/последняя клетка)
  for (const b of def.barriers || []) {
    let cx, cy;
    if (Array.isArray(b.cell)) { [cx, cy] = b.cell; }
    else if (Array.isArray(b.link)) {
      const cells = linkCells.get(`${b.link[0]}|${b.link[1]}`) || [];
      const pick = b.side === 'from' ? cells[0] : cells[cells.length - 1];
      if (pick) { cx = pick.x; cy = pick.y; }
    }
    if (cx == null || cy == null || !isFloor(cx, cy)) {
      warnings.push(`барьер ${b.id} не на полу`);
      const r = rooms[0];
      cx = r.x + Math.floor(r.w / 2); cy = r.y + Math.floor(r.h / 2);
    }
    content.barriers.push({ ...b, id: b.id, type: b.type, ...pos(cx, cy) });
  }

  // 15. Добыча секретных комнат (необязательная, не влияет на 20/34 сундука и сюжет)
  if (secretRooms.length && def.secretLoot) {
    const amount = def.secretLoot.amount || 30;
    secretRooms.forEach((sr, idx) => {
      const key = `${sr.cx},${sr.cy}`;
      if (!occupied.has(key)) occupied.add(key);
      content.pickups.push({
        id: idx === 0 ? `p_secret_${def.id}` : `p_secret_${def.id}_${idx}`, kind: 'souls', ref: 'souls', amount,
        room: sr.id, secretRoom: sr.id, ...pos(sr.cx, sr.cy),
      });
    });
  }

  // 16. Стартовая точка босса
  let bossStart = null;
  if (def.bossStart) {
    const [cx, cy] = def.bossStart;
    if (!isFloor(cx, cy)) warnings.push('bossStart не на полу');
    bossStart = { ...pos(cx, cy) };
  }

  // 17. Факелы на клетках пола у стен (кроме секретных комнат/проходов)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = idx(x, y);
      if (grid[i] !== FLOOR || secretMask[i]) continue;
      if ((x + y) % 4 !== 0) continue;
      let wx = 0, wy = 0;
      if (!isFloor(x + 1, y)) wx = 1;
      else if (!isFloor(x - 1, y)) wx = -1;
      else if (!isFloor(x, y + 1)) wy = 1;
      else if (!isFloor(x, y - 1)) wy = -1;
      else continue;
      if (streams.map.float() < 0.18) continue;
      const p = pos(x, y);
      const tx = p.x + wx * (CELL * 0.5 - 0.22), tz = p.z + wy * (CELL * 0.5 - 0.22);
      content.torches.push({
        cx: x, cy: y, x: tx, z: tz, wx, wy, y2: heightAt(tx, tz) + 2.55, y: heightAt(tx, tz),
      });
    }
  }

  // 18. Список клеток пола
  const floorCells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (grid[idx(x, y)] === FLOOR) floorCells.push({ x, y });

  const zone = {
    def, id: def.id, key: def.key, name: def.name, palette: def.palette,
    w, h, grid, floorY, ceilY, gradX, gradZ, roomAt, secretMask, cellSecret,
    rooms, roomById, activeLinks, secretRooms,
    floorCells, content, bossStart, warnings, chestCount: chestCounter,
    props: [], solids: [], solidCells: new Set(),
  };
  // 19. Планировка обстановки и твёрдых тел (мебель/архитектура/контент) — единый источник для рендера и навигации.
  const structural = collectStructural(zone, def);
  planZoneLayout(zone, def, structural);
  return zone;
}
