// Чистые правила игры (без DOM и Three.js): восприятие химеры, печать в руинах,
// обнажение финальной печати, достижения, выбор точек появления/следа/обыска.
import { MAIN_NOTE_IDS } from '../data/notes.js?v=063';
import { BOSS_SENSES, CHESTS_TOTAL, ACHIEVEMENTS, CELL, BOSS_ALTAR_AVOID_RADIUS } from '../data/config.js?v=063';

export const BEAST_STAGE = 3;

export function hasRepelled(run, stage) {
  return !!(run && run.flags && Array.isArray(run.flags.rewards) && run.flags.rewards.includes(`repel_${stage}`));
}

// Возвращает true, если награда за отступление засчитана впервые.
export function markRepelled(run, stage) {
  if (!run.flags.rewards) run.flags.rewards = [];
  const id = `repel_${stage}`;
  if (run.flags.rewards.includes(id)) return false;
  run.flags.rewards.push(id);
  return true;
}

// Состояние печати в руинах: 'open' — можно открыть проход в тронный зал;
// 'notes' — не хватает основных записок; 'beast' — записки собраны, но Зверь (стадия III) ещё не отступал.
export function sealGateState(run) {
  const notes = (run && run.flags && run.flags.notes) || [];
  if (!MAIN_NOTE_IDS.every((id) => notes.includes(id))) return 'notes';
  if (!hasRepelled(run, BEAST_STAGE)) return 'beast';
  return 'open';
}

// Финальная печать обнажена только у живого (не dying) Пятого зверя при HP <= 25%.
export function sealIsExposed(stage, active, state, hp, maxHp) {
  if (stage !== 4 || !active || state === 'dying' || state === 'done') return false;
  if (!(hp > 0) || !(maxHp > 0)) return false;
  return hp / maxHp <= 0.25 + 1e-9;
}

// Восприятие игрока химерой: нужна линия видимости; вплотную — замечает без оглядки на сектор,
// иначе — только впереди в пределах дальности зрения.
export function bossSeesPlayer(dist, los, facingDot) {
  if (!los) return false;
  if (dist < BOSS_SENSES.touchRadius) return true;
  return dist < BOSS_SENSES.sightRange && facingDot > BOSS_SENSES.facingDot;
}

// Начисляет новые достижения в архив по итогам забега. Возвращает список новых достижений.
export function unlockAchievements(run, archive) {
  const unlocked = [];
  if (!run || !archive) return unlocked;
  if (!archive.achievements) archive.achievements = {};
  const keeper = ACHIEVEMENTS.crypt_keeper;
  if (keeper && run.flags.chests.length >= CHESTS_TOTAL && !archive.achievements[keeper.id]) {
    archive.achievements[keeper.id] = true;
    unlocked.push(keeper);
  }
  return unlocked;
}

// Точка внутри запретной для химеры зоны алтаря (с запасом для спавна/маршрута/обыска).
export function altarBlocked(zone, x, z, radius = BOSS_ALTAR_AVOID_RADIUS) {
  const altars = (zone && zone.content && zone.content.altars) || [];
  for (const a of altars) if (Math.hypot(a.x - x, a.z - z) < radius) return true;
  return false;
}

// Клетки, которые химера обходит при поиске пути (радиус обхода алтарей).
export function altarAvoidCells(zone) {
  const set = new Set();
  const cells = (zone && zone.floorCells) || [];
  const altars = (zone && zone.content && zone.content.altars) || [];
  if (!cells.length || !altars.length) return set;
  for (const c of cells) {
    const x = c.x * CELL + CELL / 2, z = c.y * CELL + CELL / 2;
    if (altarBlocked(zone, x, z)) set.add(`${c.x},${c.y}`);
  }
  return set;
}

// Маска клеток, достижимых от точки (с учётом активных барьеров навигации).
function reachMask(nav, x, z) {
  return nav && typeof nav.reachableMask === 'function' ? nav.reachableMask(x, z) : null;
}
function cellOf(p) {
  return {
    cx: p.cx != null ? p.cx : Math.floor(p.x / CELL),
    cy: p.cy != null ? p.cy : Math.floor(p.z / CELL),
  };
}

