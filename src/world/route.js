import { CELL, PLAYER_RADIUS } from '../data/config.js?v=063';

export function known(z,flags,i) {
  if(!z.grid[i]) return false;
  if(!z.secretMask[i]) return true;
  return flags.discovered.includes(z.secretRooms[z.cellSecret[i]]?.id);
}

// Подсказка маршрута учитывает габариты героя и не раскрывает тайные комнаты.
export function routeTo(g,target) {
  const {zone:z,nav,run,player:p}=g, step=CELL/5, w=z.w*5,h=z.h*5;
  const start=Math.floor(p.z/step)*w+Math.floor(p.x/step);
  const queue=new Int32Array(w*h), prev=new Int32Array(w*h).fill(-1);
  let head=0,tail=1,best=-1,dist=Infinity;
  prev[start]=start;
  queue[0]=start;
  while(head<tail){
    const i=queue[head++],x=(i%w+.5)*step, y=(Math.floor(i/w)+.5)*step;
    const d=(target.x-x)**2+(target.z-y)**2;
    if(d<dist) { best=i;dist=d; }
    if(d<step*step*.5)break;
    for(let k=0;k<4;k++){
      const n=i+(k===0?-1:k===1?1:k===2?w:-w);
      if(prev[n]!==-1)continue;
      const nx=(n%w+.5)*step,nz=(Math.floor(n/w)+.5)*step;
      if(!known(z,run.flags,Math.floor(nz/CELL)*z.w+Math.floor(nx/CELL)))continue;
      if(nav.isWallAt(nx,nz,PLAYER_RADIUS))continue;
      queue[tail++]=n;
      prev[n]=i;
    }
  }
  if(best<0 || dist>2.58**2)return null;
  const path=[];
  while(best!==start){
    path.push({x:(best%w+.5)*step,z:(Math.floor(best/w)+.5)*step});
    best=prev[best];
  }
  path.push({x:p.x,z:p.z});
  return path.reverse();
}

export function updateRoute(g) {
  if(!g.marker)return;
  const {player:p,marker:m}=g;
  if(Math.hypot(p.x-m.x,p.z-m.z)<1.9){ g.marker=null; return; }
  const i=Math.floor(p.x/CELL)+Math.floor(p.z/CELL)*g.zone.w;
  if(m.cell!==i || m.open!==g.run.flags.barriers.length) {
    m.cell=i;
    m.open=g.run.flags.barriers.length;
    m.path=routeTo(g,m);
  }
  if(!m.path)return;
  let closest=0,dist=Infinity;
  for(let j=0;j<m.path.length;j++) {
    const d=Math.hypot(m.path[j].x-p.x,m.path[j].z-p.z);
    if(d<dist){dist=d;closest=j;}
  }
  m.next=closest;
}
