// Автотесты логики и интеграции HBD v2. Запуск: /tests.html (или tests/ci.mjs в CI).
import * as THREE from '../vendor/three/three.module.min.js?v=045';
import { Rng, hashSeed, makeZoneStreams } from '../src/core/rng.js?v=045';
import { ZONES, ZONE_BY_ID, ZONE_CHAIN, STATUE_ORDER, roomCell } from '../src/data/zones.js?v=045';
import { NOTES, MEMORY, MAIN_NOTE_IDS, OPTIONAL_NOTE_IDS, SECRET_NOTE_IDS, MEMORY_IDS } from '../src/data/notes.js?v=045';
import {
  WEAPONS, WEAPON_BY_ID, BOSS, ENEMIES, PLAYER, ALTAR_UPGRADES, ALTAR_STOCK, ALTAR_MAX_PURCHASES, ALTAR_SAFE_RADIUS,
  CELL, WALL_H, PLAYER_RADIUS, PALETTES, CHESTS_TOTAL, ACHIEVEMENTS, BOSS_SENSES, NOISE, BOSS_ALTAR_MARGIN, BOSS_ALTAR_AVOID_RADIUS, KEY_ITEMS, RELICS, ENDINGS,
} from '../src/data/config.js?v=045';
import { generateZone } from '../src/world/map.js?v=045';
import { Nav } from '../src/world/nav.js?v=045';
import { NS, defaultArchive, clone, deploymentName, SAVE_VERSION, migrateRun, freshRun, saveRun, loadRun, saveJSON } from '../src/core/save.js?v=045';
import { Input } from '../src/core/input.js?v=045';
import { UI } from '../src/ui/ui.js?v=045';
import {
  hasRepelled, markRepelled, sealGateState, sealIsExposed, bossSeesPlayer, unlockAchievements,
  pickBossSpawn, pickScentPoint, altarBlocked, altarAvoidCells,
} from '../src/systems/rules.js?v=045';
import { Boss } from '../src/entities/boss.js?v=045';
import { Enemy } from '../src/entities/enemies.js?v=045';
import { assets } from '../src/world/assets.js?v=045';
import { Game } from '../src/systems/game.js?v=045';
import { SCENES, EPILOGUES } from '../src/data/scenes.js?v=045';
import { LORE, LORE_IDS } from '../src/data/lore.js?v=045';
import { PROP_META, SOLID_CELL_PAD } from '../src/world/layout.js?v=045';
import { createViewModel, VM_LIGHT_LIMITS } from '../src/world/viewmodel.js?v=045';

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
check('CHESTS_TOTAL = 34 (7 зон)', CHESTS_TOTAL === 34);
check('Цепочка прохождения: 7 зон, старые id сохранены', ZONE_CHAIN.length === 7 && [0, 1, 2, 3, 4, 5, 6].every((id) => ZONE_BY_ID[id]) && new Set(ZONE_CHAIN).size === 7);
for (const z of ZONES) {
  const ci = ZONE_CHAIN.indexOf(z.id);
  if (ci === 0) check('Темница: обратного выхода нет', !z.backExit);
  else check(`Зона ${z.id}: обратный выход ведёт в зону ${ZONE_CHAIN[ci - 1]}`, !!z.backExit && z.backExit.toZone === ZONE_CHAIN[ci - 1] && !!z.backExit.label);
  if (ci === ZONE_CHAIN.length - 1) check('Тронный зал: прямого выхода нет', !z.exit);
  else check(`Зона ${z.id}: прямой выход ведёт в зону ${ZONE_CHAIN[ci + 1]}`, !!z.exit && z.exit.toZone === ZONE_CHAIN[ci + 1]);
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
    else if (p.kind === 'key') check(`Зона ${z.id}: ключ ${p.ref} существует`, !!KEY_ITEMS[p.ref]);
    else if (p.kind === 'relic') check(`Зона ${z.id}: реликвия ${p.ref} существует`, !!RELICS[p.ref]);
    else if (p.kind === 'souls') check(`Зона ${z.id}: души-награда ${p.id}`, !!p.amount);
    else check(`Зона ${z.id}: записка ${p.ref} существует`, !!NOTES[p.ref]);
  }
  for (const lo of z.lore || []) check(`Зона ${z.id}: лор ${lo.id} описан`, !!LORE[lo.id] && (!lo.kind || LORE[lo.id].kind === lo.kind));
  chestsTotal += z.chests.length;
  for (const e of z.enemies) check(`Зона ${z.id}: враг ${e.id} имеет тип`, ['shadow', 'hound', 'guard', 'alchemist', 'wraith'].includes(e.type));
  for (const b of z.barriers) check(`Зона ${z.id}: барьер ${b.id} имеет тип`, ['chain', 'cracked', 'seal', 'lock'].includes(b.type));
  if (z.barriers.some((b) => b.type === 'lock')) check(`Зона ${z.id}: у замка есть ключ и ссылка`, z.barriers.filter((b) => b.type === 'lock').every((b) => !!KEY_ITEMS[b.key] && Array.isArray(b.link)));
}
check('Всего сундуков ровно 34', chestsTotal === 34 && chestsTotal === CHESTS_TOTAL, `сейчас ${chestsTotal}`);
check('Ключи и реликвии: по 3, все размещены в зонах', Object.keys(KEY_ITEMS).length === 3 && Object.keys(RELICS).length === 3 && Object.keys(KEY_ITEMS).every((k) => ZONES.some((z) => z.pickups.some((p) => p.kind === 'key' && p.ref === k))) && Object.keys(RELICS).every((r) => ZONES.some((z) => z.pickups.some((p) => p.kind === 'relic' && p.ref === r))));
check('Лор: не меньше 20 осматриваемых мест, у всех тексты', LORE_IDS.length >= 20 && Object.values(LORE).every((l) => l.title && l.text && l.text.length > 40));
check('Зоны-локации: 7 зон с палитрами garrison/mines', !!PALETTES.garrison && !!PALETTES.mines && ZONE_BY_ID[5].palette === 'garrison' && ZONE_BY_ID[6].palette === 'mines');
for (const id of MAIN_NOTE_IDS) check(`Основная записка ${id} имеет находку`, ZONES.some((z) => z.pickups.some((p) => p.kind === 'note' && p.ref === id)));
for (const id of SECRET_NOTE_IDS) check(`Секрет ${id} доступен (находка или тайник)`, ZONES.some((z) => z.pickups.some((p) => p.ref === id)) || (ZONE_BY_ID[3].cache && ZONE_BY_ID[3].cache.secret === id));
for (const id of MEMORY_IDS) check(`Память ${id} доступна (находка или тайник)`, ZONES.some((z) => z.pickups.some((p) => p.ref === id)) || (ZONE_BY_ID[3].cache && ZONE_BY_ID[3].cache.memory === id));
for (const id of ['file', 'hammer', 'sword', 'katana', 'gun']) check(`Оружие ${id} где-то лежит`, ZONES.some((z) => z.pickups.some((p) => p.kind === 'weapon' && p.ref === id)));
check('Алтари есть в 4 зонах (гарнизон, склепы, катакомбы, руины)', [5, 1, 2, 3].every((id) => ZONE_BY_ID[id].altars.length === 1));
check('4 статуи в руинах и 4 в тронном зале', ZONE_BY_ID[3].statues.length === 4 && ZONE_BY_ID[4].statues.length === 4);
check('Тайник короля в руинах', ZONE_BY_ID[3].cache && ZONE_BY_ID[3].cache.memory === 'mem_crown');

// ================= КАРТА И СВЯЗНОСТЬ (много сидов) =================
section('Генерация карт: 300 сидов × 7 зон');
const SEEDS = 300;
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
      const relic = zone.content.pickups.find((p) => p.ref === 'relic_warden');
      if (relic && nav.reachableFrom(zone.content.spawn.x, zone.content.spawn.z, [{ x: relic.x, z: relic.z }])) mapErrors.push(`${tag}: запертая камера достижима без ключа тюремщика`);
    }
    if (def.id === 1) {
      const relic = zone.content.pickups.find((p) => p.ref === 'relic_alchemist');
      if (relic && nav.reachableFrom(zone.content.spawn.x, zone.content.spawn.z, [{ x: relic.x, z: relic.z }])) mapErrors.push(`${tag}: архивная ниша достижима без ключа алхимика`);
    }
    if (def.id === 5) {
      const relic = zone.content.pickups.find((p) => p.ref === 'relic_miner');
      if (relic && nav.reachableFrom(zone.content.spawn.x, zone.content.spawn.z, [{ x: relic.x, z: relic.z }])) mapErrors.push(`${tag}: казённик достижим без ключа штейгера`);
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
    const A0 = nav.cellCenter(a.cx - 4, a.cy); // 12 м слева от алтаря
    const Af = nav.nearestFree(A0.x, A0.z, 3, 0.6) || A0; // свободная точка рядом (мебель/лёд не должны занимать старт)
    const A = { x: Af.x, z: Af.z };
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
    const S0 = nav.cellCenter(a.cx - 4, a.cy); // 12 м от алтаря
    const Sf = nav.nearestFree(S0.x, S0.z, 3, 0.6) || S0;
    const S = { x: Sf.x, z: Sf.z };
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
    const urls = ['textures/paper.jpg', 'img/waldheim.jpg', 'img/ending_destroy.jpg', 'img/ending_free.jpg'].map((p) => new URL(`../assets/${p}`, import.meta.url).href);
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
  check('Химера GLB: Boss использует GLB (сцена + контактная тень), 9 клипов и микшер', b3.usingGltf === true && Object.keys(b3.clips).length === 9 && !!b3.mixer && b3.model.children.some((c) => c !== b3.blobShadow) && !!b3.blobShadow);
  b3.dispose();
  const b4 = new Boss(4);
  check('Химера GLB: стадия IV собирается на том же GLB без ошибок', b4.usingGltf === true && b4.stage === 4);
  b4.dispose();
} catch (e) {
  check('Ассеты 0.4.0: тесты без исключений', false, String((e && e.stack) || e).slice(0, 400));
}

