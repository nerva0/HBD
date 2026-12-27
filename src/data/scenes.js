// Постановочные сцены 0.5.0 (пропускаются Esc/Space/Enter/кнопкой).
export const SCENES = {
  awake: {
    kicker: 'ПРОБУЖДЕНИЕ',
    title: 'ТЕМНИЦА', art: 'assets/img/tide.png',
    lineMs: 2300,
    lines: [
      'Сегодня в Вальдхейме откроют шлюз. Вода хлынет в старую тюрьму.',
      'По бумагам в ней уже двадцать лет никто не живёт.',
      'Кто-то просовывает напильник под твою дверь.',
    ],
  },
  meet: {
    kicker: 'ПЕРВАЯ ВСТРЕЧА',
    title: 'ХИМЕРА', art:'assets/img/king.png',
    lineMs: 2300,
    lines: [
      'Огромная тень отделяется от стены. Лошадиный череп, медвежий горб, собачья пасть.',
      'В её глазах — не голод. Узнавание. Будто она ждала именно тебя.',
      '«ОТЕЦ… ХОРОШИЙ ПЁС…» — звучит в голове раньше, чем ты успеваешь отступить.',
    ],
  },
};

import { CHAPTERS } from './bells.js?v=063';
for (const [id, chapter] of Object.entries(CHAPTERS)) {
  SCENES['bells' + id] = { kicker: 'НИЖНИЙ ГОРОД  /  ' + ['I','II','IV','III','V'][id - 5],
    title: chapter.title, lines: chapter.lines, lineMs: 2000 };
}
