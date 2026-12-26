// Игровые параметры и данные баланса. Все числа — предварительные (тюнятся тестами).

// Свет по зонам: интенсивности для физически корректного рендера Three.js 0.188.
export const ZONE_LIGHTS = {
  dungeon: { lanternI: 14, lanternD: 17, torchI: 32, torchD: 22 },
  crypts: { lanternI: 14, lanternD: 17, torchI: 32, torchD: 22 },
  catacombs: { lanternI: 13, lanternD: 17, torchI: 34, torchD: 23 },
  ruins: { lanternI: 14, lanternD: 17, torchI: 30, torchD: 22 },
  throne: { lanternI: 15, lanternD: 19, torchI: 38, torchD: 34 },
  garrison: { lanternI: 14, lanternD: 18, torchI: 34, torchD: 24 },
  mines: { lanternI: 13, lanternD: 17, torchI: 30, torchD: 21 },
};

export const APP_VERSION = '0.6.0';
export const CELL = 3.0;          // размер клетки, м
export const WALL_H = 3.6;        // высота стен, м
export const EYE_H = 1.62;        // высота камеры
export const PLAYER_RADIUS = 0.42;
export const CHESTS_TOTAL = 34;   // сундуков на весь мир (7 зон)

// Восприятие и поиск химеры (слух/зрение/поиск после потери следа).
export const BOSS_SENSES = {
  touchRadius: 4.5,      // замечает вплотную в открытую (нужна линия видимости)
  sightRange: 20,        // видит впереди по линии видимости, м
  facingDot: 0.2,        // порог обзора (примерно ±78°)
  hearingBonus: 1.5,     // запас к радиусу шума, м
  throwBonus: 2.5,       // дополнительный запас для упавшего камня, м
  searchRadiusCells: 5,  // радиус обыска вокруг последнего следа, клетки
  searchInterval: 8,     // сколько идти к одной точке обыска, с
  searchDuration: 18,    // сколько всего длится обыск, прежде чем потерять интерес, с
  searchMaxDist: 12,     // точка обыска не дальше этого от текущего места зверя, м
  patrolInterval: 7,     // смена точки медленного патруля, с
  scentMinCells: 2,      // приблизительный след: ближе не ближе этого от игрока, клетки
  scentMaxCells: 6,      // приблизительный след: дальше не дальше этого от игрока, клетки
};

export const ACHIEVEMENTS = {
  crypt_keeper: {
    id: 'crypt_keeper', title: 'Хранитель крипты',
    desc: 'Открыть все 34 сундука за один забег', souls: 70,
  },
};

export const PLAYER = {
  hp: 100,
  stamina: 100,
  speedWalk: 3.6,
  speedSprint: 5.8,
  speedSneak: 1.9,
  sprintDrain: 20,       // выносливость/с
  staminaRegen: 17,
  staminaRegenDelay: 0.6,
  dodgeSpeed: 9.5,
  dodgeTime: 0.22,
  dodgeCooldown: 0.55,
  dodgeCost: 25,
  exhaustedUntil: 25,
  invulnAfterHit: 0.55,
  regenDelay: 8,
  regenRate: 3,
  regenCap: 0.5,
  medkitHeal: 35,
  medkitTime: 0.9,
  throwCooldown: 1.4,
  throwRange: 11,
};

// Шум: радиус в метрах
export const NOISE = {
  sneak: 2.5,
  walk: 6,
  sprint: 11,
  dodge: 7,
  swing: 4,
  gun: 24,
  chest: 4,
  pickup: 2.5,
  throwLand: 10,
  altar: 2,
};

