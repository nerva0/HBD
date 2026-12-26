// UI-контроллер: экраны, HUD, журнал, алтарь, настройки, миникарта, эффекты интерфейса.
import { NOTES, MEMORY, MAIN_NOTE_IDS, OPTIONAL_NOTE_IDS, SECRET_NOTE_IDS, MEMORY_IDS } from '../data/notes.js?v=045';
import { ENDINGS, ALTAR_STOCK, ALTAR_MAX_PURCHASES, KEY_ITEMS, RELICS } from '../data/config.js?v=045';
import { ZONES, ZONE_BY_ID } from '../data/zones.js?v=045';
import { LORE, LORE_IDS } from '../data/lore.js?v=045';
import { EPILOGUES } from '../data/scenes.js?v=045';

const $ = (id) => document.getElementById(id);

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export class UI {
  constructor() {
    this.game = null;
    this._toastTimer = null;
    this._subTimer = null;
    this._zoneTimer = null;
    this._screamTimer = null;
    this._dmgTimer = null;
    this._settingsReturn = 'start';
    this._journal = { tab: 'main', selected: null, archive: null, run: null };
    this._altarData = null;
    this.hudVisible = false;
    this._bind();
  }

  attach(game) { this.game = game; }

  _bind() {
    const g = () => this.game;
    const click = (id, fn) => { const e = $(id); if (e) e.addEventListener('click', (ev) => { ev.preventDefault(); fn(g(), ev); }); };
    click('btn-start', async (game) => { if (game) await game.startOrContinueFromMenu(); });
    click('btn-new', async (game) => { if (game) await this._requestNewGame(game); });
    click('btn-confirm-new-yes', async (game) => { this.hideNewConfirm(); if (game) await game.startNewFromMenu(); });
    click('btn-confirm-new-no', () => { this.hideNewConfirm(); });
    click('btn-settings-start', () => this.openSettings('start'));
    click('btn-resume', (game) => game.resume());
    click('btn-settings-pause', () => this.openSettings('pause'));
    click('btn-menu', (game) => game.toMenu());
    click('btn-settings-back', (game) => this.closeSettings(game));
    click('btn-reset-progress', (game) => this._resetProgress(game));
    click('btn-respawn', (game) => game.respawn());
    click('btn-menu-death', (game) => game.toMenu());
    click('btn-again', async (game) => { if (game) await this._requestNewGame(game); });
    click('btn-menu-victory', (game) => game.toMenu());
    click('btn-victory-next', () => this.victoryNext());
    click('btn-victory-skip', () => this.showVictoryStats());
    click('btn-cinematic-skip', (game) => { if (game && game.skipCinematic) game.skipCinematic(); });
    click('btn-journal', (game) => game.openJournal());
    click('btn-journal-close', (game) => game.closeJournal());
    click('btn-music', (game) => game.toggleMusic());
    click('btn-altar-close', (game) => game.closeAltar());
    click('btn-narration-close', (game) => game.closeNarration());

    // настройки
    const bindRange = (id, key, valId, fmt) => {
      const input = $(id);
      if (!input) return;
      input.addEventListener('input', () => {
        const v = Number(input.value);
        if (valId) $(valId).textContent = fmt ? fmt(v) : String(v);
        let patch;
        if (key === 'master' || key === 'music' || key === 'sfx') patch = { [key]: v / 100 };
        else if (key === 'sensitivity') patch = { sensitivity: v / 100 };
        else patch = { [key]: v };
        if (this.game) this.game.applySettings(patch);
      });
    };
    bindRange('set-master', 'master', 'val-master', (v) => `${v}%`);
    bindRange('set-music', 'music', 'val-music', (v) => `${v}%`);
    bindRange('set-sfx', 'sfx', 'val-sfx', (v) => `${v}%`);
    bindRange('set-sens', 'sensitivity', 'val-sens', (v) => (v / 100).toFixed(2));
    const bindCheck = (id, key) => {
      const input = $(id);
      if (!input) return;
      input.addEventListener('change', () => { if (this.game) this.game.applySettings({ [key]: input.checked }); });
    };
    bindCheck('set-invert', 'invertY');
    bindCheck('set-screamer', 'screamer');
    bindCheck('set-flashes', 'flashes');
    bindCheck('set-hints', 'hints');
    const qual = $('set-quality');
    if (qual) qual.addEventListener('change', () => { if (this.game) this.game.applySettings({ quality: qual.value }); });
  }

  async _requestNewGame(game) {
    const info = game.getSaveSummary ? game.getSaveSummary() : (game.progress ? game.progress.savedSummary() : null);
    if (info) { this.showNewConfirm(info); return; }
    await game.startNewFromMenu();
  }

  showNewConfirm(info) {
    const box = $('confirm-new-info');
    if (box) {
      box.innerHTML = '';
      const rows = [
        ['Текущая зона', info.zoneTitle],
        ['Время в подземелье', info.time],
        ['Души', String(info.souls)],
        ['Основные записки', `${info.mainNotes}/8`],
        ['Смертей в забеге', String(info.deaths || 0)],
      ];
      if (info.zone === 0) rows.push(['Подсказка', 'В самом начале подземелья']);
      for (const [k, v] of rows) {
        const line = el('div', 'stat-line');
        line.appendChild(el('span', '', k));
        line.appendChild(el('b', '', String(v)));
        box.appendChild(line);
      }
    }
    const m = $('modal-confirm-new'); if (m) m.classList.remove('hidden');
  }
  hideNewConfirm() { const m = $('modal-confirm-new'); if (m) m.classList.add('hidden'); }

  setSaveWarning(text) {
    const e = $('save-warning');
    if (!e) return;
    if (!text) { e.classList.add('hidden'); e.textContent = ''; return; }
    e.textContent = text;
    e.classList.remove('hidden');
  }

  _resetProgress(game) {
    const btn = $('btn-reset-progress');
    if (!btn) return;
    if (!btn.classList.contains('armed')) {
      btn.classList.add('armed');
      btn.textContent = 'ТОЧНО СБРОСИТЬ? НАЖМИ ЕЩЁ РАЗ';
      clearTimeout(this._resetTimer);
      this._resetTimer = setTimeout(() => { btn.classList.remove('armed'); btn.textContent = 'СБРОСИТЬ ВЕСЬ ПРОГРЕСС'; }, 4000);
      return;
    }
    btn.classList.remove('armed');
    btn.textContent = 'СБРОСИТЬ ВЕСЬ ПРОГРЕСС';
    if (game) game.resetAllProgress();
  }

  // ===================== ЭКРАНЫ =====================
  hideAllOverlays() {
    for (const id of ['screen-start', 'screen-pause', 'screen-settings', 'screen-death', 'screen-victory', 'modal-journal', 'modal-altar', 'modal-narration', 'modal-confirm-new', 'cinematic']) {
      const e = $(id); if (e) e.classList.add('hidden');
    }
  }

  showStart(info) {
    this.hideAllOverlays();
    $('screen-start').classList.remove('hidden');
    const hasSave = !!(info && info.hasSave);
    const btnStart = $('btn-start');
    const btnNew = $('btn-new');
    btnStart.textContent = hasSave ? 'ПРОДОЛЖИТЬ' : 'НАЧАТЬ';
    btnNew.classList.toggle('hidden', !hasSave);
    if (info) {
      $('version-label').textContent = info.version || '';
      $('test-badge').classList.toggle('hidden', !info.isTest);
    }
    this.setHudVisible(false);
    this.updateMusicLabel(info && info.musicOn);
  }

  showPause() { $('screen-pause').classList.remove('hidden'); }
  hidePause() { $('screen-pause').classList.add('hidden'); }

  openSettings(returnTo) {
    this._settingsReturn = returnTo;
    for (const id of ['screen-start', 'screen-pause']) { const e = $(id); if (e) e.classList.add('hidden'); }
    $('screen-settings').classList.remove('hidden');
    this.syncSettings();
  }
  closeSettings(game) {
    $('screen-settings').classList.add('hidden');
    if (this._settingsReturn === 'pause') {
      if (game) game.backToPauseFromSettings();
    } else {
      $('screen-start').classList.remove('hidden');
      if (game) game.refreshStartMenu();
    }
  }
  syncSettings() {
    const s = this.game ? this.game.settings : null;
    if (!s) return;
    const set = (id, v) => { const e = $(id); if (e) e.value = v; };
    set('set-master', Math.round(s.master * 100));
    set('set-music', Math.round(s.music * 100));
    set('set-sfx', Math.round(s.sfx * 100));
    set('set-sens', Math.round((s.sensitivity || 1) * 100));
    const txt = (id, t) => { const e = $(id); if (e) e.textContent = t; };
    txt('val-master', `${Math.round(s.master * 100)}%`);
    txt('val-music', `${Math.round(s.music * 100)}%`);
    const mEl = $('val-music'); if (mEl) mEl.textContent = `${Math.round(s.music * 100)}%`;
    txt('val-sfx', `${Math.round(s.sfx * 100)}%`);
    txt('val-sens', Number(s.sensitivity || 1).toFixed(2));
    const chk = (id, v) => { const e = $(id); if (e) e.checked = !!v; };
    chk('set-invert', s.invertY); chk('set-screamer', s.screamer); chk('set-flashes', s.flashes); chk('set-hints', s.hints);
    const q = $('set-quality'); if (q) q.value = s.quality || 'medium';
    const btn = $('btn-reset-progress'); if (btn) { btn.classList.remove('armed'); btn.textContent = 'СБРОСИТЬ ВЕСЬ ПРОГРЕСС'; }
  }

  showDeath(statsRows) {
    this.hideAllOverlays();
    this._renderStats($('death-stats'), statsRows);
    $('screen-death').classList.remove('hidden');
    this.setHudVisible(false);
  }

  // Финал в три фазы: последствия выбора → эпилог → статистика.
  // «Дальше» ведёт по фазам, «Пропустить» сразу открывает итоги (статистику).
  showVictory(endingId, statsRows) {
    this.hideAllOverlays();
    const ending = ENDINGS[endingId] || ENDINGS.destroy;
    const scr = $('screen-victory');
    if (scr) {
      scr.classList.remove('ending-destroy', 'ending-free', 'show-stats', 'show-epilogue');
      scr.classList.add(endingId === 'free' ? 'ending-free' : 'ending-destroy');
    }
    this._victoryId = endingId; this._victoryRows = statsRows;
    this.lastVictory = { id: endingId, rows: statsRows };
    this._renderStats($('victory-stats'), statsRows);
    this._setVictoryPhase(0);
    $('screen-victory').classList.remove('hidden');
    this.setHudVisible(false);
  }
  _setVictoryPhase(phase) {
    const scr = $('screen-victory'); if (!scr) return;
    const id = this._victoryId || 'destroy';
    const ending = ENDINGS[id] || ENDINGS.destroy;
    const epi = EPILOGUES[id] || EPILOGUES.destroy;
    const stats = phase >= 2;
    this._victoryPhase = stats ? 2 : phase;
    scr.classList.toggle('show-stats', stats);
    scr.classList.toggle('show-epilogue', !stats && phase === 1);
    const st = $('victory-stats'), next = $('victory-next-row'), act = $('victory-actions');
    if (st) st.classList.toggle('hidden', !stats);
    if (act) act.classList.toggle('hidden', !stats);
    if (next) { next.classList.toggle('hidden', stats); const nb = $('btn-victory-next'); if (nb) nb.textContent = phase === 0 ? 'ДАЛЬШЕ: ЭПИЛОГ' : 'ДАЛЬШЕ — ИТОГИ'; }
    const kicker = $('victory-kicker'), title = $('victory-title'), lines = $('victory-lines');
    if (stats) {
      if (kicker) kicker.textContent = 'ИТОГИ';
      if (title) title.textContent = ending.title;
      if (lines) { lines.innerHTML = ''; for (const ln of ending.lines) lines.appendChild(el('p', '', ln)); }
    } else if (phase === 1) {
      if (kicker) kicker.textContent = epi.kicker || 'ЭПИЛОГ';
      if (title) title.textContent = epi.title;
      if (lines) { lines.innerHTML = ''; for (const ln of epi.lines) lines.appendChild(el('p', '', ln)); }
    } else {
      if (kicker) kicker.textContent = 'КОНЦОВКА';
      if (title) title.textContent = ending.title;
      if (lines) { lines.innerHTML = ''; for (const ln of ending.lines) lines.appendChild(el('p', '', ln)); }
    }
  }
  victoryNext() {
    const p = this._victoryPhase == null ? 0 : this._victoryPhase;
    if (p >= 2) return;
    this._setVictoryPhase(p + 1);
  }
  // Совместимость: «Пропустить» и старые вызовы сразу открывают статистику.
  showVictoryStats() { this._setVictoryPhase(2); }

  // ===================== ПОСТАНОВОЧНЫЕ СЦЕНЫ =====================
  showCinematic(data) {
    const root = $('cinematic'); if (!root) return;
    this._cinematic = data || {};
    $('cinematic-kicker').textContent = data.kicker || '';
    $('cinematic-title').textContent = data.title || '';
    $('cinematic-text').textContent = data.text || '';
    const art = $('cinematic-art');
    if (art) {
      art.style.backgroundImage = data.art ? `url("${data.art}")` : 'none';
      art.style.display = data.art ? 'block' : 'none';
    }
    $('cinematic-progress').innerHTML = '<span></span>';
    root.classList.remove('hidden');
    this.setHudVisible(false);
  }
  setCinematicText(text, frac) {
    const t = $('cinematic-text'); if (t && t.textContent !== text) t.textContent = text;
    const bar = $('cinematic-progress')?.firstElementChild;
    if (bar) bar.style.width = `${Math.max(0, Math.min(1, frac || 0)) * 100}%`;
  }
  hideCinematic() { const c = $('cinematic'); if (c) c.classList.add('hidden'); this._cinematic = null; }

  _renderStats(container, rows) {
    if (!container) return;
    container.innerHTML = '';
    for (const [k, v] of rows || []) {
      const line = el('div', 'stat-line');
      line.appendChild(el('span', '', k));
      line.appendChild(el('b', '', String(v)));
      container.appendChild(line);
    }
  }

  setHudVisible(visible) {
    this.hudVisible = visible;
    const hud = $('hud');
    if (hud) hud.classList.toggle('hidden', !visible);
    if (!visible) {
      const boss = $('boss-hud'); if (boss) boss.classList.remove('visible');
      this.setPrompt(null);
    }
  }

  // ===================== HUD =====================
  updateHud(h) {
    if (!h) return;
    const setText = (id, t) => { const e = $(id); if (e && e.textContent !== String(t)) e.textContent = String(t); };
    const setW = (id, frac) => { const e = $(id); if (e) e.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`; };
    setW('hp-fill', h.hp / h.maxHp);
    setText('hp-text', `${Math.ceil(h.hp)} / ${h.maxHp}`);
    const regen = $('regen-indicator'); if (regen) regen.classList.toggle('active', !!h.regenerating);
    const hpFill = $('hp-fill'); if (hpFill) hpFill.classList.toggle('regenerating', !!h.regenerating);
    setW('stamina-fill', h.stamina / h.staminaMax);
    setText('stamina-text', `${Math.round(h.stamina)}%`);
    const sf = $('stamina-fill'); if (sf) sf.classList.toggle('exhausted', !!h.exhausted);
    const ss = $('stamina-state'); if (ss) ss.classList.toggle('active', !!h.exhausted);
    setText('souls-count', h.souls);
    setText('chests-count', `${h.chestsOpened}/${h.chestsTotal}`);
    setText('main-notes-count', `${h.mainNotes}/${h.totalMain}`);
    setText('weapon-name', h.weaponName || 'БЕЗ ОРУЖИЯ');
    setText('weapon-sub', h.weaponSub || '');
    setText('weapon-extra', h.weaponExtra || '');
    setText('medkit-count', `×${h.medkits}` + (h.wardCharges ? ` · оберег ×${h.wardCharges}/${h.wardMax || 2}` : ''));
    const objEl = $('objective'), objTxt = $('objective-text');
    if (objTxt) objTxt.textContent = h.objective || '';
    if (objEl) objEl.classList.toggle('hidden', !h.objective);
    const optEl = $('objective-optional'), optTxt = $('objective-optional-text');
    if (optTxt) optTxt.textContent = h.objectiveOptional || '';
    if (optEl) optEl.classList.toggle('hidden', !h.objectiveOptional);
    setText('fps-counter', `${h.fps} FPS`);
    setText('zone-name', h.zoneName || '');
    const zn = $('zone-name'); if (zn) zn.className = h.zoneClass || '';
    const hearing = $('hearing-indicator');
    if (hearing) {
      hearing.classList.toggle('active', !!h.hearingActive);
      if (h.hearingActive) {
        hearing.style.transform = `translate(${Math.sin(h.hearingAngle) * 74}px, ${-Math.cos(h.hearingAngle) * 74}px) rotate(${h.hearingAngle}rad)`;
      }
    }
    const boss = $('boss-hud');
    if (boss) {
      boss.classList.toggle('visible', !!h.bossVisible);
      if (h.bossVisible) {
        setText('boss-name', h.bossName || 'ХИМЕРА');
        setText('boss-sub', h.bossSub || '');
        setW('boss-fill', h.bossFrac);
      }
    }
    this._lastHud = h;
  }

  setPrompt(text) {
    const p = $('interact-prompt');
    if (!p) return;
    if (!text) { p.classList.add('hidden'); return; }
    p.innerHTML = text;
    p.classList.remove('hidden');
  }

  toast(text, ms = 2400) {
    const t = $('toast'); if (!t) return;
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  subtitle(text, ms = 2600, boss = true) {
    const s = $('subtitle'); if (!s) return;
    s.textContent = text;
    s.classList.toggle('boss', !!boss);
    s.classList.add('show');
    clearTimeout(this._subTimer);
    this._subTimer = setTimeout(() => s.classList.remove('show'), ms);
  }

  zoneCard(title, ms = 2300) {
    const z = $('zone-card'); const t = $('zone-card-title');
    if (!z || !t) return;
    t.textContent = title;
    z.classList.remove('hidden');
    requestAnimationFrame(() => z.classList.add('show'));
    clearTimeout(this._zoneTimer);
    this._zoneTimer = setTimeout(() => {
      z.classList.remove('show');
      setTimeout(() => z.classList.add('hidden'), 750);
    }, ms);
  }

  damageFlash(alpha = 1) {
    const d = $('damage-flash'); if (!d) return;
    d.style.opacity = String(alpha);
    clearTimeout(this._dmgTimer);
    this._dmgTimer = setTimeout(() => { d.style.opacity = '0'; }, 140);
  }

  screamer(text, flash = true) {
    const s = $('screamer-overlay'); if (!s) return;
    $('screamer-text').textContent = text || '';
    s.classList.remove('active', 'no-flash');
    void s.offsetWidth;
    if (!flash) s.classList.add('no-flash');
    s.classList.add('active');
    clearTimeout(this._screamTimer);
    this._screamTimer = setTimeout(() => s.classList.remove('active'), 480);
  }

  updateMusicLabel(on) {
    const b = $('btn-music'); if (b) b.textContent = on ? 'МУЗЫКА: ВКЛ [M]' : 'МУЗЫКА: ВЫКЛ [M]';
  }

  // ===================== ЖУРНАЛ =====================
  showJournal(archive, run) {
    this._journal.archive = archive;
    this._journal.run = run;
    this._journal.selected = null;
    $('modal-journal').classList.remove('hidden');
    this._renderJournal();
  }
  hideJournal() { $('modal-journal').classList.add('hidden'); }

  _noteZone(id, visited) {
    for (const z of ZONES) {
      if (visited && !visited.includes(z.id)) continue;
      if ((z.pickups || []).some((p) => p.ref === id && (p.kind === 'note' || p.kind === 'secret' || p.kind === 'memory'))) return z.zoneTitle;
      if (z.cache && (z.cache.memory === id || z.cache.secret === id)) return z.zoneTitle;
    }
    return '';
  }
  _loreZone(id) {
    for (const z of ZONES) {
      if ((z.lore || []).some((l) => l.id === id)) return z.zoneTitle;
    }
    return '';
  }

  _renderJournal() {
    const { archive, run } = this._journal;
    if (!archive) return;
    const archCount = (map, ids) => ids.filter((id) => map && map[id]).length;
    const tabs = [
      { id: 'main', label: `Основные ${archCount(archive.notes, MAIN_NOTE_IDS)}/${MAIN_NOTE_IDS.length}` },
      { id: 'optional', label: `Дополнительные ${archCount(archive.notes, OPTIONAL_NOTE_IDS)}/${OPTIONAL_NOTE_IDS.length}` },
      { id: 'secret', label: `Секретные ${archCount(archive.secret, SECRET_NOTE_IDS)}/${SECRET_NOTE_IDS.length}` },
      { id: 'memory', label: `Память ${archCount(archive.memory, MEMORY_IDS)}/${MEMORY_IDS.length}` },
      { id: 'lore', label: `Места ${archCount(archive.lore, LORE_IDS)}/${LORE_IDS.length}` },
    ];
    if (!this._journal.tab || !tabs.some((t) => t.id === this._journal.tab)) this._journal.tab = 'main';
    const tabsEl = $('journal-tabs'); tabsEl.innerHTML = '';
    for (const t of tabs) {
      const b = el('button', 'jtab' + (this._journal.tab === t.id ? ' active' : ''), t.label);
      b.type = 'button';
      b.addEventListener('click', () => { this._journal.tab = t.id; this._journal.selected = null; this._renderJournal(); });
      tabsEl.appendChild(b);
    }
    const tab = this._journal.tab;
    const arrMap = (arr) => Object.fromEntries((arr || []).map((id) => [id, true]));
    const rf = run ? run.flags : {};
    const visited = run && rf.visited ? rf.visited : null;
    let ids = [], archMap = {}, runMap = {};
    if (tab === 'main') { ids = MAIN_NOTE_IDS; archMap = archive.notes || {}; runMap = arrMap(rf.notes); }
    else if (tab === 'optional') { ids = OPTIONAL_NOTE_IDS; archMap = archive.notes || {}; runMap = arrMap(rf.notes); }
    else if (tab === 'secret') { ids = SECRET_NOTE_IDS; archMap = archive.secret || {}; runMap = arrMap(rf.secret); }
    else if (tab === 'memory') { ids = MEMORY_IDS; archMap = archive.memory || {}; runMap = arrMap(rf.memory); }
    else { ids = LORE_IDS; archMap = archive.lore || {}; runMap = arrMap(rf.lore); }
    if (tab === 'main' || tab === 'optional') {
      const src = tab;
      const filt = (m) => Object.fromEntries(Object.entries(m || {}).filter(([id]) => NOTES[id] && NOTES[id].cat === src));
      archMap = filt(archMap); runMap = filt(runMap);
    }
    const inRun = (id) => !!(runMap && runMap[id]);
    const inArch = (id) => !!(archMap && archMap[id]);
    const runMain = run ? run.flags.notes.filter((id) => NOTES[id] && NOTES[id].cat === 'main').length : 0;
    const runMem = run ? run.flags.memory.length : 0;
    const runSec = run ? run.flags.secret.length : 0;
    const runLore = run ? (run.flags.lore || []).length : 0;
    const runKeys = run ? (run.flags.keys || []).length : 0;
    const runRelics = run ? (run.flags.relics || []).length : 0;
    const ach = archive.achievements || {};
    const achLine = ach.crypt_keeper ? ' · достижение: «Хранитель крипты»' : '';
    $('journal-progress').textContent = `В забеге: основные ${runMain}/${MAIN_NOTE_IDS.length} · память ${runMem}/${MEMORY_IDS.length} · секретные ${runSec}/${SECRET_NOTE_IDS.length} · места ${runLore}/${LORE_IDS.length} · ключи ${runKeys}/${Object.keys(KEY_ITEMS).length} · реликвии ${runRelics}/${Object.keys(RELICS).length}${achLine}`;
    const missingMain = MAIN_NOTE_IDS.filter((id) => !inRun(id));
    // Подсказки без спойлеров: зоны показываем только для уже посещённых мест, финалы не называем.
    let hintText;
    if (tab === 'main') {
      const zones = [...new Set(missingMain.map((id) => this._noteZone(id, visited)).filter(Boolean))];
      hintText = 'Основные записки открывают путь дальше. Для прохождения не нужно собирать всё подземелье — только их.';
      if (missingMain.length && zones.length) hintText += ` Не найдено в пройденных местах: ${zones.join(', ')}.`;
      if (missingMain.length && visited && missingMain.some((id) => !this._noteZone(id, visited))) hintText += ' Часть записок ещё впереди.';
    } else if (tab === 'secret' || tab === 'memory') {
      hintText = 'Обрывки памяти и секретные документы не обязательны для простого прохождения. Они нужны тем, кто хочет понять больше и оставить Вальдхейму шанс.';
    } else if (tab === 'lore') {
      hintText = 'Осмотренные места показывают, как здесь жили до тебя. Они не нужны для прохождения, но раскрывают мир.';
    } else hintText = 'Дополнительные записки раскрывают мир и не открывают финал.';
    $('journal-hint').textContent = hintText;

    const listEl = $('journal-list'); listEl.innerHTML = '';
    let selectedId = this._journal.selected;
    const foundIds = ids.filter((id) => inRun(id) || inArch(id));
    const firstSelectable = selectedId && (inRun(selectedId) || inArch(selectedId)) ? selectedId : (foundIds.find(inRun) || foundIds[0] || null);
    this._journal.selected = firstSelectable;

    for (const id of ids) {
      const r = inRun(id), a = inArch(id);
      const meta = tab === 'memory' ? MEMORY[id] : tab === 'lore' ? LORE[id] : NOTES[id];
      const btn = el('button', 'jentry' + (!r && !a ? ' locked' : '') + (r ? ' in-run' : (a ? ' archive-only' : '')) + (id === this._journal.selected ? ' active' : ''));
      btn.type = 'button';
      if (r || a) {
        const titleSpan = el('span', '', meta.title);
        if (r) titleSpan.appendChild(el('span', 'jstatus', tab === 'lore' ? 'ОСМОТРЕНО' : 'СЕЙЧАС'));
        else titleSpan.appendChild(el('span', 'jstatus', 'АРХИВ'));
        btn.appendChild(titleSpan);
        const sub = tab === 'memory' ? 'Обрывок памяти' : tab === 'lore' ? `Осмотренное место${this._loreZone(id) ? ' · ' + this._loreZone(id) : ''}` : meta.author;
        btn.appendChild(el('small', '', sub + (r && a ? ' · есть в архиве' : '')));
        btn.addEventListener('click', () => { this._journal.selected = id; this._renderJournal(); });
      } else {
        const label = tab === 'secret' ? '??? — документ не найден' : tab === 'memory' ? '??? — память не восстановлена' : tab === 'lore' ? '??? — место не осмотрено' : '??? — запись не найдена';
        btn.appendChild(el('span', '', label));
        const z = tab === 'main' ? this._noteZone(id, visited) : tab === 'lore' ? (visited && visited.length ? this._loreZone(id) : '') : '';
        btn.appendChild(el('small', '', z ? `Поиск: ${z}` : (tab === 'main' ? 'Поиск в подземелье' : tab === 'lore' ? 'Где-то в подземелье' : 'Поиск в подземелье')));
      }
      listEl.appendChild(btn);
    }

    const textEl = $('journal-text'); textEl.innerHTML = '';
    if (this._journal.selected) {
      const id = this._journal.selected;
      const meta = tab === 'memory' ? MEMORY[id] : tab === 'lore' ? LORE[id] : NOTES[id];
      const r = inRun(id), a = inArch(id);
      textEl.appendChild(el('h3', '', meta.title));
      const metaLine = tab === 'memory' ? 'Обрывок памяти' : tab === 'lore' ? `Осмотренное место · ${this._loreZone(id) || ''}` : meta.author;
      textEl.appendChild(el('div', 'jmeta', metaLine + (r ? ' · есть в этом забеге' : (a ? ' · только в архиве прошлого забега' : ''))));
      textEl.appendChild(el('div', 'jbody', meta.text));
    } else {
      textEl.appendChild(el('div', 'journal-empty', 'Пока ничего не найдено. Записки, обрывки памяти и примечательные места ждут в комнатах подземелья — ищи, читай и осматривайся.'));
    }
  }

  // ===================== АЛТАРЬ =====================
  showAltar(data) {
    this._altarData = data;
    $('altar-title').textContent = data.title || 'АЛТАРЬ ДУШ';
    $('altar-info').textContent = `Души: ${data.souls} · покупок на алтаре: ${data.stockUsed}/${ALTAR_STOCK} · всего за забег: ${data.total}/${ALTAR_MAX_PURCHASES}`;
    const list = $('altar-list'); list.innerHTML = '';
    for (const up of data.upgrades) {
      const item = el('div', 'altar-item');
      const left = el('div');
      left.appendChild(el('div', 'a-name', `${up.name} — ${up.cost} душ`));
      left.appendChild(el('div', 'a-desc', up.desc));
      item.appendChild(left);
      let label = `Купить · ${up.cost}`;
      let disabled = false, ownedCls = false;
      if (up.owned) { label = 'КУПЛЕНО'; disabled = true; ownedCls = true; }
      else if (data.stockUsed >= ALTAR_STOCK) { label = 'АЛТАРЬ ИСЧЕРПАН'; disabled = true; }
      else if (data.total >= ALTAR_MAX_PURCHASES) { label = 'ЛИМИТ ЗАБЕГА'; disabled = true; }
      else if (data.souls < up.cost) { label = 'НЕ ХВАТАЕТ ДУШ'; disabled = true; }
      const b = el('button', 'a-btn' + (ownedCls ? ' owned' : ''), label);
      b.type = 'button';
      b.disabled = disabled;
      if (!disabled) b.addEventListener('click', () => { if (this.game) this.game.buyUpgrade(up.id); });
      item.appendChild(b);
      list.appendChild(item);
    }
    const svcBox = $('altar-services');
    if (svcBox) {
      svcBox.innerHTML = '';
      for (const sv of data.services || []) {
        const item = el('div', 'altar-item');
        const left = el('div');
        const extra = sv.id === 'ward' ? ` · заряды ${data.wardCharges || 0}/${sv.max || 2}` : '';
        left.appendChild(el('div', 'a-name', `${sv.name} — ${sv.cost} душ${extra}`));
        left.appendChild(el('div', 'a-desc', sv.desc));
        item.appendChild(left);
        let label = `Купить · ${sv.cost}`, disabled = false;
        if (sv.id === 'ward' && (data.wardCharges || 0) >= (sv.max || 2)) { label = 'ЗАРЯЖЕНО'; disabled = true; }
        else if (data.souls < sv.cost) { label = 'НЕ ХВАТАЕТ ДУШ'; disabled = true; }
        else if (sv.id === 'rest' && data.fullHp) { label = 'СИЛЫ ПОЛНЫ'; disabled = true; }
        const b = el('button', 'a-btn', label);
        b.type = 'button'; b.disabled = disabled;
        if (!disabled) b.addEventListener('click', () => { if (this.game) this.game.buyService(sv.id); });
        item.appendChild(b);
        svcBox.appendChild(item);
      }
    }
    $('modal-altar').classList.remove('hidden');
  }
  hideAltar() { $('modal-altar').classList.add('hidden'); }

  // ===================== ВОСПОМИНАНИЕ =====================
  showNarration(title, text, opts = {}) {
    const o = opts || {};
    const k = $('narration-kicker'), t = $('narration-title'), m = $('narration-meta'), b = $('narration-text');
    if (k) k.textContent = o.kicker || 'ОБРЫВОК ПАМЯТИ';
    if (t) t.textContent = title || '';
    if (m) { m.textContent = o.meta || ''; m.classList.toggle('hidden', !o.meta); }
    if (b) b.textContent = text || '';
    const modal = $('modal-narration');
    if (modal) { modal.classList.remove('hidden'); modal.dataset.kind = o.kicker || ''; }
  }
  hideNarration() { $('modal-narration').classList.add('hidden'); }

  // ===================== МИНИКАРТА =====================
  drawMinimap(zone, run, player, yaw, bossPos, bossVisible) {
    const cv = $('minimap');
    if (!cv || !zone) return;
    const ctx = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const sx = w / zone.w, sy = h / zone.h;
    ctx.fillStyle = '#080706';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < zone.h; y++) {
      for (let x = 0; x < zone.w; x++) {
        const i = y * zone.w + x;
        if (zone.grid[i] !== 1) continue;
        if (zone.secretMask && zone.secretMask[i]) {
          const si = zone.cellSecret ? zone.cellSecret[i] : -1;
          const sr = si >= 0 && zone.secretRooms ? zone.secretRooms[si] : null;
          const known = sr && run && run.flags && run.flags.discovered && run.flags.discovered.includes(sr.id);
          if (!known) continue;
          ctx.fillStyle = '#3a3026';
        } else ctx.fillStyle = '#2a221a';
        ctx.fillRect(x * sx, y * sy, Math.ceil(sx), Math.ceil(sy));
      }
    }
    // открытые сундуки? показываем неоткрытые
    if (run) {
      for (const ch of run.chestsPos || []) {
        if (!run.flags.chests.includes(ch.id)) {
          ctx.fillStyle = '#e8b84c';
          ctx.fillRect(ch.cx * sx - 1.5, ch.cy * sy - 1.5, 3.2, 3.2);
        }
      }
    }
    if (zone.content && zone.content.exit) {
      const ex = zone.content.exit;
      ctx.fillStyle = '#7fd6ff';
      ctx.beginPath();
      ctx.arc((ex.cx + 0.5) * sx, (ex.cy + 0.5) * sy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (zone.content && zone.content.backExit) {
      const ex = zone.content.backExit;
      ctx.fillStyle = '#e0a55a';
      ctx.beginPath();
      ctx.arc((ex.cx + 0.5) * sx, (ex.cy + 0.5) * sy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (zone.content) {
      for (const a of zone.content.altars) {
        ctx.fillStyle = '#7fe6ff';
        ctx.fillRect((a.cx + 0.5) * sx - 1.5, (a.cy + 0.5) * sy - 1.5, 3, 3);
      }
    }
    if (bossVisible && bossPos) {
      ctx.fillStyle = '#ff3a1a';
      ctx.beginPath();
      ctx.arc((bossPos.x / 3) * sx, (bossPos.z / 3) * sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    const px = (player.x / 3) * sx, py = (player.z / 3) * sy;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-yaw);
    ctx.fillStyle = '#7ef0a0';
    ctx.beginPath();
    ctx.moveTo(0, -4.5); ctx.lineTo(3, 3.5); ctx.lineTo(0, 1.8); ctx.lineTo(-3, 3.5); ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(200,160,90,0.25)';
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }

  showFatalError(msg) {
    const e = $('fatal-error');
    if (!e) return;
    e.textContent = msg;
    e.classList.remove('hidden');
  }
}