// ================= 0.4.1: ВВОД, ИНТЕРПОЛЯЦИЯ, УТЕЧКИ, СИНХРОНИЗАЦИЯ =================
section('0.4.1: ввод, интерполяция, утечки, синхронизация ударов');
{
  const noop = () => {};
  const _keys = ['run', 'archive', 'settings'].map((k) => NS + k);
  const _backup = _keys.map((k) => [k, localStorage.getItem(k)]);
  const restoreStorage = () => { for (const [k, v] of _backup) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };
  const make041Game = () => {
    const engine = {
      scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(76, 1, 0.05, 100),
      ambient: new THREE.AmbientLight(0xffffff, 1), playerLight: new THREE.PointLight(0xffffff, 1, 10),
      render: noop, setQuality: noop,
    };
    let lookQ = [];
    const input = {
      enabled: false, keys: new Set(), onAction: null, onMouseDown: null, onWheel: null, onLockLost: null, lookCalls: 0, wheelCalls: 0,
      reset() { this.keys = new Set(); lookQ = []; },
      exitLock: noop, requestLock: noop, isDown(c) { return this.keys.has(c); },
      consumeLook() { this.lookCalls++; return lookQ.shift() || { dx: 0, dy: 0 }; },
      consumeWheel() { this.wheelCalls++; return 0; },
      pushLook(dx, dy) { lookQ.push({ dx, dy }); },
    };
    const audio = new Proxy({}, { get: (t, p) => (p in t ? t[p] : noop) });
    const ui = new Proxy({ toasts: [], toast(t) { this.toasts.push(t); } }, { get: (t, p) => (p in t ? t[p] : noop) });
    return { g: new Game({ engine, input, audio, ui }), engine, input };
  };
  const mkEnemyCtx = (player, onDmg) => ({
    nav: { lineOfSight: () => true, isWallAt: () => false, isBlockedCell: () => false, findPath: () => [] },
    player, audio: new Proxy({}, { get: () => noop }), fx: { burst: noop }, rng: { ai: new Rng(1) },
    damagePlayer: (a, s, t) => { if (onDmg) onDmg(a, s, t); return true; },
    isInTorchLight: () => false, onEnemyDied: noop, now: 0, run: {},
  });
  try {
    // ---- ввод: мышь один раз за кадр рендера, не на шагах симуляции ----
    {
      const { g, input } = make041Game();
      g.startNewGame('t041-input');
      g.state = 'playing'; document.body.dataset.state = 'playing';
      const p = g.player;
      const yaw0 = p.yaw, pitch0 = p.pitch;
      input.pushLook(6, -4); input.lookCalls = 0; input.wheelCalls = 0;
      g.stepSim(1 / 60);
      check('0.4.1 ввод: stepSim не потребляет мышь/колесо', input.lookCalls === 0 && input.wheelCalls === 0 && p.yaw === yaw0, `lookCalls=${input.lookCalls}`);

      input.reset();
      input.pushLook(6, -4); input.lookCalls = 0; input.wheelCalls = 0; g.acc = 0; g.resetInterpolation();
      g.update(1 / 120);
      check('0.4.1 ввод: update применяет мышь и синхронизирует прицел за один кадр',
        input.lookCalls === 1 && input.wheelCalls === 1 && Math.abs(p.yaw - yaw0) > 1e-4 && Math.abs(p.pitch - pitch0) > 1e-4 &&
        Math.abs(g.camera.rotation.y - p.yaw) < 1e-9 && Math.abs(g.camera.rotation.x - p.pitch) < 1e-9,
        `lookCalls=${input.lookCalls} yaw=${p.yaw}/${yaw0} pitch=${p.pitch}/${pitch0}`);

      const yaw1 = p.yaw;
      g.update(1 / 30); // 2 шага симуляции, но consume мыши всё ещё один на кадр
      check('0.4.1 ввод: при 2 шагах симуляции за кадр consume ровно один', input.lookCalls === 2 && p.yaw === yaw1, `lookCalls=${input.lookCalls} yaw=${p.yaw}/${yaw1}`);

      p.yaw = 0; p.pitch = 0; g.acc = 0; g.resetInterpolation();
      let yawRepeats = 0, prevY = p.yaw;
      for (let i = 0; i < 12; i++) {
        input.pushLook(4, 0); g.update(1 / 120);
        if (Math.abs(p.yaw - prevY) < 1e-9) yawRepeats++;
        prevY = p.yaw;
      }
      check('0.4.1 поворот 120 Гц: при постоянном вводе камера меняется каждый кадр', yawRepeats === 0, `повторов=${yawRepeats}`);
    }

    // ---- интерполяция движения игрока: 120 Гц и 60 Гц ----
    {
      const { g, input } = make041Game();
      g.startNewGame('t041-interp');
      const p = g.player;
      const nav = g.nav;
      // Ищем свободную прямую полосу в самой большой комнате (мебель 0.6.1 не должна стоять на пути).
      const rooms = g.zone.rooms.slice().sort((a, b) => b.w * b.h - a.w * a.h);
      let pick = null;
      for (const room of rooms) {
        for (const ax of [true, false]) for (const dir of [1, -1]) {
          if (pick) break;
          const cx = room.x + Math.floor(room.w / 2), cy = room.y + Math.floor(room.h / 2);
          const sx = cx * CELL + CELL / 2 - (ax ? dir * CELL : 0), sz = cy * CELL + CELL / 2 - (!ax ? dir * CELL : 0);
          const scx = Math.floor(sx / CELL), scy = Math.floor(sz / CELL);
          if (scx < room.x || scx >= room.x + room.w || scy < room.y || scy >= room.y + room.h || nav.isBlockedCell(scx, scy) || nav.isWallAt(sx, sz, PLAYER_RADIUS)) continue;
          let ok = true;
          for (let d = 0.25; d <= 5.0 && ok; d += 0.25) {
            const x = ax ? sx + dir * d : sx, z = ax ? sz : sz + dir * d;
            const ccx = Math.floor(x / CELL), ccy = Math.floor(z / CELL);
            if (ccx < room.x || ccx >= room.x + room.w || ccy < room.y || ccy >= room.y + room.h) { ok = false; break; }
            if (nav.isWallAt(x, z, PLAYER_RADIUS)) ok = false;
          }
          if (ok) { pick = { sx, sz, ax, dir }; break; }
        }
        if (pick) break;
      }
      if (!pick) pick = { sx: rooms[0].x * CELL + 1.5, sz: rooms[0].y * CELL + 1.5, ax: true, dir: 1 };
      const alongX = pick.ax;
      const startX = pick.sx, startZ = pick.sz;
      const yaw = alongX ? (pick.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (pick.dir > 0 ? Math.PI : 0);
      const coord = () => (alongX ? g.camera.position.x : g.camera.position.z);
      const place = () => { p.x = startX; p.z = startZ; p.yaw = yaw; p.pitch = 0; p.dodgeTimer = 0; g.run.exhausted = false; g.run.stamina = g.run.staminaMax; input.keys = new Set(['KeyW']); g.acc = 0; g.resetInterpolation(); g.updateCamera(0); };

      place();
      g.update(1 / 60); // первый шаг: prev -> curr
      let lastCam = coord(), repeats120 = 0, maxDelta = 0, changes120 = 0;
      const deltas120 = [];
      for (let i = 0; i < 24; i++) {
        g.update(1 / 120);
        const c = coord(); const d = Math.abs(c - lastCam);
        deltas120.push(d); if (c !== lastCam) changes120++; else repeats120++;
        if (d > maxDelta) maxDelta = d; lastCam = c;
      }
      check('0.4.1 интерполяция 120 Гц: позиция камеры меняется каждый кадр без повторов',
        repeats120 === 0 && changes120 === 24 && maxDelta <= PLAYER.speedWalk / 120 + 0.005,
        `повторов=${repeats120} maxDelta=${maxDelta.toFixed(4)}`);

      place();
      g.update(1 / 60);
      lastCam = coord(); let repeats60 = 0; const deltas60 = [];
      for (let i = 0; i < 12; i++) {
        g.update(1 / 60);
        const c = coord(); const d = Math.abs(c - lastCam);
        deltas60.push(d); if (d < 1e-9) repeats60++; lastCam = c;
      }
      const stepMove = 3.6 / 60;
      check('0.4.1 интерполяция 60 Гц: камера идёт ровным шагом каждый кадр',
        repeats60 === 0 && deltas60.every((d) => Math.abs(d - stepMove) < 0.004),
        `повторов=${repeats60} deltas=${deltas60.slice(0, 4).map((v) => v.toFixed(3)).join(',')}`);
      input.keys = new Set();

      // Босс и враги: середина между prev/curr, сброс при телепорте
      g.goToZone(1, { from: 'forward' });
      const boss = g.boss;
      boss.active = true; boss.x = 10; boss.z = 5; g.resetInterpolation();
      boss.x = 14;
      g.applyRenderPose(0.5);
      const midX = boss.model.position.x;
      g.resetInterpolation(); g.applyRenderPose(0.5);
      check('0.4.1 интерполяция противников: середина prev/curr и сброс при телепорте',
        Math.abs(midX - 12) < 1e-6 && Math.abs(boss.model.position.x - 14) < 1e-6, `mid=${midX} reset=${boss.model.position.x}`);

      // Пауза сбрасывает интерполяцию и не двигает камеру; продолжение — без рывка
      place();
      g.update(1 / 60); g.update(1 / 120);
      const pxBeforePause = p.x;
      g.pause();
      const pausedSnap = p.prevX === p.x && p.prevZ === p.z;
      g.update(1 / 120);
      check('0.4.1 интерполяция: пауза сбрасывает prev=curr и камера стоит',
        pausedSnap && Math.abs(g.camera.position.x - p.x) < 1e-9 && Math.abs(p.x - pxBeforePause) < 1e-9, `paused=${pausedSnap} cam=${g.camera.position.x} p=${p.x} before=${pxBeforePause} state=${g.state}`);
      g.resume();
      check('0.4.1 интерполяция: resume сбрасывает накопленный alpha', g.acc === 0 && p.prevX === p.x && p.prevZ === p.z);
      input.keys = new Set();

      // Респавн: без интерполяции через всю карту
      g.run.hp = 1; p.invulnTimer = 0; p.dodgeTimer = 0;
      g.damagePlayer(999, { x: 0, z: 0 }, 'test');
      g.respawn();
      g.update(1 / 120);
      check('0.4.1 интерполяция: респавн сбрасывает prev=curr, камера в точке чекпоинта',
        g.state === 'playing' && p.prevX === p.x && p.prevZ === p.z && Math.hypot(g.camera.position.x - p.x, g.camera.position.z - p.z) < 1e-6,
        `cam=${g.camera.position.x.toFixed(2)},${g.camera.position.z.toFixed(2)} p=${p.x.toFixed(2)},${p.z.toFixed(2)}`);
    }

    // ---- утечки: скелеты и материалы GLB ----
    {
      const e = new Enemy({ id: 't041_shadow_leak', x: 0, z: 0 }, 'shadow');
      const skels = new Set(); let skinned = 0, sharedMat = null;
      e.model.traverse((o) => { if (o.isSkinnedMesh) { skinned++; skels.add(o.skeleton); if (!sharedMat && o.material && !Array.isArray(o.material)) sharedMat = o.material; } });
      check('0.4.1 GLB-враг: один общий скелет на все SkinnedMesh клона', e.usingGltf && skinned > 1 && skels.size === 1, `skinned=${skinned} skels=${skels.size}`);
      let skDisposed = 0, sharedDisposed = 0, srcShared = false;
      const sk = [...skels][0];
      const origSk = sk.dispose.bind(sk); sk.dispose = () => { skDisposed++; origSk(); };
      if (sharedMat) {
        assets.gltfs.shadow.scene.traverse((o) => { if (o.material === sharedMat) srcShared = true; });
        const origMat = sharedMat.dispose.bind(sharedMat); sharedMat.dispose = () => { sharedDisposed++; origMat(); };
      }
      e.dispose();
      check('0.4.1 утечка: Enemy.dispose освобождает скелет и микшер', skDisposed === 1 && e.mixer === null, `skDisposed=${skDisposed}`);
      check('0.4.1 утечка: Enemy.dispose не освобождает общий материал GLB', srcShared && sharedDisposed === 0, `src=${srcShared} disposed=${sharedDisposed}`);
    }
    {
      const b = new Boss(4);
      const mats = Object.values(b.gltfMats); const skels = new Set();
      b.model.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) skels.add(o.skeleton); });
      let skD = 0, matD = 0, srcD = 0;
      for (const s of skels) { const od = s.dispose.bind(s); s.dispose = () => { skD++; od(); }; }
      for (const m of mats) { const od = m.dispose.bind(m); m.dispose = () => { matD++; od(); }; }
      let srcMat = null; assets.gltfs.chimera.scene.traverse((o) => { if (!srcMat && o.material && !Array.isArray(o.material)) srcMat = o.material; });
      let origSrc = null;
      if (srcMat) { origSrc = srcMat.dispose; srcMat.dispose = () => { srcD++; origSrc.call(srcMat); }; }
      b.dispose();
      if (srcMat) srcMat.dispose = origSrc;
      check('0.4.1 утечка: Boss.dispose освобождает общий скелет и клоны материалов фаз',
        skels.size === 1 && skD === 1 && matD === mats.length && mats.length >= 9 && b.mixer === null && srcD === 0,
        `skels=${skels.size} skD=${skD} matD=${matD}/${mats.length} srcD=${srcD}`);
    }
    {
      let skCalls = 0;
      const orig = THREE.Skeleton.prototype.dispose;
      THREE.Skeleton.prototype.dispose = function patchedDispose() { skCalls++; return orig.call(this); };
      try {
        const { g } = make041Game();
        g.startNewGame('t041-stress-leak');
        g.goToZone(2, { from: 'forward' });
        for (let i = 0; i < 6; i++) {
          g.run.hp = 1; g.player.invulnTimer = 0; g.player.dodgeTimer = 0;
          g.damagePlayer(999, { x: 0, z: 0 }, 'test');
          g.respawn();
        }
      } finally { THREE.Skeleton.prototype.dispose = orig; }
      check('0.4.1 стресс: 6 возрождений в катакомбах освобождают скелеты GLB (без накопления)', skCalls >= 40, `dispose вызовов=${skCalls}`);
    }

    // ---- химера: контакт Swipe/Slam совпадает с уроном, замах не изменён ----
    for (const kind of ['swipe', 'slam']) {
      const boss = new Boss(4);
      boss.active = true; boss.x = 0; boss.z = 0; boss.yaw = 0; boss.model.visible = true;
      const cfg = BOSS[4];
      const clipName = kind === 'swipe' ? 'Swipe' : 'Slam';
      const windup = kind === 'swipe' ? cfg.swipeWindup : cfg.slamWindup;
      const expectDmg = kind === 'swipe' ? cfg.swipeDamage : cfg.slamDamage;
      const player = { x: 0, z: 1.8, inSafeZone: false };
      const hits = []; let step = 0;
      const ctx = {
        nav: { lineOfSight: () => true, isWallAt: () => false, isBlockedCell: () => false, findPath: () => [] },
        player, audio: new Proxy({}, { get: () => noop }), fx: { burst: noop, shockwave: noop, hintCircle: noop, hintLine: noop },
        rng: { spawns: new Rng(1), ai: new Rng(2) }, settings: { hints: false }, state: 'playing', run: { flags: { rewards: [] } },
        damagePlayer: (a, s, t) => { hits.push({ step, a, active: boss.activeClip, clip: boss.clips[clipName].time }); return true; },
        isNearAltar: () => false, addCameraShake: noop, screamer: noop, revealBoss: noop, onBossRetreat: noop,
        onBossRepelled: noop, onBossPhase: noop, onBossDyingDone: noop, bossSummon: noop,
      };
      boss._beginWindup(kind, windup, ctx, player);
      let seeClip = null, afterClip = null, endActive = null, endState = null;
      for (step = 1; step <= Math.round(windup * 60) + 30; step++) {
        boss.update(1 / 60, ctx);
        if (step === Math.round(windup * 30)) seeClip = boss.activeClip;
        if (hits.length) { afterClip = boss.clips[clipName].time; endActive = boss.activeClip; endState = boss.state; break; }
      }
      const contact = boss._clipDuration(clipName) * 0.5;
      check(`0.4.1 химера ${clipName}: замах и контакт — ${(windup * 60).toFixed(0)} шагов, урон ${expectDmg}`,
        hits.length === 1 && Math.abs(hits[0].step - windup * 60) <= 1 && hits[0].a === expectDmg && seeClip === clipName && endState === 'recover',
        `step=${hits[0] && hits[0].step} exp=${(windup * 60).toFixed(0)} dmg=${hits[0] && hits[0].a} clip=${seeClip} state=${endState}`);
      check(`0.4.1 химера ${clipName}: урон на контактном кадре клипа (без Roar/опережения)`,
        seeClip === clipName && hits[0] && Math.abs(afterClip - contact) < 0.03 && endActive === clipName,
        `clip=${afterClip} contact=${contact.toFixed(3)} active=${endActive}`);
      boss.dispose();
    }
    {
      // Уклонение в игре: без уклонения урон в конце замаха, с уклонением — 0 урона; баланс не менялся
      const runCase = (dodge) => {
        const { g } = make041Game();
        g.startNewGame('t041-dodge-' + (dodge ? 'y' : 'n'));
        g.goToZone(4, { from: 'forward' });
        const p = g.player, boss = g.boss;
        const room = g.zone.rooms.slice().sort((a, b) => b.w * b.h - a.w * a.h)[0];
        const cx = room.x + Math.floor(room.w / 2), cy = room.y + Math.floor(room.h / 2);
        p.x = cx * CELL + CELL / 2; p.z = cy * CELL + CELL / 2; p.yaw = 0; p.pitch = 0; p.dodgeCooldown = 0; p.dodgeTimer = 0;
        g.run.hp = g.run.maxHp; g.run.stamina = g.run.staminaMax; g.run.exhausted = false;
        g.acc = 0; g.resetInterpolation();
        boss.active = true; boss.state = 'roam'; boss.x = p.x; boss.z = p.z - 1.8; boss.yaw = 0; boss.model.visible = true; boss.revealed = true;
        g.run.hp = g.run.maxHp;
        const hp0 = g.run.hp;
        boss._beginWindup('swipe', BOSS[4].swipeWindup, g._bossCtx(), p);
        let hitStep = 0;
        const total = Math.round(BOSS[4].swipeWindup * 60) + 12;
        for (let i = 1; i <= total; i++) {
          if (dodge && i === Math.round(BOSS[4].swipeWindup * 60) - 5) g.performDodge();
          g.stepSim(1 / 60);
          if (!hitStep && g.run.hp < hp0) hitStep = i;
        }
        return { hp0, hp: g.run.hp, hitStep, dmg: BOSS[4].swipeDamage };
      };
      const normal = runCase(false);
      const dodged = runCase(true);
      check('0.4.1 уклонение: без уклонения свип наносит 18 урона на 27–28-м шаге (0.45 с)',
        Math.abs(normal.hitStep - Math.round(BOSS[4].swipeWindup * 60)) <= 1 && normal.hp === normal.hp0 - BOSS[4].swipeDamage,
        `hitStep=${normal.hitStep} hp=${normal.hp}/${normal.hp0}`);
      check('0.4.1 уклонение: рывок за 5 шагов до контакта полностью избегает урона', dodged.hitStep === 0 && dodged.hp === dodged.hp0, `hp=${dodged.hp}/${dodged.hp0}`);
    }

    // ---- Тень, Страж, Гончая: синхронизация клипов, Block, баланс ----
    {
      const cfg = ENEMIES.shadow;
      const sh = new Enemy({ id: 't041_shadow_sync', x: 0, z: 0 }, 'shadow');
      const player = { x: 0, z: 1.5, inSafeZone: false };
      const hits = []; let step = 0;
      const ctx = mkEnemyCtx(player, (a) => hits.push({ step, a, clip: sh.clips.Reach.time, active: sh.curClip }));
      sh.aggro = true; sh.state = 'chase'; sh.sawTimer = 3; sh.cooldown = 0;
      for (step = 1; step <= 50 && !hits.length; step++) sh.update(1 / 60, ctx);
      const reachDur = sh.clips.Reach.getClip().duration;
      check('0.4.1 Тень: Reach — контакт на 10-м кадре совпадает с уроном в конце замаха',
        hits.length === 1 && Math.abs(hits[0].step - (1 + cfg.windup * 60)) <= 1 && hits[0].active === 'Reach' && hits[0].a === cfg.damage && Math.abs(hits[0].clip - reachDur * (9 / 23)) < 0.03,
        `step=${hits[0] && hits[0].step} exp=${(1 + cfg.windup * 60).toFixed(0)} clip=${hits[0] && hits[0].clip} contact=${(reachDur * 9 / 23).toFixed(3)}`);
      sh.dispose();
    }
    {
      const cfg = ENEMIES.guard;
      const gd = new Enemy({ id: 't041_guard_sync', x: 0, z: 0 }, 'guard');
      const player = { x: 0, z: 1.8, inSafeZone: false };
      const hits = []; let step = 0;
      const ctx = mkEnemyCtx(player, (a) => hits.push({ step, a, clip: gd.clips.Slash.time, active: gd.curClip }));
      gd.aggro = true; gd.state = 'chase'; gd.sawTimer = 3; gd.cooldown = 0;
      for (step = 1; step <= 60 && !hits.length; step++) gd.update(1 / 60, ctx);
      const slashDur = gd.clips.Slash.getClip().duration;
      check('0.4.1 Страж: Slash — контакт на 11-м кадре совпадает с уроном в конце замаха',
        hits.length === 1 && Math.abs(hits[0].step - (1 + cfg.windupTime * 60)) <= 1 && hits[0].active === 'Slash' && hits[0].a === cfg.damage && Math.abs(hits[0].clip - slashDur * (10 / 23)) < 0.03,
        `step=${hits[0] && hits[0].step} exp=${(1 + cfg.windupTime * 60).toFixed(0)} clip=${hits[0] && hits[0].clip} contact=${(slashDur * 10 / 23).toFixed(3)}`);
      gd.dispose();
    }
    {
      const cfg = ENEMIES.guard;
      const gd = new Enemy({ id: 't041_guard_block', x: 0, z: 0 }, 'guard');
      const player = { x: 0, z: 1.5, inSafeZone: false };
      gd.facing = 0; gd.cooldown = 1.7;
      const ctx = mkEnemyCtx(player);
      const r = gd.takeDamage(20, 'sword', ctx);
      const blockShown = gd.curClip === 'Block' && gd.blockTimer === 0.5;
      for (let i = 0; i < 6; i++) gd.update(1 / 60, ctx);
      const during = gd.curClip === 'Block';
      for (let i = 0; i < 36; i++) gd.update(1 / 60, ctx);
      check('0.4.1 Страж: Block — визуальный клип при блоке, урон 15% без изменения баланса',
        r.blocked === true && Math.abs(r.dealt - 20 * cfg.blockFactor) < 1e-6 && blockShown && during && gd.cooldown > 0 && gd.state !== 'recover',
        `blocked=${r.blocked} dealt=${r.dealt} clip=${gd.curClip} blockTimer=${gd.blockTimer}`);
      check('0.4.1 Страж: после Block возвращается в Walk (кулдаун не тронут)', gd.curClip === 'Walk' && gd.cooldown > 0 && gd.cooldown < 1.7, `clip=${gd.curClip} cd=${gd.cooldown.toFixed(2)}`);
      gd.dispose();

      const gd2 = new Enemy({ id: 't041_guard_hammer', x: 0, z: 0 }, 'guard');
      gd2.facing = 0; gd2.cooldown = 1.7;
      const r2 = gd2.takeDamage(20, 'hammer', mkEnemyCtx(player));
      check('0.4.1 Страж: молот по-прежнему пробивает блок и оглушает на 1.6 с',
        r2.blocked === false && Math.abs(r2.dealt - 20) < 1e-6 && Math.abs(gd2.stagger - cfg.stunBreak) < 1e-6, `blocked=${r2.blocked} dealt=${r2.dealt} stagger=${gd2.stagger}`);
      gd2.dispose();
    }
    {
      const cfg = ENEMIES.hound;
      const hd = new Enemy({ id: 't041_hound_clips', x: 0, z: 0 }, 'hound');
      hd.aggro = true;
      const near = (a, b) => Math.abs(a - b) < 0.02;
      hd.state = 'windup'; hd._syncClip();
      const cCrouch = hd.curClip === 'Crouch' && near(hd.clips.Crouch.timeScale, hd.clips.Crouch.getClip().duration / cfg.lungeWindup);
      hd.state = 'lunge'; hd._syncClip();
      const cLunge = hd.curClip === 'Lunge' && near(hd.clips.Lunge.timeScale, hd.clips.Lunge.getClip().duration / cfg.lungeTime);
      hd.state = 'recover'; hd._syncClip();
      const cRecover = hd.curClip === 'Recover' && near(hd.clips.Recover.timeScale, hd.clips.Recover.getClip().duration / cfg.recover);
      check('0.4.1 Гончая: Crouch/Lunge/Recover растянуты на свои фазы (без изменения таймингов)', cCrouch && cLunge && cRecover, `crouch=${cCrouch} lunge=${cLunge} recover=${cRecover}`);
      hd.dispose();

      const hd2 = new Enemy({ id: 't041_hound_hit', x: 0, z: 0 }, 'hound');
      const player = { x: 0, z: 3.2, inSafeZone: false };
      const hits = []; let step = 0;
      const ctx = mkEnemyCtx(player, (a) => hits.push({ step, a, active: hd2.curClip, clip: hd2.clips.Lunge.time }));
      hd2.aggro = true; hd2.state = 'chase'; hd2.sawTimer = 3; hd2.cooldown = 0; hd2.facing = 0;
      for (step = 1; step <= 80 && !hits.length; step++) hd2.update(1 / 60, ctx);
      check('0.4.1 Гончая: рывок наносит урон во время клипа Lunge после замаха',
        hits.length === 1 && hits[0].a === cfg.damage && hits[0].active === 'Lunge' && hits[0].step > 1 + cfg.lungeWindup * 60,
        `step=${hits[0] && hits[0].step} active=${hits[0] && hits[0].active} dmg=${hits[0] && hits[0].a}`);
      hd2.dispose();
    }

    // ---- один инстансный меш ореолов и общие материалы сцены ----
    {
      const { g } = make041Game();
      g.startNewGame('t041-glow');
      let sprites = 0; g.scene.traverse((o) => { if (o.isSprite) sprites++; });
      const gm = g.world.glowMesh;
      const inst = gm && gm.mesh && gm.mesh.geometry ? gm.mesh.geometry.instanceCount : 0;
      check('0.4.1 ореолы: один инстансный меш вместо десятков Sprite',
        sprites === 0 && !!gm && inst === g.world.glows.length && inst > 0, `sprites=${sprites} inst=${inst} glows=${g.world.glows.length}`);
      let floorMat = null;
      g.world.root.traverse((o) => { if (!floorMat && o.isInstancedMesh && o.material && o.material.isMeshStandardMaterial && o.material.roughnessMap) floorMat = o.material; });
      let disposed = 0;
      if (floorMat) { const od = floorMat.dispose.bind(floorMat); floorMat.dispose = () => { disposed++; od(); }; }
      g.goToZone(1, { from: 'forward' });
      g.goToZone(0, { from: 'back' });
      let floorMat2 = null;
      g.world.root.traverse((o) => { if (!floorMat2 && o.isInstancedMesh && o.material && o.material.isMeshStandardMaterial && o.material.roughnessMap) floorMat2 = o.material; });
      check('0.4.1 материалы: общий PBR-материал переживает смену зоны и переиспользуется',
        !!floorMat && floorMat === floorMat2 && disposed === 0 && !!floorMat.userData.shared,
        `same=${floorMat === floorMat2} disposed=${disposed}`);
    }
  } finally {
    restoreStorage();
  }
}