export const WEAPONS = [
  {
    id: 'file', name: 'НАПИЛЬНИК', slot: 1, kind: 'melee',
    damage: 12, range: 1.8, arc: 70, cooldown: 0.40, stamina: 5, noise: NOISE.swing,
    bonusVs: { shadow: 1.2 },
    desc: 'Быстрый и дешёвый. Хорош против Теней (+20%). Перепиливает ржавые цепи (удерживай E).',
  },
  {
    id: 'hammer', name: 'МОЛОТ', slot: 2, kind: 'melee',
    damage: 42, range: 2.1, arc: 80, cooldown: 1.0, stamina: 18, noise: NOISE.swing + 1,
    stun: 2.2, breaksGuard: true, breaksCracked: true,
    desc: 'Тяжёлый. Оглушает, пробивает щиты Стражей и треснувшие преграды.',
  },
  {
    id: 'sword', name: 'МЕЧ', slot: 3, kind: 'melee',
    damage: 30, range: 2.3, arc: 115, cooldown: 0.64, stamina: 12, noise: NOISE.swing,
    bonusVs: { hound: 1.25 },
    desc: 'Универсальный. Широкая дуга по нескольким целям, хорош против Гончих (+25%).',
  },
  {
    id: 'katana', name: 'КАТАНА', slot: 4, kind: 'melee',
    damage: 20, range: 2.3, arc: 85, cooldown: 0.34, stamina: 8, noise: NOISE.swing,
    bleed: 9, bleedTime: 3.5,
    desc: 'Быстрая. Высокий урон по одной цели, вызывает сильное кровотечение.',
  },
  {
    id: 'gun', name: 'ОГНЕСТРЕЛ', slot: 5, kind: 'ranged',
    damage: 60, range: 18, arc: 6, cooldown: 0.8, stamina: 0, noise: NOISE.gun,
    ammoPerShot: 1,
    desc: 'Дальний бой. Патронов мало, выстрел слышит всё подземелье.',
  },
];
export const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));

export const ENEMIES = {
  shadow: {
    id: 'shadow', name: 'Тень', hp: 40, speed: 1.55, radius: 0.45,
    detect: 7.5, damage: 8, attackRange: 1.7, windup: 0.45, cooldown: 1.5,
    windupTime: 0.45, souls: 6, lightSlowRadius: 3.6, lightSpeedFactor: 0.45,
    strafe: 0.55, orbitDist: 2.6, flank: 1.0,
  },
  hound: {
    id: 'hound', name: 'Гончая', hp: 36, speed: 4.25, radius: 0.45,
    detect: 11, damage: 9, lungeWindup: 0.5, lungeSpeed: 13, lungeTime: 0.26,
    lungeCooldown: 1.5, recover: 0.9, souls: 5, orbitDist: 3.2, strafe: 0.8,
  },
  guard: {
    id: 'guard', name: 'Страж', hp: 110, speed: 1.65, radius: 0.52,
    detect: 9.5, damage: 16, attackRange: 2.0, windupTime: 0.7, cooldown: 1.7,
    blockArc: 120, blockFactor: 0.15, stunBreak: 2.2, souls: 12,
    strafe: 0.42, orbitDist: 3.2,
  },
  alchemist: {
    id: 'alchemist', name: 'Алхимик', hp: 50, speed: 1.4, radius: 0.48,
    detect: 11.5, damage: 13, range: 11, minRange: 4.2, preferredMax: 8.5,
    windupTime: 0.85, cooldown: 2.2, projectileSpeed: 8.5, retreatSpeed: 1.9, souls: 11,
    strafe: 0.5, orbitDist: 6.2,
  },
  wraith: {
    id: 'wraith', name: 'Ледяной дух', hp: 38, speed: 2.5, radius: 0.42,
    detect: 10.5, damage: 12, attackRange: 2.6, windupTime: 0.55, cooldown: 1.9,
    blinkDist: 5.2, lightSlowRadius: 3.6, lightSpeedFactor: 0.55, souls: 9,
    strafe: 0.65, orbitDist: 3.4,
  },
};

// Ключи и реликвии 0.6.0: ключи открывают запертые комнаты в ранних зонах (метроидвания),
// реликвии внутри дают постоянные бонусы за возврат. Не требуются для прохождения.
export const KEY_ITEMS = {
  key_warden: { id: 'key_warden', name: 'Ключ тюремщика', desc: 'Открывает запертую камеру в темнице.' },
  key_alchemist: { id: 'key_alchemist', name: 'Ключ алхимика', desc: 'Открывает архивную нишу в старых склепах.' },
  key_miner: { id: 'key_miner', name: 'Ключ штейгера', desc: 'Открывает казённик в гарнизоне.' },
};

export const RELICS = {
  relic_warden: { id: 'relic_warden', name: 'Печать тюремщика', desc: '+20 к максимуму здоровья.', effect: 'maxhp' },
  relic_alchemist: { id: 'relic_alchemist', name: 'Ледяное стекло', desc: '+1 заряд оберега (до 3) и полное восстановление.', effect: 'ward' },
  relic_miner: { id: 'relic_miner', name: 'Горный оберег', desc: '+1 слот аптечки.', effect: 'medkit' },
};

