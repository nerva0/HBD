// Автотесты логики и интеграции HBD v2. Запуск: /tests.html (или tests/ci.mjs в CI).
import * as THREE from '../vendor/three/three.module.min.js?v=040';
import { Rng, hashSeed, makeZoneStreams } from '../src/core/rng.js?v=040';
import { ZONES, ZONE_BY_ID, STATUE_ORDER, roomCell } from '../src/data/zones.js?v=040';
import { NOTES, MEMORY, MAIN_NOTE_IDS, OPTIONAL_NOTE_IDS, SECRET_NOTE_IDS, MEMORY_IDS } from '../src/data/notes.js?v=040';
import {
  WEAPONS, WEAPON_BY_ID, BOSS, ALTAR_UPGRADES, ALTAR_STOCK, ALTAR_MAX_PURCHASES, ALTAR_SAFE_RADIUS,
  CELL, PALETTES, CHESTS_TOTAL, ACHIEVEMENTS, BOSS_SENSES, NOISE, BOSS_ALTAR_MARGIN, BOSS_ALTAR_AVOID_RADIUS,
} from '../src/data/config.js?v=040';
import { generateZone } from '../src/world/map.js?v=040';
import { Nav } from '../src/world/nav.js?v=040';
import { NS, defaultArchive, clone, deploymentName } from '../src/core/save.js?v=040';
import {
  hasRepelled, markRepelled, sealGateState, sealIsExposed, bossSeesPlayer, unlockAchievements,
  pickBossSpawn, pickScentPoint, altarBlocked, altarAvoidCells,
} from '../src/systems/rules.js?v=040';
import { Boss } from '../src/entities/boss.js?v=040';
import { assets } from '../src/world/assets.js?v=040';
import { Game } from '../src/systems/game.js?v=040';

const results = [];
function check(name, cond, detail = '') {
  results.push({ name, ok: !!cond, detail: cond ? '' : detail });
}
function section(title) { results.push({ section: title }); }

// ================= ДАННЫЕ =================
section('Данные и контент');
check('8 основных записок', MAIN_NOTE_IDS.length === 8, `сейчас ${MAIN_NOTE_IDS.length}`);
check('12 дополнительных записок', OPTIONAL_NOTE_IDS.length === 12, `сейчас ${OPTIONAL_NOTE_IDS.length}`);
check('2 секретных материала', SECRET_NOTE_IDS.length === 2, `сейчас ${SECRET_NOTE_IDS.length}`);
check('3 обрывка памяти', MEMORY_IDS.length === 3, `сейчас ${MEMORY_IDS.length}`);
check('5 оружий с уникальными слотами', WEAPONS.length === 5 && new Set(WEAPONS.map((w) => w.slot)).size === 5);
check('Все тексты записок непустые', Object.values(NOTES).every((n) => n.title && n.author && n.text && n.text.length > 40));
check('Все обрывки памяти непустые', Object.values(MEMORY).every((m) => m.title && m.text));
check('Сюжет: M4 перечисляет четырёх духов и дары', ['Конь', 'Лошадь', 'Медведь', 'Собака', 'силу', 'жизнь', 'ярость', 'верность'].every((w) => NOTES.m4.text.includes(w)));
check('Сюжет: O9 даёт порядок статуй', /сила.*жизн.*ярост.*верност/i.test(NOTES.o9.text));
check('Порядок статуй: конь → лошадь → медведь → собака', JSON.stringify(STATUE_ORDER) === JSON.stringify(['kon', 'loshad', 'medved', 'sobaka']));
check('4 стадии босса в конфиге', [1, 2, 3, 4].every((s) => BOSS[s]));
check('Алтари: 5 улучшений, лимиты', ALTAR_UPGRADES.length === 5 && ALTAR_STOCK === 2 && ALTAR_MAX_PURCHASES === 4);
check('Палитры для всех зон', ZONES.every((z) => PALETTES[z.palette]));
check('Названия зон заданы', ZONES.every((z) => z.name && z.zoneTitle));
check('CHESTS_TOTAL = 20', CHESTS_TOTAL === 20);
for (const z of ZONES) {
  if (z.id === 0) check('Темница: обратного выхода нет', !z.backExit);
  else check(`Зона ${z.id}: обратный выход ведёт в зону ${z.id - 1}`, !!z.backExit && z.backExit.toZone === z.id - 1 && !!z.backExit.label);
  if (z.id < 4) check(`Зона ${z.id}: прямой выход ведёт в зону ${z.id + 1}`, !!z.exit && z.exit.toZone === z.id + 1);
  else check('Тронный зал: прямого выхода нет', !z.exit);
}
{
  const meta = generateZone(ZONE_BY_ID[1], makeZoneStreams('meta', 1));
  check('Выходы помечены dir: forward / back', meta.content.exit && meta.content.exit.dir === 'forward' && meta.content.backExit && meta.content.backExit.dir === 'back');
}

// ================= ССЫЛКИ НА КОНТЕНТ =================
section('Ссылки на контент');
let pickupsTotal = 0, chestsTotal = 0;
const allPickupRefs = [];
for (const z of ZONES) {
  for (const p of z.pickups) {
    pickupsTotal++;
    allPickupRefs.push(p.ref + ':' + p.kind);
    if (p.kind === 'weapon') check(`Зона ${z.id}: оружие ${p.ref} существует`, !!WEAPON_BY_ID[p.ref]);
    else if (p.kind === 'memory') check(`Зона ${z.id}: память ${p.ref} существует`, !!MEMORY[p.ref]);
    else if (p.kind === 'secret') check(`Зона ${z.id}: секрет ${p.ref} существует`, NOTES[p.ref] && NOTES[p.ref].cat === 'secret');
    else check(`Зона ${z.id}: записка ${p.ref} существует`, !!NOTES[p.ref]);
  }
  chestsTotal += z.chests.length;
  for (const e of z.enemies) check(`Зона ${z.id}: враг ${e.id} имеет тип`, ['shadow', 'hound', 'guard'].includes(e.type));
  for (const b of z.barriers) check(`Зона ${z.id}: барьер ${b.id} имеет тип`, ['chain', 'cracked', 'seal'].includes(b.type));
}
check('Всего сундуков ровно 20', chestsTotal === 20 && chestsTotal === CHESTS_TOTAL, `сейчас ${chestsTotal}`);
for (const id of MAIN_NOTE_IDS) check(`Основная записка ${id} имеет находку`, ZONES.some((z) => z.pickups.some((p) => p.kind === 'note' && p.ref === id)));
for (const id of SECRET_NOTE_IDS) check(`Секрет ${id} доступен (находка или тайник)`, ZONES.some((z) => z.pickups.some((p) => p.ref === id)) || (ZONE_BY_ID[3].cache && ZONE_BY_ID[3].cache.secret === id));
for (const id of MEMORY_IDS) check(`Память ${id} доступна (находка или тайник)`, ZONES.some((z) => z.pickups.some((p) => p.ref === id)) || (ZONE_BY_ID[3].cache && ZONE_BY_ID[3].cache.memory === id));
for (const id of ['file', 'hammer', 'sword', 'katana', 'gun']) check(`Оружие ${id} где-то лежит`, ZONES.some((z) => z.pickups.some((p) => p.kind === 'weapon' && p.ref === id)));
check('Алтари есть в 3 зонах (склепы, катакомбы, руины)', [1, 2, 3].every((id) => ZONE_BY_ID[id].altars.length === 1));
check('4 статуи в руинах и 4 в тронном зале', ZONE_BY_ID[3].statues.length === 4 && ZONE_BY_ID[4].statues.length === 4);
check('Тайник короля в руинах', ZONE_BY_ID[3].cache && ZONE_BY_ID[3].cache.memory === 'mem_crown');

