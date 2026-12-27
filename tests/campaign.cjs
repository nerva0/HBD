// Playwright page on a fresh profile. Drive the actual fixed-step simulation. No world edits.
module.exports=async (page,ending="destroy")=>{
 await page.click('#btn-start');
 await page.waitForFunction(()=>window.__HBD__?.run);
 return page.evaluate(async ending=>{
  const pact=ending==='council',free=ending==='free';
  const {routeTo}=await import('/src/world/route.js?v=063');
  const g=window.__HBD__,p=g.player,keys=g.input.keys,log=[];
  g.skipCinematic();
  const dist=t=>Math.hypot(t.x-p.x,t.z-p.z);
  const look=t=>p.yaw=Math.atan2(p.x-t.x,p.z-t.z);
  function tick(n=1){
    for(let i=0;i<n;i++){
      if(g.state==='cinematic')g.skipCinematic();
      if(g.decision)g.onKey((g.zoneId===6||g.zoneId===7&&pact)?'Digit1':'Digit2');
      if(g.state==='narration')g.closeNarration();
      if(g.state==='cinematic')g.skipCinematic();
      if(g.state==='narration'&&!g.decision)g.closeNarration();
      if(g.state==='victory')return;
      if(g.state!=='playing')throw Error(g.state);
      g.stepSim(1/60);
    }
  }
  function walk(target,limit=1.9,duel=false){
    let route=[],block=0;
    for(let n=0;n<1500;n++){
      keys.clear();
      if(g.state==='cinematic')g.skipCinematic();
      if(g.state==='narration'&&!g.decision)g.closeNarration();
      if(g.state==='victory')return;
      if(g.run.hp<55 && g.run.medkits)g.onKey('KeyF');
      const b=g.boss;
      if(g.run.hp<65 && g.run.spirit==='life')g.onKey('KeyG');
      if(duel && g.zoneId===4 && (pact||free) && b?.isSealExposed()){
        const seal=g.zone.content.props.find(x=>x.type==='seal');
        if(dist(seal)<3.3)g.onKey(pact?'KeyR':'KeyE');
        else {look(seal);keys.add('KeyW');keys.add('ShiftLeft')}
        tick(4);continue;
      }
      const foes=g.enemies.filter(e=>e.alive);
      if(b?.active&&!['retreat','dying'].includes(b.state))foes.push(b);
      const e=foes.filter(x=>dist(x)<2.25 && g.nav.lineOfSight(p.x,p.z,x.x,x.z)).sort((a,b)=>dist(a)-dist(b))[0];
      if(duel && ((g.zoneId===3&&g.run.flags.rewards.includes('repel_3'))||b?.state==='dying'||(g.zoneId===7&&!g.warden)))return;
      if(e && g.run.weapon && !g.playerInSafeZone()){
        look(e);
        if(pact && e===g.warden){
          if(e.shock>0){g.onKey('KeyR');tick();g.onKey('KeyE')}
          else if(e.state==='windup' && e.timer<.18)g.onKey('KeyC');
          tick(4);continue;
        }
        if(e!==b)g.onKey('KeyR');
        if(b===e && b.state==='windup' && b.timer<.18 && p.dodgeCooldown<=0)g.onKey('Space');
        else g.playerAttack();
        tick(5);continue;
      }
      if(duel){
        target=g.warden||b;
        if(!target?.active && !g.warden){tick(6);continue}
      } else if(dist(target)<=limit){tick();return}
      if(!route.length||n%24===0){
        route=routeTo(g,target)||[];
        if(!route.length && !duel)throw Error('no route '+JSON.stringify(target));
      }
      while(route.length && dist(route[0])<.24)route.shift();
      look(route[0]||target); keys.add('KeyW');
      const x=p.x,z=p.z;
      tick(4);
      if(Math.hypot(p.x-x,p.z-z)<.03)block++;else block=0;
      if(block>45)throw Error('blocked '+JSON.stringify([target.x,target.z,route[0]]));
    }
    throw Error('timeout '+target?.id);
  }
  function use(o){walk(o,o.type==='seal'?2.65:1.9);g.onKey('KeyE');tick(2)}
  function portal(){
    const id=g.zoneId;
    use(g.zone.content.exit);
    log.push([id,Math.round(g.run.time),g.run.hp,g.run.deadEnemies.length,g.state]);
    if(g.zoneId===id)throw Error('portal '+g.currentInteract?.type);
  }
  const pick=ref=>use(g.zone.content.pickups.find(o=>o.ref===ref));
  const node=i=>use(g.zone.content.props[i]);
  try{
    pick('file');walk(g.zone.content.barriers[0],2.65);
    keys.add('KeyE');tick(84);keys.clear();if(free)pick("mem_ring");portal();
    node(0);node(1);portal();
    pick('hammer');if(free)for(const id of ['m1','m2','m3'])pick(id);portal();
    node(0);node(2);node(1);portal();
    if(free)for(const id of ['m4','m5','m6','mem_decree','s1'])pick(id);
    portal();
    if(pact){node(0);node(1)}
    portal();
    walk(null,0,true);portal();
    if(pact){
      const back=()=>{const t=g.zone.content.backExit;walk(t);look(t);tick();g.onKey('KeyE');tick(2)};
      back();back();node(0);back();back();node(2);back();back();node(1);
      for(let i=0;i<6;i++)portal();
    }
    node(0);node(1);portal();
    pick('katana');
    if(free){
      pick('m7');pick('m8');
      for(const s of g.zone.content.statues)use(s);
      use(g.zone.content.cache);
    }
    walk(null,0,true);walk(g.zone.content.altars[0]);g.onKey('KeyE');
    if(g.state!=='altar')throw Error('altar');
    g.chooseSpirit('life');g.buyUpgrade('damage');g.buyUpgrade('hp');g.buyService('rest');g.buyService('ward');g.buyService('ward');g.closeAltar();
    use(g.zone.content.barriers[0]);portal();
    walk(null,0,true);tick(135);
    log.push([g.state,g.archive.endings,Math.round(g.run.time),g.run.hp,g.run.deadEnemies.length]);
  }catch(e){log.push([e.message,g.zoneId,p.x,p.z,g.run.hp,g.run.weapon,g.warden?.hp,g.boss?.hp,g.run.flags.rewards,g.run.flags.bells]);}
  return log;
 },ending);
}
