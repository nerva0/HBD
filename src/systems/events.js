// Случайные события зон 0.5.0: детерминированы сидом забега, не ломают сюжетные предметы и финалы.
import * as THREE from '../../vendor/three/three.module.min.js';
import { hashSeed, Rng } from '../core/rng.js?v=044';
import { ALTAR_SAFE_RADIUS, CELL } from '../data/config.js?v=044';
import { Enemy } from '../entities/enemies.js?v=044';

export class RandomEvents {
  constructor(game) {
    this.game = game;
    this.timer = 0;
  }

  // Вызывается при входе в зону (один раз на зону за забег).
  onEnterZone(zoneId) {
    const g = this.game, run = g.run;
    const def = g.zoneDef || {};
    if (!run || zoneId === 4 || def.palette === 'throne') return null;
    const key = `evt_${zoneId}`;
    const done = run.flags.events || (run.flags.events = []);
    if (done.includes(key + '_cold') || done.includes(key + '_tremor') || done.includes(key + '_whisper') || done.includes(key + '_shade')) return null;
    const rng = new Rng(hashSeed(`events|${run.seed}|${zoneId}|${done.length}`));
    const first = zoneId === 0;
    const chance = first ? 0.45 : 0.65;
    if (!rng.chance(chance)) return null;
    const pool = first ? ['tremor', 'whisper'] : (def.palette === 'garrison' ? ['tremor', 'whisper', 'cold'] : ['tremor', 'cold', 'whisper', 'shade']);
    const pick = pool[Math.floor(rng.float() * pool.length)];
    return this.trigger(pick, zoneId, rng);
  }

  trigger(kind, zoneId, rng = null) {
    const g = this.game, run = g.run;
    if (!run || !g.zone) return null;
    const r = rng || new Rng(hashSeed(`force-event|${kind}|${run.seed}|${zoneId}`));
    const tag = `evt_${zoneId}_${kind}`;
    if (run.flags.events.includes(tag)) return null;
    if (kind === 'cold') {
      run.flags.events.push(tag);
      g.tempMods = g.tempMods || {};
      g.tempMods.lanternMul = 0.48;
      g.tempMods.coldTimer = 24;
      g.applyLighting();
      g.ui.toast('Ледяной сквозняк: фонарь тускнеет на время.', 2600);
      g.audio.whisper(g.player);
      g.hudTimer = 0;
      return tag;
    }
    if (kind === 'tremor') {
      run.flags.events.push(tag);
      g.addCameraShake(0.45, 0.6);
      const gy = g.nav && g.nav.heightAt ? g.nav.heightAt(g.player.x, g.player.z) : 0;
      g.fx.burst(new THREE.Vector3(g.player.x, gy + 3.2, g.player.z), 0xb9a487, 14, 3.8, 0.7);
      g.audio.breakWall(0.35);
      g.ui.toast('Гул в глубине: с потолка сыплется каменная крошка.', 2500);
      g.hudTimer = 0;
      return tag;
    }
    if (kind === 'whisper') {
      run.flags.events.push(tag);
      g.audio.whisper(g.player);
      g.audio.whisper({ x: g.player.x + 3, z: g.player.z - 2 });
      g.ui.subtitle('…ЭТО НЕ ТЫ… ЭТО ОН СМОТРИТ ТВОИМИ ГЛАЗАМИ…', 2600, false);
      return tag;
    }
    if (kind === 'shade') {
      // Дополнительная Тень в стороне от игрока; не сюжетный враг, даёт души.
      const candidateCells = g.zone.floorCells.filter((c) => {
        if (g.nav.isBlockedCell(c.x, c.y)) return false;
        if (g.zone.secretMask && g.zone.secretMask[c.y * g.zone.w + c.x]) return false;
        const x = c.x * CELL + CELL / 2, z = c.y * CELL + CELL / 2;
        const d = Math.hypot(x - g.player.x, z - g.player.z);
        if (d < 8 || d > 24) return false;
        if (g.isNearAltar(x, z, ALTAR_SAFE_RADIUS * 0.5)) return false;
        return true;
      });
      if (!candidateCells.length) return null;
      const cell = candidateCells[Math.floor(r.float() * candidateCells.length)];
      const id = `evt_shade_${zoneId}_${run.seed}`;
      if (g.run.deadEnemies.includes(id)) return null;
      if (g.enemies.some((e) => e.id === id)) return null;
      const spx = cell.x * CELL + CELL / 2, spz = cell.y * CELL + CELL / 2;
      const sp = { id, x: spx, z: spz, y: g.nav.heightAt ? g.nav.heightAt(spx, spz) : 0 };
      const e = new Enemy(sp, 'shadow');
      g.scene.add(e.model);
      g.enemies.push(e);
      run.flags.events.push(tag);
      g.fx.burst(new THREE.Vector3(sp.x, sp.y + 1.0, sp.z), 0xa47bff, 12, 3.2, 0.7);
      g.audio.enemyAlert('shadow', sp);
      g.ui.toast('Тень отделяется от стены…', 2300);
      return tag;
    }
    return null;
  }

  update(dt) {
    const g = this.game;
    if (g.tempMods && g.tempMods.coldTimer > 0) {
      g.tempMods.coldTimer -= dt;
      if (g.tempMods.coldTimer <= 0) {
        g.tempMods.lanternMul = 1;
        g.applyLighting();
        g.ui.toast('Фонарь снова разгорается.', 1600);
      }
    }
  }
}
