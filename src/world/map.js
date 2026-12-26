// Генерация карты зоны: комнаты вручную + процедурные коридоры/лут/декор по сиду.
import { CELL } from '../data/config.js?v=042';
import { roomCell } from '../data/zones.js?v=042';

export const SOLID = 0;
export const FLOOR = 1;

export function idxOf(w, cx, cy) { return cy * w + cx; }

export function generateZone(def, streams) {
  const w = def.w, h = def.h;
  const grid = new Uint8Array(w * h); // 0 = стена, 1 = пол
  const roomById = {};
  for (const r of def.rooms) roomById[r.id] = r;

  // 1. Комнаты
  for (const r of def.rooms) {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (x > 0 && y > 0 && x < w - 1 && y < h - 1) grid[idxOf(w, x, y)] = FLOOR;
      }
    }
  }

  // 2. Коридоры между комнатами (маршрут H-first / V-first — процедурно)
  const corridorCells = [];
  for (const link of def.links) {
    const a = roomById[link[0]], b = roomById[link[1]];
    const pref = link[2];
    const ax = a.x + (a.w >> 1), ay = a.y + (a.h >> 1);
    const bx = b.x + (b.w >> 1), by = b.y + (b.h >> 1);
    const hFirst = pref === 'h' ? true : pref === 'v' ? false : streams.map.chance(0.5);
    const path = [];
    if (hFirst) {
      for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) path.push([x, ay]);
      for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) path.push([bx, y]);
    } else {
      for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) path.push([ax, y]);
      for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) path.push([x, by]);
    }
    for (const [x, y] of path) {
      if (x > 0 && y > 0 && x < w - 1 && y < h - 1) {
        if (grid[idxOf(w, x, y)] !== FLOOR) {
          grid[idxOf(w, x, y)] = FLOOR;
          corridorCells.push({ x, y, link: `${link[0]}-${link[1]}` });
        }
      }
    }
  }

  const occupied = new Set();
  const warnings = [];
  const inRoom = (r, cx, cy) => cx >= r.x && cx < r.x + r.w && cy >= r.y && cy < r.y + r.h;

  // Свободная клетка внутри комнаты рядом с желаемой (без пересечений с другими объектами).
  function freeCell(roomId, fx, fy, label) {
    const r = roomById[roomId];
    if (!r) { warnings.push(`нет комнаты ${roomId} (${label})`); return [1, 1]; }
    const [tx, ty] = roomCell(r, fx, fy);
    if (!occupied.has(`${tx},${ty}`)) { occupied.add(`${tx},${ty}`); return [tx, ty]; }
    let best = null;
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (occupied.has(`${x},${y}`)) continue;
        const d = Math.abs(x - tx) * 4 + Math.abs(y - ty) * 3;
        if (!best || d < best.d) best = { x, y, d };
      }
    }
    if (!best) { warnings.push(`нет места в комнате ${roomId} (${label})`); return [tx, ty]; }
    occupied.add(`${best.x},${best.y}`);
    return [best.x, best.y];
  }
  function pos(cx, cy) {
    return { cx, cy, x: cx * CELL + CELL * 0.5, z: cy * CELL + CELL * 0.5 };
  }

  const content = {
    spawn: null, exit: null, backExit: null, pickups: [], chests: [], enemies: [], altars: [],
    statues: [], cache: null, props: [], barriers: [], torches: [],
  };

  // 3. Спавн
  {
    const [cx, cy] = freeCell(def.spawn.room, def.spawn.fx, def.spawn.fy, 'spawn');
    content.spawn = { ...pos(cx, cy), cx, cy };
  }

  // 4. Выходы: вперёд (к следующей зоне) и назад (к предыдущей, если есть)
  if (def.exit) {
    const [cx, cy] = freeCell(def.exit.room, def.exit.fx, def.exit.fy, 'exit');
    content.exit = { ...pos(cx, cy), cx, cy, toZone: def.exit.toZone, label: def.exit.label, dir: 'forward' };
  }
  if (def.backExit) {
    const [cx, cy] = freeCell(def.backExit.room, def.backExit.fx, def.backExit.fy, 'backExit');
    content.backExit = { ...pos(cx, cy), cx, cy, toZone: def.backExit.toZone, label: def.backExit.label, dir: 'back' };
  }

  // 5. Находки
  for (const p of def.pickups) {
    const [cx, cy] = freeCell(p.room, p.fx, p.fy, p.id);
    content.pickups.push({ ...p, ...pos(cx, cy) });
  }

  // 6. Сундуки + лут (по сиду)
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
  // выравниваем число сундуков (тест: ровно 20 на весь мир)

  // 7. Алтари
  for (const a of def.altars) {
    const [cx, cy] = freeCell(a.room, a.fx, a.fy, a.id);
    content.altars.push({ ...a, ...pos(cx, cy) });
  }

  // 8. Статуи
  for (const s of def.statues) {
    const [cx, cy] = freeCell(s.room, s.fx, s.fy, s.id);
    content.statues.push({ ...s, ...pos(cx, cy), active: false });
  }

  // 9. Тайник короля
  if (def.cache) {
    const [cx, cy] = freeCell(def.cache.room, def.cache.fx, def.cache.fy, def.cache.id);
    content.cache = { ...def.cache, ...pos(cx, cy) };
  }

  // 10. Особые пропсы (трон, печать)
  for (const pr of def.props || []) {
    const [cx, cy] = pr.cell;
    occupied.add(`${cx},${cy}`);
    content.props.push({ ...pr, ...pos(cx, cy) });
  }

  // 11. Враги
  for (const e of def.enemies) {
    const [cx, cy] = freeCell(e.room, e.fx, e.fy, e.id);
    content.enemies.push({ ...e, ...pos(cx, cy) });
  }

  // 12. Барьеры (явные клетки)
  for (const b of def.barriers || []) {
    const [cx, cy] = b.cell;
    if (grid[idxOf(w, cx, cy)] !== FLOOR) warnings.push(`барьер ${b.id} не на полу (${cx},${cy})`);
    content.barriers.push({ ...b, ...pos(cx, cy) });
  }

  // 13. Стартовая точка босса (если задана)
  let bossStart = null;
  if (def.bossStart) {
    const [cx, cy] = def.bossStart;
    bossStart = { ...pos(cx, cy), cx, cy };
  }

  // 14. Факелы: на клетках пола у стен, узор (x+y)%4==0 с небольшим сидовым шумом
  for (let y = 1; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      if (grid[idxOf(w, x, y)] !== FLOOR) continue;
      if ((x + y) % 4 !== 0) continue;
      // стена-сосед
      let wx = 0, wy = 0;
      if (grid[idxOf(w, x + 1, y)] !== FLOOR) { wx = 1; }
      else if (grid[idxOf(w, x - 1, y)] !== FLOOR) { wx = -1; }
      else if (grid[idxOf(w, x, y + 1)] !== FLOOR) { wy = 1; }
      else if (grid[idxOf(w, x, y - 1)] !== FLOOR) { wy = -1; }
      else continue;
      if (streams.map.float() < 0.18) continue;
      const c = pos(x, y);
      content.torches.push({
        cx: x, cy: y,
        x: c.x + wx * (CELL * 0.5 - 0.22),
        z: c.z + wy * (CELL * 0.5 - 0.22),
        wx, wy, y2: 2.55,
      });
    }
  }

  // 15. Список полов и коридоров
  const floorCells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (grid[idxOf(w, x, y)] === FLOOR) floorCells.push({ x, y });

  return {
    def, id: def.id, key: def.key, name: def.name, palette: def.palette,
    w, h, grid, rooms: def.rooms, roomById, corridorCells, floorCells,
    content, bossStart, warnings, chestCount: chestCounter,
  };
}
