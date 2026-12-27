import { level } from '../world/quay.js?v=063';
import { has, sworn, CITY_BALANCE } from '../data/city.js?v=063';
import { RESCUE, CHAPTERS, WARDEN, ECHO } from '../data/bells.js?v=063';

export function complete(run, id) {
  const spec = CHAPTERS[id];
  if (!spec) return true;
  if (id === 7) return has(run.flags, RESCUE.flag) || run.deadEnemies.includes(WARDEN.id);
  return spec.names.every((_, i) => run.flags.bells.includes(id + ':' + i));
}

export function objective(g) {
  const id = g.zoneId, f = g.run.flags, spec = CHAPTERS[id];
  if(id===9 && !complete(g.run,9)){
    const high=level(g.run)>g.player.y+.2;
    return 'Маяки '+f.bells.filter(k=>k.startsWith('9:')).length+'/2 · '+(high?'Вода! Беги на возвышение':'Держись высоких площадок');
  }
  if (id === 0) {
    if (!g.run.owned.includes('file')) return 'Подбери напильник в камере';
    if (!f.barriers.includes('b_cell')) return 'Перепили цепь у решётки';
  }
  if (id===8 && !complete(g.run,8)) return 'В башню · по желанию открой обе трубы для спасения Смотрителя';
  if (id===7 && g.warden) return complete(g.run,8)?'Прерви круг Отзвуком [R] вблизи и ответь [E] или победи':'Сразись или вернись за сигналом в школу';
  if (id===4 && sworn(f)) return 'При 25% здоровья Зверя дай Отзвук [R] у печати для Суда воды';
  if (id === 3 && !f.sealOpened) {
    if (!f.rewards.includes('repel_3')) return 'Заставь Химеру отступить';
    return 'Прикоснись к печати';
  }
  if (spec && !complete(g.run,id)) {
    if (id === 7) return spec.task;
    const count = spec.names.filter((_,i)=>f.bells.includes(id+':'+i)).length;
    return spec.task + ' · ' + count + '/' + spec.names.length;
  }
  if (id === 7 && !f.notes.includes('bell5')) return 'Прочти письмо у выхода';
  return g.zone.content.exit?.label || 'Реши судьбу Пятого зверя';
}

export function activate(g, node) {
  const id = g.zoneId, spec = CHAPTERS[id], f = g.run.flags;
  const key = id + ':' + node.index;
  if (f.bells.includes(key)) return;
  const n = spec.names.filter((_,i)=>f.bells.includes(id+':'+i)).length;
  if (spec.order && spec.order[n] !== node.index) {
    f.bells = f.bells.filter(k => !k.startsWith(id + ':'));
    g.audio.empty();
    g.ui.toast('Горны погасли. Порядок указан в записке у медного горна.', 3500);
  } else {
    f.bells.push(key);
    g.audio.bell?.(node.index);
    g.ui.toast(node.name + ' · ' + (n+1) + '/' + spec.names.length, 1600);
  }
  g.world.bells.sync(f);
  g.saveCheckpoint();
  if (complete(g.run,id)) g.openNarration('Отзвук', spec.reward);
}

export function castEcho(g) {
  if (!complete(g.run,5) || g.run.echoReady > g.run.time) return;
  const p = g.player;
  g.run.echoReady = g.run.time + (complete(g.run,6) ? ECHO.upgraded : ECHO.cooldown) - (has(g.run.flags,'tongue')?CITY_BALANCE.speed:0);
  g.echoTime = ECHO.duration;
  g.world.bells.pulse.position.set(p.x,p.y+.13,p.z);
  g.audio.bell?.(2);
  for (const e of g.enemies) {
    if (!e.alive || Math.hypot(e.x-p.x,e.z-p.z)>ECHO.range || !g.nav.lineOfSight(p.x,p.z,e.x,e.z)) continue;
    e.stagger = Math.max(e.stagger, ECHO.stagger);
    e.state = 'chase';
    e.hearNoise(p.x,p.z);
    if (e === g.warden) {
      if(e.shock>0 && complete(g.run,8)){
        e.answerUntil=g.run.time+RESCUE.window;
        e.stagger=RESCUE.window;
        g.ui.toast('Подойди и ответь Смотрителю [E]',3000);
      }
      e.shock = 0;
      e.nextShock = WARDEN.interval;
      g.world.bells.warning.visible = false;
    }
  }
}

export function makeWarden(e) {
  e.cfg = { ...e.cfg, hp:WARDEN.hp, damage:WARDEN.damage, speed:WARDEN.speed };
  e.maxHp = e.hp = WARDEN.hp;
  e.model.scale.multiplyScalar(WARDEN.scale);
  e.nextShock = WARDEN.interval;
  e.shock = 0;
  return e;
}

export function updateBells(g, dt) {
  if (g.echoTime > 0) {
    g.echoTime = Math.max(0,g.echoTime-dt);
    const pulse = g.world.bells.pulse;
    pulse.visible = g.echoTime > 0;
    pulse.scale.setScalar(ECHO.range*(1-g.echoTime/ECHO.duration));
    pulse.material.opacity = g.echoTime/ECHO.duration;
  }
  const e = g.warden;
  if (!e || !e.alive) return;
  const p = g.player, ring = g.world.bells.warning;
  if (e.shock > 0) {
    e.shock -= dt;
    ring.material.opacity = 1 - .6*e.shock/WARDEN.windup;
    if (e.shock <= 0) {
      ring.visible = false;
      const s = ring.position;
      if (Math.hypot(s.x-p.x,s.z-p.z) <= WARDEN.radius && g.nav.lineOfSight(s.x,s.z,p.x,p.z)) {
        g.damagePlayer(WARDEN.shock,s,'warden');
      }
      g.audio.bell?.(0);
      g.addCameraShake(.14,.2);
    }
  } else if (e.aggro && e.stagger <= 0 && (e.nextShock -= dt) <= 0) {
    e.nextShock = e.hp < WARDEN.hp/2 ? WARDEN.furyInterval : WARDEN.interval;
    e.shock = WARDEN.windup;
    ring.position.set(p.x,p.y+.08,p.z);
    ring.visible = true;
    g.audio.bell?.(1);
    g.ui.toast('Выйди из круга или прерви удар Отзвуком', 1500);
  }
}