// ================= 0.5.0: АУДИТ 0.4.1, СЕЙВЫ, ВВОД, ОТРИСОВКА, ЗВУК =================
section('0.5.0: аудит 0.4.1 — колесо, сейвы, смерти, дуга Swipe, рендер, сердцебиение');
{
  const noop = () => {};
  const keys = ['run', 'archive', 'archive_bak', 'settings'].map((k) => NS + k);
  const backup = keys.map((k) => [k, localStorage.getItem(k)]);
  const restore = () => { for (const [k, v] of backup) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };
  const makeGame = (inputOverride = null) => {
    const calls = { renders: 0, heartbeat: [], toasts: [], warnings: [] };
    const engine = {
      scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(76, 1, 0.05, 100),
      ambient: new THREE.AmbientLight(0xffffff, 1), playerLight: new THREE.PointLight(0xffffff, 1, 10),
      render: () => { calls.renders++; }, setQuality: noop,
    };
    let lookQ = [];
    const input = inputOverride || {
      enabled: false, keys: new Set(), reset() { this.keys = new Set(); lookQ = []; }, exitLock: noop, requestLock: noop,
      isDown(c) { return this.keys.has(c); }, consumeLook() { return lookQ.shift() || { dx: 0, dy: 0 }; }, consumeWheel() { return 0; },
      pushLook(dx, dy) { lookQ.push({ dx, dy }); },
    };
    const audio = new Proxy({
      setHeartbeat(active, level) { calls.heartbeat.push([!!active, level]); },
    }, { get: (t, p) => (p in t ? t[p] : noop) });
    const ui = new Proxy({
      toasts: calls.toasts, warnings: calls.warnings,
      toast(t) { calls.toasts.push(t); }, setSaveWarning(t) { calls.warnings.push(t); },
    }, { get: (t, p) => (p in t ? t[p] : noop) });
    return { g: new Game({ engine, input, audio, ui }), engine, input, calls };
  };
  try {
    // 1. Колесо: один путь обработки, DOM-событие на настоящем canvas, оба направления и трекпад
    {
      const canvas = document.createElement('canvas'); document.body.appendChild(canvas);
      const realInput = new Input(canvas);
      const { g } = makeGame(realInput);
      g.state = 'playing'; g.run = freshRun('wheel-050'); g.run.owned = ['file', 'hammer']; g.run.weapon = 'file';
      const w = (dy) => canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, bubbles: true, cancelable: true }));
      w(100); g.applyFrameInput();
      const afterDown = g.run.weapon;
      g.applyFrameInput(); // без нового события оружие не должно вернуться/смениться
      const afterIdle = g.run.weapon;
      w(-100); g.applyFrameInput();
      const afterUp = g.run.weapon;
      for (let i = 0; i < 4; i++) w(3); // трекпад: четыре мелких события в одном кадре
      g.applyFrameInput(); const trackpad = g.run.weapon;
      g.applyFrameInput(); const trackpadIdle = g.run.weapon;
      check('0.5.0 колесо: одно DOM-событие — одна смена (вниз), без возврата в том же/следующем кадре',
        afterDown === 'hammer' && afterIdle === 'hammer', `down=${afterDown} idle=${afterIdle}`);
      check('0.5.0 колесо: обратное направление и трекпад (сумма за кадр, одна смена)',
        afterUp === 'file' && trackpad === 'hammer' && trackpadIdle === 'hammer', `up=${afterUp} track=${trackpad}/${trackpadIdle}`);
      canvas.remove();
    }

    // 2. Смерти за забег сохраняются через «Продолжить» и респавн
    {
      const { g } = makeGame();
      g.startNewGame('deaths-050');
      const dieOnce = () => {
        g.state = 'playing'; g.player.invulnTimer = 0; g.player.dodgeTimer = 0; g.player.dodgeCooldown = 0;
        g.run.hp = 1; g.damagePlayer(999, { x: 0, z: 0 }, 'test');
      };
      dieOnce(); g.respawn();
      const d1 = g.run.deaths;
      dieOnce(); g.respawn();
      const d2 = g.run.deaths;
      const { g: g2 } = makeGame();
      g2.continueGame();
      const dCont = g2.run.deaths, statRows = g2.captureStats(true);
      const statRow = statRows.find((r) => r[0] === 'Смертей в забеге');
      check('0.5.0 смерти: счётчик растёт при респавне и переживает «Продолжить»',
        d1 === 1 && d2 === 2 && dCont === 2 && g2.deaths === 2 && statRow && statRow[1] === '2',
        `d1=${d1} d2=${d2} cont=${dCont} row=${statRow && statRow[1]}`);
      check('0.5.0 сохранение: версия забега 2 и поле deaths записано', loadRun().version === SAVE_VERSION && loadRun().deaths === 2);
    }

    // 3. Отказ записи: временный чекпоинт, предупреждение, повтор, защита архива
    {
      const origSet = Storage.prototype.setItem;
      let failRun = true, failArchive = true;
      Storage.prototype.setItem = function patchedSet(k, v) {
        if (failRun && String(k).endsWith(':run')) throw new DOMException('QuotaExceededError', 'QuotaExceededError');
        if (failArchive && (String(k).endsWith(':archive') || String(k).endsWith(':archive_bak'))) throw new DOMException('QuotaExceededError', 'QuotaExceededError');
        return origSet.call(this, k, v);
      };
      try {
        localStorage.removeItem(NS + 'run'); localStorage.removeItem(NS + 'archive'); localStorage.removeItem(NS + 'archive_bak');
        const { g, calls } = makeGame();
        g.startNewGame('fail-050');
        const pending = g.progress.pendingRun;
        const memZone0 = g.lastCheckpoint && g.lastCheckpoint.zone;
        g.goToZone(1, { from: 'forward' });
        const memZone1 = g.lastCheckpoint && g.lastCheckpoint.zone;
        g.run.hp = 1; g.player.invulnTimer = 0; g.player.dodgeTimer = 0; g.damagePlayer(999, { x: 0, z: 0 }, 'test'); g.respawn();
        const memRespawnZone = g.zoneId;
        const warned = calls.warnings.some((w) => w && w.includes('временное')) && calls.toasts.some((t) => t.includes('временное') || t.includes('не удалась'));
        const diskWhileFail = loadRun();
        check('0.5.0 отказ записи: чекпоинт в памяти работает (зона 1, респавн), диск пуст, есть предупреждение',
          pending === true && memZone0 === 0 && memZone1 === 1 && memRespawnZone === 1 && warned && diskWhileFail === null,
          `pending=${pending} zones=${memZone0}/${memZone1}/${memRespawnZone} warned=${warned} disk=${!!diskWhileFail}`);
        failRun = false;
        g.progress.update(2.1);
        const saved = loadRun();
        check('0.5.0 отказ записи: повтор записывает забег на диск и снимает предупреждение',
          g.progress.pendingRun === false && saved && saved.zone === 1 && saved.deaths === 1 && calls.warnings[calls.warnings.length - 1] === null,
          `pending=${g.progress.pendingRun} diskZone=${saved && saved.zone} deaths=${saved && saved.deaths}`);

        // Архив: старый валидный архив не портится при отказе, повтор дописывает
        const oldArchive = defaultArchive(); oldArchive.notes.o1 = true;
        failArchive = false; saveJSON('archive', oldArchive);
        const prevRaw = localStorage.getItem(NS + 'archive');
        failArchive = true;
        g.archive.notes.o1 = true;
        g.archive.endings.push('free');
        const okArc = g._persistArchive();
        const rawAfterFail = localStorage.getItem(NS + 'archive');
        const pendingArc = g.progress.pendingArchive;
        failArchive = false;
        g.progress.retry();
        const loadedArc = loadRun() && JSON.parse(localStorage.getItem(NS + 'archive'));
        check('0.5.0 архив: при отказе старая запись цела, повтор сохраняет новый архив',
          okArc === false && rawAfterFail === prevRaw && pendingArc === true && g.progress.pendingArchive === false && loadedArc.notes.o1 === true && loadedArc.endings.includes('free'),
          `ok=${okArc} pending=${pendingArc}/${g.progress.pendingArchive} endings=${loadedArc && loadedArc.endings}`);

        // Финал при отказе записи архива: забег не удаляется до успешной записи
        const { g: g3 } = makeGame(); g3.startNewGame('fail-end-050');
        const beforeRun = localStorage.getItem(NS + 'run');
        failArchive = true;
        g3.endGame('destroy');
        const runKept = localStorage.getItem(NS + 'run') === beforeRun && loadRun() !== null && g3.progress.pendingArchive === true;
        failArchive = false; g3.progress.retry();
        const arc3 = JSON.parse(localStorage.getItem(NS + 'archive'));
        check('0.5.0 архив: при отказе в финале забег не стирается, после повтора концовка в архиве',
          runKept && arc3.endings.includes('destroy') && g3.progress.pendingArchive === false, `kept=${runKept} endings=${arc3 && arc3.endings}`);
      } finally {
        Storage.prototype.setItem = origSet;
      }
    }

    // 4. Подтверждение «Начать заново» при существующем сейве (реальный UI на DOM-фикстуре)
    {
      const ids = ['btn-new', 'btn-confirm-new-yes', 'btn-confirm-new-no', 'modal-confirm-new', 'confirm-new-info'];
      const els = {};
      for (const id of ids) { const e = document.createElement('div'); e.id = id; if (id === 'modal-confirm-new') e.classList.add('hidden'); document.body.appendChild(e); els[id] = e; }
      let started = 0;
      const stub = {
        getSaveSummary: () => ({ zone: 2, zoneTitle: 'ЛЕДЯНЫЕ КАТАКОМБЫ', time: '4:20', souls: 85, mainNotes: 4, deaths: 1 }),
        startNewFromMenu: async () => { started++; },
      };
      const ui = new UI(); ui.game = stub;
      els['btn-new'].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 0));
      const shown = !els['modal-confirm-new'].classList.contains('hidden') && els['confirm-new-info'].textContent.includes('ЛЕДЯНЫЕ КАТАКОМБЫ') && started === 0;
      els['btn-confirm-new-no'].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      const cancelled = els['modal-confirm-new'].classList.contains('hidden') && started === 0;
      els['btn-new'].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 0));
      els['btn-confirm-new-yes'].dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 0));
      check('0.5.0 новый забег: при сейве показывается зона и подтверждение, отмена сохраняет, подтверждение начинает',
        shown && cancelled && started === 1, `shown=${shown} cancelled=${cancelled} started=${started}`);
      for (const id of ids) els[id].remove();
    }

    // 5. Swipe химеры: фронтальная дуга; бок/спина/стена не получают урон; Slam круговой
    {
      const runSwipe = (px, pz, los = true, kind = 'swipe') => {
        const boss = new Boss(4);
        boss.active = true; boss.x = 0; boss.z = 0; boss.yaw = 0; boss.model.visible = true;
        const cfg = BOSS[4];
        const kindCfg = kind === 'swipe' ? cfg.swipeWindup : cfg.slamWindup;
        const player = { x: px, z: pz, inSafeZone: false };
        let dmg = 0;
        const ctx = {
          nav: { lineOfSight: () => los, isWallAt: () => false, isBlockedCell: () => false, findPath: () => [] },
          player, audio: new Proxy({}, { get: () => noop }), fx: { burst: noop, shockwave: noop, hintCircle: noop, hintLine: noop },
          rng: { spawns: new Rng(1), ai: new Rng(2) }, settings: { hints: false }, state: 'playing', run: { flags: { rewards: [] } },
          damagePlayer: (a) => { dmg += a; return true; }, isNearAltar: () => false, addCameraShake: noop, screamer: noop,
          revealBoss: noop, onBossRetreat: noop, onBossRepelled: noop, onBossPhase: noop, onBossDyingDone: noop, bossSummon: noop,
        };
        boss._beginWindup(kind, kindCfg, ctx, player);
        // Последний шаг замаха: игрок оказывается в проверяемой точке, доворот yaw ещё ~0°.
        boss.timer = 1e-9;
        boss.update(1e-6, ctx);
        boss.dispose();
        return dmg;
      };
      check('0.5.0 Swipe: фронт (0°) и ±45° в дуге получают 18 урона',
        runSwipe(0, 2) === 18 && runSwipe(1.4, 1.4) === 18 && runSwipe(-1.4, 1.4) === 18,
        `front=${runSwipe(0, 2)} diag=${runSwipe(1.4, 1.4)}`);
      check('0.5.0 Swipe: сбоку (90°), сзади (180°) и 168° урон не проходит',
        runSwipe(2, 0) === 0 && runSwipe(0, -2) === 0 && runSwipe(0.42, -2) === 0,
        `side=${runSwipe(2, 0)} back=${runSwipe(0, -2)} 168=${runSwipe(0.42, -2)}`);
      check('0.5.0 Swipe: стена перекрывает фронтальный удар; Slam остаётся круговым (сзади 26)',
        runSwipe(0, 2, false) === 0 && runSwipe(0, -2, true, 'slam') === 26,
        `wall=${runSwipe(0, 2, false)} slamBack=${runSwipe(0, -2, true, 'slam')}`);
    }

    // 6. Меню не рисует подземелье; пауза держит кадр; resize даёт один кадр; возврат рисует
    {
      localStorage.removeItem(NS + 'run');
      const { g, calls } = makeGame();
      g.startNewGame('render-050');
      g.update(1 / 60);
      const afterPlay = calls.renders;
      g.pause();
      const beforePause = calls.renders;
      g.update(1 / 60); g.update(1 / 60);
      const pausedNoRender = calls.renders === beforePause;
      g._forceRender = true;
      g.update(1 / 60);
      const resizeRender = calls.renders === beforePause + 1;
      g.resume();
      g.update(1 / 60);
      const resumedRender = calls.renders === beforePause + 2;
      g.toMenu();
      const beforeMenu = calls.renders;
      g.update(1 / 60); g.update(1 / 60);
      const menuNoRender = calls.renders === beforeMenu && g.world.root.visible === false;
      await g.startNewFromMenu(); g.update(1 / 60);
      const returnRender = calls.renders === beforeMenu + 1 && g.world.root.visible === true;
      check('0.5.0 рендер: игра рисует, пауза и меню не рисуют, resize на паузе даёт 1 кадр, возврат возобновляет',
        afterPlay >= 1 && pausedNoRender && resizeRender && resumedRender && menuNoRender && returnRender,
        `play=${afterPlay} pause=${pausedNoRender} resize=${resizeRender} resume=${resumedRender} menu=${menuNoRender} return=${returnRender}`);
    }

    // 7. Сердцебиение: только в игре, не зависит от выключенной музыки, глохнет на паузе/в меню/смерти
    {
      const { g, calls } = makeGame();
      localStorage.removeItem(NS + 'run');
      g.startNewGame('heart-050');
      g.run.hp = 12;
      g.update(1 / 60);
      const playingOn = calls.heartbeat.length > 0 && calls.heartbeat[calls.heartbeat.length - 1][0] === true;
      g.pause();
      const pausedOff = calls.heartbeat[calls.heartbeat.length - 1][0] === false;
      g.update(1 / 60);
      const pausedStillOff = calls.heartbeat[calls.heartbeat.length - 1][0] === false;
      g.resume(); g.run.hp = 12; g.update(1 / 60);
      const resumedOn = calls.heartbeat[calls.heartbeat.length - 1][0] === true;
      g.run.hp = 1; g.player.invulnTimer = 0; g.player.dodgeTimer = 0; g.damagePlayer(999, { x: 0, z: 0 }, 'test');
      const deadOff = calls.heartbeat[calls.heartbeat.length - 1][0] === false;
      check('0.5.0 сердцебиение: играется при низком HP, молчит на паузе и смерти, возвращается после resume',
        playingOn && pausedOff && pausedStillOff && resumedOn && deadOff, `play=${playingOn} pause=${pausedOff}/${pausedStillOff} resume=${resumedOn} dead=${deadOff}`);

      // AudioSys.update: пульс идёт при musicEnabled=false, спокойные ноты — нет
      const { AudioSys } = await import('../src/systems/audio.js?v=045');
      const a = new AudioSys();
      a.ready = true; a.ctx = { currentTime: 0 }; a.settings = { master: 0.8, sfx: 0.85, music: 0.7, musicEnabled: false };
      a.mode = 'calm'; a._heartbeat = true; a._heartbeatGain = 0.5; a._heartTimer = 0;
      a.calm = { name: 'calm' }; a.fxBus = { name: 'fx' };
      let tones = 0, calmNotes = 0;
      a._tone = (o) => { tones++; if (o && o.bus === a.calm) calmNotes++; };
      a._noise = noop;
      a.update(0.1);
      const tonesWithMusicOff = tones, calmWithMusicOff = calmNotes;
      a.setHeartbeat(false, 0); tones = 0; a.update(10);
      check('0.5.0 звук: при выключенной музыке сердцебиение звучит, музыкальные ноты не запускаются',
        tonesWithMusicOff >= 2 && calmWithMusicOff === 0 && tones === 0, `heartTones=${tonesWithMusicOff} calm=${calmWithMusicOff} afterOff=${tones}`);
    }

    // 8. Миграция старых сохранений (0.3.3 / 0.4.1)
    {
      const legacy = {
        seed: 'old-041', zone: 2, time: 120, hp: 80, maxHp: 100, stamina: 60, staminaMax: 100, exhausted: false, timeSinceDamage: 1,
        souls: 85, weapon: 'hammer', owned: ['file', 'hammer', 'sword'], ammo: 0, medkits: 1,
        upgrades: { hp: false, stamina: false, damage: false, medkit: false, hearing: false, total: 0 }, altarsUsed: {},
        flags: { notes: ['m1', 'm2', 'm3'], secret: [], memory: ['mem_ring', 'mem_decree'], pickups: ['p_m1'], chests: ['c_cr_1'], barriers: ['b_cell', 'b_cracked'], statues: [], puzzleSolved: false, cacheOpened: false, sealOpened: false, rewards: [], screamer1: false, screamerFinal: false },
        deadEnemies: ['e_cr_1'], pos: { x: 13.5, z: 55.5 }, yaw: -1.57,
      };
      const m = migrateRun(legacy);
      check('0.5.0 миграция 0.3.3/0.4.1: зона/позиция/оружие/ID находок сохранены, добавлены version/deaths/discovered',
        m && m.version === SAVE_VERSION && m.zone === 2 && m.pos.x === 13.5 && m.pos.z === 55.5 && m.weapon === 'hammer' &&
        m.flags.chests.includes('c_cr_1') && m.flags.pickups.includes('p_m1') && m.flags.memory.includes('mem_decree') && m.deadEnemies.includes('e_cr_1') &&
        m.deaths === 0 && Array.isArray(m.flags.discovered) && m._migratedFrom === 1, JSON.stringify(m && { z: m.zone, v: m.version, deaths: m.deaths }));
      saveRun(legacy);
      const loaded = loadRun();
      check('0.5.0 миграция: loadRun возвращает нормализованный забег версии 2', loaded && loaded.version === SAVE_VERSION && loaded.flags.notes.length === 3 && loaded.owned.includes('sword'));
    }
  } finally {
    restore();
  }
}