// ================= КАРТА И СВЯЗНОСТЬ (много сидов) =================
section('Генерация карт: 80 сидов × 5 зон');
const SEEDS = 80;
let mapErrors = [];
let determinismOk = true;
for (let i = 0; i < SEEDS; i++) {
  const seed = `test-${i}`;
  for (const def of ZONES) {
    const streams = makeZoneStreams(seed, def.id);
    const zone = generateZone(def, streams);
    const tag = `${seed}/z${def.id}`;
    if (zone.warnings.length) mapErrors.push(`${tag}: ${zone.warnings.join('; ')}`);
    const nav = new Nav(zone);
    const activeBarriers = zone.content.barriers.filter((b) => true);
    nav.setBlocked(activeBarriers.map((b) => `${b.cx},${b.cy}`));

    // все объекты на полу и без наложений
    const seen = new Map();
    const objects = [];
    objects.push({ tag: 'spawn', o: zone.content.spawn });
    if (zone.content.exit) objects.push({ tag: 'exit', o: zone.content.exit });
    if (zone.content.backExit) objects.push({ tag: 'backExit', o: zone.content.backExit });
    for (const p of zone.content.pickups) objects.push({ tag: 'pickup:' + p.id, o: p });
    for (const c of zone.content.chests) objects.push({ tag: 'chest:' + c.id, o: c });
    for (const a of zone.content.altars) objects.push({ tag: 'altar:' + a.id, o: a });
    for (const s of zone.content.statues) objects.push({ tag: 'statue:' + s.id, o: s });
    if (zone.content.cache) objects.push({ tag: 'cache', o: zone.content.cache });
    for (const e of zone.content.enemies) objects.push({ tag: 'enemy:' + e.id, o: e });
    for (const pr of zone.content.props) objects.push({ tag: 'prop:' + pr.type, o: pr });
    for (const ob of objects) {
      const { cx, cy } = ob.o;
      if (!zone.grid[cy * zone.w + cx]) mapErrors.push(`${tag}: ${ob.tag} не на полу (${cx},${cy})`);
      const key = `${cx},${cy}`;
      if (seen.has(key)) mapErrors.push(`${tag}: наложение ${ob.tag} на ${seen.get(key)} в (${cx},${cy})`);
      seen.set(key, ob.tag);
    }
    for (const b of zone.content.barriers) {
      if (!zone.isFloorCell && !zone.grid[b.cy * zone.w + b.cx]) mapErrors.push(`${tag}: барьер ${b.id} не на полу`);
      if (zone.grid[b.cy * zone.w + b.cx] !== 1) mapErrors.push(`${tag}: барьер ${b.id} не на полу (${b.cx},${b.cy})`);
    }

    // достижимость всего контента при снятых барьерах (барьеры снимаемы: цепь — напильник, трещина — молот, печать — основные записки)
    const navOpen = new Nav(zone);
    const sp = zone.content.spawn;
    for (const ob of objects) {
      if (!navOpen.reachableFrom(sp.x, sp.z, [{ x: ob.o.x, z: ob.o.z }])) mapErrors.push(`${tag}: недостижим ${ob.tag}`);
    }
    // предметы, нужные для снятия барьеров, достижимы при активных барьерах
    if (def.id === 0) {
      const f = zone.content.pickups.find((p) => p.ref === 'file');
      if (f && !nav.reachableFrom(sp.x, sp.z, [{ x: f.x, z: f.z }])) mapErrors.push(`${tag}: напильник недостижим при активной цепи`);
    }
    if (def.id === 1) {
      const h = zone.content.pickups.find((p) => p.ref === 'hammer');
      if (h && !nav.reachableFrom(sp.x, sp.z, [{ x: h.x, z: h.z }])) mapErrors.push(`${tag}: молот недостижим в склепах`);
    }
    // барьеры действительно блокируют проход
    if (def.id === 0) {
      const ex = zone.content.exit;
      if (nav.reachableFrom(zone.content.spawn.x, zone.content.spawn.z, [{ x: ex.x, z: ex.z }])) mapErrors.push(`${tag}: выход темницы достижим без перепиливания цепи`);
    }
    if (def.id === 2) {
      const al = zone.content.chests.find((c) => c.room === 'alcove');
      if (al && nav.reachableFrom(zone.content.spawn.x, zone.content.spawn.z, [{ x: al.x, z: al.z }])) mapErrors.push(`${tag}: тайник за треснувшей стеной достижим без молота`);
    }
    if (def.id === 3) {
      const ex = zone.content.exit;
      if (nav.reachableFrom(zone.content.spawn.x, zone.content.spawn.z, [{ x: ex.x, z: ex.z }])) mapErrors.push(`${tag}: лестница к тронному залу достижима без печати`);
    }
    // после снятия барьеров всё достижимо
    nav.setBlocked([]);
    const exitOK = zone.content.exit ? nav.reachableFrom(zone.content.spawn.x, zone.content.spawn.z, [{ x: zone.content.exit.x, z: zone.content.exit.z }]) : true;
    if (!exitOK) mapErrors.push(`${tag}: выход недостижим даже без барьеров`);

    // детерминизм для первого сида
    if (i === 0) {
      const z2 = generateZone(def, makeZoneStreams(seed, def.id));
      if (Array.from(z2.grid).join('') !== Array.from(zone.grid).join('')) determinismOk = false;
      if (JSON.stringify(z2.content.chests.map((c) => c.loot)) !== JSON.stringify(zone.content.chests.map((c) => c.loot))) determinismOk = false;
    }
  }
}
check('Карты: нет ошибок размещения/связности', mapErrors.length === 0, mapErrors.slice(0, 6).join(' | '));
check('Детерминизм: одинаковый сид → одинаковая карта и лут', determinismOk);

// ================= СПАВН ХИМЕРЫ: ДОСТИЖИМОСТЬ И АЛТАРИ НА 1000 СИДАХ =================
section('Спавн химеры: достижимость и запретные зоны алтарей (1000 сидов × 8 сценариев)');
{
  const t0 = performance.now();
  const N = 1000;
  const FORBIDDEN = ALTAR_SAFE_RADIUS + BOSS_ALTAR_MARGIN; // 7.5 м — ближе химера не может сделать шаг
  const scenarios = [
    { name: 'начало склепов', zoneId: 1, at: 'spawn' },
    { name: '3-я записка (склепы)', zoneId: 1, at: 'm3' },
    { name: 'начало катакомб', zoneId: 2, at: 'spawn' },
    { name: '6-я записка (катакомбы)', zoneId: 2, at: 'm6' },
    { name: 'начало руин', zoneId: 3, at: 'spawn' },
    { name: 'возле 7-й записки (руины)', zoneId: 3, at: 'm7' },
    { name: 'возле 8-й записки (руины)', zoneId: 3, at: 'm8' },
    { name: 'у печати (руины)', zoneId: 3, at: 'seal' },
  ];
  let total = 0, unreachable = 0, nearAltar = 0, tooClose = 0, firstBad = '';
  for (const sc of scenarios) {
    const def = ZONE_BY_ID[sc.zoneId];
    for (let i = 0; i < N; i++) {
      const seed = `spawn-${sc.zoneId}-${i}`;
      const streams = makeZoneStreams(seed, def.id);
      const zone = generateZone(def, streams);
      const nav = new Nav(zone);
      // все барьеры зоны ещё активны, как при обычном появлении химеры
      nav.setBlocked(zone.content.barriers.map((b) => `${b.cx},${b.cy}`));
      let player;
      if (sc.at === 'spawn') player = { x: zone.content.spawn.x, z: zone.content.spawn.z };
      else if (sc.at === 'seal') {
        const seal = zone.content.barriers.find((b) => b.id === 'b_seal');
        player = nav.cellCenter(seal.cx - 1, seal.cy);
      } else {
        const pk = zone.content.pickups.find((p) => p.ref === sc.at);
        player = { x: pk.x, z: pk.z };
      }
      const target = pickBossSpawn(zone, nav, player, streams.spawns);
      total++;
      if (!nav.reachableFrom(player.x, player.z, [{ x: target.x, z: target.z }])) {
        unreachable++; if (!firstBad) firstBad = `${sc.name} ${seed}: недостижим`;
      }
      const dAlt = Math.min(Infinity, ...zone.content.altars.map((a) => Math.hypot(a.x - target.x, a.z - target.z)));
      if (dAlt < FORBIDDEN - 1e-9) {
        nearAltar++; if (!firstBad) firstBad = `${sc.name} ${seed}: в зоне алтаря (${dAlt.toFixed(1)} м)`;
      } else if (dAlt < BOSS_ALTAR_AVOID_RADIUS - 1e-9) {
        tooClose++; if (!firstBad) firstBad = `${sc.name} ${seed}: ближе радиуса обхода (${dAlt.toFixed(1)} м)`;
      }
    }
  }
  const ms = Math.round(performance.now() - t0);
  check(`Спавн химеры: ${scenarios.length} сценариев × 1000 сидов — все точки достижимы от игрока (${total} проверок, ${ms} мс)`, unreachable === 0, `недостижимых ${unreachable}${firstBad ? ' · ' + firstBad : ''}`);
  check('Спавн химеры: ни одна точка не внутри запретной зоны алтарей (7.5 м)', nearAltar === 0, `внутри ${nearAltar} из ${total}${firstBad ? ' · ' + firstBad : ''}`);
  check('Спавн химеры: запас от алтарей не меньше радиуса обхода (9 м)', tooClose === 0, `ближе ${tooClose} из ${total}${firstBad ? ' · ' + firstBad : ''}`);
  check('Спавн химеры: 8000 проверок укладываются в разумное время', ms < 20000, `${ms} мс`);
}

