import { CITY, has, CITY_BALANCE as B, pactKey, nextPact, sworn } from '../data/city.js?v=063';
import { RESCUE } from '../data/bells.js?v=063';

export function offer(g,exit) {
  const d=CITY[g.zoneId], f=g.run.flags;
  if (!d || d.options.some(([id])=>has(f,id))) return false;
  g.decision={d,exit};
  g.openNarration(d.title,typeof d.text==='function'?d.text(f):d.text);
  g.ui.showDecision(d.options,i=>resolve(g,i));
  return true;
}
export function resolve(g,index) {
  if(g.state!=='narration'||!g.decision)return;
  const {d,exit}=g.decision, r=g.run;
  if(index!==null && !d.options[index])return;
  g.decision=null;
  g.closeNarration();
  if(index===null)return;
  const [id]=d.options[index];
  r.flags.rewards.push(id);
  if(id==='brace')r.wardCharges=Math.max(r.wardCharges,B.ward);
  if(id==='wax')r.medkits=Math.min(g.medkitCap(),r.medkits+1);
  g.goToZone(exit.toZone,{from:'forward'});
  if(id==='trial'){
    const explain=()=>g.openNarration('III   /   Суд воды','— Ты приказал запереть нас поодиночке. Теперь дай нам слово.\n\nВернись к западной трубе школы, серебряному горну и восточному колоколу. На каждом узле нажми E. У трона мы ответим на твой Отзвук.\n\nМожно отказаться и пройти прямо к печати.');
    if(g.cinematic)g.cinematic.onDone=explain;else explain();
  }
}
export function canRescue(g){
  const w=g.warden,p=g.player;
  return w?.alive && w.answerUntil>g.run.time && Math.hypot(w.x-p.x,w.z-p.z)<=RESCUE.range && g.nav.lineOfSight(p.x,p.z,w.x,w.z);
}
export function rescue(g){
  if(!canRescue(g))return;
  const w=g.warden;
  g.run.flags.rewards.push(RESCUE.flag);
  g.enemies.splice(g.enemies.indexOf(w),1);
  w.alive=false; w.dispose(); g.warden=null;
  g.world.bells.warning.visible=g.world.bells.crown.visible=false;
  g.currentInteract=null;
  g.audio.bell(1);
  g.saveCheckpoint();
  g.openNarration('Отбой','Ты ударяешь по его нагруднику дважды. Ждёшь. Ещё два раза.\n\nВ щели забрала блестит вода. Он снимает шлем, подносит к нему ухо и впервые слышит взрослый голос дочери.\n\n— Тридцать один, папа. Все вышли.');
}
export function sign(g,pr){
  const f=g.run.flags, o=nextPact(f);
  if(!o || o.zone!==g.zoneId || pr.index!==o.index || Math.hypot(pr.x-g.player.x,pr.z-g.player.z)>2.8)return;
  f.rewards.push(pactKey(o));
  g.audio.bell(2); g.currentInteract=null; g.saveCheckpoint();
  g.openNarration(o.name,o.line);
}
export function answer(g){
  if(g.zoneId!==4 || !sworn(g.run.flags) || !g.boss?.active || !g.boss.isSealExposed() || g.run.echoReady>g.run.time)return false;
  const s=g.zone.content.props.find(o=>o.type==='seal');
  if(!s || Math.hypot(s.x-g.player.x,s.z-g.player.z)>B.sealRadius)return false;
  g.endGame('council');
  return true;
}
