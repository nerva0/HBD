import * as T from '../../vendor/three/three.module.min.js';
import { CELL } from '../data/config.js?v=063';
import { finish } from './materials.js?v=063';
import { Rng,hashSeed } from '../core/rng.js?v=063';

// Каменная аркада в высоких залах. Координаты опор общие для рендера, коллизий и атласа.
export function buildGallery(view,z) {
  const stone=finish('wall',0xb7aa9c,.02,.86);
  const bronze=finish('metal',0xe8a854,.48,.51);
  const iron=finish('metal',0x605049,.52,.56);
  const columns=[], cornices=[], sconces=[], arches=[], candles=[], lights=[], banners=[], bands=[];
  const rng=new Rng(hashSeed('vault:'+z.id));
  const content=z.content;
  const occupied=[content.spawn,content.exit,content.backExit,...content.pickups,...content.chests,
    ...content.enemies,...content.altars,...content.statues,...content.props,z.bossStart].filter(Boolean);
  for(const r of z.rooms) {
    if((z.id===6 && r.id==='hall') || r.isSecret || r.w<9 || r.h<8 || r.ceil<4) continue;
    const floor=r.elev||0, top=floor+r.ceil;
    const mid=r.x+Math.floor(r.w/2), span=Math.max(2,Math.floor(r.w*.26));
    const gap=r.h>=12 ? 4 : 3;
    for(let j=r.y+2;j<r.y+r.h-1;j+=gap){
      if(Math.abs(j-r.y-Math.floor(r.h/2))<1)continue;
      for(const side of [-1,1]){
        const i=mid+span*side;
        const x=(i+.5)*CELL, zz=(j+.5)*CELL;
        if(occupied.some(o=>Math.hypot(o.x-x,o.z-zz)<3.15)||view.solids.hit(x,zz,1.4)) continue;
        view.solids.add(x,zz,1.55,1.55,true);
        const h=r.ceil, base={x,z:zz};
        columns.push({...base,y:floor+h/2,sx:.53,sy:h,sz:.53});
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4;
          columns.push({x:x+.505*Math.sin(a),z:zz+.505*Math.cos(a),y:floor+h/2,sx:.13,sy:h-.68,sz:.13});
        }
        for(const [dy,w,d] of [[.14,.91,.28],[.35,.8,.16],[.53,.71,.21],[h-.66,.71,.27],[h-.38,.84,.21],[h-.12,.99,.24]]){
          columns.push({...base,y:floor+dy,sx:w,sz:w,sy:d});
        }
        for(const dy of [.67,1.95,h-.84])cornices.push({...base,y:floor+dy,sx:.68,sz:.68,sy:.085});
        const spring=top-Math.min(h*.42,3.8);
        for(let n=0;n<9;n++){
          const edge=t=>[x-side*span*CELL*t,spring+(top-spring-.16)*Math.sqrt(t)];
          const [a,b]=edge(n/9),[c,d]=edge((n+1)/9);
          arches.push({x:(a+c)/2,y:(b+d)/2,z:zz,sx:Math.hypot(c-a,d-b)+.02,sy:.32,sz:.48,rz:Math.atan2(d-b,c-a)});
        }
        if(h>6){
          banners.push({x:x-side*1.48,y:top-2.52,z:zz+.1,sx:1.55,sy:4.08});
          bands.push({x:x-side*1.18,y:top-.46,z:zz+.1,sx:2.55,sy:.08,sz:.08});
        }
        const bx=x-side*.72;
        sconces.push({x:bx,y:floor+1.48,z:zz,sx:.27,sy:.29,sz:.27});
        for(let k=-1;k<=1;k++){
          const height=.15+rng.float()*.34, pos={x:bx,z:zz+k*.14};
          candles.push({...pos,y:floor+1.61+height/2,sx:.058,sy:height,sz:.058});
          lights.push({...pos,y:floor+1.61+height,sx:.049,sy:.165,sz:.049});
        }
        view.glows.push({x:bx,y:floor+2,z:zz,size:2.8,color:0xff9a33,opacity:.76,phase:x,speed:5});
      }
    }
  }
  // Каменные цоколи, фриз и факельные ниши по внутреннему периметру комнат.
  for(const r of z.rooms){
    if(r.isSecret)continue;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const count=dx?r.h:r.w;
      for(let j=0;j<count;j++){
        const ix=r.x+(dx?dx>0?r.w-1:0:j),iz=r.y+(dz?dz>0?r.h-1:0:j);
        if(z.grid[(iz+dz)*z.w+ix+dx])continue;
        const x=(ix+.5)*CELL+dx*1.41,zz=(iz+.5)*CELL+dz*1.41;
        const base={x,z:zz,ry:dx?Math.PI/2:0},floor=r.elev||0;
        arches.push({...base,y:floor+.145,sx:3,sy:.29,sz:.21});
        bands.push({...base,y:floor+.32,sx:3,sy:.054,sz:.23});
        if(j%3===0) {
          arches.push({...base,y:floor+1.6,sx:.38,sy:2.6,sz:.34});
          for(const dy of [.4,2.77])bands.push({...base,y:floor+dy,sx:.49,sy:.17,sz:.4});
        }
        if(z.id===0 && r.id==='cell' && j!==Math.floor(count/2)){
          const a=x-dx*.29,b=zz-dz*.29;
          bands.push({...base,y:floor+1.58,sx:.42,sy:.68,sz:.19});
          sconces.push({x:a,z:b,y:floor+1.5,sx:.24,sz:.24,sy:.38});
          for(let m=-1;m<=1;m++){
            const t={x:a+dz*m*.13,z:b+dx*m*.13};
            candles.push({...t,y:floor+1.73,sx:.054,sy:.24,sz:.054});
            lights.push({...t,y:floor+1.94,sx:.059,sy:.18,sz:.059});
          }
          view.glows.push({x:a,y:floor+1.93,z:b,size:2.9,color:0xff9a38,opacity:.88,phase:a,speed:5});
        }
      }
    }
  }
  // Обрамление проходов между коридорами и залами.
  for(const r of z.rooms) {
    for(let ix=r.x;ix<r.x+r.w;ix++)for(let iz=r.y;iz<r.y+r.h;iz++){
      for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const ax=ix+dx,az=iz+dz;
        if(ax>=r.x && ax<r.x+r.w && az>=r.y && az<r.y+r.h)continue;
        if(z.grid[az*z.w+ax]!==1||z.secretMask[az*z.w+ax])continue;
        const x=(ix+.5+dx*.5)*CELL, zz=(iz+.5+dz*.5)*CELL, ry=dx?Math.PI/2:0;
        const y=(r.elev||0),spring=y+2.03;
        for(const side of [-1,1]){
          const a=x+side*dz*1.42,b=zz+side*dx*1.42;
          columns.push({x:a,y:y+1,z:b,sx:.17,sy:2,sz:.17});
          cornices.push({x:a,y:spring,z:b,sx:.22,sy:.17,sz:.22});
          view.solids.add(a,b,.31,.31,true);
        }
        for(let k=0;k<11;k++){
          const a=(k+.5)*Math.PI/11;
          arches.push({x:x+Math.cos(a)*1.42*(dx?0:1),z:zz-Math.cos(a)*1.42*(dx?1:0),
            y:spring+Math.sin(a)*.89,sx:.43,sy:.26,sz:.37,ry,rz:a-Math.PI/2});
        }
      }
    }
  }
  for(const t of content.torches){
    sconces.push({x:t.x,y:t.y2-.075,z:t.z,sx:.18,sz:.18,sy:.24});
    bands.push({x:t.x+t.wx*.1,y:t.y2-.44,z:t.z+t.wy*.1,sx:t.wx?.35:.15,sy:.12,sz:t.wy?.35:.15});
  }
  const cylinder=new T.CylinderGeometry(1,1,1,10);
  view._inst(cylinder,stone,columns,false);
  view._inst(cylinder,bronze,cornices,false);
  view._inst(new T.BoxGeometry(),stone,arches,false);
  view._inst(new T.BoxGeometry(),iron,bands,false);
  view._inst(new T.CylinderGeometry(1,.46,1,10),bronze,sconces,false);
  view._inst(cylinder,new T.MeshStandardMaterial({color:0xf2dda0}),candles,false);
  view._inst(new T.OctahedronGeometry(),new T.MeshBasicMaterial({color:0xffd376}),lights,false);
  const time={value:0};
  if(banners.length){
    const cloth=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time,base:{value:new T.Color(
      z.id===5?0x164456:z.id===7?0x542759:0x701f1a)}},
      vertexShader:`varying vec2 v;uniform float time;
        void main(){v=uv;vec3 p=position;
          p.z+=.068*sin(v.x*18.+.55*sin(time+v.y*3.))+.18*(1.-v.y)*sin(time*1.3+instanceMatrix[3].x+v.y*4.);
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);}`,
      fragmentShader:`varying vec2 v;uniform vec3 base;
        void main(){
          float x=abs(v.x-.5);
          if(v.y<x*.38+.019*sin(v.x*90.))discard;
          vec2 p=vec2(v.x-.5,(v.y-.58)*2.65);
          float d=length(p);
          float line=min(abs(d-.283),abs(x-.443));
          line=min(line,abs(abs(p.x)+abs(p.y)*.45-.17));
          float edge=1.-smoothstep(.007,.017,line);
          vec3 dye=mix(base,vec3(.69,.42,.18),edge);
          gl_FragColor=vec4((.68+.21*sin(v.x*18.)+.105*cos(v.y*330.))*dye,1.);
        }`});
    view._inst(new T.PlaneGeometry(1,1,14,9),cloth,banners,false);
  }
  // Один проход контактных теней на все предметы.
  const footprints=view.solids.list.map(a=>({x:a.x,z:a.z,y:.04,rx:-Math.PI/2,sx:a.rx*3.6+.7,sy:a.rz*3.6+.7}));
  const shade=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.008,.003,.002,.81*(1.-smoothstep(.09,.5,length(v-.5))));}`});
  view._inst(new T.PlaneGeometry(),shade,footprints);
  return time;
}