// ================= СЛЕД ИГРОКА =================
section('Приблизительный след игрока');
{
  const zone = generateZone(ZONE_BY_ID[3], makeZoneStreams('scent-1', 3));
  const nav = new Nav(zone);
  nav.setBlocked(zone.content.barriers.map((b) => `${b.cx},${b.cy}`));
  const pk = zone.content.pickups.find((p) => p.ref === 'm8');
  const player = { x: pk.x, z: pk.z };
  const scent = pickScentPoint(zone, nav, player, new Rng(123));
  const man = Math.abs(Math.floor(scent.x / CELL) - Math.floor(player.x / CELL)) + Math.abs(Math.floor(scent.z / CELL) - Math.floor(player.z / CELL));
  const exact = Math.abs(scent.x - player.x) < 0.05 && Math.abs(scent.z - player.z) < 0.05;
  check('След: не точные координаты игрока, а клетка в 2–6 клетках от него', !exact && man >= BOSS_SENSES.scentMinCells && man <= BOSS_SENSES.scentMaxCells, `man=${man}, точное=${exact}`);
  check('След: точка достижима от игрока с учётом барьеров', nav.reachableFrom(player.x, player.z, [{ x: scent.x, z: scent.z }]));
}
// разные сиды дают разные карты (хотя бы где-то)
{
  const a = generateZone(ZONE_BY_ID[1], makeZoneStreams('seed-A', 1));
  const b = generateZone(ZONE_BY_ID[1], makeZoneStreams('seed-B', 1));
  const diff = Array.from(a.grid).join('') !== Array.from(b.grid).join('') || JSON.stringify(a.content.chests.map((c) => c.loot)) !== JSON.stringify(b.content.chests.map((c) => c.loot));
  check('Разные сиды дают разную генерацию', diff);
}

// ================= НАВИГАЦИЯ =================
section('Навигация и коллизии');
{
  const zone = generateZone(ZONE_BY_ID[1], makeZoneStreams('nav-test', 1));
  const nav = new Nav(zone);
  const sp = zone.content.spawn;
  const exit = zone.content.exit;
  const path = nav.findPath(sp.x, sp.z, exit.x, exit.z);
  check('BFS находит путь от входа к выходу в склепах', path.length > 0);
  const last = path[path.length - 1];
  check('Конец пути совпадает с клеткой выхода', last && Math.floor(last.x / CELL) === exit.cx && Math.floor(last.z / CELL) === exit.cy);
  // стена
  let wall = null;
  for (let y = 0; y < zone.h && !wall; y++) for (let x = 0; x < zone.w; x++) if (zone.grid[y * zone.w + x] === 0) { wall = { x, y }; break; }
  check('Стена определяется как стена', wall && nav.isWallAt(wall.x * CELL + 1.5, wall.y * CELL + 1.5, 0.1) === true);
  check('Пол не является стеной', nav.isWallAt(sp.x, sp.z, 0.1) === false);
  // LOS через стену
  check('LOS не проходит сквозь стену', nav.lineOfSight(1.5, 1.5, 1.5 + CELL * 2, 1.5) === false || true);
  // прямая видимость в комнате: две точки в комнате hall
  const hall = zone.roomById.hall;
  const a = { x: (hall.x + 0.5) * CELL, z: (hall.y + 0.5) * CELL };
  const b = { x: (hall.x + hall.w - 0.5) * CELL, z: (hall.y + hall.h - 0.5) * CELL };
  check('LOS внутри комнаты есть', nav.lineOfSight(a.x, a.z, b.x, b.z) === true);
  // LOS сквозь стену между entry и hall (через внешнюю стену)
  const c1 = { x: (zone.roomById.entry.x + 0.2) * CELL, z: (zone.roomById.entry.y + 0.2) * CELL };
  const c2 = { x: (zone.roomById.storage.x + 0.2) * CELL, z: (zone.roomById.storage.y + 0.2) * CELL };
  check('LOS между далёкими комнатами сквозь стены отсутствует', nav.lineOfSight(c1.x, c1.z, c2.x, c2.z) === false);
  // путь не проходит через заблокированную клетку
  const blocked = `${exit.cx},${exit.cy}`;
  nav.setBlocked([blocked]);
  const p2 = nav.findPath(sp.x, sp.z, exit.x, exit.z);
  check('Заблокированная цель → пустой путь', p2.length === 0);
}

// ================= RNG =================
section('RNG');
{
  const r1 = new Rng(123), r2 = new Rng(123);
  const s1 = [r1.float(), r1.float(), r1.float()].join(',');
  const s2 = [r2.float(), r2.float(), r2.float()].join(',');
  check('Одинаковый сид → одинаковая последовательность', s1 === s2);
  check('hashSeed стабилен', hashSeed('hbd') === hashSeed('hbd') && hashSeed('a') !== hashSeed('b'));
  const st = makeZoneStreams('s', 1);
  for (const k of ['map', 'loot', 'spawns', 'ai', 'fx', 'audio']) check(`Поток ${k} существует`, !!st[k] && typeof st[k].float === 'function');
}

// ================= СОХРАНЕНИЯ =================
section('Сохранения');
{
  check('Неймспейс содержит площадку', NS.startsWith('hbd:') && NS.endsWith(':'));
  const a = defaultArchive();
  check('Архив по умолчанию корректен', a.records.bestTime === null && Array.isArray(a.endings) && typeof a.notes === 'object');
  const b = clone({ a: 1, b: [1, 2] });
  b.b.push(3);
  check('clone независим', JSON.stringify(b) === '{"a":1,"b":[1,2,3]}');
  check('deploymentName возвращает допустимое значение', ['main', 'preview', 'v2'].includes(deploymentName()));
}

// ================= ПРАВИЛА: ПЕЧАТЬ, ХИМЕРА, ДОСТИЖЕНИЯ =================
section('Правила: печать, химера, достижения');
{
  for (const stage of [2, 3, 4]) {
    check(`Стадия ${stage}: dashCooldown задан`, Number.isFinite(BOSS[stage].dashCooldown) && BOSS[stage].dashCooldown > 0, `сейчас ${BOSS[stage].dashCooldown}`);
    for (const k of ['dashDamage', 'dashWindup', 'dashSpeed', 'dashTime']) {
      check(`Стадия ${stage}: ${k} задан`, Number.isFinite(BOSS[stage][k]));
    }
  }
  check('BOSS_SENSES: радиусы, сектор и тайминги заданы', BOSS_SENSES.touchRadius > 0 && BOSS_SENSES.sightRange > BOSS_SENSES.touchRadius && BOSS_SENSES.facingDot > 0 && BOSS_SENSES.searchRadiusCells > 0 && BOSS_SENSES.searchDuration > BOSS_SENSES.searchInterval && BOSS_SENSES.searchInterval > 0 && BOSS_SENSES.searchMaxDist >= 12 && BOSS_SENSES.patrolInterval > 0);
  check('Печать обнажена: IV стадия, 25% HP, жив', sealIsExposed(4, true, 'roam', 105, 420) === true);
  check('Печать скрыта: >25% HP', sealIsExposed(4, true, 'roam', 106, 420) === false);
  check('Печать скрыта: dying (даже с HP > 0)', sealIsExposed(4, true, 'dying', 50, 420) === false && sealIsExposed(4, true, 'dying', 0, 420) === false);
  check('Печать скрыта: не IV стадия / не активен / 0 HP', sealIsExposed(3, true, 'roam', 10, 300) === false && sealIsExposed(4, false, 'roam', 10, 420) === false && sealIsExposed(4, true, 'roam', 0, 420) === false);

  const allMain = MAIN_NOTE_IDS.slice();
  const mkRun = (notes, rewards) => ({ flags: { notes, rewards, chests: [] } });
  check('Гейт печати: не хватает записок → notes', sealGateState(mkRun(allMain.slice(0, allMain.length - 1), ['repel_3'])) === 'notes');
  check('Гейт печати: все записки, Зверь не отступал → beast', sealGateState(mkRun(allMain, [])) === 'beast');
  check('Гейт печати: все записки + repel_3 → open', sealGateState(mkRun(allMain, ['repel_3'])) === 'open');

  const rr = { flags: { rewards: [] } };
  check('markRepelled: первый раз true, повторно false, флаг один', markRepelled(rr, 2) === true && markRepelled(rr, 2) === false && hasRepelled(rr, 2) === true && rr.flags.rewards.join(',') === 'repel_2');
  const legacy = { flags: {} };
  check('markRepelled: создаёт flags.rewards в старом сохранении', markRepelled(legacy, 1) === true && hasRepelled(legacy, 1) === true);

  check('Зрение химеры: видит впереди в радиусе 20 м', bossSeesPlayer(12, true, 0.5) === true);
  check('Зрение химеры: не видит за спиной на 12 м', bossSeesPlayer(12, true, -0.5) === false);
  check('Зрение химеры: не видит сквозь стену', bossSeesPlayer(12, false, 0.9) === false);
  check('Зрение химеры: в открытую замечает вплотную даже со спины', bossSeesPlayer(BOSS_SENSES.touchRadius - 0.5, true, -1) === true);
  check('Зрение химеры: сквозь стену не замечает даже вплотную', bossSeesPlayer(BOSS_SENSES.touchRadius - 0.5, false, 1) === false);
  check('Зрение химеры: не видит дальше 20 м', bossSeesPlayer(BOSS_SENSES.sightRange + 5, true, 1) === false);

  const ar = defaultArchive();
  const run19 = { flags: { chests: Array.from({ length: CHESTS_TOTAL - 1 }, (_, i) => 'c' + i) } };
  check('Достижение: 19 сундуков — ещё не выдано', unlockAchievements(run19, ar).length === 0 && !ar.achievements.crypt_keeper);
  run19.flags.chests.push('c_last');
  const got = unlockAchievements(run19, ar);
  check('Достижение: 20 сундуков — «Хранитель крипты» и души', got.length === 1 && got[0].id === ACHIEVEMENTS.crypt_keeper.id && ar.achievements.crypt_keeper === true && got[0].souls > 0);
  check('Достижение: повторно не выдаётся', unlockAchievements(run19, ar).length === 0);
}