export const BOSS = {
  // Зоны: 1 склепы, 2 катакомбы, 3 руины, 4 тронный зал
  1: {
    key: 'whisper', hp: 60, speed: 1.6, radius: 0.7,
    delay: 16, swipeDamage: 18, swipeWindup: 0.5, swipeRange: 2.4, swipeCooldown: 1.9,
    retreatThreshold: 60, retreatTime: 14, repelledCooldown: 20, bar: false,
  },
  2: {
    key: 'hunt', hp: 140, speed: 2.3, radius: 0.7,
    delay: 20, swipeDamage: 16, swipeWindup: 0.55, swipeRange: 2.8, swipeCooldown: 1.6,
    dashDamage: 20, dashWindup: 0.7, dashSpeed: 11, dashTime: 0.45, dashCooldown: 5.0,
    retreatTime: 16, retreatReward: 60, bar: true,
  },
  3: {
    key: 'beast', hp: 300, speed: 2.6, radius: 0.75,
    delay: 22, swipeDamage: 16, swipeWindup: 0.5, swipeRange: 2.8, swipeCooldown: 1.5,
    dashDamage: 18, dashWindup: 0.65, dashSpeed: 12, dashTime: 0.5, dashCooldown: 4.8,
    slamDamage: 24, slamWindup: 0.8, slamRadius: 3.8,
    leapDamage: 16, leapWindup: 0.55, leapSpeed: 9, leapTime: 0.5, leapRadius: 2.4,
    retreatTime: 20, retreatReward: 100, bar: true,
  },
  4: {
    key: 'fifth', hp: 420, speed: 2.8, radius: 0.8,
    delay: 2.5, swipeDamage: 18, swipeWindup: 0.45, swipeRange: 2.9, swipeCooldown: 1.35,
    dashDamage: 20, dashWindup: 0.6, dashSpeed: 12.5, dashTime: 0.5, dashCooldown: 4.2,
    slamDamage: 26, slamWindup: 0.75, slamRadius: 4.0,
    leapDamage: 18, leapWindup: 0.5, leapSpeed: 9.5, leapTime: 0.5, leapRadius: 2.6,
    rageSpeedMul: 1.25, rageCooldownMul: 0.65,
    sealInteractRadius: 3.2, bar: true,
  },
};

export const PHASE_THRESHOLDS = [0.66, 0.33]; // III и IV: конь → медведь → собака → (ярость у IV при <0.25)

export const ALTAR_UPGRADES = [
  { id: 'hp', name: 'Живучесть', desc: '+25 к максимуму здоровья', cost: 60 },
  { id: 'stamina', name: 'Дыхание', desc: '+20 к выносливости', cost: 50 },
  { id: 'damage', name: 'Хватка', desc: '+20% к урону оружия', cost: 70 },
  { id: 'medkit', name: 'Сумка', desc: '+1 слот аптечки', cost: 45 },
  { id: 'hearing', name: 'Чуткий слух', desc: 'Индикатор направления зверя', cost: 40 },
];
export const ALTAR_SERVICES = [
  { id: 'rest', name: 'Отдых у алтаря', desc: 'Полностью восстановить здоровье и выносливость (многократно)', cost: 15 },
  { id: 'ward', name: 'Оберег', desc: 'Заряд защиты: поглощает следующий удар (до 2 зарядов)', cost: 30, max: 2 },
];
export const ALTAR_STOCK = 2;       // покупок на один алтарь
export const ALTAR_MAX_PURCHASES = 4; // всего за забег
export const ALTAR_SAFE_RADIUS = 3.5; // радиус безопасной зоны, м
// Химера не входит в ALTAR_SAFE_RADIUS + BOSS_ALTAR_MARGIN (7.5 м); точки спавна/маршрута/обыска — ещё с запасом.
export const BOSS_SWIPE_ARC_DEG = 120; // фронтальная дуга взмаха химеры (Slam — круговая)
export const BOSS_ALTAR_MARGIN = 4.0;
export const BOSS_ALTAR_AVOID_RADIUS = ALTAR_SAFE_RADIUS + BOSS_ALTAR_MARGIN + 1.5; // 9.0 м

export const MEMORY_SLOTS_BASE = 2;

