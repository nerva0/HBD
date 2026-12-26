// UI-контроллер: экраны, HUD, журнал, алтарь, настройки, миникарта, эффекты интерфейса.
import { NOTES, MEMORY, MAIN_NOTE_IDS, OPTIONAL_NOTE_IDS, SECRET_NOTE_IDS, MEMORY_IDS } from '../data/notes.js?v=042';
import { ENDINGS, ALTAR_STOCK, ALTAR_MAX_PURCHASES } from '../data/config.js?v=042';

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
    for (const id of ['screen-start', 'screen-pause', 'screen-settings', 'screen-death', 'screen-victory', 'modal-journal', 'modal-altar', 'modal-narration', 'modal-confirm-new']) {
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

  showVictory(endingId, statsRows) {
    this.hideAllOverlays();
    const ending = ENDINGS[endingId] || ENDINGS.destroy;
    const scr = $('screen-victory');
    if (scr) {
      scr.classList.remove('ending-destroy', 'ending-free');
      scr.classList.add(endingId === 'free' ? 'ending-free' : 'ending-destroy');
    }
    $('victory-title').textContent = ending.title;
    const lines = $('victory-lines');
    lines.innerHTML = '';
    for (const ln of ending.lines) lines.appendChild(el('p', '', ln));
    this._renderStats($('victory-stats'), statsRows);
    $('screen-victory').classList.remove('hidden');
    this.setHudVisible(false);
  }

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
    setText('medkit-count', `×${h.medkits}`);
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

  _renderJournal() {
    const { archive, run } = this._journal;
    if (!archive) return;
    const tabs = [
      { id: 'main', label: `Основные ${Object.keys(archive.notes || {}).filter((id) => NOTES[id] && NOTES[id].cat === 'main').length}/${MAIN_NOTE_IDS.length}`, count: MAIN_NOTE_IDS.length },
      { id: 'optional', label: `Дополнительные ${Object.keys(archive.notes || {}).filter((id) => NOTES[id] && NOTES[id].cat === 'optional').length}/${OPTIONAL_NOTE_IDS.length}`, count: OPTIONAL_NOTE_IDS.length },
      { id: 'secret', label: `Секретные ${Object.keys(archive.secret || {}).length}/${SECRET_NOTE_IDS.length}`, count: SECRET_NOTE_IDS.length },
      { id: 'memory', label: `Память ${Object.keys(archive.memory || {}).length}/${MEMORY_IDS.length}`, count: MEMORY_IDS.length },
    ];
    const tabsEl = $('journal-tabs'); tabsEl.innerHTML = '';
    for (const t of tabs) {
      const b = el('button', 'jtab' + (this._journal.tab === t.id ? ' active' : ''), t.label);
      b.type = 'button';
      b.addEventListener('click', () => { this._journal.tab = t.id; this._journal.selected = null; this._renderJournal(); });
      tabsEl.appendChild(b);
    }
    const tab = this._journal.tab;
    let ids = [];
    let foundMap = {};
    if (tab === 'main') { ids = MAIN_NOTE_IDS; foundMap = archive.notes || {}; }
    else if (tab === 'optional') { ids = OPTIONAL_NOTE_IDS; foundMap = archive.notes || {}; }
    else if (tab === 'secret') { ids = SECRET_NOTE_IDS; foundMap = archive.secret || {}; }
    else { ids = MEMORY_IDS; foundMap = archive.memory || {}; }

    const runMain = run ? run.flags.notes.filter((id) => NOTES[id] && NOTES[id].cat === 'main').length : 0;
    const runMem = run ? run.flags.memory.length : 0;
    const runSec = run ? run.flags.secret.length : 0;
    const ach = archive.achievements || {};
    const achLine = ach.crypt_keeper ? ' · достижение: «Хранитель крипты»' : '';
    $('journal-progress').textContent = `В забеге: основные ${runMain}/${MAIN_NOTE_IDS.length} · память ${runMem}/${MEMORY_IDS.length} · секретные ${runSec}/${SECRET_NOTE_IDS.length}${achLine}`;
    $('journal-hint').textContent = tab === 'main'
      ? 'Печать в тронный зал поддаётся, когда в текущем забеге собраны все основные записки и Зверь отступил в руинах. Вернуться в прошлые зоны можно через обратные порталы.'
      : tab === 'secret' || tab === 'memory'
        ? 'Для «Освобождения» в текущем забеге нужны все обрывки памяти и оба секретных материала.'
        : 'Дополнительные записки раскрывают мир, но не открывают финал.';

    const listEl = $('journal-list'); listEl.innerHTML = '';
    let selectedId = this._journal.selected;
    const foundIds = ids.filter((id) => foundMap[id]);
    const firstSelectable = selectedId && foundMap[selectedId] ? selectedId : (foundIds[0] || null);
    this._journal.selected = firstSelectable;

    for (const id of ids) {
      const isFound = !!foundMap[id];
      const meta = tab === 'memory' ? MEMORY[id] : NOTES[id];
      const btn = el('button', 'jentry' + (isFound ? '' : ' locked') + (id === this._journal.selected ? ' active' : ''));
      btn.type = 'button';
      if (isFound) {
        btn.appendChild(el('span', '', meta.title));
        btn.appendChild(el('small', '', tab === 'memory' ? 'Обрывок памяти' : meta.author));
        btn.addEventListener('click', () => { this._journal.selected = id; this._renderJournal(); });
      } else {
        btn.appendChild(el('span', '', tab === 'secret' ? '??? — секрет не найден' : tab === 'memory' ? '??? — память не восстановлена' : '??? — запись не найдена'));
        btn.appendChild(el('small', '', 'Поищи в подземелье'));
      }
      listEl.appendChild(btn);
    }

    const textEl = $('journal-text'); textEl.innerHTML = '';
    if (this._journal.selected) {
      const id = this._journal.selected;
      const meta = tab === 'memory' ? MEMORY[id] : NOTES[id];
      textEl.appendChild(el('h3', '', meta.title));
      textEl.appendChild(el('div', 'jmeta', tab === 'memory' ? 'Обрывок памяти' : `${meta.author}`));
      textEl.appendChild(el('div', 'jbody', meta.text));
    } else {
      textEl.appendChild(el('div', 'journal-empty', 'Пока ничего не найдено. Записки и обрывки памяти лежат в комнатах подземелья — ищи и читай.'));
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
    $('modal-altar').classList.remove('hidden');
  }
  hideAltar() { $('modal-altar').classList.add('hidden'); }

  // ===================== ВОСПОМИНАНИЕ =====================
  showNarration(title, text) {
    $('narration-title').textContent = title || 'ОБРЫВОК ПАМЯТИ';
    $('narration-text').textContent = text || '';
    $('modal-narration').classList.remove('hidden');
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