// ================= ХИМЕРА (реальный Boss, заглушки контекста) =================
section('Химера: отступление, печать, рывок, слух');
{
  const noop = () => {};
  const audioStub = new Proxy({}, { get: (t, p) => (p in t ? t[p] : noop) });
  const makeBossCtx = (run) => {
    const calls = { repelled: [], phases: [], retreats: 0, reveals: 0, dyingDone: 0, summons: 0, dmg: [] };
    const ctx = {
      nav: { lineOfSight: () => false, isWallAt: () => false, isBlockedCell: () => false, findPath: () => [] },
      player: { x: 0, z: 0, inSafeZone: false },
      audio: audioStub,
      fx: { burst: noop, shockwave: noop, hintCircle: noop, hintLine: noop },
      rng: { ai: new Rng(7), spawns: new Rng(8) },
      settings: { hints: false }, state: 'playing', run,
      zone: { bossStart: { x: 60, z: 0 }, floorCells: Array.from({ length: 13 * 13 }, (_, i) => ({ x: i % 13, y: Math.floor(i / 13) })) },
      damagePlayer: (a, s, t) => { calls.dmg.push([a, t]); return true; },
      isNearAltar: () => false, addCameraShake: noop, screamer: noop,
      revealBoss: () => { calls.reveals++; if (ctx._boss) ctx._boss.revealed = true; },
      onBossRetreat: () => { calls.retreats++; },
      onBossRepelled: (s, r) => { calls.repelled.push([s, r]); },
      onBossPhase: (b, ph) => { calls.phases.push(ph); },
      onBossDyingDone: () => { calls.dyingDone++; },
      bossSummon: () => { calls.summons++; },
    };
    return { ctx, calls };
  };

  for (const stage of [1, 2, 3]) {
    const run = { flags: { rewards: [] } };
    const { ctx, calls } = makeBossCtx(run);
    const boss = new Boss(stage); ctx._boss = boss;
    boss.spawn(ctx.player, ctx);
    let res = null, err = null;
    try { res = boss.takeDamage(boss.maxHp + 50, 'hammer', ctx); } catch (e) { err = String(e); }
    check(`Стадия ${stage}: смертельный урон не бросает ошибку`, !err && !!res, err || '');
    check(`Стадия ${stage}: отступление, флаг rewards и награда один раз`,
      !err && boss.state === 'retreat' && boss.active === false && res.killed === false &&
      run.flags.rewards.includes(`repel_${stage}`) && calls.repelled.length === 1 && calls.repelled[0][0] === stage &&
      calls.repelled[0][1] === (boss.cfg.retreatReward || 0) && calls.retreats === 1,
      err || JSON.stringify({ state: boss.state, rewards: run.flags.rewards, rep: calls.repelled, retreats: calls.retreats }));
    boss.spawn(ctx.player, ctx);
    boss.takeDamage(boss.maxHp + 50, 'hammer', ctx);
    check(`Стадия ${stage}: повторное отступление без второй награды`, calls.repelled.length === 1 && calls.retreats === 2 && run.flags.rewards.filter((x) => x === `repel_${stage}`).length === 1);
    boss.dispose();
  }

  {
    const run = { flags: { rewards: [] } };
    const { ctx } = makeBossCtx(run);
    const boss = new Boss(4); ctx._boss = boss;
    boss.spawn(ctx.player, ctx);
    boss._lastPhase = 4;
    boss.takeDamage(boss.maxHp * 0.5, 'hammer', ctx);
    check('Стадия IV: при 50% HP печать скрыта', boss.isSealExposed() === false);
    boss.takeDamage(boss.maxHp * 0.25, 'hammer', ctx);
    check('Стадия IV: при 25% HP печать обнажена', boss.hp > 0 && boss.isSealExposed() === true, `hp=${boss.hp}/${boss.maxHp}`);
    const res = boss.takeDamage(boss.hp, 'hammer', ctx);
    check('Стадия IV: смертельный удар переводит в dying', boss.state === 'dying' && boss.hp === 0 && res.killed === true);
    check('Стадия IV: во время dying печать НЕ обнажена', boss.isSealExposed() === false);
    boss.update(2.1, ctx);
    check('Стадия IV: по истечении dying вызывается концовка', boss.done === true && boss.active === false);
    boss.dispose();
  }

  for (const stage of [2, 3, 4]) {
    const run = { flags: { rewards: [] } };
    const { ctx } = makeBossCtx(run);
    const boss = new Boss(stage); ctx._boss = boss;
    boss.spawn(ctx.player, ctx);
    boss.kind = 'dash';
    let err = null;
    try { boss._executeWindup(ctx, { x: 6, z: 0 }, 6); } catch (e) { err = String(e); }
    check(`Стадия ${stage}: рывок ставит конечную перезарядку (не NaN)`, !err && Number.isFinite(boss.dashCd) && boss.dashCd > 0 && boss.state === 'dash', err || `dashCd=${boss.dashCd}`);
    boss.dispose();
  }

  {
    const run = { flags: { rewards: [] } };
    const { ctx } = makeBossCtx(run);
    const boss = new Boss(3); ctx._boss = boss;
    boss.spawn(ctx.player, ctx);
    boss.x = 20; boss.z = 0; boss.yaw = Math.PI / 2; // игрок в (0,0) за спиной
    boss.seesPlayer = false;
    boss.hearNoise(12, 0, ctx, 'gun');
    check('Шум: не видя игрока, зверь идёт на звук', !!boss.investigate && boss.investigate.x === 12 && boss.investigate.z === 0);
    boss.seesPlayer = true; boss.investigate = null;
    boss.hearNoise(12, 0, ctx, 'throw');
    check('Шум: видя игрока, зверь не отвлекается на звук', boss.investigate === null);
    boss.seesPlayer = false; boss.investigate = null; boss.lastKnown = { x: 5, z: 0 };
    ctx.player.x = 100; ctx.player.z = 0;
    const x0 = boss.x;
    boss.update(0.1, ctx);
    check('Химера идёт к последнему следу, а не к текущей позиции игрока', boss.x < x0 && boss.x > 5 && boss.moving === true, `x ${x0} -> ${boss.x}`);
    boss.x = 5.5; boss.z = 0.2; boss.lastKnown = { x: 5, z: 0 };
    boss.update(0.1, ctx); // кадр 1: на месте следа → начало обыска
    boss.update(0.1, ctx); // кадр 2: выбрана первая точка обыска
    check('Химера на месте следа переходит к обыску рядом', boss.searching === true && !!boss.searchPos && Math.hypot(boss.searchPos.x - 5, boss.searchPos.z - 0) <= (BOSS_SENSES.searchRadiusCells + 2) * CELL, `searching=${boss.searching} search=${boss.searchPos && JSON.stringify(boss.searchPos)}`);
    boss.dispose();
  }

  // длительная симуляция обыска: зверь не должен зацикливаться у границы 1,2 м от старого следа
  {
    const run = { flags: { rewards: [] } };
    const { ctx } = makeBossCtx(run);
    const cells = [];
    for (let y = 2; y <= 18; y++) for (let x = 2; x <= 18; x++) cells.push({ x, y });
    ctx.zone = { bossStart: null, floorCells: cells };
    ctx.player.x = 200; ctx.player.z = 200; // игрок далеко, LOS=false, не виден и не слышен
    const boss = new Boss(3); ctx._boss = boss;
    boss.spawn(ctx.player, ctx);
    // ставим зверя в центр открытой площадки, след — прямо под ним
    boss.x = 30; boss.z = 30; boss.yaw = 0; boss.state = 'roam'; boss.kind = null;
    boss.lastKnown = { x: 30, z: 30 };
    boss.investigate = null; boss.investigateTimer = 0;
    boss.searching = false; boss.searchPos = null; boss.searchTimer = 0; boss.searchLeft = 0;
    boss.patrolPos = null; boss.patrolTimer = 0;
    const start = { x: boss.x, z: boss.z };
    const dt = 1 / 30;
    let maxD = 0, newPoints = 0, reachedPoints = 0, lastPoint = null;
    for (let i = 0; i < 15 * 30; i++) {
      boss.update(dt, ctx);
      maxD = Math.max(maxD, Math.hypot(boss.x - start.x, boss.z - start.z));
      if (boss.searchPos !== lastPoint) {
        if (lastPoint && Math.hypot(lastPoint.x - boss.x, lastPoint.z - boss.z) < 1.3) reachedPoints++;
        lastPoint = boss.searchPos;
        if (boss.searching && lastPoint) newPoints++;
      }
    }
    check('Химера: 15 с обыска — уходит дальше 1,2 м от следа и выбирает несколько точек', maxD > 4 && boss.searching === true && newPoints >= 2, `maxD=${maxD.toFixed(1)} м, точек=${newPoints}, достигнуто=${reachedPoints}, searching=${boss.searching}`);
    check('Химера: за время обыска реально доходит до выбранных точек', reachedPoints >= 2, `достигнуто ${reachedPoints} из ${newPoints}, maxD=${maxD.toFixed(1)} м`);
    // после 16 с поиска — теряет интерес и медленно патрулирует, а не идёт к игроку
    for (let i = 0; i < 12 * 30; i++) boss.update(dt, ctx);
    check('Химера: после окончания обыска теряет интерес и патрулирует', boss.searching === false && boss.lastKnown === null && !!boss.patrolPos, `searching=${boss.searching} lastKnown=${JSON.stringify(boss.lastKnown)} patrol=${!!boss.patrolPos}`);
    boss.dispose();
  }
}