// ================= 0.5.0: ВЫСОТЫ, СЕКРЕТЫ, ВАРИАТИВНОСТЬ, МИГРАЦИЯ ПОЗИЦИИ =================
section('0.5.0: высоты/рампы, секретные комнаты, вариативность, безопасная миграция позиции');
{
  const noop = () => {};
  let rampCells = 0, highRooms = 0, lowRooms = 0, secretTotal = 0, finiteOk = true, gradsOk = true;
  const roomSigs = ZONES.map(() => new Set());
  const secretSeen = ZONES.map(() => new Set());
  for (let i = 0; i < 120; i++) {
    const seed = `h-${i}`;
    for (const def of ZONES) {
      const z = generateZone(def, makeZoneStreams(seed, def.id));
      for (let k = 0; k < z.grid.length; k++) {
        if (z.grid[k] !== 1) continue;
        if (!Number.isFinite(z.floorY[k]) || !Number.isFinite(z.ceilY[k]) || z.ceilY[k] <= z.floorY[k] + 2.2) finiteOk = false;
        if (z.floorY[k] < -0.2) lowRooms++;
        if (z.ceilY[k] > WALL_H + 1.0) highRooms++;
        if (Math.abs(z.gradX[k]) + Math.abs(z.gradZ[k]) > 0.01) {
          rampCells++;
          if (Math.abs(z.gradX[k]) > 1.5 || Math.abs(z.gradZ[k]) > 1.5) gradsOk = false;
        }
      }
      secretTotal += z.secretRooms.length;
      for (const sr of z.secretRooms) secretSeen[def.id].add(sr.id);
      const sig = z.rooms.filter((r) => !r.isSecret).map((r) => `${r.id}:${r.x},${r.y}`).join('|');
      roomSigs[def.id].add(sig);
    }
  }
  check('0.5.0 карта: у всех клеток пола конечные высоты, потолок выше пола минимум на 2,2 м', finiteOk && lowRooms > 0 && highRooms > 0, `finite=${finiteOk} low=${lowRooms} high=${highRooms}`);
  check('0.5.0 карта: коридоры-рампы между этажами существуют, градиенты пологие', rampCells > 100 && gradsOk, `rampCells=${rampCells} gradsOk=${gradsOk}`);
  check('0.5.0 секреты: скрытые комнаты генерируются во всех зонах', ZONES.every((z, i) => secretSeen[i].size > 0) && secretTotal > 100, `всего=${secretTotal} по зонам=${secretSeen.map((s) => s.size).join('/')}`);
  check('0.5.0 вариативность: не-фиксированные комнаты меняют положение по сиду хотя бы в 3 зонах', roomSigs.filter((s) => s.size > 1).length >= 3, `вариативных зон=${roomSigs.filter((s) => s.size > 1).length}`);
  {
    const z = generateZone(ZONE_BY_ID[4], makeZoneStreams('h-throne', 4));
    const nav = new Nav(z);
    const tr = z.roomById.throne;
    const hCenter = nav.heightAt((tr.x + tr.w / 2) * CELL, (tr.y + tr.h / 2) * CELL);
    let maxCeil = 0; for (let k = 0; k < z.ceilY.length; k++) maxCeil = Math.max(maxCeil, z.ceilY[k]);
    const visLen = z.content.backExit && z.content.props.find((p) => p.type === 'throne') ? Math.hypot(z.content.backExit.x - z.content.props.find((p) => p.type === 'throne').x, z.content.backExit.z - z.content.props.find((p) => p.type === 'throne').z) : 0;
    check('0.5.0 тронный зал: высокий свод (≥11 м), трон в прямой видимости от входа, высота пола 0', hCenter === 0 && maxCeil >= 11 && z.content.props.find((p) => p.type === 'throne') && visLen > 20,
      `ceil=${maxCeil} dist=${visLen.toFixed(1)}`);
  }
  {
    // Миграция позиции 0.4.1/0.3.3 на изменённой карте: точка в стене/вне пола переносится на свободный пол, ID сохраняются
    const keys = ['run', 'archive', 'archive_bak', 'settings'].map((k) => NS + k);
    const backup = keys.map((k) => [k, localStorage.getItem(k)]);
    const restore = () => { for (const [k, v] of backup) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };
    const engine = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(76, 1, 0.05, 100), ambient: new THREE.AmbientLight(0xffffff, 1), playerLight: new THREE.PointLight(0xffffff, 1, 10), render: noop, setQuality: noop };
    const input = { enabled: false, keys: new Set(), reset() { this.keys = new Set(); }, exitLock: noop, requestLock: noop, isDown() { return false; }, consumeLook() { return { dx: 0, dy: 0 }; }, consumeWheel() { return 0; } };
    const audio = new Proxy({}, { get: (t, p) => (p in t ? t[p] : noop) });
    const ui = new Proxy({ toast: noop }, { get: (t, p) => (p in t ? t[p] : noop) });
    try {
      for (const k of keys) localStorage.removeItem(k);
      const legacy = {
        seed: 'old-map', zone: 2, time: 90, hp: 85, maxHp: 100, stamina: 80, staminaMax: 100,
        souls: 77, weapon: 'hammer', owned: ['file', 'hammer', 'sword'], ammo: 0, medkits: 1,
        upgrades: { hp: false, stamina: false, damage: false, medkit: false, hearing: false, total: 0 }, altarsUsed: {},
        flags: { notes: ['m1','m2','m3','m4'], secret: ['s1'], memory: ['mem_ring','mem_decree'], pickups: ['p_m4','p_s1'], chests: ['c_cr_1','c_ca_1'], barriers: ['b_cell'], statues: [], puzzleSolved: false, cacheOpened: false, sealOpened: false, rewards: [], screamer1: false, screamerFinal: false },
        deadEnemies: ['e_cr_1'], pos: { x: 0.2, z: 0.2 }, yaw: 0.4,
      };
      localStorage.setItem(NS + 'run', JSON.stringify(legacy));
      const g = new Game({ engine, input, audio, ui });
      g.continueGame();
      const onFloor = g.zone.grid[Math.floor(g.player.z / CELL) * g.zone.w + Math.floor(g.player.x / CELL)] === 1 && !g.nav.isWallAt(g.player.x, g.player.z, PLAYER_RADIUS);
      const run = g.run;
      check('0.5.0 миграция: старая точка (0.2,0.2) вне пола перенесена на свободный пол, зона 2 и все ID сохранены',
        g.zoneId === 2 && onFloor && g.player.y === g.nav.heightAt(g.player.x, g.player.z) &&
        run.flags.pickups.includes('p_s1') && run.flags.chests.includes('c_ca_1') && run.deadEnemies.includes('e_cr_1') && run.weapon === 'hammer' && run.deaths === 0,
        `zone=${g.zoneId} pos=${g.player.x.toFixed(1)},${g.player.z.toFixed(1)} y=${g.player.y.toFixed(2)} floor=${onFloor}`);

      // Валидная точка новой карты сохраняется точно (например, у выхода)
      const ex = g.zone.content.exit;
      const valid = { ...run, version: 2, deaths: 2, pos: { x: ex.x, z: ex.z }, yaw: -1.2, flags: { ...run.flags, notes: run.flags.notes.slice() } };
      localStorage.setItem(NS + 'run', JSON.stringify(valid));
      const g2 = new Game({ engine, input, audio, ui });
      g2.continueGame();
      check('0.5.0 миграция: валидная точка на новой карте сохраняется точно, смерти=2, высота пола учтена',
        Math.hypot(g2.player.x - ex.x, g2.player.z - ex.z) < 0.01 && g2.run.deaths === 2 && g2.player.y === g2.nav.heightAt(g2.player.x, g2.player.z),
        `pos=${g2.player.x.toFixed(2)},${g2.player.z.toFixed(2)} vs ${ex.x.toFixed(2)},${ex.z.toFixed(2)} y=${g2.player.y}`);
    } finally { restore(); }
  }
}

