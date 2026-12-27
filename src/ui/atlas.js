import { nextPact } from '../data/city.js?v=063';
import { ROUTE } from '../data/bells.js?v=063';
import { CELL } from '../data/config.js?v=063';
import { ZONE_BY_ID } from '../data/zones.js?v=063';
import { objective } from '../systems/bells.js?v=063';
import { known,updateRoute } from '../world/route.js?v=063';
const $=id=>document.getElementById(id);

function frame(ctx,w,h) {
  ctx.fillStyle='#061116';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#173139';ctx.lineWidth=1;
  ctx.beginPath();
  for(let x=10;x<w;x+=40){ctx.moveTo(x,0);ctx.lineTo(x,h);}
  for(let y=20;y<h;y+=40){ctx.moveTo(0,y);ctx.lineTo(w,y);}
  ctx.stroke();
  ctx.strokeStyle='#927345';ctx.strokeRect(7,7,w-14,h-14);
  ctx.strokeStyle='#55482e';ctx.strokeRect(13,13,w-26,h-26);
  for(const x of [10,w-10])for(const y of [10,h-10]){
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);ctx.fillStyle='#e7c288';ctx.fillRect(-6,-6,12,12);ctx.restore();
  }
  ctx.save();ctx.translate(w-73,83);ctx.strokeStyle='#90764b';
  ctx.beginPath();ctx.arc(0,0,29,0,Math.PI*2);ctx.stroke();
  for(let j=0;j<8;j++){
    ctx.rotate(Math.PI/4);
    ctx.beginPath();ctx.moveTo(-5,0);ctx.lineTo(0,j%2?-38:-21);ctx.lineTo(5,0);
    ctx.fillStyle=j%2?'#b99561':'#65573c';ctx.fill();
  }
  ctx.font='16px Georgia';ctx.textAlign='center';ctx.fillStyle='#ffdc99';ctx.fillText('С',0,-44);ctx.restore();
}

