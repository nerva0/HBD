// Зоны, комнаты и наполнение. Координаты комнат — в клетках (CELL=3 м).
// Координаты комнат заданы вручную; коридоры, лут, враги и часть декора — процедурно по сиду.

export const ZONES = [
  // ===================== 0. ТЕМНИЦА =====================
  {
    id: 0, key: 'dungeon', name: 'ТЕМНИЦА', palette: 'dungeon', zoneTitle: 'ТЕМНИЦА',
    w: 30, h: 20, bossStage: 0,
    spawn: { room: 'cell', fx: 0.5, fy: 0.5 },
    rooms: [
      { id: 'cell', name: 'Камера', x: 2, y: 7, w: 4, h: 4 },
      { id: 'guard', name: 'Караульня', x: 10, y: 6, w: 9, h: 6 },
      { id: 'lockup', name: 'Карцер', x: 10, y: 15, w: 6, h: 4 },
      { id: 'exit', name: 'Лестница', x: 22, y: 12, w: 6, h: 5 },
    ],
    links: [['cell', 'guard'], ['guard', 'lockup'], ['guard', 'exit']],
    pickups: [
      { id: 'p_file', kind: 'weapon', ref: 'file', room: 'cell', fx: 0.5, fy: 0.25 },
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
    barriers: [{ id: 'b_cell', type: 'chain', cell: [6, 9] }],
    exit: { room: 'exit', fx: 0.5, fy: 0.5, toZone: 1, label: 'Спуститься в склепы' },
  },

  // ===================== 1. СТАРЫЕ СКЛЕПЫ =====================
  {
    id: 1, key: 'crypts', name: 'СТАРЫЕ СКЛЕПЫ', palette: 'crypts', zoneTitle: 'СТАРЫЕ СКЛЕПЫ',
    w: 46, h: 36, bossStage: 1,
    spawn: { room: 'entry', fx: 0.5, fy: 0.75 },
    rooms: [
      { id: 'entry', name: 'Вход', x: 2, y: 14, w: 5, h: 6 },
      { id: 'hall', name: 'Зал саркофагов', x: 11, y: 10, w: 14, h: 12 },
      { id: 'storage', name: 'Хранилище', x: 30, y: 5, w: 11, h: 8 },
      { id: 'tomb', name: 'Усыпальница', x: 30, y: 20, w: 11, h: 9 },
      { id: 'exit', name: 'Спуск', x: 12, y: 28, w: 8, h: 5 },
    ],
    links: [['entry', 'hall'], ['hall', 'storage'], ['hall', 'tomb'], ['hall', 'exit']],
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
    ],
    altars: [{ id: 'altar_crypts', name: 'Алтарь склепов', room: 'hall', fx: 0.88, fy: 0.7 }],
    statues: [], cache: null, props: [],
    barriers: [],
    exit: { room: 'exit', fx: 0.5, fy: 0.6, toZone: 2, label: 'Спуститься в катакомбы' },
    backExit: { room: 'entry', fx: 0.5, fy: 0.15, toZone: 0, label: 'Подняться в темницу' },
  },

  // ===================== 2. ЛЕДЯНЫЕ КАТАКОМБЫ =====================
  {
    id: 2, key: 'catacombs', name: 'ЛЕДЯНЫЕ КАТАКОМБЫ', palette: 'catacombs', zoneTitle: 'ЛЕДЯНЫЕ КАТАКОМБЫ',
    w: 48, h: 38, bossStage: 2,
    spawn: { room: 'entry', fx: 0.5, fy: 0.8 },
    rooms: [
      { id: 'entry', name: 'Спуск', x: 2, y: 14, w: 5, h: 6 },
      { id: 'lab', name: 'Лаборатория', x: 10, y: 7, w: 13, h: 11 },
      { id: 'armory', name: 'Оружейная', x: 28, y: 4, w: 10, h: 8 },
      { id: 'icehall', name: 'Мёрзлый зал', x: 10, y: 21, w: 14, h: 10 },
      { id: 'tomb2', name: 'Крипта алхимика', x: 30, y: 20, w: 12, h: 10 },
      { id: 'exit', name: 'Подъём', x: 12, y: 33, w: 8, h: 4 },
      { id: 'alcove', name: 'Тайник у лестницы', x: 24, y: 33, w: 6, h: 4 },
    ],
    links: [['entry', 'lab'], ['lab', 'armory'], ['lab', 'icehall'], ['icehall', 'tomb2'], ['icehall', 'exit'], ['exit', 'alcove', 'h']],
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
    ],
    altars: [{ id: 'altar_catacombs', name: 'Алтарь катакомб', room: 'icehall', fx: 0.5, fy: 0.85 }],
    statues: [], cache: null, props: [],
    barriers: [{ id: 'b_cracked', type: 'cracked', cell: [21, 35] }],
    exit: { room: 'exit', fx: 0.7, fy: 0.3, toZone: 3, label: 'Подняться к руинам' },
    backExit: { room: 'entry', fx: 0.5, fy: 0.15, toZone: 1, label: 'Подняться в старые склепы' },
  },

  // ===================== 3. ЗАБРОШЕННЫЕ РУИНЫ =====================
  {
    id: 3, key: 'ruins', name: 'ЗАБРОШЕННЫЕ РУИНЫ', palette: 'ruins', zoneTitle: 'ЗАБРОШЕННЫЕ РУИНЫ',
    w: 52, h: 38, bossStage: 3,
    spawn: { room: 'entry', fx: 0.5, fy: 0.75 },
    rooms: [
      { id: 'entry', name: 'Провал', x: 2, y: 14, w: 5, h: 6 },
      { id: 'spirits', name: 'Зал духов', x: 10, y: 8, w: 14, h: 12 },
      { id: 'chambers', name: 'Разрушенные покои', x: 28, y: 6, w: 11, h: 9 },
      { id: 'preddverie', name: 'Преддверие', x: 10, y: 24, w: 12, h: 8 },
      { id: 'barracks', name: 'Казармы', x: 30, y: 22, w: 11, h: 9 },
      { id: 'stairs', name: 'Лестница к тронному залу', x: 44, y: 7, w: 6, h: 7 },
    ],
    links: [['entry', 'spirits'], ['spirits', 'chambers'], ['spirits', 'preddverie'], ['chambers', 'barracks'], ['chambers', 'stairs']],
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
    ],
    altars: [{ id: 'altar_ruins', name: 'Алтарь руин', room: 'preddverie', fx: 0.7, fy: 0.3 }],
    statues: [
      { id: 'statue_kon', spirit: 'kon', name: 'Конь', attr: 'сила', room: 'spirits', fx: 0.3, fy: 0.25 },
      { id: 'statue_loshad', spirit: 'loshad', name: 'Лошадь', attr: 'жизнь', room: 'spirits', fx: 0.7, fy: 0.25 },
      { id: 'statue_medved', spirit: 'medved', name: 'Медведь', attr: 'ярость', room: 'spirits', fx: 0.3, fy: 0.75 },
      { id: 'statue_sobaka', spirit: 'sobaka', name: 'Собака', attr: 'верность', room: 'spirits', fx: 0.7, fy: 0.75 },
    ],
    cache: { id: 'king_cache', name: 'Тайник короля', room: 'spirits', fx: 0.85, fy: 0.85, memory: 'mem_crown', secret: 's2' },
    props: [],
    barriers: [{ id: 'b_seal', type: 'seal', cell: [42, 10] }],
    exit: { room: 'stairs', fx: 0.5, fy: 0.5, toZone: 4, label: 'Войти в тронный зал' },
    backExit: { room: 'entry', fx: 0.5, fy: 0.15, toZone: 2, label: 'Спуститься в ледяные катакомбы' },
  },

  // ===================== 4. ТРОННЫЙ ЗАЛ =====================
  {
    id: 4, key: 'throne', name: 'ТРОННЫЙ ЗАЛ', palette: 'throne', zoneTitle: 'ТРОННЫЙ ЗАЛ',
    w: 24, h: 22, bossStage: 4,
    spawn: { room: 'throne', fx: 0.5, fy: 0.88 },
    rooms: [
      { id: 'throne', name: 'Тронный зал', x: 3, y: 3, w: 18, h: 15 },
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
      { type: 'seal', cell: [12, 10] },
      { type: 'throne', cell: [12, 4] },
    ],
    barriers: [],
    exit: null,
    backExit: { room: 'throne', fx: 0.5, fy: 0.97, toZone: 3, label: 'Выйти в заброшенные руины' },
    bossStart: [12, 7],
  },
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
