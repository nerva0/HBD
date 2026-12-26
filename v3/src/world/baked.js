import * as T from '../../vendor/three/three.module.min.js';
import { CELL } from '../data/config.js?v=063';

// RGB — рассеянный свет, A — затенение у кромок. Один сэмпл на фрагмент.
// Запекаем в координатах этажа однократно при сборке, без экранных проходов.
export function bakeLight(view,zone,materials){
  const n=6, w=zone.w*n,h=zone.h*n, scale=n/CELL;
  const pixels=new Uint8Array(w*h*4);
  const open=(x,y)=>x>=0&&x<zone.w&&y>=0&&y<zone.h&&zone.grid[y*zone.w+x];
  for(let j=0;j<zone.h;j++)for(let i=0;i<zone.w;i++){
    if(!open(i,j))continue;
    const west=open(i-1,j), east=open(i+1,j), north=open(i,j-1), south=open(i,j+1);
    for(let b=0;b<n;b++)for(let a=0;a<n;a++){
      const d=Math.min(west?n:a,east?n:n-1-a,north?n:b,south?n:n-1-b);
      pixels[((j*n+b)*w+i*n+a)*4+3]=255-Math.round(154*Math.exp(-d*.88));
    }
  }
  function patch(x,z,rx,rz,color,shade=0){
    x*=scale;z*=scale;rx*=scale;rz*=scale;
    for(let y=Math.max(0,Math.floor(z-rz));y<Math.min(h,z+rz);y++){
      for(let u=Math.max(0,Math.floor(x-rx));u<Math.min(w,x+rx);u++){
        const f=Math.max(0,1-((u+.5-x)/rx)**2-((y+.5-z)/rz)**2)**3;
        const k=(y*w+u)*4;
        if(color)for(let c=0;c<3;c++) pixels[k+c]=Math.min(255,pixels[k+c]+color[c]*f);
        if(shade) pixels[k+3]*=1-f*shade;
      }
    }
  }
  const tone=new T.Color(view.palette.torch).toArray().map(c=>c*152);
  for(const t of view.torchPositions)patch(t.x,t.z,5.5,5.5,tone);
  for(const a of view.solids.list){
    patch(a.x,a.z,a.rx+1.6,a.rz+1.6,null,.73);
    if(a.high)patch(a.x-.74,a.z+.56,a.rx+2.6,a.rz+2,null,.45);
  }
  for(const a of zone.content.altars)patch(a.x,a.z,4,4,[43,175,195]);
  const hall=zone.roomById.hall;
  if(zone.def.landmark && hall){
    const [x,z]=zone.def.landmark.map(v=>(v+.5)*CELL);
    for(const side of [-1,1])for(let i=-3;i<=3;i++){
      patch(x+side*(hall.w*CELL*.5-5),z+i*5.6,9,3.8,tone);
    }
  }
  const map=new T.DataTexture(pixels,w,h);
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  view._texDispose.push(map);
  for(const mat of materials){
    if(!mat.userData.masonry)continue;
    mat.irradiance.value=map;
    mat.worldScale.value.set(scale/w,scale/h);
  }
}