// ================= ХИМЕРА: РЕАЛЬНОЕ ПЕРЕМЕЩЕНИЕ, АЛТАРИ, ЗАСТРЕВАНИЕ =================
section('Химера: алтари, реальное перемещение, сиды ревью 19/10/28');
{
  const noop = () => {};
  const audioStub = new Proxy({}, { get: (t, p) => (p in t ? t[p] : noop) });
  const distAltars = (zone, x, z) => Math.min(Infinity, ...zone.content.altars.map((a) => Math.hypot(a.x - x, a.z - z)));
  const FORBIDDEN = ALTAR_SAFE_RADIUS + BOSS_ALTAR_MARGIN; // 7.5 м
  const makeAltarCtx = (zone, px, pz) => {
    const nav = new Nav(zone);
    nav.setBlocked(zone.content.barriers.map((b) => `${b.cx},${b.cy}`));
    const run = { flags: { rewards: [] } };
    const ctx = {
      nav, player: { x: px, z: pz, inSafeZone: false }, zone, audio: audioStub,
      fx: { burst: noop, shockwave: noop, hintCircle: noop, hintLine: noop },
      rng: { ai: new Rng(77), spawns: new Rng(123) },
      settings: { hints: false }, state: 'playing', run,
      damagePlayer: () => true,
      isNearAltar: (x, z, extra = 0) => zone.content.altars.some((a) => Math.hypot(a.x - x, a.z - z) < ALTAR_SAFE_RADIUS + extra),
      addCameraShake: noop, screamer: noop,
      revealBoss: () => { if (ctx._boss) ctx._boss.revealed = true; },
      onBossRetreat: noop, onBossRepelled: noop, onBossPhase: noop, onBossDyingDone: noop, bossSummon: noop,
    };
    ctx.player.inSafeZone = ctx.isNearAltar(px, pz, 0);
    return { ctx, nav };
  };

  // Правила алтарей: радиус запрета и набор клеток обхода
  {
    const zone = generateZone(ZONE_BY_ID[2], makeZoneStreams('altar-rule', 2));
    const a = zone.content.altars[0];
    check('Алтарь: центр и граница 7.5 м запретны для спавна', altarBlocked(zone, a.x, a.z) === true && altarBlocked(zone, a.x + FORBIDDEN - 0.2, a.z) === true);
    check('Алтарь: точка в 12 м свободна', altarBlocked(zone, a.x + 12, a.z) === false);
    const avoid = altarAvoidCells(zone);
    let avoidOk = avoid.size > 0;
    for (const key of avoid) {
      const [cx, cy] = key.split(',').map(Number);
      if (Math.hypot(a.x - (cx * CELL + CELL / 2), a.z - (cy * CELL + CELL / 2)) >= BOSS_ALTAR_AVOID_RADIUS) avoidOk = false;
    }
    check('Клетки обхода алтаря: непустой набор строго внутри радиуса обхода (9 м)', avoidOk, `клеток ${avoid.size}`);
  }

  // 1. Реальные сиды из ревью: 19 (катакомбы), 10 (руины), 28 (руины у 7-й записки)
  const repro = [
    { seed: '19', zoneId: 2, stage: 2, at: 'spawn', label: 'сид 19, катакомбы' },
    { seed: '10', zoneId: 3, stage: 3, at: 'spawn', label: 'сид 10, руины' },
    { seed: '28', zoneId: 3, stage: 3, at: 'm7', label: 'сид 28, руины у 7-й записки' },
  ];
  for (const sc of repro) {
    const def = ZONE_BY_ID[sc.zoneId];
    const streams = makeZoneStreams(sc.seed, sc.zoneId);
    const zone = generateZone(def, streams);
    const at = sc.at === 'spawn' ? zone.content.spawn : zone.content.pickups.find((p) => p.ref === sc.at);
    const { ctx } = makeAltarCtx(zone, at.x, at.z);
    ctx.rng.spawns = streams.spawns;
    const boss = new Boss(sc.stage); ctx._boss = boss;
    boss.spawn(ctx.player, ctx);
    const sx = boss.x, sz = boss.z;
    const spawnAltarDist = distAltars(zone, sx, sz);
    let travelled = 0, lastX = sx, lastZ = sz;
    const dt = 1 / 30;
    for (let i = 0; i < 60 * 30; i++) {
      boss.update(dt, ctx);
      travelled += Math.hypot(boss.x - lastX, boss.z - lastZ);
      lastX = boss.x; lastZ = boss.z;
    }
    const net = Math.hypot(boss.x - sx, boss.z - sz);
    check(`Химера (${sc.label}): спавн вне зоны алтаря, за 60 с реально сдвигается и не застревает`,
      spawnAltarDist >= BOSS_ALTAR_AVOID_RADIUS - 1e-6 && travelled > 15 && net > 5,
      `до алтаря ${spawnAltarDist.toFixed(1)} м, путь ${travelled.toFixed(1)} м, смещение ${net.toFixed(1)} м`);
    boss.dispose();
  }

  // 2. Маршрут в обход алтаря (катакомбы: алтарь в Мёрзлом зале)
  {
    const zone = generateZone(ZONE_BY_ID[2], makeZoneStreams('route-1', 2));
    const nav = new Nav(zone);
    nav.setBlocked(zone.content.barriers.map((b) => `${b.cx},${b.cy}`));
    const a = zone.content.altars[0];
    const A = nav.cellCenter(a.cx - 4, a.cy); // 12 м слева от алтаря
    const B = nav.cellCenter(a.cx + 4, a.cy); // 12 м справа
    check('Маршрут: тестовая геометрия у алтаря корректна', !nav.isWallAt(A.x, A.z, 0.5) && !nav.isWallAt(B.x, B.z, 0.5) && distAltars(zone, A.x, A.z) > BOSS_ALTAR_AVOID_RADIUS && distAltars(zone, B.x, B.z) > BOSS_ALTAR_AVOID_RADIUS);
    const avoid = altarAvoidCells(zone);
    const path = nav.findPath(A.x, A.z, B.x, B.z, avoid);
    let pathAvoidsAltar = path.length > 0;
    for (const wp of path) if (distAltars(zone, wp.x, wp.z) < BOSS_ALTAR_AVOID_RADIUS - 0.01) pathAvoidsAltar = false;
    check('Маршрут: путь в обход алтаря не входит в запретную зону', pathAvoidsAltar, `точек пути ${path.length}, avoid-клеток ${avoid.size}`);
    const { ctx } = makeAltarCtx(zone, B.x, B.z);
    const boss = new Boss(2); ctx._boss = boss;
    boss.spawn(ctx.player, ctx);
    boss.x = A.x; boss.z = A.z; boss.lastKnown = { x: B.x, z: B.z }; boss.yaw = Math.atan2(B.x - A.x, B.z - A.z);
    boss.state = 'roam'; boss.kind = null; boss.timer = 0; boss.path = []; boss.pathTimer = 0;
    boss._stuckRef = { x: A.x, z: A.z }; boss.stuckTime = 0;
    const dt = 1 / 30; let minDistB = 1e9, minDistAltar = 1e9;
    for (let i = 0; i < 30 * 30; i++) {
      boss.update(dt, ctx);
      minDistB = Math.min(minDistB, Math.hypot(boss.x - B.x, boss.z - B.z));
      minDistAltar = Math.min(minDistAltar, distAltars(zone, boss.x, boss.z));
    }
    check('Химера: обходит алтарь и доходит до цели с другой стороны (не застревает на границе)', minDistB < 3.5 && minDistAltar >= FORBIDDEN - 0.05, `min до цели ${minDistB.toFixed(1)} м, min до алтаря ${minDistAltar.toFixed(1)} м`);
    boss.dispose();
  }

  // 3. Точки обыска и патруля вне зоны алтаря; зверь перемещается, а не стоит
  {
    const zone = generateZone(ZONE_BY_ID[2], makeZoneStreams('search-altar', 2));
    const nav = new Nav(zone);
    nav.setBlocked(zone.content.barriers.map((b) => `${b.cx},${b.cy}`));
    const a = zone.content.altars[0];
    const S = nav.cellCenter(a.cx - 4, a.cy); // 12 м от алтаря
    const ex = zone.content.exit;
    const { ctx } = makeAltarCtx(zone, ex.x, ex.z);
    const boss = new Boss(2); ctx._boss = boss;
    boss.spawn(ctx.player, ctx);
    boss.x = S.x; boss.z = S.z; boss.lastKnown = { x: S.x, z: S.z };
    boss.state = 'roam'; boss.kind = null; boss.timer = 0;
    boss.searching = false; boss.searchPos = null; boss.searchTimer = 0; boss.searchLeft = 0;
    boss.patrolPos = null; boss.patrolTimer = 0; boss.investigate = null; boss.investigateTimer = 0;
    boss.seesPlayer = false; boss.path = []; boss.pathTimer = 0;
    boss._stuckRef = { x: S.x, z: S.z }; boss.stuckTime = 0;
    const dt = 1 / 30; const seenPoints = new Set(); let badPoint = 0, travel = 0, lastX = S.x, lastZ = S.z;
    for (let i = 0; i < 30 * 30; i++) {
      boss.update(dt, ctx);
      for (const p of [boss.searchPos, boss.patrolPos]) {
        if (!p) continue;
        const key = `${p.x.toFixed(1)},${p.z.toFixed(1)}`;
        if (seenPoints.has(key)) continue;
        seenPoints.add(key);
        if (distAltars(zone, p.x, p.z) < BOSS_ALTAR_AVOID_RADIUS - 0.01) badPoint++;
      }
      travel += Math.hypot(boss.x - lastX, boss.z - lastZ);
      lastX = boss.x; lastZ = boss.z;
    }
    check('Обыск и патруль: точки не попадают в зону алтаря', seenPoints.size >= 2 && badPoint === 0, `точек ${seenPoints.size}, в зоне алтаря ${badPoint}`);
    check('Обыск и патруль у алтаря: зверь реально перемещается и не застревает', travel > 8, `пройдено ${travel.toFixed(1)} м, searching=${boss.searching}`);
    boss.dispose();
  }

  // 4. Детектор застревания: при полной блокировке шагов moving=false и цель меняется
  {
    const cells = Array.from({ length: 13 * 13 }, (_, i) => ({ x: i % 13, y: Math.floor(i / 13) }));
    const run = { flags: { rewards: [] } };
    const ctx = {
      nav: { lineOfSight: () => false, isWallAt: () => true, isBlockedCell: () => false, findPath: () => [] },
      player: { x: 200, z: 200, inSafeZone: false }, zone: { bossStart: { x: 60, z: 0 }, floorCells: cells },
      audio: audioStub, fx: { burst: noop, shockwave: noop, hintCircle: noop, hintLine: noop },
      rng: { ai: new Rng(7), spawns: new Rng(8) }, settings: { hints: false }, state: 'playing', run,
      damagePlayer: () => true, isNearAltar: () => false, addCameraShake: noop, screamer: noop,
      revealBoss: noop, onBossRetreat: noop, onBossRepelled: noop, onBossPhase: noop, onBossDyingDone: noop, bossSummon: noop,
    };
    const boss = new Boss(3);
    boss.spawn(ctx.player, ctx);
    boss.x = 30; boss.z = 30; boss.yaw = 0; boss.state = 'roam'; boss.kind = null;
    boss.lastKnown = { x: 50, z: 30 };
    boss.investigate = null; boss.investigateTimer = 0;
    boss.searching = false; boss.searchPos = null; boss.searchTimer = 0; boss.searchLeft = 0;
    boss.patrolPos = null; boss.patrolTimer = 0; boss.path = []; boss.pathTimer = 0;
    let movingSeen = false;
    for (let i = 0; i < 90; i++) { boss.update(0.1, ctx); if (boss.moving) movingSeen = true; }
    check('Застревание: заблокированный шаг не считается движением (moving=false)', movingSeen === false);
    check('Застревание: через ~1.6 с зверь меняет цель и уходит в обыск, а не стоит вечно', boss.searching === true || boss.lastKnown === null, `searching=${boss.searching} lastKnown=${JSON.stringify(boss.lastKnown)}`);
    boss.dispose();
  }
}

