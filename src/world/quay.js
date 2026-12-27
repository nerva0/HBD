import * as T from '../../vendor/three/three.module.min.js';
import { finish } from './materials.js?v=063';
import { CELL } from '../data/config.js?v=063';
import { FLOOD as F } from '../data/bells.js?v=063';
import { has } from '../data/city.js?v=063';

export function level(run){
  const k=.5-.5*Math.cos((run.floodTime||0)*2*Math.PI/F.period);
  return F.bottom+(F.crest-F.bottom)*k-(has(run.flags,'brace')?F.drain:0);
}
export function tide(g,dt){
  const r=g.run;
  r.floodTime=(r.floodTime||0)+dt;
  const h=level(r);
  g.world.sea.position.y=h;
  if(h-g.player.y>F.depth && r.time>=(r.nextWave||0)){
    r.nextWave=r.time+F.interval;
    g.damagePlayer(F.damage,null,'wave');
  }
}
export function waterfront(world,z){
  const posts=[],rails=[],cores=[],roofs=[],windows=[],stone=[],caps=[],beacons=[];
  const cube=new T.BoxGeometry(), dark=new T.MeshStandardMaterial({color:0x263244,roughness:.72});
  const rock=finish('metal',0x465467,.2,.77);
  for(const t of z.content.torches){
    posts.push({x:t.x,y:t.y+1,z:t.z,sx:.15,sz:.15,sy:2.33});
    caps.push({x:t.x,y:t.y+2.25,z:t.z,sx:.45,sz:.45,sy:.2});
  }
  const amber=new T.MeshBasicMaterial({color:0xffbd69}),brass=new T.MeshStandardMaterial({color:0xbb8041,metalness:.45});
  const floor=(x,y)=>x>=0&&y>=0&&x<z.w&&y<z.h&&z.grid[y*z.w+x];
  for(let j=0;j<z.h;j++)for(let i=0;i<z.w;i++){
    if(!floor(i,j))continue;
    const y=z.floorY[j*z.w+i],x=(i+.5)*CELL,q=(j+.5)*CELL;
    for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
      if(floor(i+a,j+b))continue;
      const X=x+a*1.48,Z=q+b*1.48;
      posts.push({x:X,y:y/2-1,z:Z,sx:.24,sz:.24,sy:y+4.4});
      stone.push({x:X,y:y/2-1.6,z:Z,sx:b?3:.28,sz:a?3:.28,sy:y+3.2});
      for(const dy of [.4,.93])rails.push({x:X,y:y+dy,z:Z,sx:b?3:.1,sz:a?3:.1,sy:.12});
      if((i+j)%3===0)beacons.push({x:X,y:y+1.3,z:Z,sx:.17,sz:.17,sy:.38});
    }
  }
  // Дома растут из воды за границей настилов. В просветах видны шпили второй линии.
  for(let j=-4;j<=16;j++)for(let i=-4;i<=16;i++){
    const x=i*9+4.5,q=j*9+4.5;
    let free=true;
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(floor(i*3+1+a,j*3+1+b))free=false;
    const k=Math.abs(Math.sin(i*12.23+j*7.33));
    if(!free||k<.32)continue;
    const far=x<0||x>120||q<0||q>108;
    const h=(far?23:9)*k+1, w=3.5+k*2.7;
    for(const a of [-1,1])for(const b of [-1,1]){
      const X=x+a*w*.49,Z=q+b*w*.49;
      stone.push({x:X,y:h*.5-1,z:Z,sx:.39,sz:.39,sy:h+3});
      roofs.push({x:X,y:h+1.23,z:Z,sx:.38,sz:.38,sy:1.42,ry:Math.PI/4});
      caps.push({x:X,y:h+.44,z:Z,sy:.16,sx:.58,sz:.58});
    }
    for(let y=h-3.3;y>0;y-=3.5)stone.push({x,y,z:q,sx:w+.24,sz:w+.24,sy:.21});
    cores.push({x,y:h/2-1.5,z:q,sx:w,sz:w,sy:h+3});
    roofs.push({x,y:h+h*.33,z:q,sx:w*.79,sz:w*.79,sy:h*.66,ry:Math.PI/4});
    caps.push({x,y:h*1.66+.8,z:q,sy:2.6,sx:.14,sz:.14});
    for(const dy of [0,-.55])stone.push({x,y:h+dy,z:q,sx:w+.45,sz:w+.45,sy:.19});
    for(let y=h-2;y>0;y-=3.5)for(const d of [-1,1])for(const offset of [-1,0,1]){
      if(Math.sin(x+q+y*3+offset*9+d)<.04)continue;
      for(const f of [0,1]){
        const X=x+(f?d*(w/2+.065):offset*1.25),Z=q+(f?offset*1.25:d*(w/2+.065));
        rails.push({x:X,y,z:Z,sx:f?.13:.058,sy:1.45,sz:f?.058:.13},
          {x:X,y:y+.2,z:Z,sx:f?.13:.41,sy:.07,sz:f?.41:.13});
        stone.push({x:X,y:y-.77,z:Z,sx:f?.32:.85,sy:.12,sz:f?.85:.32});
      }
      windows.push({x:x+offset*1.25,y,z:q+d*(w/2+.03),sx:.38,sy:1.45,sz:.05},
        {x:x+d*(w/2+.03),y,z:q+offset*1.25,sx:.05,sy:1.45,sz:.38});
    }
  }
  world._inst(cube,dark,rails,false);
  world._inst(cube,finish('wood',0x56566a,.1,.79),cores,false);
  world._inst(cube,rock,stone.concat(posts),false);
  world._inst(cube,amber,windows.concat(beacons),false);
  world._inst(cube,brass,caps,false);
  world._inst(new T.ConeGeometry(1,1,4),dark,roofs,false);
  const sky=new T.Mesh(new T.SphereGeometry(86,40,20),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
    fragmentShader:`varying vec3 ray;void main(){
      vec3 n=normalize(ray);float a=length(n-normalize(vec3(.21,.41,-1.)));
      float v=.5+.5*sin(n.x*49.+sin(n.z*27.)*2.+n.y*123.);
      vec3 sky=mix(vec3(.32,.49,.59),vec3(.012,.035,.092),smoothstep(.0,.68,n.y));
      sky+=vec3(.6,.81,1.)*(exp(-a*5.)*.9+1.-smoothstep(.076,.078,a));
      sky+=.026*v+.019*sin(n.x*25.+v+n.y*61.);
      float stars=fract(sin(dot(floor(n.xz*330.),vec2(12.9898,78.233)))*43758.5);
      sky+=smoothstep(.998,1.,stars)*.7*smoothstep(.15,.55,n.y);
      gl_FragColor=vec4(sky,1.);}`
  }));
  sky.frustumCulled=false;sky.renderOrder=-2;world.root.add(sky);
  const clock={value:0};
  const sea=new T.Mesh(new T.PlaneGeometry(340,340),new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,
    vertexShader:`varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying vec3 p;uniform float clock;
    void main(){vec3 v=normalize(p-cameraPosition);float t=clock;
      vec2 uv=p.xz;float s=sin(uv.y*8.+t*1.5+sin(uv.x*2.+t))+sin(uv.y*13.+uv.x*1.7-t*1.8);
      float r=sin(uv.y*26.+s*2.+t*2.)*.5+.5;
      float moon=exp(-abs(v.x-.2+.09*s)*11.)*smoothstep(.1,.8,-v.z);
      vec3 c=mix(vec3(.012,.09,.13),vec3(.23,.41,.53),pow(1.-abs(v.y),5.));
      c+=vec3(.44,.65,.82)*moon*(.3+r*r)+vec3(.8,.42,.16)*pow(r,12.)*pow(max(0.,sin(uv.x+uv.y*.1+s*.4)),9.);
      gl_FragColor=vec4(c+.021*s,.89);}`
  }));
  sea.rotation.x=-Math.PI/2;sea.position.set(60,F.bottom,54);world.root.add(sea);world.sea=sea;
  return clock;
}