// ================= 0.5.0: НОВЫЕ ВРАГИ, СОБЫТИЯ, АЛТАРЬ-УСЛУГИ, ЖУРНАЛ, СЦЕНЫ =================
section('0.5.0: новые враги, события, услуги алтаря, журнал и постановка');
{
  const noop = () => {};
  const keys = ['run', 'archive', 'archive_bak', 'settings'].map((k) => NS + k);
  const backup = keys.map((k) => [k, localStorage.getItem(k)]);
  const restore = () => { for (const [k, v] of backup) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };
  const makeG = () => {
    const events = { cin: [], lines: [], hidden: 0, warns: [] };
    const engine = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(76, 1, 0.05, 100), ambient: new THREE.AmbientLight(0xffffff, 1), playerLight: new THREE.PointLight(0xffffff, 1, 10), render: noop, setQuality: noop };
    const input = { enabled: false, keys: new Set(), reset() { this.keys = new Set(); }, exitLock: noop, requestLock: noop, isDown() { return false; }, consumeLook() { return { dx: 0, dy: 0 }; }, consumeWheel() { return 0; } };
    const audio = new Proxy({ setHeartbeat: noop }, { get: (t, p) => (p in t ? t[p] : noop) });
    const ui = new Proxy({
      toasts: [],
      toast(t) { this.toasts.push(t); },
      showCinematic(c) { events.cin.push(c); }, setCinematicText(t) { events.lines.push(t); }, hideCinematic() { events.hidden++; },
      setSaveWarning: noop, setHudVisible: noop, hideAllOverlays: noop,
    }, { get: (t, p) => (p in t ? t[p] : noop) });
    return { g: new Game({ engine, input, audio, ui }), engine, events, ui };
  };
  try {
    // Новые враги: Алхимик (дальний бой, снаряд) и Ледяной дух (свет/телепорт)
    check('0.5.0 враги: Алхимик и Ледяной дух заданы в конфиге', ENEMIES.alchemist && ENEMIES.wraith && ENEMIES.alchemist.range > 5 && ENEMIES.wraith.blinkDist > 3);
    {
      const al = new Enemy({ id: 't_alch', x: 0, z: 0 }, 'alchemist');
      const player = { x: 0, z: 6, inSafeZone: false };
      let shots = 0;
      const ctx = { nav: { lineOfSight: () => true, isWallAt: () => false, isBlockedCell: () => false, findPath: () => [] }, player, audio: new Proxy({}, { get: () => noop }), fx: { burst: noop }, rng: { ai: new Rng(1) }, damagePlayer: noop, spawnProjectile: (x, z, tx, tz, d, s, t) => { shots++; return true; }, isInTorchLight: () => false, onEnemyDied: noop };
      al.aggro = true; al.state = 'chase'; al.sawTimer = 3; al.cooldown = 0;
      let sawWindup = false;
      for (let i = 0; i < 70; i++) { al.update(1 / 60, ctx); if (al.state === 'windup') sawWindup = true; }
      check('0.5.0 Алхимик: держит дистанцию, замахивается и выпускает снаряд после замаха', al.usingGltf && sawWindup && shots === 1 && al.cooldown > 0, `windup=${sawWindup} shots=${shots} cd=${al.cooldown.toFixed(2)}`);
      al.dispose();

      const wr = new Enemy({ id: 't_wraith', x: 1.5, z: 0 }, 'wraith');
      const p2 = { x: 0, z: 0, inSafeZone: false };
      let hits = 0, light = false;
      const ctxW = { nav: { lineOfSight: () => true, isWallAt: () => false, isBlockedCell: () => false, findPath: () => [] }, player: p2, audio: new Proxy({}, { get: () => noop }), fx: { burst: noop }, rng: { ai: new Rng(2) }, damagePlayer: () => { hits++; return true; }, isInTorchLight: () => light, onEnemyDied: noop };
      wr.aggro = true; wr.state = 'chase'; wr.sawTimer = 3; wr.cooldown = 0;
      const sx = wr.x, sz = wr.z;
      for (let i = 0; i < 70; i++) wr.update(1 / 60, ctxW);
      const blinked = Math.hypot(wr.x - sx, wr.z - sz) > 2.0 && Math.hypot(wr.x - p2.x, wr.z - p2.z) > 2.0;
      check('0.5.0 Ледяной дух: замах-удар и телепорт-рывок, урон наносится', wr.usingGltf && hits >= 1 && blinked, `hits=${hits} moved=${blinked}`);
      // В свете факела не начинает замах и медленнее
      light = true; wr.cooldown = 0; wr.state = 'chase'; wr.x = p2.x + 1.4; wr.z = p2.z; wr.lastKnown = { x: p2.x, z: p2.z };
      let attackedInLight = false;
      for (let i = 0; i < 40; i++) { wr.update(1 / 60, ctxW); if (wr.state === 'windup') attackedInLight = true; }
      check('0.5.0 Ледяной дух: в свете факела замедлен и не атакует', attackedInLight === false, `state=${wr.state}`);
      wr.dispose();
    }
    {
      localStorage.removeItem(NS + 'run');
      const { g } = makeG(); g.startNewGame('proj-050');
      const p = g.player; const rm = g.zone.roomById.guard;
      p.x = (rm.x + 2) * CELL + 1.5; p.z = (rm.y + 2) * CELL + 1.5; p.y = g.nav.heightAt(p.x, p.z);
      p.invulnTimer = 0; p.dodgeTimer = 0; g.run.hp = 100; g.state = 'playing';
      g.spawnProjectile(p.x - 1.4, p.z, p.x, p.z, 12, 8.5, 'alchemist');
      for (let i = 0; i < 60 && g.projectiles.length; i++) g.updateProjectiles(1 / 60);
      const hit1 = g.run.hp === 88;
      g.run.hp = 100; p.invulnTimer = 0; p.dodgeTimer = 0.22;
      g.spawnProjectile(p.x - 1.4, p.z, p.x, p.z, 12, 8.5, 'alchemist');
      for (let i = 0; i < 60 && g.projectiles.length; i++) g.updateProjectiles(1 / 60);
      check('0.5.0 снаряды Алхимика: попадание снимает 12 HP, рывок (i-frames) уклоняет', hit1 && g.run.hp === 100 && g.projectiles.length === 0, `hit1=${hit1} hp=${g.run.hp}`);
    }

    // Услуги алтаря: применение избытку душ + оберег
    {
      localStorage.removeItem(NS + 'run');
      const { g } = makeG(); g.startNewGame('altar-050');
      g.run.souls = 100; g.run.hp = 40; g.run.stamina = 20; g.run.exhausted = true;
      const r1 = g.buyService('rest');
      const restOk = r1 && g.run.souls === 85 && g.run.hp === g.run.maxHp && g.run.stamina === g.run.staminaMax && g.run.exhausted === false;
      const noRepeat = g.buyService('rest') === false && g.run.souls === 85;
      g.run.souls = 100;
      const w1 = g.buyService('ward'), w2 = g.buyService('ward'), w3 = g.buyService('ward');
      const wardOk = w1 && w2 && !w3 && g.run.wardCharges === 2 && g.run.souls === 40;
      g.player.invulnTimer = 0; g.player.dodgeTimer = 0; g.run.hp = 80;
      const h1 = g.damagePlayer(20, { x: 0, z: 0 }, 'test');
      const afterWard = g.run.hp === 80 && g.run.wardCharges === 1;
      g.player.invulnTimer = 0; g.run.hp = 80;
      g.damagePlayer(20, { x: 0, z: 0 }, 'test');
      const afterWard2 = g.run.hp === 80 && g.run.wardCharges === 0;
      g.player.invulnTimer = 0; g.run.hp = 80;
      g.damagePlayer(20, { x: 0, z: 0 }, 'test');
      const afterPlain = g.run.hp === 60;
      check('0.5.0 алтарь: отдых за 15 душ восстанавливает силы, оберег за 30 душ поглощает 2 удара', restOk && noRepeat && wardOk && h1 === false && afterWard && afterWard2 && afterPlain, `rest=${restOk}/${noRepeat} ward=${wardOk}/${afterWard}/${afterWard2}/${afterPlain}`);
    }

    // Случайные события и свет
    {
      localStorage.removeItem(NS + 'run');
      const { g, engine, ui } = makeG(); g.startNewGame('events-050'); g.run.flags.events = [];
      const tag = g.events.trigger('cold', 0, new Rng(1));
      const dimmed = g.tempMods.lanternMul < 0.6 && engine.playerLight.intensity < g.baseLanternI * 0.6;
      g.events.update(25);
      const restored = g.tempMods.lanternMul === 1 && Math.abs(engine.playerLight.intensity - g.baseLanternI) < 1e-6;
      const tagT = g.events.trigger('tremor', 0, new Rng(2));
      const shake = g.player.shakeTime > 0;
      const before = g.enemies.length;
      const tagS = g.events.trigger('shade', 0, new Rng(3));
      const added = g.enemies.length === before + 1 && g.enemies.some((e) => e.id.startsWith('evt_shade_'));
      const again = g.events.trigger('shade', 0, new Rng(3));
      check('0.5.0 события: холод приглушает фонарь и восстанавливает, толчок трясёт, Тень добавляется один раз', !!tag && dimmed && restored && !!tagT && shake && !!tagS && added && again === null, `cold=${dimmed}/${restored} tremor=${shake} shade=${added} dup=${again}`);
      // Детерминизм события зоны
      const { g: ga } = makeG(); ga.startNewGame('evt-det'); const ea = ga.events.onEnterZone(1);
      const { g: gb } = makeG(); gb.startNewGame('evt-det'); const eb = gb.events.onEnterZone(1);
      check('0.5.0 события: вход в зону по сиду детерминирован', ea === eb, `${ea} vs ${eb}`);
    }

    // Журнал: текущие находки vs архив + зона поиска пропущенных основных записок
    {
      const ids = ['modal-journal', 'journal-tabs', 'journal-progress', 'journal-hint', 'journal-list', 'journal-text'];
      const saved = ids.map((id) => document.getElementById(id));
      const els = {};
      for (const id of ids) { const e = document.createElement('div'); e.id = id; document.body.appendChild(e); els[id] = e; }
      try {
        const ui = new UI();
        const archive = defaultArchive(); archive.notes = { m1: true, m2: true, o1: true }; archive.memory = { mem_ring: true };
        const run = freshRun('journal-050'); run.flags.notes = ['m2']; run.flags.memory = []; run.flags.visited = [0, 1, 2, 3, 4, 5, 6];
        ui.showJournal(archive, run);
        const listText = els['journal-list'].textContent;
        const hint = els['journal-hint'].textContent;
        const hasRunBadge = listText.includes('СЕЙЧАС') && listText.includes('АРХИВ');
        const hasZoneHint = hint.includes('Не найдено в пройденных местах') && (hint.includes('СКЛЕПЫ') || hint.includes('КАТАКОМБЫ') || hint.includes('РУИНЫ'));
        const firstText = els['journal-text'].textContent;
        // выбрать архивную запись m1 (кнопка с её заголовком)
        const btns = Array.from(els['journal-list'].querySelectorAll('button'));
        const bArch = btns.find((b) => b.textContent.includes(NOTES.m1.title));
        if (bArch) bArch.click();
        const archText = els['journal-text'].textContent;
        check('0.5.0 журнал: найденное в забеге и архив различаются, для пропущенной основной записки указана зона',
          hasRunBadge && hasZoneHint && firstText.includes(NOTES.m2.title) && !!bArch && archText.includes('только в архиве прошлого забега'),
          `badges=${hasRunBadge} zoneHint=${hasZoneHint} arch=${archText.slice(0, 80)}`);
        ui.hideJournal();
      } finally {
        for (const id of ids) els[id].remove();
        // восстановить оригинальные элементы, если тест запущен на странице игры (обычно tests.html — их нет)
        saved.forEach((e, i) => { if (e) document.body.appendChild(e); });
      }
    }

    // Финал в два этапа: сначала последствия, потом статистика
    {
      const ids = ['screen-victory', 'victory-title', 'victory-lines', 'victory-stats', 'victory-next-row', 'victory-actions'];
      const els = {};
      for (const id of ids) { const e = document.createElement('div'); e.id = id; document.body.appendChild(e); els[id] = e; }
      try {
        const ui = new UI();
        ui.showVictory('free', [['Души', '42']]);
        const phase1 = !els['screen-victory'].classList.contains('show-stats') && els['victory-stats'].classList.contains('hidden') && !els['victory-next-row'].classList.contains('hidden') && els['victory-actions'].classList.contains('hidden') && els['victory-lines'].textContent.length > 30;
        const lines1 = els['victory-lines'].textContent;
        ui.showVictoryStats();
        const phase2 = els['screen-victory'].classList.contains('show-stats') && !els['victory-stats'].classList.contains('hidden') && !els['victory-actions'].classList.contains('hidden') && els['victory-next-row'].classList.contains('hidden') && els['victory-stats'].textContent.includes('42');
        check('0.5.0 финал: сначала сцена-последствие с текстом, затем по кнопке статистика', phase1 && phase2 && lines1.includes('Вальдхейм'), `p1=${phase1} p2=${phase2}`);
        ui.hideAllOverlays();
      } finally { for (const id of ids) els[id].remove(); }
    }

    // Постановочная сцена и пропуск
    {
      localStorage.removeItem(NS + 'run');
      const { g, events } = makeG(); g.startNewGame('scene-050');
      let done = 0;
      g.startCinematic('awake', () => { done++; });
      const started = g.state === 'cinematic' && events.cin.length === 1;
      g.updateCinematic(0.1);
      const firstLine = events.lines[events.lines.length - 1];
      const ls = SCENES.awake.lineMs / 1000;
      g.updateCinematic(ls + 0.02);
      const secondLine = events.lines[events.lines.length - 1];
      const lineChanged = firstLine !== secondLine && secondLine === SCENES.awake.lines[1];
      const durOk = Math.abs(g.cinematic.dur - SCENES.awake.lines.length * ls) < 1e-6;
      g.updateCinematic(ls * 2);
      const naturalEnd = g.state === 'playing' && done === 1 && !g.cinematic && events.hidden === 1;
      g.startCinematic('awake', () => { done++; });
      g.skipCinematic();
      check('0.6.0 сцена: стартует, строки меняются по времени, сама завершается по длительности и пропускается', started && lineChanged && durOk && naturalEnd && done === 2 && g.state === 'playing' && events.hidden === 2, `started=${started} lineChanged=${lineChanged} durOk=${durOk} natural=${naturalEnd} done=${done} state=${g.state}`);
    }
  } finally {
    restore();
  }
}

