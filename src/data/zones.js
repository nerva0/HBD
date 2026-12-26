// Зоны 0.5.0: ручные комнаты с высотами/сводами, процедурные коридоры-рампы, обходы и секреты по сиду.
// Координаты комнат — в клетках (CELL = 3 м). Комнаты без fixed могут сдвигаться на ±1 клетку по сиду.

import { BELL_ZONES } from './bells.js?v=062';
export const ZONES = [
  // ===================== 0. ТЕМНИЦА =====================
  {
    id: 0, key: 'dungeon', name: 'ТЕМНИЦА', palette: 'dungeon', zoneTitle: 'ТЕМНИЦА',
    w: 32, h: 24, bossStage: 0,
    spawn: { room: 'cell', fx: 0.5, fy: 0.5 },
    rooms: [
      { id: 'cell', name: 'Камера', x: 2, y: 9, w: 4, h: 4, elev: -0.35, ceil: 3.0, fixed: true, kind: 'cell' },
      { id: 'guard', name: 'Караульня', x: 10, y: 7, w: 11, h: 8, elev: 0, ceil: 4.4, vault: 0.9, fixed: true, kind: 'guard' },
      { id: 'lockup', name: 'Карцер', x: 11, y: 17, w: 7, h: 4, elev: -0.9, ceil: 3.0, fixed: true, kind: 'cells' },
      { id: 'cells', name: 'Дальние камеры', x: 3, y: 16, w: 6, h: 4, elev: -0.35, ceil: 2.9, kind: 'cells' },
      { id: 'exit', name: 'Лестница', x: 25, y: 9, w: 5, h: 6, elev: 0.55, ceil: 5.0, fixed: true, kind: 'stairs' },
    ],
    links: [['cell', 'guard', 'h'], ['guard', 'lockup'], ['guard', 'exit'], ['guard', 'cells', 'v'], ['cells', 'lockup', 'h', 0.55]],
    pickups: [
      { id: 'p_file', kind: 'weapon', ref: 'file', room: 'cell', fx: 0.75, fy: 0.5 },
      { id: 'p_o1', kind: 'note', ref: 'o1', room: 'lockup', fx: 0.5, fy: 0.75 },
      { id: 'p_mem_ring', kind: 'memory', ref: 'mem_ring', room: 'guard', fx: 0.85, fy: 0.85 },
    ],
    chests: [
      { id: 'c_dun_1', room: 'guard', fx: 0.2, fy: 0.75 },
      { id: 'c_dun_2', room: 'lockup', fx: 0.8, fy: 0.5 },
    ],
    enemies: [
      { id: 'e_dun_1', type: 'shadow', room: 'guard', fx: 0.8, fy: 0.5 },
    ],
    altars: [], statues: [], cache: null, props: [],
    barriers: [{ id: 'b_cell', type: 'chain', cell: [6, 11] }],
    exit: { room: 'exit', fx: 0.5, fy: 0.5, toZone: 5, label: 'Спуститься в звонницу' },
    secretRooms: [
      { id: 'dungeon_cache', name: 'Забытая камера', x: 24, y: 2, w: 5, h: 4, parent: 'exit', elev: 0.2, ceil: 2.8 },
      { id: 'dungeon_well', name: 'Старый колодец', x: 2, y: 2, w: 5, h: 4, parent: 'guard', elev: -0.5, ceil: 3.4 },
    ],
    secretLoot: { kind: 'souls', amount: 30 },
  },

  // ===================== 1. СТАРЫЕ СКЛЕПЫ =====================
  {
    id: 1, key: 'crypts', name: 'СТАРЫЕ СКЛЕПЫ', palette: 'crypts', zoneTitle: 'СТАРЫЕ СКЛЕПЫ',
    w: 52, h: 40, bossStage: 1,
    spawn: { room: 'entry', fx: 0.5, fy: 0.75 },
    rooms: [
      { id: 'entry', name: 'Вход', x: 2, y: 17, w: 5, h: 6, elev: -0.55, ceil: 3.6, fixed: true },
      { id: 'hall', name: 'Зал саркофагов', x: 11, y: 12, w: 15, h: 14, elev: 0, ceil: 6.2, vault: 1.8, fixed: true, kind: 'hall' },
      { id: 'storage', name: 'Хранилище', x: 35, y: 6, w: 10, h: 9, elev: 0.6, ceil: 4.2, fixed: true },
      { id: 'tomb', name: 'Усыпальница', x: 35, y: 23, w: 11, h: 9, elev: -0.85, ceil: 4.0, fixed: true },
      { id: 'niches', name: 'Погребальные ниши', x: 2, y: 29, w: 7, h: 6, elev: -0.5, ceil: 3.0, kind: 'niches' },
      { id: 'ossuary', name: 'Костница', x: 35, y: 16, w: 8, h: 5, elev: 0.3, ceil: 3.2, kind: 'niches' },
      { id: 'exit', name: 'Спуск', x: 17, y: 32, w: 9, h: 5, elev: -1.25, ceil: 3.4, fixed: true, kind: 'stairs' },
    ],
    links: [
      ['entry', 'hall'], ['hall', 'storage', 'v'], ['hall', 'tomb'], ['hall', 'exit'],
      ['hall', 'niches', 'v'], ['niches', 'exit', 'h', 0.55], ['storage', 'ossuary', 'v'], ['tomb', 'ossuary', 'v', 0.5],
    ],
    pickups: [
      { id: 'p_m1', kind: 'note', ref: 'm1', room: 'hall', fx: 0.2, fy: 0.2 },
      { id: 'p_m2', kind: 'note', ref: 'm2', room: 'tomb', fx: 0.2, fy: 0.2 },
      { id: 'p_m3', kind: 'note', ref: 'm3', room: 'exit', fx: 0.25, fy: 0.5 },
      { id: 'p_o2', kind: 'note', ref: 'o2', room: 'hall', fx: 0.8, fy: 0.2 },
      { id: 'p_o3', kind: 'note', ref: 'o3', room: 'tomb', fx: 0.8, fy: 0.8 },
      { id: 'p_o4', kind: 'note', ref: 'o4', room: 'storage', fx: 0.8, fy: 0.8 },
      { id: 'p_hammer', kind: 'weapon', ref: 'hammer', room: 'storage', fx: 0.5, fy: 0.35 },
    ],
    chests: [
      { id: 'c_cr_1', room: 'hall', fx: 0.15, fy: 0.85 },
      { id: 'c_cr_2', room: 'hall', fx: 0.85, fy: 0.88 },
      { id: 'c_cr_3', room: 'storage', fx: 0.15, fy: 0.2 },
      { id: 'c_cr_4', room: 'tomb', fx: 0.15, fy: 0.5 },
      { id: 'c_cr_5', room: 'tomb', fx: 0.85, fy: 0.5 },
      { id: 'c_cr_6', room: 'exit', fx: 0.8, fy: 0.3 },
    ],
    enemies: [
      { id: 'e_cr_1', type: 'shadow', room: 'hall', fx: 0.35, fy: 0.6 },
      { id: 'e_cr_2', type: 'shadow', room: 'hall', fx: 0.65, fy: 0.45 },
      { id: 'e_cr_3', type: 'shadow', room: 'tomb', fx: 0.5, fy: 0.5 },
      { id: 'e_cr_4', type: 'shadow', room: 'tomb', fx: 0.3, fy: 0.3 },
      { id: 'e_cr_5', type: 'guard', room: 'storage', fx: 0.7, fy: 0.4 },
      { id: 'e_cr_6', type: 'shadow', room: 'niches', fx: 0.5, fy: 0.5 },
      { id: 'e_cr_7', type: 'wraith', room: 'ossuary', fx: 0.5, fy: 0.5 },
    ],
    altars: [{ id: 'altar_crypts', name: 'Алтарь склепов', room: 'hall', fx: 0.88, fy: 0.7 }],
    statues: [], cache: null, props: [],
    barriers: [],
    exit: { room: 'exit', fx: 0.5, fy: 0.6, toZone: 6, label: 'Войти в литейный двор' },
    backExit: { room: 'entry', fx: 0.5, fy: 0.15, toZone: 5, label: 'Вернуться в звонницу' },
    secretRooms: [
      { id: 'crypts_hidden', name: 'Забытая усыпальница', x: 45, y: 34, w: 5, h: 4, parent: 'tomb', elev: -1.2, ceil: 3.0 },
      { id: 'crypts_alcove', name: 'Тайная ниша', x: 2, y: 4, w: 5, h: 4, parent: 'entry', elev: -0.4, ceil: 2.9 },
    ],
    secretLoot: { kind: 'souls', amount: 35 },
  },

  // ===================== 2. ЛЕДЯНЫЕ КАТАКОМБЫ =====================
  {
    id: 2, key: 'catacombs', name: 'ЛЕДЯНЫЕ КАТАКОМБЫ', palette: 'catacombs', zoneTitle: 'ЛЕДЯНЫЕ КАТАКОМБЫ',
    w: 58, h: 44, bossStage: 2,
    spawn: { room: 'entry', fx: 0.5, fy: 0.8 },
    rooms: [
      { id: 'entry', name: 'Спуск', x: 2, y: 19, w: 5, h: 6, elev: -0.7, ceil: 3.5, fixed: true },
      { id: 'lab', name: 'Лаборатория', x: 10, y: 8, w: 14, h: 11, elev: 0.25, ceil: 5.4, vault: 0.8, fixed: true, kind: 'lab' },
      { id: 'armory', name: 'Оружейная', x: 32, y: 5, w: 11, h: 9, elev: 0.95, ceil: 4.2 },
      { id: 'icehall', name: 'Мёрзлый зал', x: 12, y: 25, w: 16, h: 11, elev: -0.35, ceil: 6.0, vault: 1.6, fixed: true, kind: 'hall' },
      { id: 'tomb2', name: 'Крипта алхимика', x: 36, y: 21, w: 13, h: 10, elev: -1.05, ceil: 4.2 },
      { id: 'exit', name: 'Подъём', x: 24, y: 37, w: 9, h: 5, elev: 0.45, ceil: 3.6, fixed: true, kind: 'stairs' },
      { id: 'alcove', name: 'Тайник у лестницы', x: 42, y: 36, w: 7, h: 4, elev: -0.9, ceil: 3.0, fixed: true },
    ],
    links: [
      ['entry', 'lab'], ['lab', 'armory'], ['lab', 'icehall'], ['icehall', 'tomb2'], ['icehall', 'exit'],
      ['exit', 'alcove', 'h'], ['lab', 'tomb2', undefined, 0.45], ['armory', 'tomb2', undefined, 0.3],
    ],
    pickups: [
      { id: 'p_sword', kind: 'weapon', ref: 'sword', room: 'lab', fx: 0.15, fy: 0.8 },
      { id: 'p_gun', kind: 'weapon', ref: 'gun', room: 'armory', fx: 0.5, fy: 0.25 },
      { id: 'p_m4', kind: 'note', ref: 'm4', room: 'lab', fx: 0.85, fy: 0.2 },
      { id: 'p_m5', kind: 'note', ref: 'm5', room: 'icehall', fx: 0.3, fy: 0.3 },
      { id: 'p_m6', kind: 'note', ref: 'm6', room: 'tomb2', fx: 0.5, fy: 0.75 },
      { id: 'p_o5', kind: 'note', ref: 'o5', room: 'lab', fx: 0.4, fy: 0.2 },
      { id: 'p_o6', kind: 'note', ref: 'o6', room: 'armory', fx: 0.8, fy: 0.8 },
      { id: 'p_o7', kind: 'note', ref: 'o7', room: 'icehall', fx: 0.8, fy: 0.7 },
      { id: 'p_o8', kind: 'note', ref: 'o8', room: 'tomb2', fx: 0.15, fy: 0.8 },
      { id: 'p_s1', kind: 'secret', ref: 's1', room: 'lab', fx: 0.87, fy: 0.88 },
      { id: 'p_mem_decree', kind: 'memory', ref: 'mem_decree', room: 'lab', fx: 0.6, fy: 0.85 },
    ],
    chests: [
      { id: 'c_ca_1', room: 'lab', fx: 0.15, fy: 0.25 },
      { id: 'c_ca_2', room: 'lab', fx: 0.9, fy: 0.5 },
      { id: 'c_ca_3', room: 'armory', fx: 0.15, fy: 0.5 },
      { id: 'c_ca_4', room: 'icehall', fx: 0.8, fy: 0.2 },
      { id: 'c_ca_5', room: 'icehall', fx: 0.2, fy: 0.8 },
      { id: 'c_ca_6', room: 'alcove', fx: 0.5, fy: 0.5 },
    ],
    enemies: [
      { id: 'e_ca_1', type: 'guard', room: 'lab', fx: 0.55, fy: 0.35 },
      { id: 'e_ca_2', type: 'hound', room: 'lab', fx: 0.8, fy: 0.6 },
      { id: 'e_ca_3', type: 'guard', room: 'armory', fx: 0.25, fy: 0.7 },
      { id: 'e_ca_4', type: 'hound', room: 'icehall', fx: 0.25, fy: 0.4 },
      { id: 'e_ca_5', type: 'hound', room: 'icehall', fx: 0.75, fy: 0.6 },
      { id: 'e_ca_6', type: 'shadow', room: 'icehall', fx: 0.6, fy: 0.25 },
      { id: 'e_ca_7', type: 'shadow', room: 'tomb2', fx: 0.7, fy: 0.7 },
      { id: 'e_ca_8', type: 'hound', room: 'tomb2', fx: 0.3, fy: 0.4 },
      { id: 'e_ca_9', type: 'alchemist', room: 'lab', fx: 0.3, fy: 0.55 },
      { id: 'e_ca_10', type: 'wraith', room: 'icehall', fx: 0.42, fy: 0.52 },
      { id: 'e_ca_11', type: 'alchemist', room: 'armory', fx: 0.65, fy: 0.55 },
      { id: 'e_ca_12', type: 'wraith', room: 'tomb2', fx: 0.55, fy: 0.3 },
    ],
    altars: [{ id: 'altar_catacombs', name: 'Алтарь катакомб', room: 'icehall', fx: 0.5, fy: 0.85 }],
    statues: [], cache: null, props: [],
    barriers: [{ id: 'b_cracked', type: 'cracked', link: ['exit', 'alcove'] }],
    exit: { room: 'exit', fx: 0.7, fy: 0.3, toZone: 7, label: 'Подняться в обсерваторию' },
    backExit: { room: 'entry', fx: 0.5, fy: 0.15, toZone: 6, label: 'Вернуться в литейный двор' },
    secretRooms: [
      { id: 'ice_vault', name: 'Мёрзлый архив', x: 45, y: 9, w: 6, h: 5, parent: 'armory', elev: 0.5, ceil: 3.4 },
      { id: 'frozen_cell', name: 'Вымерзшая келья', x: 2, y: 34, w: 5, h: 4, parent: 'entry', elev: -0.8, ceil: 3.0 },
    ],
    secretLoot: { kind: 'souls', amount: 40 },
  },

  // ===================== 3. ЗАБРОШЕННЫЕ РУИНЫ =====================
  {
    id: 3, key: 'ruins', name: 'ЗАБРОШЕННЫЕ РУИНЫ', palette: 'ruins', zoneTitle: 'ЗАБРОШЕННЫЕ РУИНЫ',
    w: 58, h: 42, bossStage: 3,
    spawn: { room: 'entry', fx: 0.5, fy: 0.75 },
    rooms: [
      { id: 'entry', name: 'Провал', x: 2, y: 18, w: 5, h: 6, elev: -0.6, ceil: 3.7, fixed: true },
      { id: 'spirits', name: 'Зал духов', x: 10, y: 10, w: 18, h: 16, elev: 0.25, ceil: 7.4, vault: 2.2, fixed: true, kind: 'spirits' },
      { id: 'chambers', name: 'Разрушенные покои', x: 36, y: 7, w: 12, h: 10, elev: 0.85, ceil: 4.6, fixed: true, kind: 'ruined' },
      { id: 'preddverie', name: 'Преддверие', x: 14, y: 30, w: 12, h: 7, elev: -0.15, ceil: 4.0, fixed: true },
      { id: 'barracks', name: 'Казармы', x: 36, y: 24, w: 12, h: 10, elev: -0.45, ceil: 3.8, kind: 'ruined' },
      { id: 'stairs', name: 'Лестница к тронному залу', x: 49, y: 7, w: 6, h: 9, elev: 1.35, ceil: 5.2, fixed: true, kind: 'stairs' },
    ],
    links: [
      ['entry', 'spirits'], ['spirits', 'chambers'], ['spirits', 'preddverie'], ['chambers', 'barracks'],
      ['chambers', 'stairs', 'h'], ['preddverie', 'barracks', undefined, 0.5], ['spirits', 'barracks', undefined, 0.25],
    ],
    pickups: [
      { id: 'p_m7', kind: 'note', ref: 'm7', room: 'spirits', fx: 0.15, fy: 0.2 },
      { id: 'p_m8', kind: 'note', ref: 'm8', room: 'chambers', fx: 0.8, fy: 0.25 },
      { id: 'p_o9', kind: 'note', ref: 'o9', room: 'spirits', fx: 0.85, fy: 0.15 },
      { id: 'p_o10', kind: 'note', ref: 'o10', room: 'chambers', fx: 0.2, fy: 0.75 },
      { id: 'p_o11', kind: 'note', ref: 'o11', room: 'barracks', fx: 0.15, fy: 0.7 },
      { id: 'p_o12', kind: 'note', ref: 'o12', room: 'preddverie', fx: 0.8, fy: 0.75 },
      { id: 'p_katana', kind: 'weapon', ref: 'katana', room: 'barracks', fx: 0.5, fy: 0.2 },
    ],
    chests: [
      { id: 'c_ru_1', room: 'spirits', fx: 0.15, fy: 0.8 },
      { id: 'c_ru_2', room: 'spirits', fx: 0.85, fy: 0.5 },
      { id: 'c_ru_3', room: 'chambers', fx: 0.2, fy: 0.2 },
      { id: 'c_ru_4', room: 'barracks', fx: 0.8, fy: 0.8 },
      { id: 'c_ru_5', room: 'barracks', fx: 0.85, fy: 0.2 },
      { id: 'c_ru_6', room: 'preddverie', fx: 0.2, fy: 0.25 },
    ],
    enemies: [
      { id: 'e_ru_1', type: 'shadow', room: 'spirits', fx: 0.45, fy: 0.7 },
      { id: 'e_ru_2', type: 'shadow', room: 'spirits', fx: 0.75, fy: 0.35 },
      { id: 'e_ru_3', type: 'guard', room: 'chambers', fx: 0.6, fy: 0.7 },
      { id: 'e_ru_4', type: 'shadow', room: 'chambers', fx: 0.25, fy: 0.4 },
      { id: 'e_ru_5', type: 'guard', room: 'barracks', fx: 0.5, fy: 0.5 },
      { id: 'e_ru_6', type: 'hound', room: 'barracks', fx: 0.8, fy: 0.35 },
      { id: 'e_ru_7', type: 'guard', room: 'preddverie', fx: 0.5, fy: 0.6 },
      { id: 'e_ru_8', type: 'shadow', room: 'preddverie', fx: 0.7, fy: 0.7 },
      { id: 'e_ru_9', type: 'wraith', room: 'spirits', fx: 0.3, fy: 0.55 },
      { id: 'e_ru_10', type: 'alchemist', room: 'chambers', fx: 0.35, fy: 0.55 },
      { id: 'e_ru_11', type: 'wraith', room: 'preddverie', fx: 0.4, fy: 0.4 },
    ],
    altars: [{ id: 'altar_ruins', name: 'Алтарь руин', room: 'preddverie', fx: 0.7, fy: 0.3 }],
    statues: [
      { id: 'statue_kon', spirit: 'kon', name: 'Конь', attr: 'сила', room: 'spirits', fx: 0.3, fy: 0.25 },
      { id: 'statue_loshad', spirit: 'loshad', name: 'Лошадь', attr: 'жизнь', room: 'spirits', fx: 0.7, fy: 0.25 },
      { id: 'statue_medved', spirit: 'medved', name: 'Медведь', attr: 'ярость', room: 'spirits', fx: 0.3, fy: 0.75 },
      { id: 'statue_sobaka', spirit: 'sobaka', name: 'Собака', attr: 'верность', room: 'spirits', fx: 0.7, fy: 0.75 },
    ],
    cache: { id: 'king_cache', name: 'Тайник короля', room: 'spirits', fx: 0.5, fy: 0.5, memory: 'mem_crown', secret: 's2' },
    props: [],
    barriers: [{ id: 'b_seal', type: 'seal', link: ['chambers', 'stairs'] }],
    exit: { room: 'stairs', fx: 0.5, fy: 0.5, toZone: 4, label: 'Войти в тронный зал' },
    backExit: { room: 'entry', fx: 0.5, fy: 0.15, toZone: 7, label: 'Вернуться в обсерваторию' },
    secretRooms: [
      { id: 'ruins_apse', name: 'Разрушенная апсида', x: 1, y: 4, w: 6, h: 5, parent: 'spirits', elev: 0.1, ceil: 3.4 },
      { id: 'ruins_sacristy', name: 'Ризница', x: 50, y: 28, w: 6, h: 6, parent: 'barracks', elev: -0.5, ceil: 3.0 },
    ],
    secretLoot: { kind: 'souls', amount: 45 },
  },

  // ===================== 4. ТРОННЫЙ ЗАЛ =====================
  {
    id: 4, key: 'throne', name: 'ТРОННЫЙ ЗАЛ', palette: 'throne', zoneTitle: 'ТРОННЫЙ ЗАЛ',
    w: 32, h: 30, bossStage: 4,
    spawn: { room: 'throne', fx: 0.5, fy: 0.88 },
    rooms: [
      { id: 'throne', name: 'Тронный зал', x: 4, y: 2, w: 24, h: 17, elev: 0, ceil: 11.5, vault: 3.2, fixed: true, kind: 'throne' },
    ],
    links: [],
    pickups: [], chests: [], enemies: [],
    altars: [],
    statues: [
      { id: 'throne_st_kon', spirit: 'kon', name: 'Конь', attr: 'сила', room: 'throne', fx: 0.2, fy: 0.2 },
      { id: 'throne_st_loshad', spirit: 'loshad', name: 'Лошадь', attr: 'жизнь', room: 'throne', fx: 0.8, fy: 0.2 },
      { id: 'throne_st_medved', spirit: 'medved', name: 'Медведь', attr: 'ярость', room: 'throne', fx: 0.2, fy: 0.8 },
      { id: 'throne_st_sobaka', spirit: 'sobaka', name: 'Собака', attr: 'верность', room: 'throne', fx: 0.8, fy: 0.8 },
    ],
    cache: null,
    props: [
      { type: 'seal', cell: [16, 11] },
      { type: 'throne', cell: [16, 4] },
    ],
    barriers: [],
    exit: null,
    backExit: { room: 'throne', fx: 0.5, fy: 0.95, toZone: 3, label: 'Выйти в заброшенные руины' },
    bossStart: [16, 8],
    secretRooms: [
      { id: 'royal_reliquary', name: 'Королевская ризница', x: 1, y: 3, w: 2, h: 4, parent: 'throne', elev: 0.1, ceil: 3.2 },
    ],
    secretLoot: { kind: 'souls', amount: 50 },
  },
  ...BELL_ZONES,
];

export const ZONE_BY_ID = Object.fromEntries(ZONES.map((z) => [z.id, z]));

// Превращение дробных координат комнаты в клетку (в пределах комнаты).
export function roomCell(room, fx, fy) {
  const cx = Math.max(room.x, Math.min(room.x + room.w - 1, room.x + Math.floor(room.w * fx)));
  const cy = Math.max(room.y, Math.min(room.y + room.h - 1, room.y + Math.floor(room.h * fy)));
  return [cx, cy];
}

export function cellCenter(cx, cy, cell = 3) {
  return { x: cx * cell + cell * 0.5, z: cy * cell + cell * 0.5 };
}

// Правильный порядок статуй для Тайника короля: сила → жизнь → ярость → верность.
export const STATUE_ORDER = ['kon', 'loshad', 'medved', 'sobaka'];
