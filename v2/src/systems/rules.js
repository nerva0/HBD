// Чистые правила игры (без DOM и Three.js): восприятие химеры, печать в руинах,
// обнажение финальной печати, достижения. Используются Game/Boss и автотестами.
import { MAIN_NOTE_IDS } from '../data/notes.js';
import { BOSS_SENSES, CHESTS_TOTAL, ACHIEVEMENTS } from '../data/config.js';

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

// Восприятие игрока химерой: вплотную — всегда, иначе LOS + дальность + сектор обзора.
export function bossSeesPlayer(dist, los, facingDot) {
  if (dist < BOSS_SENSES.touchRadius) return true;
  return !!los && dist < BOSS_SENSES.sightRange && facingDot > BOSS_SENSES.facingDot;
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
