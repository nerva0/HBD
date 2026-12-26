// Зоны 0.6.1: 7 локаций в человеческом масштабе (компактные комнаты, обжитые/рабочие пространства).
// Координаты комнат — в клетках (CELL = 3 м). Часть комнат сдвигается на ±1 клетку по сиду.
// Порядок прохождения — ZONE_CHAIN; id зон сохранены для совместимости сохранений.
// kind комнаты используется планировщиком мебели (layout.js), архитектурой и рендером (build.js).
// barrier type: chain (напильник) | cracked (молот) | seal (сюжетная печать) | lock (ключ key).
// additional optional keys and relics.

export const ZONE_CHAIN = [0, 5, 1, 2, 6, 3, 4];

export const ZONES = [
  // ===================== 0. ТЕМНИЦА (компактная тюрьма: камера, караульня, допросная, кухня, кладовая) =====================
  {
    id: 0, key: 'dungeon', name: 'ТЕМНИЦА', palette: 'dungeon', zoneTitle: 'ТЕМНИЦА',
    w: 34, h: 26, bossStage: 0,
    spawn: { room: 'cell', fx: 0.5, fy: 0.5 },
    rooms: [
      { id: 'cell', name: 'Камера', x: 2, y: 9, w: 3, h: 3, elev: -0.35, ceil: 3.0, fixed: true, kind: 'cell' },
      { id: 'guard', name: 'Караульня', x: 8, y: 7, w: 8, h: 6, elev: 0, ceil: 4.4, fixed: true, kind: 'guard' },
      { id: 'lockup', name: 'Карцер', x: 11, y: 15, w: 5, h: 4, elev: -0.9, ceil: 3.0, fixed: true, kind: 'cells' },
      { id: 'cells', name: 'Дальние камеры', x: 3, y: 15, w: 5, h: 4, elev: -0.35, ceil: 2.9, fixed: true, kind: 'cells' },
      { id: 'interrogation', name: 'Допросная', x: 2, y: 2, w: 5, h: 4, elev: -0.2, ceil: 3.4, fixed: true, kind: 'interrogation' },
      { id: 'vault_cell', name: 'Запертая камера', x: 11, y: 2, w: 5, h: 4, elev: -0.4, ceil: 3.0, fixed: true, kind: 'vault' },
      { id: 'storage', name: 'Кладовая', x: 18, y: 2, w: 5, h: 4, elev: 0.15, ceil: 3.2, fixed: true, kind: 'storage' },
      { id: 'kitchen', name: 'Кухня стражи', x: 19, y: 16, w: 6, h: 4, elev: -0.15, ceil: 3.2, fixed: true, kind: 'kitchen' },
      { id: 'exit', name: 'Лестница', x: 19, y: 8, w: 5, h: 5, elev: 0.55, ceil: 5.0, fixed: true, kind: 'stairs' },
    ],
    links: [
      ['cell', 'guard', 'h'], ['guard', 'lockup', 'v'], ['cells', 'lockup', 'h'], ['interrogation', 'cell', 'v'],
      ['guard', 'vault_cell', 'v'], ['guard', 'exit', 'h'], ['exit', 'kitchen', 'v'], ['exit', 'storage', 'v'],
      ['lockup', 'kitchen', 'h', 0.5], ['guard', 'cells', 'v', 0.45],
    ],
    pickups: [
      { id: 'p_file', kind: 'weapon', ref: 'file', room: 'cell', fx: 0.5, fy: 0.2 },
      { id: 'p_o1', kind: 'note', ref: 'o1', room: 'lockup', fx: 0.5, fy: 0.75 },
      { id: 'p_mem_ring', kind: 'memory', ref: 'mem_ring', room: 'guard', fx: 0.85, fy: 0.85 },
      { id: 'p_relic_warden', kind: 'relic', ref: 'relic_warden', room: 'vault_cell', fx: 0.5, fy: 0.5 },
    ],
    chests: [
      { id: 'c_dun_1', room: 'guard', fx: 0.2, fy: 0.75 },
      { id: 'c_dun_2', room: 'lockup', fx: 0.8, fy: 0.5 },
      { id: 'c_dun_3', room: 'kitchen', fx: 0.25, fy: 0.3 },
      { id: 'c_dun_4', room: 'storage', fx: 0.7, fy: 0.65 },
    ],
    enemies: [
      { id: 'e_dun_1', type: 'shadow', room: 'guard', fx: 0.8, fy: 0.5 },
      { id: 'e_dun_2', type: 'shadow', room: 'lockup', fx: 0.3, fy: 0.6 },
    ],
    altars: [], statues: [], cache: null, props: [],
    lore: [
      { id: 'lore_dun_scratches', room: 'cell', fx: 0.15, fy: 0.8 },
      { id: 'lore_dun_kitchen', room: 'kitchen', fx: 0.8, fy: 0.7 },
      { id: 'lore_dun_cells', room: 'lockup', fx: 0.15, fy: 0.25 },
    ],
    barriers: [
      { id: 'b_cell', type: 'chain', cell: [6, 10] },
      { id: 'b_vault', type: 'lock', key: 'key_warden', link: ['guard', 'vault_cell'] },
    ],
    exit: { room: 'exit', fx: 0.5, fy: 0.5, toZone: 5, label: 'Подняться в гарнизон' },
    secretRooms: [
      { id: 'dungeon_well', name: 'Старый колодец', x: 2, y: 21, w: 4, h: 3, parent: 'cells', elev: -0.5, ceil: 3.4 },
      { id: 'dungeon_cache', name: 'Забытая камера', x: 26, y: 2, w: 4, h: 4, parent: 'storage', elev: 0.2, ceil: 2.8 },
    ],
    secretLoot: { kind: 'souls', amount: 30 },
  },

  // ===================== 1. СТАРЫЕ СКЛЕПЫ (часовня, зал саркофагов, бальзамировочная, костница, усыпальница) =====================
  {
    id: 1, key: 'crypts', name: 'СТАРЫЕ СКЛЕПЫ', palette: 'crypts', zoneTitle: 'СТАРЫЕ СКЛЕПЫ',
    w: 44, h: 34, bossStage: 1,
    spawn: { room: 'entry', fx: 0.5, fy: 0.75 },
    rooms: [
      { id: 'entry', name: 'Вход', x: 2, y: 13, w: 4, h: 5, elev: -0.55, ceil: 3.6, fixed: true, kind: 'stairs' },
      { id: 'hall', name: 'Зал саркофагов', x: 8, y: 9, w: 12, h: 9, elev: 0, ceil: 6.2, vault: 1.8, fixed: true, kind: 'hall' },
      { id: 'chapel', name: 'Часовня', x: 8, y: 2, w: 9, h: 5, elev: 0.35, ceil: 5.2, fixed: true, kind: 'chapel' },
      { id: 'embalm', name: 'Бальзамировочная', x: 23, y: 10, w: 5, h: 6, elev: 0.15, ceil: 3.6, fixed: true, kind: 'embalm' },
      { id: 'storage', name: 'Хранилище', x: 23, y: 3, w: 6, h: 5, elev: 0.6, ceil: 4.2, fixed: true, kind: 'storage' },
      { id: 'ossuary', name: 'Костница', x: 31, y: 11, w: 6, h: 4, elev: 0.3, ceil: 3.2, fixed: true, kind: 'niches' },
      { id: 'archive_niche', name: 'Архивная ниша', x: 39, y: 11, w: 4, h: 4, elev: -0.3, ceil: 3.0, fixed: true, kind: 'vault' },
      { id: 'tomb', name: 'Усыпальница', x: 31, y: 19, w: 7, h: 6, elev: -0.85, ceil: 4.0, fixed: true, kind: 'tomb' },
      { id: 'niches', name: 'Погребальные ниши', x: 2, y: 23, w: 5, h: 5, elev: -0.5, ceil: 3.0, fixed: false, kind: 'niches' },
      { id: 'exit', name: 'Спуск', x: 10, y: 23, w: 6, h: 4, elev: -1.25, ceil: 3.4, fixed: true, kind: 'stairs' },
    ],
    links: [
      ['entry', 'hall', 'h'], ['hall', 'chapel', 'v'], ['hall', 'embalm', 'h'], ['embalm', 'storage', 'v'],
      ['embalm', 'ossuary', 'h'], ['ossuary', 'archive_niche', 'h'], ['ossuary', 'tomb', 'v'], ['hall', 'exit', 'v'],
      ['exit', 'niches', 'h'], ['chapel', 'storage', undefined, 0.35],
    ],
    pickups: [
      { id: 'p_m1', kind: 'note', ref: 'm1', room: 'hall', fx: 0.2, fy: 0.2 },
      { id: 'p_m2', kind: 'note', ref: 'm2', room: 'tomb', fx: 0.2, fy: 0.2 },
      { id: 'p_m3', kind: 'note', ref: 'm3', room: 'exit', fx: 0.25, fy: 0.5 },
      { id: 'p_o2', kind: 'note', ref: 'o2', room: 'hall', fx: 0.8, fy: 0.2 },
      { id: 'p_o3', kind: 'note', ref: 'o3', room: 'tomb', fx: 0.8, fy: 0.8 },
      { id: 'p_o4', kind: 'note', ref: 'o4', room: 'storage', fx: 0.8, fy: 0.8 },
      { id: 'p_hammer', kind: 'weapon', ref: 'hammer', room: 'storage', fx: 0.5, fy: 0.35 },
      { id: 'p_relic_alchemist', kind: 'relic', ref: 'relic_alchemist', room: 'archive_niche', fx: 0.5, fy: 0.5 },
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
      { id: 'e_cr_8', type: 'hound', room: 'embalm', fx: 0.7, fy: 0.6 },
    ],
    altars: [{ id: 'altar_crypts', name: 'Алтарь склепов', room: 'hall', fx: 0.88, fy: 0.7 }],
    statues: [], cache: null, props: [],
    lore: [
      { id: 'lore_cr_vitrage', room: 'chapel', fx: 0.05, fy: 0.5 },
      { id: 'lore_cr_sarcophagi', room: 'hall', fx: 0.2, fy: 0.25 },
      { id: 'lore_cr_embalm', room: 'embalm', fx: 0.8, fy: 0.7 },
    ],
    barriers: [{ id: 'b_archive', type: 'lock', key: 'key_alchemist', link: ['ossuary', 'archive_niche'] }],
    exit: { room: 'exit', fx: 0.5, fy: 0.6, toZone: 2, label: 'Спуститься в ледяные катакомбы' },
    backExit: { room: 'entry', fx: 0.5, fy: 0.15, toZone: 5, label: 'Подняться в гарнизон' },
    secretRooms: [
      { id: 'crypts_hidden', name: 'Забытая усыпальница', x: 39, y: 19, w: 4, h: 4, parent: 'tomb', elev: -1.2, ceil: 3.0 },
      { id: 'crypts_alcove', name: 'Тайная ниша', x: 2, y: 4, w: 4, h: 4, parent: 'entry', elev: -0.4, ceil: 2.9 },
    ],
    secretLoot: { kind: 'souls', amount: 35 },
  },

  // ===================== 2. ЛЕДЯНЫЕ КАТАКОМБЫ (лаборатория, архив, оружейная, мёрзлый зал, ледник, крипта) =====================
  {
    id: 2, key: 'catacombs', name: 'ЛЕДЯНЫЕ КАТАКОМБЫ', palette: 'catacombs', zoneTitle: 'ЛЕДЯНЫЕ КАТАКОМБЫ',
    w: 52, h: 38, bossStage: 2,
    spawn: { room: 'entry', fx: 0.5, fy: 0.8 },
    rooms: [
      { id: 'entry', name: 'Спуск', x: 2, y: 17, w: 4, h: 5, elev: -0.7, ceil: 3.5, fixed: true, kind: 'stairs' },
      { id: 'lab', name: 'Лаборатория', x: 9, y: 7, w: 10, h: 8, elev: 0.25, ceil: 5.0, fixed: true, kind: 'lab' },
      { id: 'library', name: 'Архив алхимика', x: 22, y: 7, w: 4, h: 6, elev: 0.55, ceil: 3.8, fixed: true, kind: 'library' },
      { id: 'armory', name: 'Оружейная', x: 29, y: 7, w: 7, h: 6, elev: 0.95, ceil: 4.2, fixed: false, kind: 'armory' },
      { id: 'icehall', name: 'Мёрзлый зал', x: 10, y: 22, w: 11, h: 8, elev: -0.35, ceil: 6.0, vault: 1.6, fixed: true, kind: 'hall' },
      { id: 'coldstore', name: 'Ледник', x: 24, y: 22, w: 5, h: 7, elev: -0.6, ceil: 3.4, fixed: true, kind: 'cold' },
      { id: 'tomb2', name: 'Крипта алхимика', x: 32, y: 21, w: 8, h: 7, elev: -1.05, ceil: 4.2, fixed: true, kind: 'tomb' },
      { id: 'exit', name: 'Подъём', x: 18, y: 32, w: 6, h: 4, elev: 0.45, ceil: 3.6, fixed: true, kind: 'stairs' },
      { id: 'alcove', name: 'Тайник у лестницы', x: 32, y: 31, w: 5, h: 4, elev: -0.9, ceil: 3.0, fixed: true, kind: 'vault' },
    ],
    links: [
      ['entry', 'lab', 'h'], ['lab', 'library', 'h'], ['library', 'armory', 'h'], ['lab', 'icehall', 'v'],
      ['icehall', 'coldstore', 'h'], ['coldstore', 'tomb2', 'h'], ['icehall', 'exit', 'v'], ['exit', 'alcove', 'h'],
      ['icehall', 'tomb2', undefined, 0.35], ['entry', 'icehall', undefined, 0.25],
    ],
    pickups: [
      { id: 'p_sword', kind: 'weapon', ref: 'sword', room: 'lab', fx: 0.15, fy: 0.8 },
      { id: 'p_gun', kind: 'weapon', ref: 'gun', room: 'armory', fx: 0.5, fy: 0.25 },
      { id: 'p_m4', kind: 'note', ref: 'm4', room: 'lab', fx: 0.85, fy: 0.2 },
      { id: 'p_m5', kind: 'note', ref: 'm5', room: 'icehall', fx: 0.3, fy: 0.3 },
      { id: 'p_m6', kind: 'note', ref: 'm6', room: 'tomb2', fx: 0.5, fy: 0.75 },
      { id: 'p_o5', kind: 'note', ref: 'o5', room: 'library', fx: 0.5, fy: 0.2 },
      { id: 'p_o6', kind: 'note', ref: 'o6', room: 'armory', fx: 0.8, fy: 0.8 },
      { id: 'p_o7', kind: 'note', ref: 'o7', room: 'icehall', fx: 0.8, fy: 0.7 },
      { id: 'p_o8', kind: 'note', ref: 'o8', room: 'tomb2', fx: 0.15, fy: 0.8 },
      { id: 'p_s1', kind: 'secret', ref: 's1', room: 'lab', fx: 0.87, fy: 0.88 },
      { id: 'p_mem_decree', kind: 'memory', ref: 'mem_decree', room: 'lab', fx: 0.6, fy: 0.85 },
      { id: 'p_key_alchemist', kind: 'key', ref: 'key_alchemist', room: 'tomb2', fx: 0.2, fy: 0.25 },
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
      { id: 'e_ca_13', type: 'wraith', room: 'coldstore', fx: 0.5, fy: 0.6 },
    ],
    altars: [{ id: 'altar_catacombs', name: 'Алтарь катакомб', room: 'icehall', fx: 0.5, fy: 0.85 }],
    statues: [], cache: null, props: [],
    lore: [
      { id: 'lore_ca_lab', room: 'lab', fx: 0.45, fy: 0.2 },
      { id: 'lore_ca_library', room: 'library', fx: 0.5, fy: 0.75 },
      { id: 'lore_ca_cold', room: 'coldstore', fx: 0.5, fy: 0.7 },
    ],
    barriers: [{ id: 'b_cracked', type: 'cracked', link: ['exit', 'alcove'] }],
    exit: { room: 'exit', fx: 0.7, fy: 0.3, toZone: 6, label: 'Спуститься в затопленные штольни' },
    backExit: { room: 'entry', fx: 0.5, fy: 0.15, toZone: 1, label: 'Подняться в старые склепы' },
    secretRooms: [
      { id: 'ice_vault', name: 'Мёрзлый архив', x: 42, y: 7, w: 5, h: 5, parent: 'armory', elev: 0.5, ceil: 3.4 },
      { id: 'frozen_cell', name: 'Вымерзшая келья', x: 2, y: 30, w: 4, h: 4, parent: 'entry', elev: -0.8, ceil: 3.0 },
    ],
    secretLoot: { kind: 'souls', amount: 40 },
  },

  // ===================== 3. ЗАБРОШЕННЫЕ РУИНЫ (королевские покои: зал духов, спальня, кабинет, трапезная, казармы) =====================
  {
    id: 3, key: 'ruins', name: 'ЗАБРОШЕННЫЕ РУИНЫ', palette: 'ruins', zoneTitle: 'ЗАБРОШЕННЫЕ РУИНЫ',
    w: 50, h: 36, bossStage: 3,
    spawn: { room: 'entry', fx: 0.5, fy: 0.75 },
    rooms: [
      { id: 'entry', name: 'Провал', x: 2, y: 15, w: 4, h: 5, elev: -0.6, ceil: 3.7, fixed: true, kind: 'stairs' },
      { id: 'spirits', name: 'Зал духов', x: 8, y: 7, w: 13, h: 11, elev: 0.25, ceil: 7.4, vault: 2.2, fixed: true, kind: 'spirits' },
      { id: 'chambers', name: 'Разрушенные покои', x: 24, y: 4, w: 8, h: 7, elev: 0.85, ceil: 4.6, fixed: true, kind: 'ruined' },
      { id: 'bedroom', name: 'Королевская спальня', x: 34, y: 4, w: 7, h: 6, elev: 0.95, ceil: 4.2, fixed: true, kind: 'bedroom' },
      { id: 'study', name: 'Кабинет короля', x: 24, y: 15, w: 7, h: 6, elev: 0.9, ceil: 4.0, fixed: true, kind: 'study' },
      { id: 'dining', name: 'Трапезная', x: 34, y: 14, w: 8, h: 6, elev: 0.8, ceil: 4.4, fixed: true, kind: 'dining' },
      { id: 'barracks', name: 'Казармы', x: 24, y: 23, w: 8, h: 6, elev: -0.45, ceil: 3.8, fixed: false, kind: 'ruined' },
      { id: 'preddverie', name: 'Преддверие', x: 10, y: 24, w: 8, h: 5, elev: -0.15, ceil: 4.0, fixed: false, kind: 'ante' },
      { id: 'stairs', name: 'Лестница к тронному залу', x: 37, y: 23, w: 6, h: 6, elev: 1.35, ceil: 5.2, fixed: true, kind: 'stairs' },
    ],
    links: [
      ['entry', 'spirits', 'h'], ['spirits', 'chambers', 'h'], ['spirits', 'study', 'h'], ['chambers', 'bedroom', 'h'],
      ['bedroom', 'dining', 'v'], ['dining', 'study', 'h'], ['study', 'barracks', 'v'], ['spirits', 'preddverie', 'v'],
      ['barracks', 'preddverie', 'h'], ['dining', 'stairs', 'v'],
    ],
    pickups: [
      { id: 'p_m7', kind: 'note', ref: 'm7', room: 'spirits', fx: 0.15, fy: 0.2 },
      { id: 'p_m8', kind: 'note', ref: 'm8', room: 'chambers', fx: 0.8, fy: 0.25 },
      { id: 'p_o9', kind: 'note', ref: 'o9', room: 'spirits', fx: 0.85, fy: 0.15 },
      { id: 'p_o10', kind: 'note', ref: 'o10', room: 'bedroom', fx: 0.2, fy: 0.75 },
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
      { id: 'e_ru_4', type: 'shadow', room: 'bedroom', fx: 0.75, fy: 0.75 },
      { id: 'e_ru_5', type: 'guard', room: 'barracks', fx: 0.5, fy: 0.5 },
      { id: 'e_ru_6', type: 'hound', room: 'barracks', fx: 0.8, fy: 0.35 },
      { id: 'e_ru_7', type: 'guard', room: 'preddverie', fx: 0.5, fy: 0.6 },
      { id: 'e_ru_8', type: 'shadow', room: 'study', fx: 0.7, fy: 0.7 },
      { id: 'e_ru_9', type: 'wraith', room: 'spirits', fx: 0.3, fy: 0.55 },
      { id: 'e_ru_10', type: 'alchemist', room: 'dining', fx: 0.35, fy: 0.55 },
      { id: 'e_ru_11', type: 'wraith', room: 'preddverie', fx: 0.4, fy: 0.4 },
      { id: 'e_ru_12', type: 'alchemist', room: 'chambers', fx: 0.25, fy: 0.45 },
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
    lore: [
      { id: 'lore_ru_portrait', room: 'bedroom', fx: 0.5, fy: 0.2 },
      { id: 'lore_ru_maps', room: 'study', fx: 0.2, fy: 0.6 },
      { id: 'lore_ru_feast', room: 'dining', fx: 0.5, fy: 0.25 },
      { id: 'lore_ru_spirits', room: 'spirits', fx: 0.5, fy: 0.12 },
    ],
    barriers: [{ id: 'b_seal', type: 'seal', link: ['dining', 'stairs'] }],
    exit: { room: 'stairs', fx: 0.5, fy: 0.5, toZone: 4, label: 'Войти в тронный зал' },
    backExit: { room: 'entry', fx: 0.5, fy: 0.15, toZone: 6, label: 'Спуститься в затопленные штольни' },
    secretRooms: [
      { id: 'ruins_apse', name: 'Разрушенная апсида', x: 1, y: 4, w: 5, h: 4, parent: 'spirits', elev: 0.1, ceil: 3.4 },
      { id: 'ruins_sacristy', name: 'Ризница', x: 39, y: 31, w: 5, h: 4, parent: 'stairs', elev: -0.5, ceil: 3.0 },
    ],
    secretLoot: { kind: 'souls', amount: 45 },
  },

  // ===================== 4. ТРОННЫЙ ЗАЛ (прихожая, ниши, тронный зал) =====================
  {
    id: 4, key: 'throne', name: 'ТРОННЫЙ ЗАЛ', palette: 'throne', zoneTitle: 'ТРОННЫЙ ЗАЛ',
    w: 32, h: 30, bossStage: 4,
    spawn: { room: 'vestibule', fx: 0.5, fy: 0.4 },
    rooms: [
      { id: 'throne', name: 'Тронный зал', x: 5, y: 3, w: 15, h: 12, elev: 0, ceil: 11.5, vault: 3.2, fixed: true, kind: 'throne' },
      { id: 'vestibule', name: 'Прихожая', x: 5, y: 18, w: 15, h: 4, elev: 0, ceil: 4.2, fixed: true, kind: 'vestibule' },
      { id: 'left_niche', name: 'Левая ниша', x: 2, y: 5, w: 2, h: 7, elev: 0.1, ceil: 3.4, fixed: true, kind: 'shrine' },
      { id: 'right_niche', name: 'Правая ниша', x: 22, y: 5, w: 2, h: 7, elev: 0.1, ceil: 3.4, fixed: true, kind: 'shrine' },
    ],
    links: [['vestibule', 'throne', 'v'], ['left_niche', 'throne', 'h'], ['throne', 'right_niche', 'h']],
    pickups: [],
    chests: [
      { id: 'c_th_1', room: 'left_niche', fx: 0.5, fy: 0.7 },
      { id: 'c_th_2', room: 'right_niche', fx: 0.5, fy: 0.3 },
      { id: 'c_th_3', room: 'vestibule', fx: 0.15, fy: 0.3 },
      { id: 'c_th_4', room: 'throne', fx: 0.93, fy: 0.8 },
    ],
    enemies: [],
    altars: [],
    statues: [
      { id: 'throne_st_kon', spirit: 'kon', name: 'Конь', attr: 'сила', room: 'throne', fx: 0.15, fy: 0.2 },
      { id: 'throne_st_loshad', spirit: 'loshad', name: 'Лошадь', attr: 'жизнь', room: 'throne', fx: 0.85, fy: 0.2 },
      { id: 'throne_st_medved', spirit: 'medved', name: 'Медведь', attr: 'ярость', room: 'throne', fx: 0.15, fy: 0.8 },
      { id: 'throne_st_sobaka', spirit: 'sobaka', name: 'Собака', attr: 'верность', room: 'throne', fx: 0.85, fy: 0.8 },
    ],
    cache: null,
    props: [
      { type: 'seal', cell: [12, 10] },
      { type: 'throne', cell: [12, 5] },
    ],
    lore: [
      { id: 'lore_th_heraldry', room: 'vestibule', fx: 0.2, fy: 0.25 },
      { id: 'lore_th_cups', room: 'left_niche', fx: 0.5, fy: 0.4 },
    ],
    barriers: [],
    exit: null,
    backExit: { room: 'vestibule', fx: 0.5, fy: 0.8, toZone: 3, label: 'Выйти в заброшенные руины' },
    bossStart: [12, 7],
    secretRooms: [
      { id: 'royal_reliquary', name: 'Королевская ризница', x: 24, y: 15, w: 4, h: 4, parent: 'vestibule', elev: 0.1, ceil: 3.2 },
    ],
    secretLoot: { kind: 'souls', amount: 50 },
  },

  // ===================== 5. ГАРНИЗОН (казарма, трапезная, кухня, оружейная, капитанская, умывальня) =====================
  {
    id: 5, key: 'garrison', name: 'ГАРНИЗОН', palette: 'garrison', zoneTitle: 'ГАРНИЗОН',
    w: 46, h: 32, bossStage: 0,
    spawn: { room: 'mess', fx: 0.5, fy: 0.6 },
    rooms: [
      { id: 'entry', name: 'Караульный спуск', x: 2, y: 12, w: 4, h: 5, elev: -0.5, ceil: 3.6, fixed: true, kind: 'stairs' },
      { id: 'cistern', name: 'Умывальня и цистерна', x: 2, y: 3, w: 6, h: 5, elev: -0.3, ceil: 3.0, fixed: true, kind: 'cistern' },
      { id: 'watch', name: 'Караульная', x: 2, y: 21, w: 5, h: 4, elev: 0.2, ceil: 3.4, fixed: false, kind: 'watch' },
      { id: 'mess', name: 'Трапезная', x: 9, y: 10, w: 10, h: 7, elev: 0, ceil: 4.6, fixed: true, kind: 'mess' },
      { id: 'kitchen', name: 'Кухня', x: 8, y: 20, w: 7, h: 4, elev: -0.25, ceil: 3.2, fixed: true, kind: 'kitchen' },
      { id: 'pantry', name: 'Кладовая', x: 16, y: 20, w: 4, h: 4, elev: 0.1, ceil: 3.2, fixed: false, kind: 'storage' },
      { id: 'barracks', name: 'Казарма', x: 22, y: 10, w: 9, h: 7, elev: 0.35, ceil: 3.8, fixed: true, kind: 'barracks' },
      { id: 'captain', name: 'Комната капитана', x: 25, y: 3, w: 7, h: 4, elev: 0.6, ceil: 3.4, fixed: true, kind: 'captain' },
      { id: 'armory', name: 'Оружейная', x: 23, y: 20, w: 8, h: 5, elev: 0.45, ceil: 3.6, fixed: true, kind: 'armory' },
      { id: 'vault', name: 'Казённик', x: 33, y: 20, w: 5, h: 4, elev: 0.4, ceil: 3.2, fixed: true, kind: 'vault' },
      { id: 'exit', name: 'Спуск в склепы', x: 35, y: 10, w: 5, h: 5, elev: 0.7, ceil: 4.6, fixed: true, kind: 'stairs' },
    ],
    links: [
      ['entry', 'mess', 'h'], ['entry', 'cistern', 'v'], ['entry', 'watch', 'v'], ['mess', 'kitchen', 'v'],
      ['kitchen', 'pantry', 'h'], ['mess', 'barracks', 'h'], ['barracks', 'captain', 'v'], ['barracks', 'armory', 'v'],
      ['armory', 'vault', 'h'], ['barracks', 'exit', 'h'], ['pantry', 'armory', undefined, 0.45],
    ],
    pickups: [
      { id: 'p_key_warden', kind: 'key', ref: 'key_warden', room: 'captain', fx: 0.5, fy: 0.7 },
      { id: 'p_relic_miner', kind: 'relic', ref: 'relic_miner', room: 'vault', fx: 0.5, fy: 0.5 },
    ],
    chests: [
      { id: 'c_ga_1', room: 'mess', fx: 0.15, fy: 0.8 },
      { id: 'c_ga_2', room: 'barracks', fx: 0.8, fy: 0.2 },
      { id: 'c_ga_3', room: 'captain', fx: 0.2, fy: 0.3 },
      { id: 'c_ga_4', room: 'armory', fx: 0.8, fy: 0.8 },
    ],
    enemies: [
      { id: 'e_ga_1', type: 'shadow', room: 'mess', fx: 0.35, fy: 0.65 },
      { id: 'e_ga_2', type: 'shadow', room: 'kitchen', fx: 0.8, fy: 0.25 },
      { id: 'e_ga_3', type: 'hound', room: 'barracks', fx: 0.75, fy: 0.65 },
      { id: 'e_ga_4', type: 'hound', room: 'armory', fx: 0.7, fy: 0.3 },
      { id: 'e_ga_5', type: 'guard', room: 'barracks', fx: 0.25, fy: 0.3 },
    ],
    altars: [{ id: 'altar_garrison', name: 'Алтарь гарнизона', room: 'mess', fx: 0.85, fy: 0.25 }],
    statues: [], cache: null, props: [],
    lore: [
      { id: 'lore_ga_mural', room: 'mess', fx: 0.1, fy: 0.1 },
      { id: 'lore_ga_racks', room: 'armory', fx: 0.15, fy: 0.2 },
      { id: 'lore_ga_ledger', room: 'captain', fx: 0.8, fy: 0.5 },
    ],
    barriers: [{ id: 'b_strongbox', type: 'lock', key: 'key_miner', link: ['armory', 'vault'] }],
    exit: { room: 'exit', fx: 0.5, fy: 0.5, toZone: 1, label: 'Спуститься в старые склепы' },
    backExit: { room: 'entry', fx: 0.5, fy: 0.15, toZone: 0, label: 'Спуститься в темницу' },
    secretRooms: [
      { id: 'garrison_loft', name: 'Чердак над трапезной', x: 11, y: 2, w: 4, h: 4, parent: 'mess', elev: 0.7, ceil: 2.9 },
      { id: 'garrison_strongroom', name: 'Тайник капитана', x: 34, y: 2, w: 5, h: 4, parent: 'captain', elev: 0.5, ceil: 2.8 },
    ],
    secretLoot: { kind: 'souls', amount: 30 },
  },

  // ===================== 6. ЗАТОПЛЕННЫЕ ШТОЛЬНИ (главная выработка, контора, насосная, затопленный забой, вагонеточный сарай) =====================
  {
    id: 6, key: 'mines', name: 'ЗАТОПЛЕННЫЕ ШТОЛЬНИ', palette: 'mines', zoneTitle: 'ЗАТОПЛЕННЫЕ ШТОЛЬНИ',
    w: 44, h: 28, bossStage: 0,
    spawn: { room: 'minehall', fx: 0.5, fy: 0.5 },
    rooms: [
      { id: 'entry', name: 'Спуск в штольни', x: 2, y: 11, w: 4, h: 5, elev: -0.4, ceil: 3.6, fixed: true, kind: 'stairs' },
      { id: 'minehall', name: 'Главная выработка', x: 9, y: 8, w: 10, h: 7, elev: -0.6, ceil: 4.2, fixed: true, kind: 'mine' },
      { id: 'foreman', name: 'Контора штейгера', x: 24, y: 2, w: 6, h: 4, elev: -0.2, ceil: 3.3, fixed: true, kind: 'foreman' },
      { id: 'pump', name: 'Насосная', x: 24, y: 8, w: 5, h: 5, elev: -0.5, ceil: 3.4, fixed: true, kind: 'pump' },
      { id: 'flooded', name: 'Затопленный забой', x: 9, y: 19, w: 10, h: 5, elev: -1.0, ceil: 3.4, fixed: true, kind: 'flooded' },
      { id: 'exit', name: 'Подъём к руинам', x: 22, y: 17, w: 6, h: 5, elev: -0.3, ceil: 4.8, fixed: true, kind: 'stairs' },
      { id: 'cartshed', name: 'Вагонеточный сарай', x: 31, y: 15, w: 6, h: 6, elev: -0.65, ceil: 3.6, fixed: false, kind: 'cartshed' },
    ],
    links: [
      ['entry', 'minehall', 'h'], ['minehall', 'pump', 'h'], ['pump', 'foreman', 'v'], ['minehall', 'flooded', 'v'],
      ['flooded', 'exit', 'h'], ['exit', 'cartshed', 'h'], ['pump', 'exit', 'v'],
    ],
    pickups: [
      { id: 'p_key_miner', kind: 'key', ref: 'key_miner', room: 'foreman', fx: 0.75, fy: 0.3 },
    ],
    chests: [
      { id: 'c_mi_1', room: 'minehall', fx: 0.15, fy: 0.75 },
      { id: 'c_mi_2', room: 'foreman', fx: 0.2, fy: 0.25 },
      { id: 'c_mi_3', room: 'cartshed', fx: 0.8, fy: 0.25 },
      { id: 'c_mi_4', room: 'flooded', fx: 0.85, fy: 0.3 },
    ],
    enemies: [
      { id: 'e_mi_1', type: 'shadow', room: 'minehall', fx: 0.5, fy: 0.6 },
      { id: 'e_mi_2', type: 'shadow', room: 'flooded', fx: 0.3, fy: 0.4 },
      { id: 'e_mi_3', type: 'hound', room: 'minehall', fx: 0.8, fy: 0.3 },
      { id: 'e_mi_4', type: 'hound', room: 'cartshed', fx: 0.5, fy: 0.6 },
      { id: 'e_mi_5', type: 'wraith', room: 'flooded', fx: 0.7, fy: 0.5 },
    ],
    altars: [], statues: [], cache: null, props: [],
    lore: [
      { id: 'lore_mi_marks', room: 'minehall', fx: 0.4, fy: 0.2 },
      { id: 'lore_mi_ledger', room: 'foreman', fx: 0.5, fy: 0.7 },
      { id: 'lore_mi_flooded', room: 'flooded', fx: 0.5, fy: 0.25 },
    ],
    barriers: [],
    exit: { room: 'exit', fx: 0.5, fy: 0.5, toZone: 3, label: 'Подняться к заброшенным руинам' },
    backExit: { room: 'entry', fx: 0.5, fy: 0.15, toZone: 2, label: 'Подняться в ледяные катакомбы' },
    secretRooms: [
      { id: 'mines_flooded_face', name: 'Затопленный забой', x: 2, y: 2, w: 4, h: 5, parent: 'entry', elev: -0.8, ceil: 3.0 },
      { id: 'mines_stash', name: 'Схрон старателей', x: 12, y: 2, w: 5, h: 4, parent: 'minehall', elev: -0.7, ceil: 2.9 },
    ],
    secretLoot: { kind: 'souls', amount: 40 },
  },
];

export const ZONE_BY_ID = Object.fromEntries(ZONES.map((z) => [z.id, z]));

// Следующая/предыдущая зона по цепочке прохождения.
export function nextZoneOf(id) {
  const i = ZONE_CHAIN.indexOf(id);
  return i >= 0 && i < ZONE_CHAIN.length - 1 ? ZONE_CHAIN[i + 1] : null;
}
export function prevZoneOf(id) {
  const i = ZONE_CHAIN.indexOf(id);
  return i > 0 ? ZONE_CHAIN[i - 1] : null;
}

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