export const SUBTITLES = {
  reveal1: ['ОТЕЦ…', 'ХОРОШИЙ ПЁС…'],
  reveal2: ['ТЫ ПАХНЕШЬ КОРОЛЁМ…', 'ОТЕЦ…'],
  reveal3: ['ХОРОШИЙ ПЁС…', 'ГДЕ МОЯ ЧЕТВЁРТАЯ НОГА?…'],
  finalIntro: ['ТЫ ПРИШЁЛ…', 'ОТЕЦ…'],
  finalPhase4: ['ОТДАЙ… МОЮ… ДУШУ…', 'ХОРОШИЙ ПЁС…'],
  repel3: ['ГДЕ МОЯ ЧЕТВЁРТАЯ НОГА?…'],
};

export const ENDINGS = {
  destroy: {
    id: 'destroy',
    title: 'УНИЧТОЖЕНИЕ',
    lines: [
      'Ты добиваешь его. Печать рассыпается, как труха.',
      'Вместе со зверем угасает искра — та часть тебя, что так и не стала целой.',
      'Ты поднимаешься наверх. Вальдхейм встречает тебя тишиной: ни духов, ни людей, ни надежды.',
      'Ты помнишь всё. Кто ты, что сделал и кого за это заплатил.',
      'Ты свободен. И это единственное, что у тебя осталось.',
    ],
  },
  free: {
    id: 'free',
    title: 'ОСВОБОЖДЕНИЕ',
    lines: [
      'Ты не добиваешь его. Ты вспоминаешь слова, которых не должно было остаться.',
      'Печать не рвётся — она перестраивается. Четыре духа один за другим уходят в землю, туда, откуда пришли.',
      'Зверь затихает. В нём больше нет нужды: он снова просто зверь.',
      'Ты забираешь у него свою искру — и сам встаёшь на место печати. Теперь её держит твой выбор, а не приказ.',
      'Вальдхейм получит ещё один шанс. Ты — нет. И ты впервые за долгое время знаешь, что поступил правильно.',
    ],
  },
};

export const SEAL_LOCKED_LINES = [
  'Печать не поддаётся. Ты ещё не всё вспомнил.',
];

export const MEMORY_LOCKED_LINE = 'Ты не помнишь нужных слов. Печать не слушает тебя.';

export const SCREAMER_LINES = ['ОН УЖЕ ЗДЕСЬ', 'ОТЕЦ'];