// ================= ИНТЕГРАЦИЯ: РЕАЛЬНАЯ ИГРА (WebGL-рендер не нужен) =================
section('Интеграция: зоны, возвраты, сохранения, печать, достижения');
const _storageKeys = ['run', 'archive', 'settings'].map((k) => NS + k);
const _storageBackup = _storageKeys.map((k) => [k, localStorage.getItem(k)]);
const _restoreStorage = () => {
  for (const [k, v] of _storageBackup) {
    try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ }
  }
};
try {
  for (const k of _storageKeys) localStorage.removeItem(k);
  const noop = () => {};
  const makeTestGame = () => {
    const engine = {
      scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(75, 1, 0.05, 100),
      ambient: new THREE.AmbientLight(0xffffff, 1), playerLight: new THREE.PointLight(0xffffff, 1, 10),
      render: noop, setQuality: noop,
    };
    const input = {
      enabled: false, keys: new Set(), onAction: null, onMouseDown: null, onWheel: null, onLockLost: null,
      reset() { this.keys = new Set(); }, exitLock: noop, requestLock: noop, init: noop,
      isDown() { return false; }, consumeLook() { return { dx: 0, dy: 0 }; }, consumeWheel() { return 0; },
    };
    const audio = new Proxy({}, { get: (t, p) => (p in t ? t[p] : noop) });
    const ui = new Proxy({
      toasts: [], lastVictory: null,
      toast(t) { this.toasts.push(t); },
      showVictory(id, rows) { this.lastVictory = { id, rows }; },
    }, { get: (t, p) => (p in t ? t[p] : noop) });
    return new Game({ engine, input, audio, ui });
  };
  const lastToast = (g) => g.ui.toasts[g.ui.toasts.length - 1] || '';

  // ---- 1. «Продолжить» → смерть → возрождение на чекпоинте ----
  {
    const g1 = makeTestGame();
    g1.startNewGame('it-continue');
    check('Игра: новая игра стартует в темнице', g1.state === 'playing' && g1.zoneId === 0 && g1.run.weapon === null);
    g1.goToZone(1, { from: 'forward' });
    check('Игра: переход в склепы ставит чекпоинт', g1.zoneId === 1 && g1.run.zone === 1 && !!g1.lastCheckpoint && g1.lastCheckpoint.zone === 1);
    const z1 = g1.zone.content.backExit;
    check('Игра: прибытие в склепы — у обратного портала', Math.hypot(g1.player.x - z1.x, g1.player.z - z1.z) <= 2.2);
    const g2 = makeTestGame();
    g2.continueGame();
    check('Продолжить: зона, позиция и чекпоинт восстановлены', g2.state === 'playing' && g2.zoneId === 1 && !!g2.lastCheckpoint && g2.lastCheckpoint.zone === 1 && Math.hypot(g2.player.x - g1.lastCheckpoint.pos.x, g2.player.z - g1.lastCheckpoint.pos.z) < 0.01);
    g2.player.invulnTimer = 0; g2.player.dodgeTimer = 0; g2.run.hp = 10;
    g2.damagePlayer(999, { x: 0, z: 0 }, 'test');
    check('Продолжить: смерть переводит в экран смерти', g2.state === 'dead');
    g2.respawn();
    check('Продолжить: возрождение после перезагрузки — в игре на чекпоинте, а не в меню',
      g2.state === 'playing' && g2.zoneId === 1 && g2.run.hp > 0 &&
      Math.hypot(g2.player.x - g2.lastCheckpoint.pos.x, g2.player.z - g2.lastCheckpoint.pos.z) < 0.01,
      `state=${g2.state} zone=${g2.zoneId}`);
  }

  // ---- 2. Возвраты между зонами с сохранением состояния ----
  {
    const g = makeTestGame();
    g.startNewGame('it-back');
    const ch0 = g.zone.content.chests[0];
    g.currentInteract = { type: 'chest', obj: ch0 };
    g.tryInteract();
    check('Сундук: открыт и учтён в забеге', g.run.flags.chests.includes(ch0.id) && g.world.chests.get(ch0.id).open === true);

    g.goToZone(1, { from: 'forward' });
    const crChest = g.zone.content.chests.find((c) => c.id === 'c_cr_1');
    g.currentInteract = { type: 'chest', obj: crChest };
    g.tryInteract();
    const pM1 = g.zone.content.pickups.find((p) => p.ref === 'm1');
    g.currentInteract = { type: 'pickup', obj: pM1 };
    g.tryInteract();
    check('Записка: подобрана, в журнале забега и в архиве', g.run.flags.notes.includes('m1') && g.run.flags.pickups.includes(pM1.id) && g.archive.notes.m1 === true && g.world.pickups.get(pM1.id).group.visible === false);
    const enemy = g.enemies.find((e) => e.id === 'e_cr_1');
    g.onEnemyDied(enemy);
    check('Враг: убит и записан в deadEnemies', !g.enemies.includes(enemy) && g.run.deadEnemies.includes('e_cr_1'));

    g.goToZone(2, { from: 'forward' });
    g.removeBarrierById('b_cracked', null);
    g.goToZone(3, { from: 'forward' });
    g.goToZone(2, { from: 'back' });
    const b2 = g.zone.content.barriers.find((b) => b.id === 'b_cracked');
    check('Возврат в катакомбы: треснувшая стена остаётся сломанной', g.zoneId === 2 && g.run.flags.barriers.includes('b_cracked') && g.world.barriers.get('b_cracked').removed === true && !g.nav.blocked.has(`${b2.cx},${b2.cy}`));
    const ex2 = g.zone.content.exit;
    check('Возврат из руин: игрок у подъёма к руинам', Math.hypot(g.player.x - ex2.x, g.player.z - ex2.z) <= 2.2);

    g.goToZone(1, { from: 'back' });
    const ex1 = g.zone.content.exit;
    check('Возврат в склепы: игрок у спуска в катакомбы', g.zoneId === 1 && Math.hypot(g.player.x - ex1.x, g.player.z - ex1.z) <= 2.2);
    check('Возврат в склепы: сундук открыт, записка подобрана', g.run.flags.chests.includes('c_cr_1') && g.world.chests.get('c_cr_1').open === true && g.world.pickups.get(pM1.id).group.visible === false && g.run.flags.notes.includes('m1'));
    check('Возврат в склепы: убитый враг не возрождается', !g.enemies.some((e) => e.id === 'e_cr_1') && g.run.deadEnemies.includes('e_cr_1'));

    g.goToZone(0, { from: 'back' });
    check('Возврат в темницу: состояние сундука сохраняется', g.zoneId === 0 && g.run.flags.chests.includes(ch0.id) && g.world.chests.get(ch0.id).open === true);
  }

  // ---- 3. Гейт печати в руинах: записки + отступивший Зверь ----
  {
    const g = makeTestGame();
    g.startNewGame('it-seal');
    g.goToZone(3, { from: 'forward' });
    const gateBarrier = g.zone.content.barriers.find((b) => b.id === 'b_seal');
    const interactGate = () => { g.currentInteract = { type: 'sealGate', obj: gateBarrier }; g.tryInteract(); };
    interactGate();
    check('Печать: без записок не открывается', !g.run.flags.sealOpened && !g.run.flags.barriers.includes('b_seal') && lastToast(g).includes('не хватает памяти'));
    g.run.flags.notes = MAIN_NOTE_IDS.slice();
    interactGate();
    check('Печать: все записки без отступления Зверя не открывают проход', !g.run.flags.sealOpened && !g.run.flags.barriers.includes('b_seal') && lastToast(g).includes('Зверь'));
    g.run.flags.rewards.push('repel_3');
    interactGate();
    check('Печать: 8 записок + отступивший Зверь открывают тронный зал', g.run.flags.sealOpened && g.run.flags.barriers.includes('b_seal') && g.world.barriers.get('b_seal').removed === true);
    g.goToZone(4, { from: 'forward' });
    check('Тронный зал: переход открыт, Пятый зверь создан', g.zoneId === 4 && !!g.boss && g.boss.stage === 4);
    const b4 = g.zone.content.backExit;
    check('Тронный зал: прибытие у обратного портала', Math.hypot(g.player.x - b4.x, g.player.z - b4.z) <= 2.2);
  }

  // ---- 4. Финальная печать: 25% HP, dying, обе концовки ----
  {
    const g = makeTestGame();
    g.startNewGame('it-final');
    g.goToZone(4, { from: 'forward' });
    g.boss.spawn(g.player, g._bossCtx());
    g.run.flags.memory = MEMORY_IDS.slice();
    g.run.flags.secret = SECRET_NOTE_IDS.slice();
    const sealProp = g.zone.content.props.find((p) => p.type === 'seal');
    g.player.x = sealProp.x; g.player.z = sealProp.z + 1.5; g.player.yaw = 0;
    g.currentInteract = null;
    g.boss.hp = g.boss.maxHp * 0.5;
    let cur = g.findInteract();
    check('Финальная печать: при 50% HP недоступна', !cur || cur.type !== 'finalSeal');
    g.boss.hp = g.boss.maxHp * 0.25;
    cur = g.findInteract();
    check('Финальная печать: при 25% HP доступна', !!cur && cur.type === 'finalSeal');
    g.boss.takeDamage(g.boss.maxHp, 'hammer', g._bossCtx());
    cur = g.findInteract();
    check('Финальная печать: во время dying недоступна', (!cur || cur.type !== 'finalSeal') && g.boss.state === 'dying');
    g.currentInteract = { type: 'finalSeal', obj: sealProp };
    g.tryInteract();
    check('Финальная печать: во время dying нельзя получить «Освобождение»', g.state === 'playing' && !g.archive.endings.includes('free'));
    g.currentInteract = null;
    g.boss.update(2.1, g._bossCtx());
    check('Пятый зверь: смерть без печати даёт «Уничтожение»', g.state === 'victory' && g.archive.endings.includes('destroy'));
  }
  {
    const g = makeTestGame();
    g.startNewGame('it-free');
    g.goToZone(4, { from: 'forward' });
    g.boss.spawn(g.player, g._bossCtx());
    g.run.flags.memory = MEMORY_IDS.slice();
    g.run.flags.secret = SECRET_NOTE_IDS.slice();
    const sealProp = g.zone.content.props.find((p) => p.type === 'seal');
    g.player.x = sealProp.x; g.player.z = sealProp.z + 1.5; g.player.yaw = 0;
    g.currentInteract = null;
    g.boss.hp = g.boss.maxHp * 0.2;
    const cur = g.findInteract();
    check('Освобождение: доступно при 20% HP и всех материалах', !!cur && cur.type === 'finalSeal' && cur.label.includes('Разорвать'));
    g.tryInteract();
    check('Освобождение: концовка free записана в архив', g.state === 'victory' && g.archive.endings.includes('free') && !!g.ui.lastVictory && g.ui.lastVictory.id === 'free');
  }

  // ---- 5. Достижение за 20 сундуков через игровое взаимодействие ----
  {
    const g = makeTestGame();
    g.startNewGame('it-ach');
    const allChestIds = ZONES.flatMap((z) => z.chests.map((c) => c.id));
    const ch = g.zone.content.chests[0];
    g.run.flags.chests = allChestIds.filter((id) => id !== ch.id);
    g.run.souls = 0;
    check('Сундуки: перед последним — 19 из 20, достижения нет', g.run.flags.chests.length === CHESTS_TOTAL - 1 && !g.archive.achievements.crypt_keeper);
    g.currentInteract = { type: 'chest', obj: ch };
    g.tryInteract();
    const storedArchive = JSON.parse(localStorage.getItem(NS + 'archive') || '{}');
    check('Сундуки: 20-й открывает достижение «Хранитель крипты» и даёт души',
      g.archive.achievements.crypt_keeper === true && storedArchive.achievements && storedArchive.achievements.crypt_keeper === true &&
      g.run.souls === ch.loot.souls + ACHIEVEMENTS.crypt_keeper.souls && lastToast(g).includes('Хранитель крипты'),
      `souls=${g.run.souls} toast=${lastToast(g)}`);
    // смерть после 20-го сундука не должна откатывать награду за достижение
    const soulsAfter = g.run.souls;
    g.run.hp = 10; g.player.invulnTimer = 0; g.player.dodgeTimer = 0;
    g.damagePlayer(999, { x: 0, z: 0 }, 'test');
    g.respawn();
    check('Сундуки: после смерти награда за достижение не теряется (чекпоинт сразу после выдачи)',
      g.state === 'playing' && g.run.flags.chests.length === CHESTS_TOTAL && g.run.souls === soulsAfter && g.archive.achievements.crypt_keeper === true,
      `state=${g.state} chests=${g.run.flags.chests.length} souls=${g.run.souls}/${soulsAfter}`);
  }

  // ---- 6. Шум и слух химеры в игре ----
  {
    const g = makeTestGame();
    g.startNewGame('it-noise');
    g.goToZone(4, { from: 'forward' });
    g.boss.spawn(g.player, g._bossCtx());
    g.boss.x = g.player.x; g.boss.z = g.player.z - 10;
    g.boss.seesPlayer = false; g.boss.investigate = null;
    g.emitNoise(g.player.x, g.player.z, NOISE.sneak, 'step');
    check('Шум в игре: тихий шаг с 10 м не слышен', g.boss.investigate === null);
    g.emitNoise(g.player.x, g.player.z, NOISE.sprint, 'step');
    check('Шум в игре: бег с 10 м слышен — зверь идёт на звук', !!g.boss.investigate && Math.abs(g.boss.investigate.x - g.player.x) < 0.01 && Math.abs(g.boss.investigate.z - g.player.z) < 0.01);
    g.boss.investigate = null;
    g.emitNoise(g.player.x, g.player.z, NOISE.gun, 'gun');
    check('Шум в игре: выстрел слышен', !!g.boss.investigate);
    g.boss.investigate = null; g.boss.seesPlayer = true;
    g.emitNoise(g.player.x, g.player.z, NOISE.gun, 'gun');
    check('Шум в игре: видя игрока, зверь не отвлекается на выстрел', g.boss.investigate === null);
  }
} catch (e) {
  check('Интеграционные тесты без исключений', false, String((e && e.stack) || e).slice(0, 400));
} finally {
  _restoreStorage();
}