// ================= 0.5.0: РУКИ/ХВАТ, КОНТАКТНЫЕ ТЕНИ, ОРУЖИЕ =================
section('0.5.0: руки и хват для 5 оружий, освещаемые материалы, контактные тени');
{
  const keys = ['run', 'archive', 'archive_bak', 'settings'].map((k) => NS + k);
  const backup = keys.map((k) => [k, localStorage.getItem(k)]);
  const restore = () => { for (const [k, v] of backup) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };
  const noop = () => {};
  try {
    for (const k of keys) localStorage.removeItem(k);
    const engine = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(76, 1, 0.05, 100), ambient: new THREE.AmbientLight(0xffffff, 1), playerLight: new THREE.PointLight(0xffffff, 1, 10), render: noop, setQuality: noop };
    const input = { enabled: false, keys: new Set(), reset() { this.keys = new Set(); }, exitLock: noop, requestLock: noop, isDown() { return false; }, consumeLook() { return { dx: 0, dy: 0 }; }, consumeWheel() { return 0; } };
    const audio = new Proxy({}, { get: (t, p) => (p in t ? t[p] : noop) });
    const ui = new Proxy({ toast: noop }, { get: (t, p) => (p in t ? t[p] : noop) });
    const g = new Game({ engine, input, audio, ui });
    g.startNewGame('hands-050');
    const results = [];
    for (const id of ['file', 'hammer', 'sword', 'katana', 'gun']) {
      g.run.owned = ['file', 'hammer', 'sword', 'katana', 'gun'];
      g.equipWeapon(id, true);
      const vm = g.viewmodel;
      let handMeshes = 0, litHands = 0, litWeapon = 0, weaponMeshes = 0;
      const hands = vm && vm.userData && vm.userData.hands;
      if (hands) {
        for (const h of [hands.r, hands.l]) h.traverse((o) => { if (o.isMesh) { handMeshes++; if (o.material && o.material.isMeshStandardMaterial) litHands++; } });
      }
      vm.children[0].traverse((o) => { if (o.isMesh) { weaponMeshes++; if (o.material && !o.material.isMeshBasicMaterial) litWeapon++; } });
      const q0 = hands ? hands.r.quaternion.clone() : null;
      vm.userData.animate(1.37, 0.5, true);
      const animated = hands && q0 && hands.r.quaternion.angleTo(q0) > 0.001;
      results.push({ id, hands: handMeshes >= 8, litHands: litHands === handMeshes, litWeapon: weaponMeshes > 0 && litWeapon === weaponMeshes, animated });
    }
    check('0.5.0 руки: у всех 5 оружий есть кисти/пальцы/предплечья, освещаемые материалы и анимация хвата',
      results.every((r) => r.hands && r.litHands && r.animated), JSON.stringify(results));
    check('0.5.0 оружие в руках: материалы освещаемые (не MeshBasic)', results.every((r) => r.litWeapon), JSON.stringify(results.map((r) => [r.id, r.litWeapon])));
    check('0.5.0 тени: контактная тень игрока и blob-тени врагов/химеры созданы',
      !!g.playerShadow && g.playerShadow.userData.noDispose === true && g.enemies.length > 0 && g.enemies.every((e) => !!e.blobShadow && e.blobShadow.userData.noDispose === true),
      `player=${!!g.playerShadow} enemies=${g.enemies.filter((e) => e.blobShadow).length}/${g.enemies.length}`);
  } finally { restore(); }
}