export const PALETTES = {
  dungeon: {
    key: 'dungeon',
    fog: 0x0b0907, fogDensity: 0.045, ambient: 0x6a5f54, ambIntensity: 0.9,
    lantern: 0xffc27a, torch: 0xffa040, flame: '#ffb347',
    wall: { base: '#3b342d', a: '#6c5d4d', b: '#52473c', moss: 'rgba(90,120,70,0.32)' },
    floor: { base: '#2e2822', a: '#4c4136', b: '#3c332b' },
    ceiling: 0x554b41,
    pbr: { wallSet: 'wall', wallTint: 0x92877a, floorTint: 0x7c7166, ceilTint: 0x4a4139, wallRough: 0.95, floorRough: 0.98, dust: 0xdccaa6, dustOpacity: 0.42, hemiSky: 0x7d6d59, hemiGround: 0x1b1410, hemiInt: 0.42 },
  },
  crypts: {
    key: 'crypts',
    fog: 0x0c0806, fogDensity: 0.042, ambient: 0x6f5c46, ambIntensity: 0.9,
    lantern: 0xffcf8a, torch: 0xffa040, flame: '#ffb347',
    wall: { base: '#41372d', a: '#74634f', b: '#594b3c', moss: 'rgba(95,120,65,0.34)' },
    floor: { base: '#322920', a: '#514436', b: '#3f3429' },
    ceiling: 0x5c4f42,
    pbr: { wallSet: 'wall', wallTint: 0xb59d7e, floorTint: 0x8f7a63, ceilTint: 0x4c3d2e, wallRough: 0.9, floorRough: 0.96, dust: 0xe8cfa0, dustOpacity: 0.46, hemiSky: 0x8f7455, hemiGround: 0x201710, hemiInt: 0.46 },
  },
  catacombs: {
    key: 'catacombs',
    fog: 0x06101a, fogDensity: 0.044, ambient: 0x4f6d88, ambIntensity: 0.9,
    lantern: 0xbfe2ff, torch: 0x5cc8ff, flame: '#7fd4ff',
    wall: { base: '#2c3c4b', a: '#526e84', b: '#3d5569', moss: 'rgba(170,225,255,0.3)' },
    floor: { base: '#243442', a: '#415a70', b: '#314759' },
    ceiling: 0x4c657d,
    pbr: { wallSet: 'wall', wallTint: 0x7fa8c8, floorTint: 0x769bb5, ceilTint: 0x314a5f, wallRough: 0.78, floorRough: 0.68, floorMetal: 0.0, normal: 1.15, dust: 0xc9ecff, dustOpacity: 0.5, hemiSky: 0x5a8db2, hemiGround: 0x0d1720, hemiInt: 0.5 },
  },
  ruins: {
    key: 'ruins',
    fog: 0x0c0f0c, fogDensity: 0.05, ambient: 0x62705f, ambIntensity: 0.9,
    lantern: 0xdfe7cf, torch: 0x9bd07a, flame: '#b4e08a',
    wall: { base: '#363d35', a: '#5f695b', b: '#4a5247', moss: 'rgba(95,125,70,0.42)' },
    floor: { base: '#2d322b', a: '#485044', b: '#383f35' },
    ceiling: 0x566150,
    pbr: { wallSet: 'ruins', wallTint: 0x93a181, floorTint: 0x6f7c62, ceilTint: 0x3c4738, wallRough: 0.95, floorRough: 0.96, normal: 1.1, dust: 0xd6e0b8, dustOpacity: 0.44, hemiSky: 0x7d9672, hemiGround: 0x12180f, hemiInt: 0.48 },
  },
  throne: {
    key: 'throne',
    fog: 0x0a0606, fogDensity: 0.022, ambient: 0xb08a74, ambIntensity: 1.5,
    lantern: 0xffc890, torch: 0xff7030, flame: '#ff9247',
    wall: { base: '#3e2e28', a: '#6d4f43', b: '#543d34', moss: 'rgba(140,85,50,0.28)' },
    floor: { base: '#312521', a: '#503c33', b: '#3f2e28' },
    ceiling: 0x5e493d,
    pbr: { wallSet: 'wall', wallTint: 0x96665b, floorTint: 0x7d6252, ceilTint: 0x412a22, wallRough: 0.82, floorRough: 0.96, dust: 0xe6bd90, dustOpacity: 0.5, hemiSky: 0xa87a5a, hemiGround: 0x1f100c, hemiInt: 0.55 },
  },
  // Гарнизон: обжитое каменное помещение с тёплой штукатуркой, деревом и красными знамёнами.
  garrison: {
    key: 'garrison',
    fog: 0x0d0a07, fogDensity: 0.032, ambient: 0x8a765c, ambIntensity: 1.0,
    lantern: 0xffcf96, torch: 0xffa24a, flame: '#ffb85c',
    wall: { base: '#4a3f33', a: '#8a7459', b: '#63513f', moss: 'rgba(90,105,70,0.2)' },
    floor: { base: '#3a2e24', a: '#5e4b3a', b: '#47382c' },
    ceiling: 0x6a5a48,
    pbr: { wallSet: 'plaster', floorSet: 'planks', wallTint: 0xe2cfae, floorTint: 0xb09270, ceilTint: 0x6a5642, wallRough: 0.9, floorRough: 0.93, dust: 0xf2d8ae, dustOpacity: 0.4, hemiSky: 0xd6b284, hemiGround: 0x2a1c12, hemiInt: 0.6 },
  },
  // Затопленные штольни: мокрый сланец, крепь, холодная вода.
  mines: {
    key: 'mines',
    fog: 0x050b0d, fogDensity: 0.05, ambient: 0x5a6a70, ambIntensity: 0.95,
    lantern: 0xffd09a, torch: 0xffa858, flame: '#ffc070',
    wall: { base: '#2c3438', a: '#4c5a5e', b: '#3a4549', moss: 'rgba(70,120,110,0.3)' },
    floor: { base: '#222c2f', a: '#3d4c50', b: '#2d3a3d' },
    ceiling: 0x2e3a3c,
    pbr: { wallSet: 'slate', floorSet: 'slate', wallTint: 0x7e959a, floorTint: 0x6a8086, ceilTint: 0x28333a, wallRough: 0.68, floorRough: 0.62, normal: 1.18, dust: 0xbfe6ea, dustOpacity: 0.46, hemiSky: 0x6f9aa8, hemiGround: 0x0a1418, hemiInt: 0.48 },
  },
};
