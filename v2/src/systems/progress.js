// Управление прогрессом: чекпоинты, отложенная запись, защита архива и сводка сохранения.
// Вынесено из game.js, чтобы сбои localStorage и миграции тестировались отдельно.
import { saveRun, saveArchive, loadRun, storageState } from '../core/save.js?v=043';

export class Progress {
  constructor(game) {
    this.game = game;
    this.pendingRun = false;
    this.pendingArchive = false;
    this.retryIn = 0;
    this._warned = false;
    this.lastError = null;
    this.retries = 0;
  }

  _warn() {
    const g = this.game;
    this.lastError = storageState.lastError || 'unavailable';
    if (g.ui && g.ui.setSaveWarning) g.ui.setSaveWarning('Сохранение временное — запись на диск не удалась. Повторяю…');
    if (!this._warned) {
      this._warned = true;
      if (g.ui && g.ui.toast) g.ui.toast('Запись на диск не удалась. Чекпоинт хранится временно — повторяю сохранение.', 3200);
    }
  }

  _clearWarning() {
    const g = this.game;
    if (g.ui && g.ui.setSaveWarning) g.ui.setSaveWarning(null);
    if (this._warned && g.ui && g.ui.toast) g.ui.toast('Запись на диск восстановлена.', 1800);
    this._warned = false;
    this.lastError = null;
  }

  // Сохранить забег (чекпоинт уже лежит в памяти игры, даже если диск недоступен).
  checkpoint(run) {
    const ok = saveRun(run);
    if (ok) {
      this.pendingRun = false;
      if (!this.pendingArchive) this._clearWarning();
    } else {
      this.pendingRun = true;
      this.retryIn = 2;
      this._warn();
    }
    return ok;
  }

  // Сохранить архив: при отказе старый архив на диске остаётся нетронутым, повтор отложен.
  archive(archive) {
    const ok = saveArchive(archive);
    if (ok) {
      this.pendingArchive = false;
      if (!this.pendingRun) this._clearWarning();
    } else {
      this.pendingArchive = true;
      this.retryIn = 2;
      this._warn();
    }
    return ok;
  }

  retry() {
    this.retries++;
    const g = this.game;
    if (this.pendingArchive && g.archive) {
      if (saveArchive(g.archive)) this.pendingArchive = false;
    }
    if (this.pendingRun && g.lastCheckpoint) {
      if (saveRun(g.lastCheckpoint)) this.pendingRun = false;
    }
    const ok = !this.pendingArchive && !this.pendingRun;
    if (ok) this._clearWarning();
    else this.lastError = storageState.lastError || 'unavailable';
    return ok;
  }

  update(dt) {
    if (!this.pendingRun && !this.pendingArchive) return;
    this.retryIn -= dt;
    if (this.retryIn <= 0) { this.retryIn = 2; this.retry(); }
  }

  // Сводка для подтверждения «Начать заново» (читается с диска, не из памяти).
  savedSummary() {
    const saved = loadRun();
    if (!saved) return null;
    const g = this.game;
    const def = g.zoneDefFor ? g.zoneDefFor(saved.zone) : null;
    const mmss = (s) => `${Math.floor((s || 0) / 60)}:${String(Math.floor((s || 0) % 60)).padStart(2, '0')}`;
    return {
      zone: saved.zone,
      zoneTitle: def ? def.zoneTitle : `Зона ${saved.zone}`,
      time: mmss(saved.time),
      souls: saved.souls || 0,
      mainNotes: (saved.flags.notes || []).length,
      deaths: saved.deaths || 0,
    };
  }
}