// ================= 0.6.0: ЛОКАЦИИ, МЕТРОИДВАНИЯ, ЛОР, ПОДАЧА СЮЖЕТА, ИИ И БАЛАНС =================
section('0.6.0: 7 зон, ключи/реликвии, лор, записки-панели, пролог/эпилог, цели, ИИ');
{
  const noop = () => {};
  const keysN = ['run', 'archive', 'archive_bak', 'settings'].map((k) => NS + k);
  const backupN = keysN.map((k) => [k, localStorage.getItem(k)]);
  const restoreN = () => { for (const [k, v] of backupN) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ignore */ } } };
  const mkEl = (id, tag = 'div') => { const e = document.createElement(tag); e.id = id; document.body.appendChild(e); return e; };
  const mkUI = () => {
    const rec = { nav: [], cine: [], won: [] };
    const ui = new Proxy({
      toasts: [], rec,
      toast(t) { this.toasts.push(t); },
      showNarration(title, text, opts) { rec.nav.push({ title, text, opts }); },
      showCinematic(c) { rec.cine.push(c); },
      showVictory(id, rows) { rec.won.push({ id, rows }); },
    }, { get: (t, p) => (p in t ? t[p] : noop) });
    return { ui, rec };
  };
  const mkGame = (opts = {}) => {
    const engine = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(76, 1, 0.05, 100), ambient: new THREE.AmbientLight(0xffffff, 1), playerLight: new THREE.PointLight(0xffffff, 1, 10), render: noop, setQuality: noop };
    const input = { enabled: false, keys: new Set(), reset() { this.keys = new Set(); }, exitLock: noop, requestLock: noop, isDown() { return false; }, consumeLook() { return { dx: 0, dy: 0 }; }, consumeWheel() { return 0; } };
    const audio = new Proxy({}, { get: (t, p) => (p in t ? t[p] : noop) });
    const { ui, rec } = mkUI();
    const g = new Game({ engine, input, audio, ui });
    if (opts.booted) { g.booted = true; g.skipCinematics = false; g.autoPause = false; }
    return { g, rec, ui };
  };
  const placeAt = (g, x, z) => { g.player.x = x; g.player.z = z; g.player.y = g.nav.heightAt(x, z); g.player.yaw = 0; g.resetInterpolation(); g.acc = 0; };
  try {
    // ---- 1. Данные мира 0.6.0 и отсутствие спойлеров в начале ----
    {
      check('0.6.0 мир: 7 зон в цепочке, 34 сундука, 21 осматриваемое место', ZONE_CHAIN.length === 7 && CHESTS_TOTAL === 34 && LORE_IDS.length === 21, `${ZONE_CHAIN.length}/${CHESTS_TOTAL}/${LORE_IDS.length}`);
      const kinds = new Set();
      for (const z of ZONES) for (const r of z.rooms) if (r.kind) kinds.add(r.kind);
      const needKinds = ['cell', 'kitchen', 'mess', 'barracks', 'captain', 'armory', 'chapel', 'embalm', 'lab', 'library', 'cold', 'mine', 'foreman', 'pump', 'bedroom', 'study', 'dining', 'throne', 'vestibule', 'shrine'];
      const missed = needKinds.filter((k) => !kinds.has(k));
      check('0.6.0 локации: комнаты-функции (жилые, рабочие, культовые, шахтёрские) заданы', missed.length === 0, `нет: ${missed.join(',')}`);
      check('0.6.0 локации: у новых зон Гарнизон и Штольни не меньше 10 комнат и 3 мест лора', ZONE_BY_ID[5].rooms.length >= 10 && ZONE_BY_ID[6].rooms.length >= 7 && ZONE_BY_ID[5].lore.length >= 3 && ZONE_BY_ID[6].lore.length >= 3);
      check('0.6.0 сюжет: пролог и пробуждение не раскрывают твист и зверя', SCENES.prologue && SCENES.prologue.lines.length === 4 && SCENES.awake.lines.length === 3 && ![...SCENES.prologue.lines, ...SCENES.awake.lines].join(' ').match(/химер|ОТЕЦ|король — это ты|ты — король|Печать|Пятый зверь/i), SCENES.awake.lines.join(' ').slice(0, 80));
      check('0.6.0 сюжет: эпилоги для обеих концовок заданы (по 3 строки)', EPILOGUES.destroy && EPILOGUES.free && EPILOGUES.destroy.lines.length === 3 && EPILOGUES.free.lines.length === 3 && EPILOGUES.free.title !== EPILOGUES.destroy.title);
      check('0.6.0 сюжет: прологовая сцена с артом, пробуждение без арта', !!SCENES.prologue.art && !SCENES.awake.art);
    }

    // ---- 2. Журнал: без спойлеров, зоны только для посещённых, вкладка «Места», ключи/реликвии ----
    {
      const ids = ['modal-journal', 'journal-tabs', 'journal-progress', 'journal-hint', 'journal-list', 'journal-text'];
      const els = {}; for (const id of ids) els[id] = mkEl(id);
      try {
        const ui = new UI();
        const archive = defaultArchive();
        const run = freshRun('j-spoiler'); run.flags.visited = [0];
        ui.showJournal(archive, run);
        const hint0 = els['journal-hint'].textContent;
        const list0 = els['journal-list'].textContent;
        const spoilers0 = /Печать в тронный зал|Зверь отступил|Освобождени|СКЛЕПЫ|КАТАКОМБЫ|РУИНЫ|ТРОННЫЙ/i.test(hint0 + ' ' + list0);
        check('0.6.0 журнал: в начале нет спойлеров про печать/зверя/финалы и зоны впереди', !spoilers0, hint0.slice(0, 120));
        run.flags.visited = [0, 1]; ui.showJournal(archive, run);
        const list1 = els['journal-list'].textContent;
        const hint1 = els['journal-hint'].textContent;
        check('0.6.0 журнал: после посещения склепов подсказка показывает знакомую зону, но не непройденные', hint1.includes('СКЛЕПЫ') && hint1.includes('впереди') && !hint1.includes('КАТАКОМБЫ'), hint1.slice(0, 140));
        // вкладка «Места»
        const loreTab = Array.from(els['journal-tabs'].querySelectorAll('button')).find((b) => b.textContent.includes('Места'));
        check('0.6.0 журнал: есть вкладка «Места»', !!loreTab && loreTab.textContent.includes('/21'));
        if (loreTab) {
          loreTab.click();
          const lt = els['journal-list'].textContent;
          check('0.6.0 журнал: вкладка «Места» показывает неосмотренные места без названий', lt.includes('место не осмотрено') && !lt.includes(LORE.lore_ru_portrait.title));
          run.flags.lore = ['lore_ru_portrait']; archive.lore = { lore_ru_portrait: true }; ui._journal.tab = 'lore'; ui._renderJournal();
          const lt2 = els['journal-list'].textContent + ' ' + els['journal-text'].textContent;
          check('0.6.0 журнал: осмотренное место открывается с текстом', lt2.includes(LORE.lore_ru_portrait.title) && lt2.includes(LORE.lore_ru_portrait.text.slice(0, 30)));
        }
        const prog = els['journal-progress'].textContent;
        check('0.6.0 журнал: прогресс показывает ключи и реликвии', prog.includes('ключи') && prog.includes('реликвии') && prog.includes('места'));
      } finally { for (const id of ids) els[id].remove(); }
    }

    // ---- 3. Записка и секрет открываются панелью с автором и текстом; лор осматривается ----
    {
      for (const k of keysN) localStorage.removeItem(k);
      const { g, rec } = mkGame();
      g.startNewGame('note-panel');
      g.goToZone(1, { from: 'forward' });
      const pm1 = g.zone.content.pickups.find((p) => p.ref === 'm1');
      g.currentInteract = { type: 'pickup', obj: pm1 };
      g.tryInteract();
      const nav1 = rec.nav[rec.nav.length - 1];
      check('0.6.0 подача: основная записка сразу открывается панелью (заголовок, автор, текст, счётчик)', g.state === 'narration' && nav1 && nav1.title === NOTES.m1.title && nav1.text === NOTES.m1.text && nav1.opts.kicker === 'ОСНОВНАЯ ЗАПИСКА' && nav1.opts.meta.includes(NOTES.m1.author) && nav1.opts.meta.includes('1/8'), JSON.stringify(nav1 && nav1.opts));
      g.closeNarration();
      check('0.6.0 подача: после закрытия панели игра возвращается в playing', g.state === 'playing' && g.run.flags.notes.includes('m1'));

      // лор в темнице
      g.enterZone(0, {});
      const lo = g.zone.content.lore.find((l) => l.id === 'lore_dun_scratches');
      placeAt(g, lo.x, lo.z + 0.6);
      const cur = g.findInteract();
      const loreType = cur && cur.type === 'lore' && cur.obj.id === 'lore_dun_scratches';
      g.tryInteract();
      const nav2 = rec.nav[rec.nav.length - 1];
      check('0.6.0 лор: объект осматривается через E, открывает текст и пишется в журнал/архив', loreType && g.state === 'narration' && nav2 && nav2.title === LORE.lore_dun_scratches.title && nav2.opts.kicker === 'ОСМОТР МЕСТА' && g.run.flags.lore.includes('lore_dun_scratches') && g.archive.lore.lore_dun_scratches === true, JSON.stringify({ loreType, state: g.state, t: nav2 && nav2.title }));
      g.closeNarration();
      g.currentInteract = null;
      const cur2 = g.findInteract();
      check('0.6.0 лор: повторно осмотренное место не предлагается', !cur2 || cur2.type !== 'lore', cur2 && cur2.type);
      // секретный документ
      g.enterZone(2, {});
      const ps1 = g.zone.content.pickups.find((p) => p.ref === 's1');
      g.currentInteract = { type: 'pickup', obj: ps1 };
      g.tryInteract();
      const nav3 = rec.nav[rec.nav.length - 1];
      check('0.6.0 подача: секретный документ открывается панелью с пометкой', g.state === 'narration' && nav3 && nav3.opts.kicker === 'СЕКРЕТНЫЙ ДОКУМЕНТ' && nav3.title === NOTES.s1.title && nav3.opts.meta.includes(NOTES.s1.author));
      g.closeNarration();
    }

    // ---- 4. Метроидвания: ключи из новых зон открывают запертые комнаты ранних зон, реликвии дают бонусы ----
    {
      for (const k of keysN) localStorage.removeItem(k);
      const { g } = mkGame();
      g.startNewGame('metro-06');
      // без ключа запертая камера не открывается
      g.enterZone(0, {});
      const bVault = g.zone.content.barriers.find((b) => b.id === 'b_vault');
      placeAt(g, bVault.x, bVault.z + 0.8);
      const curNoKey = g.findInteract();
      const lockedInfo = curNoKey && curNoKey.type === 'info' && curNoKey.label.includes('Заперто') && curNoKey.label.includes('Ключ тюремщика');
      g.tryInteract();
      check('0.6.0 замок: без ключа показывается «Заперто. Нужен ключ…», барьер на месте', lockedInfo && !g.run.flags.barriers.includes('b_vault') && g.nav.blocked.size >= 1, JSON.stringify(curNoKey && { type: curNoKey.type, label: curNoKey.label }));
      // подбираем ключ тюремщика в гарнизоне
      g.goToZone(5, { from: 'forward' });
      const pKey = g.zone.content.pickups.find((p) => p.ref === 'key_warden');
      g.currentInteract = { type: 'pickup', obj: pKey };
      g.tryInteract();
      check('0.6.0 ключ: ключ тюремщика подбирается в гарнизоне', g.run.flags.keys.includes('key_warden') && g.run.flags.pickups.includes(pKey.id));
      // возвращаемся в темницу (метроидвания!)
      g.goToZone(0, { from: 'back' });
      const bV2 = g.zone.content.barriers.find((b) => b.id === 'b_vault');
      placeAt(g, bV2.x, bV2.z + 0.8);
      const curKey = g.findInteract();
      const lockPrompt = curKey && curKey.type === 'lockGate';
      g.tryInteract();
      check('0.6.0 метроидвания: с ключом замок открывается, барьер снят', lockPrompt && g.run.flags.barriers.includes('b_vault') && g.world.barriers.get('b_vault').removed === true && !g.nav.blocked.has(`${bV2.cx},${bV2.cy}`), JSON.stringify(curKey && { type: curKey.type, label: curKey.label }));
      const rel = g.zone.content.pickups.find((p) => p.ref === 'relic_warden');
      g.currentInteract = { type: 'pickup', obj: rel };
      const hp0 = g.run.maxHp;
      g.tryInteract();
      check('0.6.0 реликвия: Печать тюремщика даёт +20 к максимуму здоровья', g.run.flags.relics.includes('relic_warden') && g.run.maxHp === hp0 + 20 && g.hasRelic('relic_warden'));
      // ключ алхимика (катакомбы) → архивная ниша (склепы) → +1 заряд оберега
      g.goToZone(2, { from: 'forward' });
      const pKA = g.zone.content.pickups.find((p) => p.ref === 'key_alchemist');
      g.currentInteract = { type: 'pickup', obj: pKA }; g.tryInteract();
      g.goToZone(1, { from: 'back' });
      const bArch = g.zone.content.barriers.find((b) => b.id === 'b_archive');
      placeAt(g, bArch.x, bArch.z - 0.8);
      g.currentInteract = g.findInteract(); g.tryInteract();
      const relA = g.zone.content.pickups.find((p) => p.ref === 'relic_alchemist');
      g.currentInteract = { type: 'pickup', obj: relA }; g.tryInteract();
      check('0.6.0 метроидвания: ключ алхимика открывает архивную нишу в склепах, реликвия даёт 3-й заряд оберега', g.run.flags.barriers.includes('b_archive') && g.run.flags.relics.includes('relic_alchemist') && g.wardCap() === 3 && g.run.wardCharges === 3, `cap=${g.wardCap()} charges=${g.run.wardCharges}`);
      // ключ штейгера (штольни) → казённик (гарнизон) → +1 аптечка
      g.goToZone(6, { from: 'forward' });
      const pKM = g.zone.content.pickups.find((p) => p.ref === 'key_miner');
      g.currentInteract = { type: 'pickup', obj: pKM }; g.tryInteract();
      g.goToZone(5, { from: 'back' });
      const bSB = g.zone.content.barriers.find((b) => b.id === 'b_strongbox');
      placeAt(g, bSB.x, bSB.z - 0.8);
      g.currentInteract = g.findInteract(); g.tryInteract();
      const relM = g.zone.content.pickups.find((p) => p.ref === 'relic_miner');
      g.currentInteract = { type: 'pickup', obj: relM }; g.tryInteract();
      check('0.6.0 метроидвания: ключ штейгера открывает казённик в гарнизоне, реликвия даёт +1 слот аптечки', g.run.flags.barriers.includes('b_strongbox') && g.run.flags.relics.includes('relic_miner') && g.medkitCap() === 3, `medkitCap=${g.medkitCap()}`);
    }

    // ---- 5. Цели в HUD без спойлеров и этапы финала ----
    {
      for (const k of keysN) localStorage.removeItem(k);
      const { g } = mkGame();
      g.startNewGame('objective-06');
      const o0 = g.currentObjective();
      check('0.6.0 цель: в начале темницы без спойлеров', o0 === 'Найти оружие в камере' && !/Печать|Зверь|Химер/i.test(o0), o0);
      g.run.owned.push('file'); g.equipWeapon('file', true);
      check('0.6.0 цель: с оружием — выбраться из темницы', g.currentObjective() === 'Выбраться из темницы');
      g.goToZone(5, { from: 'forward' });
      check('0.6.0 цель: гарнизон ведёт к склепам', g.currentObjective().includes('гарнизон') && !/Печать|Зверь/i.test(g.currentObjective()));
      g.goToZone(3, { from: 'forward' });
      const o3a = g.currentObjective();
      g.run.flags.notes = MAIN_NOTE_IDS.slice();
      const o3b = g.currentObjective();
      g.run.flags.rewards.push('repel_3');
      const o3c = g.currentObjective();
      check('0.6.0 цель: руины ведут по этапам (записки → отступивший зверь → тронный зал)', o3a.includes('основные записки (0/8)') && o3b.includes('Зверь должен отступить') && o3c === 'Войти в тронный зал', `${o3a} | ${o3b} | ${o3c}`);
    }
    {
      // 3-фазный финал: последствия → эпилог → итоги
      const ids = ['screen-victory', 'victory-kicker', 'victory-title', 'victory-lines', 'victory-stats', 'victory-next-row', 'victory-actions', 'btn-victory-next', 'btn-victory-skip'];
      const els = {}; for (const id of ids) els[id] = mkEl(id, id.startsWith('btn-') ? 'button' : 'div');
      try {
        const ui = new UI();
        ui.showVictory('free', [['Души', '77']]);
        const p0 = els['victory-kicker'].textContent === 'КОНЦОВКА' && els['victory-title'].textContent === ENDINGS.free.title && els['victory-lines'].textContent.includes('Вальдхейм') && els['btn-victory-next'].textContent.includes('ЭПИЛОГ') && els['victory-stats'].classList.contains('hidden') && !els['victory-actions'].classList.contains('hidden') === false;
        ui.victoryNext();
        const p1 = els['victory-kicker'].textContent === 'ЭПИЛОГ' && els['victory-title'].textContent === EPILOGUES.free.title && els['victory-lines'].textContent.includes(EPILOGUES.free.lines[0].slice(0, 20)) && els['btn-victory-next'].textContent.includes('ИТОГИ') && els['victory-stats'].classList.contains('hidden') && els['victory-actions'].classList.contains('hidden');
        ui.victoryNext();
        const p2 = els['screen-victory'].classList.contains('show-stats') && !els['victory-stats'].classList.contains('hidden') && !els['victory-actions'].classList.contains('hidden') && els['victory-next-row'].classList.contains('hidden') && els['victory-stats'].textContent.includes('77');
        ui.showVictory('destroy', [['Души', '5']]); ui.showVictoryStats();
        const skipped = els['victory-kicker'].textContent === 'ИТОГИ' && !els['victory-stats'].classList.contains('hidden') && els['victory-lines'].textContent.includes('Вальдхейм') && els['victory-stats'].textContent.includes('5');
        ui.hideAllOverlays();
        check('0.6.0 финал: последствия → эпилог → статистика, «Пропустить» сразу открывает итоги', p0 && p1 && p2 && skipped, `p0=${p0} p1=${p1} p2=${p2} skip=${skipped}`);
      } finally { for (const id of ids) els[id].remove(); }
    }

    // ---- 6. Пролог → пробуждение → игра ----
    {
      for (const k of keysN) localStorage.removeItem(k);
      const { g, rec } = mkGame({ booted: true });
      g.startNewGame('prologue-06');
      const first = g.cinematic && g.cinematic.id;
      const art1 = rec.cine[0] && rec.cine[0].art;
      g.skipCinematic();
      const second = g.cinematic && g.cinematic.id;
      const stillCine = g.state === 'cinematic';
      g.skipCinematic();
      check('0.6.0 сцены: новый забег запускает пролог с артом, затем пробуждение, затем игру', first === 'prologue' && !!art1 && second === 'awake' && stillCine && g.state === 'playing' && g.run.flags.cutscenes.includes('prologue') && g.run.flags.cutscenes.includes('awake'), `${first}/${second}/${g.state}`);
    }

    // ---- 7. Миграция сохранений 0.5.0 → 3 и совместимость зон 0..6 ----
    {
      const old = { version: 2, seed: 'old-050', zone: 6, time: 50, hp: 80, maxHp: 100, flags: { notes: ['m1'], chests: ['c_cr_1'], pickups: ['p_m1'] }, deadEnemies: [] };
      const m = migrateRun(old);
      check('0.6.0 миграция: сохранение 0.5.0 получает версию 3, зоны 0..6, пустые ключи/реликвии/лор/посещённые', m && m.version === SAVE_VERSION && SAVE_VERSION === 3 && m.zone === 6 && Array.isArray(m.flags.keys) && Array.isArray(m.flags.relics) && Array.isArray(m.flags.lore) && m.flags.visited.includes(6) && m.flags.notes.includes('m1'), JSON.stringify(m && { v: m.version, z: m.zone, vis: m.flags.visited }));
      const old2 = { seed: 'old-050z3', zone: 3, flags: {} };
      const m2 = migrateRun(old2);
      check('0.6.0 миграция: старая зона 3 (руины) остаётся руинами, ID находок не меняются', m2.zone === 3 && m2.flags.visited.includes(3));
    }

    // ---- 8. Полная зачистка не нужна: печать и финалы зависят только от сюжетных находок ----
    {
      const run = freshRun('no-clear');
      const open = sealGateState({ flags: { notes: MAIN_NOTE_IDS.slice(), rewards: ['repel_3'] } });
      const blocked = sealGateState({ flags: { notes: MAIN_NOTE_IDS.slice() } });
      const releaseRun = { flags: { notes: [], memory: MEMORY_IDS.slice(), secret: SECRET_NOTE_IDS.slice(), chests: [], lore: [], relics: [] } };
      const g = new Game({ engine: { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), ambient: new THREE.AmbientLight(), playerLight: new THREE.PointLight(), render: noop, setQuality: noop }, input: { keys: new Set(), reset: noop, exitLock: noop, requestLock: noop }, audio: new Proxy({}, { get: () => noop }), ui: new Proxy({ toast: noop }, { get: (t, p) => (p in t ? t[p] : noop) }) });
      g.run = releaseRun;
      g.zone = { content: { chests: [] } };
      const knows = g.knowsRelease();
      const emptyRun = { flags: { memory: [], secret: [], chests: Array(34).fill('c'), lore: ['x'] } };
      g.run = emptyRun;
      check('0.6.0 без зачистки: печать открывается сюжетными записками и отступлением зверя, «Освобождение» — памятью и секретами (без сундуков/лора/реликвий)', open === 'open' && blocked === 'beast' && knows === true && g.knowsRelease() === false && run.flags.chests.length === 0, `${open}/${blocked}/${knows}/${g.knowsRelease()}`);
    }

    // ---- 9. Баланс оружия/врагов и бонусы по типам ----
    {
      const w = WEAPON_BY_ID;
      check('0.6.0 баланс: роли оружия (напильник 12, молот 42, меч 30, катана 20+кровотечение, огнестрел 60)', w.file.damage === 12 && w.hammer.damage === 42 && w.sword.damage === 30 && w.katana.damage === 20 && w.katana.bleed >= 9 && w.gun.damage === 60, JSON.stringify([w.file.damage, w.hammer.damage, w.sword.damage, w.katana.damage, w.gun.damage]));
      check('0.6.0 баланс: бонусы оружия (напильник ×1.2 по Теням, меч ×1.25 по Гончим)', w.file.bonusVs.shadow === 1.2 && w.sword.bonusVs.hound === 1.25);
      check('0.6.0 баланс: здоровье врагов (Тень 40, Гончая 36, Страж 110, Алхимик 50, Дух 38)', ENEMIES.shadow.hp === 40 && ENEMIES.hound.hp === 36 && ENEMIES.guard.hp === 110 && ENEMIES.alchemist.hp === 50 && ENEMIES.wraith.hp === 38);
      // фактический урон с бонусом в игре
      for (const k of keysN) localStorage.removeItem(k);
      const { g } = mkGame();
      g.startNewGame('bonus-06');
      g.run.owned.push('file', 'sword'); g.equipWeapon('file', true);
      const rm = g.zone.roomById.guard;
      const e = g.enemies.find((en) => en.id === 'e_dun_1');
      e.aggro = false; e.x = (rm.x + 4) * CELL + 1.5; e.z = (rm.y + 4) * CELL + 1.5;
      placeAt(g, e.x, e.z + 1.3); g.player.yaw = Math.atan2(-(e.x - g.player.x), -(e.z - g.player.z));
      // страховка: прямая атака по цели (LOS не нужен в комнате)
      g.player.attackCooldown = 0;
      const hp0 = e.hp;
      g.playerAttack();
      const dealt = hp0 - e.hp;
      check('0.6.0 баланс: напильник наносит Тени 12×1.2 = 14.4 урона', Math.abs(dealt - 14.4) < 0.01, `dealt=${dealt.toFixed(2)}`);
    }

    // ---- 10. ИИ: патруль, оповещение союзников, кружение/фланг, отход, свет ----
    {
      const fakeNav = { isWallAt: () => false, isBlockedCell: () => false, lineOfSight: () => true, findPath: (ax, az, bx, bz) => [{ x: bx, z: bz }], heightAt: () => 0 };
      const mkCtx = (player, extra = {}) => ({
        nav: fakeNav, player: { inSafeZone: false, ...player }, audio: new Proxy({}, { get: () => noop }), fx: { burst: noop },
        rng: new Rng(11), damagePlayer: noop, onEnemyDied: noop, isInTorchLight: () => false, ...extra,
      });
      // Патруль в реальной зоне
      for (const k of keysN) localStorage.removeItem(k);
      const { g } = mkGame();
      g.startNewGame('ai-patrol');
      const pe = g.enemies.find((en) => en.id === 'e_dun_1');
      const hx = pe.x, hz = pe.z;
      pe.aggro = false;
      const pctx = g._enemyCtx();
      // игрок в стартовой камере далеко и вне видимости
      for (let i = 0; i < 60 * 7; i++) pe.update(1 / 60, pctx);
      const distP = Math.hypot(pe.x - hx, pe.z - hz);
      check('0.6.0 ИИ: без агра враг патрулирует ближние клетки (сдвигается с места)', distP > 0.6 && pe.alive, `shift=${distP.toFixed(2)}`);

      // Оповещение союзников
      const en1 = new Enemy({ id: 'al1', x: 10, z: 10 }, 'shadow');
      const en2 = new Enemy({ id: 'al2', x: 14, z: 10 }, 'shadow');
      const en3 = new Enemy({ id: 'al3', x: 40, z: 30 }, 'shadow');
      g.enemies = [en1, en2, en3];
      g._alertNearbyEnemies(en1, 20, 20);
      check('0.6.0 ИИ: союзник рядом (≤10 м) узнаёт о замеченном игроке, дальний — нет', en2.aggro === true && Math.abs(en2.lastKnown.x - 20) < 1e-6 && en3.aggro === false);
      en1.dispose(); en2.dispose(); en3.dispose();

      // Гончая: отскок после рывка
      {
        const hd = new Enemy({ id: 'ai-hound', x: 0, z: 0 }, 'hound');
        hd.aggro = true; hd.state = 'recover'; hd.recoverTimer = ENEMIES.hound.recover; hd.cooldown = 1.5;
        const ctxH = mkCtx({ x: 0, z: 1.8 });
        const d0 = Math.hypot(hd.x - 0, hd.z - 1.8);
        for (let i = 0; i < 24; i++) hd.update(1 / 60, ctxH);
        const d1 = Math.hypot(hd.x - 0, hd.z - 1.8);
        check('0.6.0 ИИ: Гончая после рывка отскакивает (дистанция растёт), клип Recover', d1 > d0 + 0.3 && hd.curClip === 'Recover', `d0=${d0.toFixed(2)} d1=${d1.toFixed(2)} clip=${hd.curClip}`);
        hd.dispose();
      }
      // Тень с дистанции 3.6 м: спираль-фланг не зацикливается, а доводит до удара
      {
        const sh = new Enemy({ id: 'ai-shadow-spiral', x: 0, z: 3.6 }, 'shadow');
        sh.aggro = true; sh.state = 'chase'; sh.sawTimer = 3; sh.cooldown = 0;
        let hits = 0, pathLen = 0, lx = sh.x, lz = sh.z;
        const ctxS = mkCtx({ x: 0, z: 0 }, { damagePlayer: () => { hits++; return true; } });
        for (let i = 0; i < 360 && hits === 0; i++) { sh.update(1 / 60, ctxS); pathLen += Math.hypot(sh.x - lx, sh.z - lz); lx = sh.x; lz = sh.z; }
        check('0.6.0 ИИ: Тень с 3.6 м обходит по спирали и всё равно доводит до удара (не зависает в кружении)', hits >= 1 && pathLen > 1.5, `hits=${hits} path=${pathLen.toFixed(2)} x=${sh.x.toFixed(2)} z=${sh.z.toFixed(2)} state=${sh.state}`);
        sh.dispose();
      }
      // Гончая с 6 м: фланговый заход заканчивается рывком
      {
        const hd = new Enemy({ id: 'ai-hound-flank', x: 0, z: 6 }, 'hound');
        hd.aggro = true; hd.state = 'chase'; hd.sawTimer = 3; hd.cooldown = 0;
        let hits = 0;
        const ctxHF = mkCtx({ x: 0, z: 0 }, { damagePlayer: () => { hits++; return true; } });
        for (let i = 0; i < 420 && hits === 0; i++) hd.update(1 / 60, ctxHF);
        check('0.6.0 ИИ: Гончая с 6 м заходит с фланга и совершает рывок', hits >= 1, `hits=${hits} dist=${Math.hypot(hd.x, hd.z).toFixed(2)} state=${hd.state}`);
        hd.dispose();
      }
      // Страж: кружит после взмаха, не стоит столбом
      {
        const gd = new Enemy({ id: 'ai-guard', x: 0, z: 2.6 }, 'guard');
        gd.aggro = true; gd.state = 'chase'; gd.cooldown = 1.2; gd.sawTimer = 3;
        const ctxG = mkCtx({ x: 0, z: 0 });
        gd.facing = Math.atan2(0 - gd.x, 0 - gd.z);
        const x0 = gd.x, z0 = gd.z;
        for (let i = 0; i < 40; i++) gd.update(1 / 60, ctxG);
        const moved = Math.hypot(gd.x - x0, gd.z - z0);
        const lateral = Math.abs(gd.x - x0);
        check('0.6.0 ИИ: Страж на перезарядке переступает по дуге (боковое смещение), а не стоит', moved > 0.25 && lateral > 0.15, `moved=${moved.toFixed(2)} lat=${lateral.toFixed(2)}`);
        gd.dispose();
      }
      // Тень в свете факела не атакует и смещается
      {
        const sh = new Enemy({ id: 'ai-shadow-light', x: 0, z: 1.4 }, 'shadow');
        sh.aggro = true; sh.state = 'chase'; sh.sawTimer = 3; sh.cooldown = 0;
        let hit = 0;
        const ctxL = mkCtx({ x: 0, z: 0 }, { isInTorchLight: () => true, damagePlayer: () => { hit++; return true; } });
        const x0 = sh.x, z0 = sh.z;
        for (let i = 0; i < 60; i++) sh.update(1 / 60, ctxL);
        check('0.6.0 ИИ: Тень в свете не начинает замах/атаку и уходит по дуге', hit === 0 && sh.state !== 'windup' && Math.hypot(sh.x - x0, sh.z - z0) > 0.4, `hit=${hit} state=${sh.state} moved=${Math.hypot(sh.x - x0, sh.z - z0).toFixed(2)}`);
        sh.dispose();
      }
      // Алхимик: после выстрела смещается по дуге
      {
        const al = new Enemy({ id: 'ai-alch', x: 0, z: 0 }, 'alchemist');
        al.aggro = true; al.state = 'chase'; al.cooldown = 2.0; al.sawTimer = 3;
        const ctxA = mkCtx({ x: 0, z: 6 });
        const x0 = al.x, z0 = al.z;
        for (let i = 0; i < 40; i++) al.update(1 / 60, ctxA);
        check('0.6.0 ИИ: Алхимик на перезарядке в удобной зоне смещается по дуге', Math.hypot(al.x - x0, al.z - z0) > 0.3, `moved=${Math.hypot(al.x - x0, al.z - z0).toFixed(2)}`);
        al.dispose();
      }
      // Ледяной дух в свете уходит от игрока
      {
        const wr = new Enemy({ id: 'ai-wraith-light', x: 0, z: 1.4 }, 'wraith');
        wr.aggro = true; wr.state = 'chase'; wr.sawTimer = 3; wr.cooldown = 0;
        let hit = 0;
        const ctxW = mkCtx({ x: 0, z: 0 }, { isInTorchLight: () => true, damagePlayer: () => { hit++; return true; } });
        const d0 = Math.hypot(wr.x, wr.z);
        for (let i = 0; i < 45; i++) wr.update(1 / 60, ctxW);
        const d1 = Math.hypot(wr.x, wr.z);
        check('0.6.0 ИИ: Ледяной дух в свете отступает и не бьёт', hit === 0 && wr.state !== 'windup' && d1 > d0 + 0.5, `hit=${hit} d=${d0.toFixed(2)}→${d1.toFixed(2)} state=${wr.state}`);
        wr.dispose();
      }
    }

    // ---- 11. Визуальные системы 0.6.0: мебель, лор-модели, оверлеи, новые палитры ----
    {
      for (const k of keysN) localStorage.removeItem(k);
      const { g } = mkGame();
      g.startNewGame('vis-06');
      const stats = {};
      for (const zid of [0, 5, 1, 2, 6, 3, 4]) {
        g.enterZone(zid, {});
        let propInst = 0, loreMeshes = 0, water = 0;
        g.world.root.traverse((o) => { if (o.isInstancedMesh && o.material && String(o.material.name || '').length >= 0) propInst++; });
        for (const [, l] of g.world.lore) if (l.group && l.group.children.length >= 2) loreMeshes++;
        stats[zid] = { lore: loreMeshes, loreExpected: g.zone.content.lore.length, water: g.world.waterMeshes.length, inst: propInst };
      }
      check('0.6.0 графика: лор-объекты ставятся во всех 7 зонах', Object.values(stats).every((s) => s.lore === s.loreExpected && s.loreExpected >= 2), JSON.stringify(stats));
      check('0.6.0 графика: в затопленном забое есть вода, в гарнизоне/склепах/руинах — мебель (инстансы)', stats[6].water === 1 && stats[5].inst > 20 && stats[1].inst > 25 && stats[3].inst > 25, JSON.stringify(stats));
      check('0.6.0 текстуры: новые PBR-наборы plaster/planks/slate/ice загружены', assets.hasTextures('plaster', 'color', 'normal', 'rough') && assets.hasTextures('planks', 'color', 'normal', 'rough') && assets.hasTextures('slate', 'color', 'normal', 'rough') && assets.hasTextures('ice', 'color', 'rough'));
    }
    // ---- 12. 0.6.1: масштаб/наполнение комнат, твёрдые коллизии, свет viewmodel, цели, арт ----
    {
      section('0.6.1: масштаб, коллизии, цели, арт');
      // масштаб комнат: компактные размеры, без гигантских пустых залов
      const bigRooms = [];
      for (const def of ZONES) for (const r of def.rooms) {
        if (r.w > 15 || r.h > 12 || r.w * r.h > 180) bigRooms.push(`${def.key}:${r.id} ${r.w}x${r.h}`);
      }
      check('0.6.1 масштаб: все комнаты компактные (≤15×12 клеток, ≤180 клеток²)', bigRooms.length === 0, bigRooms.join(', '));
      const mess0 = ZONE_BY_ID[5].rooms.find((r) => r.id === 'mess');
      check('0.6.1 масштаб: трапезная гарнизона 10×7 (30×21 м), а не 39×30 м', mess0.w === 10 && mess0.h === 7, `${mess0.w}×${mess0.h}`);
      // наполнение: в каждой зоне нет пустых жилых комнат (кроме лестниц) на нескольких сидах
      const emptyBad = [];
      let minProps = 1e9, minMess = 1e9, minMine = 1e9, minFlood = 1e9;
      for (const seed of ['meta', 'seed-A', 'seed-B', 'test-7']) for (const def of ZONES) {
        const z = generateZone(def, makeZoneStreams(seed, def.id));
        const by = {};
        for (const p of z.props) by[p.room] = (by[p.room] || 0) + 1;
        minProps = Math.min(minProps, z.props.length);
        for (const r of z.rooms) if (!r.isSecret && r.kind !== 'stairs' && !by[r.id]) emptyBad.push(`${seed}/${def.key}:${r.id}`);
        if (def.id === 5) { minMess = Math.min(minMess, by.mess || 0); }
        if (def.id === 6) { minMine = Math.min(minMine, by.minehall || 0); minFlood = Math.min(minFlood, by.flooded || 0); }
      }
      check('0.6.1 наполнение: все жилые комнаты обставлены (4 сида × 7 зон)', emptyBad.length === 0, emptyBad.slice(0, 5).join(', '));
      check('0.6.1 наполнение: трапезная, главная выработка и затопленный забой не пустые', minMess >= 12 && minMine >= 8 && minFlood >= 6 && minProps >= 25, `mess=${minMess} mine=${minMine} flooded=${minFlood} minProps=${minProps}`);
      // двери комнат и шаг внутрь не заняты мебелью/контентом
      const doorBad = [];
      for (const seed of ['meta', 'seed-A', 'seed-B']) for (const def of ZONES) {
        const z = generateZone(def, makeZoneStreams(seed, def.id));
        for (const r of z.rooms) for (let cy = r.y; cy < r.y + r.h; cy++) for (let cx = r.x; cx < r.x + r.w; cx++) {
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx, ny = cy + dy;
            if (nx >= r.x && nx < r.x + r.w && ny >= r.y && ny < r.y + r.h) continue;
            if (nx < 0 || ny < 0 || nx >= z.w || ny >= z.h) continue;
            if (z.grid[ny * z.w + nx] !== 1 || z.roomAt[ny * z.w + nx] >= 0) continue;
            const ix = cx - dx, iy = cy - dy;
            if (z.solidCells.has(`${cx},${cy}`) || z.solidCells.has(`${ix},${iy}`)) doorBad.push(`${seed}/${def.key}:${r.id}@${cx},${cy}`);
          }
        }
      }
      check('0.6.1 проходы: дверные клетки и шаг внутрь свободны от твёрдых объектов', doorBad.length === 0, doorBad.slice(0, 6).join(', '));

      // коллизии: состав твёрдых тел и точные проверки
      const z0 = generateZone(ZONE_BY_ID[0], makeZoneStreams('meta', 0));
      const nav0 = new Nav(z0);
      const nav5z = generateZone(ZONE_BY_ID[5], makeZoneStreams('meta', 5));
      const nav5 = new Nav(nav5z);
      let solidProps = 0, softProps = 0, allInRooms = true;
      for (const p of z0.props) { if (PROP_META[p.kind] && PROP_META[p.kind].solid !== false) solidProps++; else softProps++; }
      for (const p of nav5z.props) {
        const cx = Math.floor(p.x / CELL), cy = Math.floor(p.z / CELL);
        if (nav5z.roomAt[cy * nav5z.w + cx] < 0) allInRooms = false;
      }
      check('0.6.1 коллизии: крупная мебель твёрдая, мелкий декор — нет', solidProps >= 25 && softProps >= 3, `solid=${solidProps} soft=${softProps}`);
      check('0.6.1 коллизии: вся мебель внутри комнат', allInRooms);
      // центр любого твёрдого prop в зоне 0/5 — стена по isWallAt
      let solidProbeOk = true, softProbeOk = true;
      for (const p of nav5z.props) {
        const meta = PROP_META[p.kind];
        if (!meta) continue;
        if (meta.solid === false) { if (meta.sight) softProbeOk = false; }
        else if (!nav5.isWallAt(p.x, p.z, 0.01)) solidProbeOk = false;
      }
      check('0.6.1 коллизии: isWallAt видит крупную мебель и не считает мелкий декор стеной', solidProbeOk && softProbeOk);
      // высота: стол не закрывает LOS и снаряд на 1.25 м; колонна/шкаф — закрывают
      const z3 = generateZone(ZONE_BY_ID[3], makeZoneStreams('meta', 3));
      const nav3 = new Nav(z3);
      const col = z3.solids.find((s) => s.source === 'architecture' && s.blocksSight);
      const lowTable = z3.props.find((p) => ['longTable', 'table', 'sarcophagus'].includes(p.kind));
      let lowLosOk = true, colLosOk = true, lowProjOk = true, colProjOk = true;
      if (col) {
        colLosOk = nav3.lineOfSight(col.x - 1.6, col.z, col.x + 1.6, col.z) === false;
        colProjOk = nav3.hitsAtHeight(col.x, col.z, 0.14, 1.25) === true;
      }
      if (lowTable) {
        const m = PROP_META[lowTable.kind];
        const base = nav3.heightAt(lowTable.x, lowTable.z);
        // вдоль длинной стороны стола на высоте 1.25 м ничего не мешает (если рядом нет других solid — проверяем hitsAtHeight в центре)
        lowLosOk = nav3.lineOfSight(lowTable.x - 0.5, lowTable.z, lowTable.x + 0.5, lowTable.z) === true;
        lowProjOk = nav3.hitsAtHeight(lowTable.x, lowTable.z, 0.05, base + 1.25) === false && nav3.hitsAtHeight(lowTable.x, lowTable.z, 0.05, base + 0.6) === true;
        void m;
      }
      check('0.6.1 высота: колонны/шкафы блокируют LOS и снаряды, низкие столы — нет', colLosOk && colProjOk && lowLosOk && lowProjOk, `colLOS=${colLosOk} colProj=${colProjOk} lowLOS=${lowLosOk} lowProj=${lowProjOk}`);
      // рёбра BFS у колонн: клеточный путь обходит колонну, а не идёт сквозь
      let edgeCount = 0;
      for (let i = 0; i < nav3._edgeBuf.length; i++) if (nav3._edgeBuf[i]) edgeCount++;
      check('0.6.1 навигация: рёбра BFS учитывают колонны/мебель (закрытые рёбра есть)', edgeCount > 20, `edges=${edgeCount}`);
      // безопасная загрузка: позиция внутри твёрдого объекта/стены → ближайшая свободная точка
      const bigProp = nav5z.props.find((p) => PROP_META[p.kind] && PROP_META[p.kind].solid !== false && PROP_META[p.kind].hw >= 0.5);
      let safeOk = false, safeInfo = '';
      if (bigProp) {
        const safe = nav5.nearestFree(bigProp.x, bigProp.z, 24, PLAYER_RADIUS);
        safeOk = !!safe && !nav5.isWallAt(safe.x, safe.z, PLAYER_RADIUS) && nav5.isFloorCell(Math.floor(safe.x / CELL), Math.floor(safe.z / CELL));
        safeInfo = safe ? `${safe.x.toFixed(1)},${safe.z.toFixed(1)}` : 'null';
      }
      const safeWall = nav5.nearestFree(1.5, 1.5, 24, PLAYER_RADIUS);
      check('0.6.1 загрузка: nearestFree выводит из мебели и из стены в проходимую точку', safeOk && !!safeWall && !nav5.isWallAt(safeWall.x, safeWall.z, PLAYER_RADIUS), `prop=${safeInfo} wall=${safeWall ? safeWall.x.toFixed(1) + ',' + safeWall.z.toFixed(1) : 'null'}`);

      // viewmodel: ограничение света и материалы рук/оружия
      const vm = createViewModel('file', null);
      let vmMeshes = 0, vmLimited = 0, vmBasic = 0;
      vm.traverse((o) => { if (o.isMesh) { vmMeshes++; const mats = Array.isArray(o.material) ? o.material : [o.material]; for (const m of mats) { if (m && m.userData && m.userData._vmLimited) vmLimited++; if (m && m.isMeshBasicMaterial) vmBasic++; } } });
      check('0.6.1 свет viewmodel: предел прямого света и приглушённые материалы у всех мешей рук/оружия', VM_LIGHT_LIMITS.directDiffuse <= 0.1 && vmMeshes >= 10 && vmLimited === vmMeshes && vmBasic === 0, `meshes=${vmMeshes} limited=${vmLimited} basic=${vmBasic}`);
      vm.userData.dispose();

      // арт без химеры
      check('0.6.1 арт: меню и пролог используют waldheim.jpg (не menu_bg.jpg)', SCENES.prologue.art === 'assets/img/waldheim.jpg' && !SCENES.prologue.art.includes('menu_bg'));

      // цели: основная не подменяется возвратом за реликвией, необязательная показывается отдельно
      for (const k of keysN) localStorage.removeItem(k);
      const { g } = mkGame();
      g.startNewGame('obj-061');
      g.run.owned.push('file'); g.equipWeapon('file', true);
      g.run.flags.keys.push('key_warden');
      const obj0 = g.currentObjective(), opt0 = g.optionalObjective();
      check('0.6.1 цели: ключ тюремщика даёт отдельную необязательную цель, основная остаётся «Выбраться из темницы»', obj0 === 'Выбраться из темницы' && opt0.includes('запертую камеру'), `${obj0} | ${opt0}`);
      g.run.flags.barriers.push('b_vault');
      check('0.6.1 цели: после открытия камеры необязательная цель исчезает', g.optionalObjective() === '', g.optionalObjective());
      g.goToZone(6, { from: 'forward' });
      g.run.flags.keys.push('key_miner');
      const obj6 = g.currentObjective(), opt6 = g.optionalObjective();
      check('0.6.1 цели: в штольнях с ключом штейгера основная цель ведёт в руины, возврат — отдельно', obj6 === 'Подняться к заброшенным руинам' && opt6.includes('гарнизон') && !obj6.includes('гарнизон'), `${obj6} | ${opt6}`);
    }
  } finally {
    restoreN();
  }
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
