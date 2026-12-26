import { ROUTE } from '../data/bells.js';
import { CELL } from '../data/config.js?v=043';
import { ZONE_BY_ID } from '../data/zones.js?v=043';
import { objective } from '../systems/bells.js';

export function drawAtlas(g) {
  const {zone:z,player:p,run:{flags:f}} = g;
  const $ = id=>document.getElementById(id);
  $('atlas-name').textContent=z.name;
  $('atlas-task').textContent=objective(g);
  $('atlas-route').replaceChildren(...ROUTE.map(id=>{
    const row=document.createElement('li');
    row.textContent=ZONE_BY_ID[id].name;
    if(id===z.id) row.className='current';
    return row;
  }));
  const cv=$('atlas-map'), ctx=cv.getContext('2d');
  const s=Math.min((cv.width-70)/z.w,(cv.height-70)/z.h);
  ctx.clearRect(0,0,cv.width,cv.height);
  ctx.save();
  ctx.translate((cv.width-z.w*s)/2,(cv.height-z.h*s)/2);
  for(let i=0;i<z.grid.length;i++){
    if(!z.grid[i])continue;
    const secret=z.secretRooms[z.cellSecret[i]];
    if(secret&&!f.discovered.includes(secret.id))continue;
    ctx.fillStyle=secret?'#554834':'#24404a';
    ctx.fillRect(i%z.w*s,Math.floor(i/z.w)*s,s+.5,s+.5);
  }
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.shadowColor='#03080b';ctx.shadowBlur=5;
  function label(item,text,color,size=21,dy=0) {
    ctx.fillStyle=color;
    ctx.font='bold '+size+'px Georgia';
    ctx.fillText(text,item.x/CELL*s,item.z/CELL*s+dy);
  }
  const c=z.content;
  for(const a of c.altars) label(a,'✧','#74ecff',32);
  for(const ch of c.chests) if(!f.chests.includes(ch.id))label(ch,'▪','#fdcb73',32);
  for(const pk of c.pickups) if(!f.pickups.includes(pk.id)&&(!pk.secretRoom||f.discovered.includes(pk.secretRoom)))label(pk,'•','#fff3d4',25);
  for(const b of c.barriers) if(!f.barriers.includes(b.id))label(b,'×','#ff624d',30);
  for(const pr of c.props) if(pr.type==='resonator'){
    const done=f.bells.includes(z.id+':'+pr.index);
    label(pr,done?'✓':'◆',done?'#65ffc4':'#ff99bd',26);
    label(pr,pr.name,'#ffeecc',17,-24);
  }
  if(c.exit)label(c.exit,'ВЫХОД','#88e5ff',18);
  if(c.backExit)label(c.backExit,'НАЗАД','#ffd18a',18);
  ctx.translate(p.x/CELL*s,p.z/CELL*s);
  ctx.rotate(-p.yaw);
  ctx.fillStyle='#73ffd1';
  ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(10,12);ctx.lineTo(0,7);ctx.lineTo(-10,12);ctx.fill();
  ctx.restore();
}
