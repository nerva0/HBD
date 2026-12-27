import * as T from '../../vendor/three/three.module.min.js';
import { SPIRITS, FAVOR } from '../data/city.js?v=063';

export function gain(run,n){
  run.favor=Math.min(FAVOR.full,(run.favor||0)+n);
}
export function invoke(g){
  const r=g.run, p=g.player, s=SPIRITS[r.spirit];
  if(!s){g.ui.toast('Выбери покровителя у алтаря душ',2200);return}
  if(r.favor<FAVOR.full){g.ui.toast('Копи силу за победы и парирования',1800);return}
  if(r.spirit==='life' && r.hp>=r.maxHp){g.ui.toast('Здоровье полное');return}
  if(r.spirit==='hound' && r.wardCharges>=s.charges){g.ui.toast('Оберег уже заряжен');return}
  if(r.spirit==='bear' && g.playerInSafeZone()){g.ui.toast('Выйди из круга алтаря');return}
  r.favor=0;
  if(r.spirit==='life')r.hp=Math.min(r.maxHp,r.hp+s.heal);
  if(r.spirit==='hound')r.wardCharges=s.charges;
  if(r.spirit==='horse'){
    r.stamina=r.staminaMax;r.exhausted=false;
    r.gallopUntil=r.time+s.duration;
    p.dodgeCooldown=0;
  }
  if(r.spirit==='bear'){
    const inside=e=>Math.hypot(e.x-p.x,e.z-p.z)<=s.range && g.nav.lineOfSight(p.x,p.z,e.x,e.z);
    for(const e of [...g.enemies])if(e.alive&&inside(e))e.takeDamage(s.damage,'hammer',g._enemyCtx());
    if(g.boss?.active&&inside(g.boss))g.boss.takeDamage(s.damage,'hammer',g._bossCtx());
  }
  g.audio.bell(2);
  g.fx.shockwave(new T.Vector3(p.x,p.y+.13,p.z),s.color,s.range||4,.65);
  g.ui.toast(s.name+' · '+s.skill);
  g.hudTimer=0;
}
