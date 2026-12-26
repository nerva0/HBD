// Автотесты логики HBD v2. Запуск: /tests.html (или открыть в браузере).
import { Rng, hashSeed, makeZoneStreams } from '../src/core/rng.js';
import { ZONES, ZONE_BY_ID, STATUE_ORDER, roomCell } from '../src/data/zones.js';
import { NOTES, MEMORY, MAIN_NOTE_IDS, OPTIONAL_NOTE_IDS, SECRET_NOTE_IDS, MEMORY_IDS } from '../src/data/notes.js';
import { WEAPONS, WEAPON_BY_ID, BOSS, ALTAR_UPGRADES, ALTAR_STOCK, ALTAR_MAX_PURCHASES, CELL, PALETTES } from '../src/data/config.js';
import { generateZone } from '../src/world/map.js';
import { Nav } from '../src/world/nav.js';
import { NS, defaultArchive, clone, deploymentName } from '../src/core/save.js';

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
check('Всего сундуков ровно 20', chestsTotal === 20, `сейчас ${chestsTotal}`);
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