// Точка появления химеры: только в области, достижимой от игрока с учётом активных барьеров
// (печать, треснувшая стена и т.п.). Приоритет — bossStart (тронный зал), если он достижим;
// затем клетка в 8–16 клетках от игрока вне LOS; затем мягкие запасные варианты среди достижимых клеток.
export function pickBossSpawn(zone, nav, player, rng) {
  const w = nav && nav.w;
  const reach = reachMask(nav, player.x, player.z);
  const okCell = (cx, cy) => !reach || !!(w && reach[cy * w + cx]);
  if (zone.bossStart && !altarBlocked(zone, zone.bossStart.x, zone.bossStart.z)) {
    const bs = cellOf(zone.bossStart);
    if (okCell(bs.cx, bs.cy)) return { x: zone.bossStart.x, z: zone.bossStart.z };
  }
  const cells = zone.floorCells || [];
  const reachable = reach ? cells.filter((c) => reach[c.y * w + c.x]) : cells;
  // клетки у алтарей исключаем: химера не может туда войти и застряла бы на спавне
  const safeCells = reachable.filter((c) => !altarBlocked(zone, c.x * CELL + CELL / 2, c.y * CELL + CELL / 2));
  const pool = safeCells.length ? safeCells : reachable;
  if (!pool.length) return { x: player.x, z: player.z };
  const far = [];
  for (let i = 0; i < 160 && far.length < 6; i++) {
    const c = pool[Math.floor(rng.float() * pool.length)];
    const wx = c.x * CELL + CELL / 2, wz = c.y * CELL + CELL / 2;
    const d = Math.hypot(wx - player.x, wz - player.z);
    if (d < 8 * CELL || d > 16 * CELL) continue;
    if (nav.lineOfSight(player.x, player.z, wx, wz)) continue;
    far.push({ x: wx, z: wz });
  }
  if (far.length) return far[Math.floor(rng.float() * far.length)];
  // запасной вариант: любая достижимая клетка не вплотную и вне LOS
  const alt = [];
  for (const c of pool) {
    const wx = c.x * CELL + CELL / 2, wz = c.y * CELL + CELL / 2;
    const d = Math.hypot(wx - player.x, wz - player.z);
    if (d < 4 * CELL) continue;
    if (nav.lineOfSight(player.x, player.z, wx, wz)) continue;
    alt.push({ x: wx, z: wz });
  }
  if (alt.length) return alt[Math.floor(rng.float() * alt.length)];
  // самый дальний достижимый угол — лишь бы не за барьером
  let best = null, bd = -1;
  for (const c of pool) {
    const wx = c.x * CELL + CELL / 2, wz = c.y * CELL + CELL / 2;
    const d = Math.hypot(wx - player.x, wz - player.z);
    if (d > bd) { bd = d; best = { x: wx, z: wz }; }
  }
  return best || { x: player.x, z: player.z };
}

// Приблизительный след игрока для старта охоты: достижимая клетка в 2–6 клетках от игрока
// (не точные координаты). Если рядом клеток нет — ближайшая достижимая клетка или сам игрок.
export function pickScentPoint(zone, nav, player, rng) {
  const cells = (zone && zone.floorCells) || [];
  if (!cells.length || !rng) return { x: player.x, z: player.z };
  const w = nav && nav.w;
  const reach = reachMask(nav, player.x, player.z);
  const pc = cellOf(player);
  const minD = BOSS_SENSES.scentMinCells, maxD = BOSS_SENSES.scentMaxCells;
  const cands = [];
  for (let i = 0; i < 160 && cands.length < 8; i++) {
    const c = cells[Math.floor(rng.float() * cells.length)];
    if (reach && !reach[c.y * w + c.x]) continue;
    const d = Math.abs(c.x - pc.cx) + Math.abs(c.y - pc.cy);
    if (d < minD || d > maxD) continue;
    const wx = c.x * CELL + CELL / 2, wz = c.y * CELL + CELL / 2;
    if (altarBlocked(zone, wx, wz)) continue;
    cands.push({ x: wx, z: wz });
  }
  if (cands.length) return cands[Math.floor(rng.float() * cands.length)];
  let best = null, bd = 1e9;
  for (const c of cells) {
    if (reach && !reach[c.y * w + c.x]) continue;
    const d = Math.abs(c.x - pc.cx) + Math.abs(c.y - pc.cy);
    if (d < 1 || d >= bd) continue;
    const wx = c.x * CELL + CELL / 2, wz = c.y * CELL + CELL / 2;
    if (altarBlocked(zone, wx, wz)) continue;
    bd = d; best = { x: wx, z: wz };
  }
  return best || { x: player.x, z: player.z };
}