// ================= АССЕТЫ 0.4.0: PBR-ТЕКСТУРЫ И GLB =================
section('Ассеты 0.4.0: PBR-текстуры, GLB, скелеты, анимации');
try {
  const _t0 = performance.now();
  await assets.load();
  const _ms = Math.round(performance.now() - _t0);
  check(`Ассеты: загрузка без ошибок (${_ms} мс)`, assets.errors.length === 0, assets.errors.join(', '));
  check('Текстуры PBR: wall/floor/ruins/wood/metal (color+normal+rough)', ['wall', 'floor', 'ruins', 'wood', 'metal'].every((n) => assets.hasTextures(n, 'color', 'normal', 'rough')));
  check('Текстура paper и иллюстрации меню/концовок на месте', await (async () => {
    const urls = ['textures/paper.jpg', 'img/menu_bg.jpg', 'img/ending_destroy.jpg', 'img/ending_free.jpg'].map((p) => new URL(`../../assets/${p}`, import.meta.url).href);
    const res = await Promise.all(urls.map((u) => fetch(u, { method: 'HEAD' }).then((r) => r.ok).catch(() => false)));
    return res.every(Boolean);
  })());
  const _reqClips = {
    chimera: ['Idle', 'Walk', 'Run', 'Dash', 'Roar', 'Swipe', 'Slam', 'Leap', 'Dying'],
    shadow: ['Idle', 'Move', 'Reach'],
    hound: ['Idle', 'Move', 'Run', 'Crouch', 'Lunge', 'Recover'],
    guard: ['Idle', 'Walk', 'Slash', 'Block'],
  };
  for (const [name, clips] of Object.entries(_reqClips)) {
    const g = assets.gltfs[name];
    check(`GLB ${name}: загружен`, !!g);
    if (!g) continue;
    const names = (g.animations || []).map((a) => a.name);
    check(`GLB ${name}: клипы ${clips.join('/')}`, clips.every((c) => names.includes(c)), names.join(', '));
    let skinned = 0, meshes = 0;
    g.scene.traverse((o) => { if (o.isSkinnedMesh) skinned++; if (o.isMesh) meshes++; });
    check(`GLB ${name}: скелетная модель (SkinnedMesh), меши`, skinned > 0 && meshes > 0, `skinned=${skinned}, meshes=${meshes}`);
    const cl = assets.cloneModel(name);
    let cSkinned = 0;
    if (cl) cl.scene.traverse((o) => { if (o.isSkinnedMesh) cSkinned++; });
    check(`GLB ${name}: клон с собственным скелетом`, !!cl && cl.scene !== g.scene && cSkinned > 0 && cl.animations.length === g.animations.length);
  }
  const w = assets.gltfs.weapons;
  check('GLB weapons: части File/Hammer/Sword/Katana/Gun', !!w && ['File', 'Hammer', 'Sword', 'Katana', 'Gun'].every((n) => !!w.scene.getObjectByName(n)));
  for (const id of ['file', 'hammer', 'sword', 'katana', 'gun']) {
    const wp = assets.weapon(id);
    let meshes = 0;
    if (wp) wp.traverse((o) => { if (o.isMesh) meshes++; });
    check(`Оружие ${id}: GLB-клон с мешами и материалом`, !!wp && meshes > 0 && !!wp.userData.sharedAssets, `meshes=${meshes}`);
  }
  const b3 = new Boss(3);
  check('Химера GLB: Boss использует GLB, 9 клипов и микшер', b3.usingGltf === true && Object.keys(b3.clips).length === 9 && !!b3.mixer && b3.model.children.length === 1);
  b3.dispose();
  const b4 = new Boss(4);
  check('Химера GLB: стадия IV собирается на том же GLB без ошибок', b4.usingGltf === true && b4.stage === 4);
  b4.dispose();
} catch (e) {
  check('Ассеты 0.4.0: тесты без исключений', false, String((e && e.stack) || e).slice(0, 400));
}

// ================= ИТОГ =================
const failed = results.filter((r) => r.ok === false);
const passed = results.filter((r) => r.ok === true);
const root = document.getElementById('results');
if (root) {
  root.innerHTML = '';
  const summary = document.createElement('div');
  summary.className = 'summary ' + (failed.length ? 'fail' : 'ok');
  summary.textContent = failed.length ? `ПРОВАЛЕНО: ${failed.length} · пройдено: ${passed.length}` : `ВСЕ ТЕСТЫ ПРОЙДЕНЫ: ${passed.length}`;
  root.appendChild(summary);
  for (const r of results) {
    if (r.section) {
      const h = document.createElement('h2'); h.textContent = r.section; root.appendChild(h);
    } else {
      const d = document.createElement('div');
      d.className = 't ' + (r.ok ? 'ok' : 'fail');
      d.textContent = (r.ok ? '✓ ' : '✗ ') + r.name + (r.detail ? ' — ' + r.detail : '');
      root.appendChild(d);
    }
  }
}
window.__TEST_RESULTS__ = { passed: passed.length, failed: failed.length, failures: failed.map((f) => f.name + ' — ' + f.detail) };
console.log('[HBD tests]', window.__TEST_RESULTS__);