export function drawAtlas(g,message='') {
  const {zone:z,player:p,run:{flags:f}}=g;
  $('atlas-name').textContent=z.name;
  const pact=nextPact(f);
  $('atlas-task').textContent=objective(g)+(pact?' · Суд воды — '+pact.name:'');
  $('atlas-route').replaceChildren(...ROUTE.map(id=>{
    const row=document.createElement('li');
    row.textContent=ZONE_BY_ID[id].name;
    if(id===z.id)row.className='current';
    return row;
  }));
  const cv=$('atlas-map'),ctx=cv.getContext('2d'),W=cv.width,H=cv.height;
  const s=Math.min((W-144)/z.w,(H-124)/z.h),ox=(W-z.w*s)/2,oy=(H-z.h*s)/2;
  frame(ctx,W,H);
  ctx.save();ctx.translate(ox,oy);
  const c=z.content;
  const floor=new Path2D();
  for(let i=0;i<z.grid.length;i++){
    if(known(z,f,i))floor.rect(i%z.w*s,Math.floor(i/z.w)*s,s+.4,s+.4);
  }
  ctx.lineWidth=6;ctx.strokeStyle='#ac8652';ctx.stroke(floor);
  const wash=ctx.createLinearGradient(0,0,z.w*s,z.h*s);
  wash.addColorStop(0,'#1f3842');wash.addColorStop(.5,'#40616a');wash.addColorStop(1,'#213941');
  ctx.fillStyle=wash;ctx.fill(floor);
  ctx.save();ctx.clip(floor);
  ctx.fillStyle='#071720b3';
  for(const a of g.nav.solids.list){
    ctx.fillRect((a.x-a.rx)/CELL*s,(a.z-a.rz)/CELL*s,a.rx*2*s/CELL,a.rz*2*s/CELL);
  }
  ctx.restore();
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.shadowColor='#03080b';ctx.shadowBlur=4;
  function label(item,text,color,size=21,dy=0) {
    const x=item.x/CELL*s,y=item.z/CELL*s+dy;
    ctx.fillStyle=color;ctx.font='bold '+size+'px Georgia';
    ctx.strokeStyle='#061015dd';ctx.lineWidth=3;
    ctx.strokeText(text,x,y);ctx.fillText(text,x,y);
  }
  for(const r of z.rooms) {
    if(r.isSecret&&!f.discovered.includes(r.id))continue;
    ctx.fillStyle='#dfecedc9';ctx.font='15px Georgia';
    ctx.fillText(r.name,(r.x+r.w*.5)*s,(r.y+.65)*s,(r.w-.5)*s);
  }
  updateRoute(g);
  const path=g.marker?.path;
  if(path){
    ctx.save();ctx.lineJoin='round';ctx.beginPath();
    for(const n of path.slice(g.marker.next))ctx.lineTo(n.x/CELL*s,n.z/CELL*s);
    ctx.strokeStyle='#081317';ctx.lineWidth=6;ctx.stroke();
    ctx.strokeStyle='#ffda78';ctx.lineWidth=3;ctx.setLineDash([6,4]);ctx.stroke();ctx.restore();
  }
  for(const a of c.altars)label(a,'✧','#74ecff',32);
  for(const ch of c.chests)if(!f.chests.includes(ch.id))label(ch,'▪','#fdcb73',32);
  for(const pk of c.pickups)if(!f.pickups.includes(pk.id)&&(!pk.secretRoom||f.discovered.includes(pk.secretRoom)))label(pk,pk.kind==='weapon'?'†':'•','#fff3d4',25);
  for(const b of c.barriers)if(!f.barriers.includes(b.id))label(b,'×','#ff624d',30);
  for(const pr of c.props)if(pr.type==='resonator'){
    const done=f.bells.includes(z.id+':'+pr.index);
    if(pact?.zone===z.id&&pr.index===pact.index){label(pr,'✦','#ffd87e',32);label(pr,'Клятва','#fffccc',16,-21);continue}
    label(pr,done?'✓':'◆',done?'#65ffc4':'#ff99bd',26);
    label(pr,pr.name.replace('Повернуть вентиль западной трубы','Запад').replace('Повернуть вентиль восточной трубы','Восток'),'#ffeecc',16,-21);
  }
  if(c.exit)label(c.exit,'ВЫХОД','#88e5ff',16,13);
  if(c.backExit)label(c.backExit,'НАЗАД','#ffd18a',16,16);
  if(g.marker)label(g.marker,'⚑','#ffdb70',34,-10);
  ctx.translate(p.x/CELL*s,p.z/CELL*s);ctx.rotate(-p.yaw);
  ctx.fillStyle='#73ffd1';
  ctx.beginPath();ctx.moveTo(0,-14);ctx.lineTo(9,11);ctx.lineTo(0,6);ctx.lineTo(-9,11);ctx.closePath();ctx.stroke();ctx.fill();
  ctx.restore();
  $('atlas-info').textContent=message || (path?'До метки по пути ≈ '+Math.round((path.length-1-g.marker.next)*CELL/5)+' м · ПКМ снять':'ЛКМ по карте — проложить маршрут');
  cv.onclick=event=>{
    const r=cv.getBoundingClientRect();
    const x=((event.clientX-r.left)*W/r.width-ox)/s, y=((event.clientY-r.top)*H/r.height-oy)/s;
    if(x<0||y<0||x>=z.w||y>=z.h||!known(z,f,Math.floor(y)*z.w+Math.floor(x))) {
      $('atlas-info').textContent='Выбери точку на открытом участке карты';return;
    }
    g.marker={x:x*CELL,z:y*CELL};
    updateRoute(g);
    if(g.marker&&!g.marker.path){g.marker=null;drawAtlas(g,'Путь закрыт. Проверь преграды.');return;}
    drawAtlas(g);
  };
  cv.oncontextmenu=event=>{event.preventDefault();g.marker=null;drawAtlas(g);};
}
