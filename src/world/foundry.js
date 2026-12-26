import * as T from '../../vendor/three/three.module.min.js';
import { finish } from './materials.js?v=063';

// Две линии разливки. Неподвижные детали сгруппированы по форме, потоки
// металла и искры используют часы сцены без обновления матриц на CPU.
export function foundry(world,center,clock){
  const iron=finish('metal',0x584339,.62,.56), brass=finish('metal',0xe8a151,.58,.47);
  const vats=[],bands=[],pipes=[],grates=[],rivets=[],falls=[],pools=[];
  for(const s of [-1,1])for(const offset of [-12,-6,6,12]){
    const x=center.x+s*7.5,z=center.z+offset;
    world.solids.add(x,z,2.85,2.85,true);
    vats.push({x,y:0,z},{x,y:6.35,z,rx:Math.PI,sx:1.13,sy:1.22,sz:1.13});
    pipes.push({x,y:8,z,sy:4,sx:1.22,sz:1.22});
    for(const y of [.23,1.42,4.59,6.12,8.48]){
      const r=y===.23?1.12:y===1.42?1.48:y===4.59?1.67:1.26;
      bands.push({x,y,z,rx:Math.PI/2,sx:r,sy:r});
    }
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,dx=Math.sin(a),dz=Math.cos(a);
      grates.push({x:x+dx*1.48,y:3,z:z+dz*1.48,sy:3.26,sx:.088,sz:.128,ry:a});
      for(const y of [1.32,4.7])rivets.push({x:x+dx*(y<2?1.5:1.68),y,z:z+dz*(y<2?1.5:1.68)});
    }
    for(const d of [-1,1]){
      pipes.push({x:x+s*1.92,y:6.5,z:z+d*.91,sy:7,sx:.16,sz:.16});
      grates.push({x:x+s*1.2,y:3.35,z:z+d*.91,sy:.23,sx:1.75,sz:.23});
    }
    falls.push({x,y:3,z,sy:3.45});
    pools.push({x,y:1.41,z},{x,y:4.62,z});
  }
  const shape=[[.01,0],[1.13,0],[1.16,.33],[1.44,1.14],[1.5,1.46],[1.29,1.46],[1.28,1.32]];
  world._inst(new T.LatheGeometry(shape.map(v=>new T.Vector2(...v)),16),iron,vats,false);
  world._inst(new T.TorusGeometry(1,.058,4,16),brass,bands,false);
  world._inst(new T.CylinderGeometry(1,1,1,12),iron,pipes,false);
  world._inst(new T.BoxGeometry(),iron,grates,false);
  world._inst(new T.OctahedronGeometry(.088),brass,rivets,false);
  world._inst(new T.CylinderGeometry(1.34,1.34,.1,16),new T.MeshBasicMaterial({color:0xff9f26}),pools,false);
  const lava=new T.ShaderMaterial({
    uniforms:{clock},
    vertexShader:`varying vec2 v; varying float phase; uniform float clock;
      void main(){
        v=uv; phase=clock+instanceMatrix[3].z;
        vec3 p=position;
        p.xz*=.77+.12*sin(phase*3.+uv.y*8.)+.22*pow(1.-uv.y,5.);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec2 v;varying float phase;
      void main(){
        float a=v.x*6.283185;
        float t=v.y*17.+phase*9.;
        float f=sin(a*9.+sin(t*.4))+sin(t+cos(a*13.))*.44+.26*sin(a*22.+t);
        vec3 c=mix(vec3(.78,.089,.006),vec3(1.,.88,.26),smoothstep(-1.3,1.7,f+pow(1.-v.y,6.)));
        gl_FragColor=vec4(c,1.);
      }`
  });
  world._inst(new T.CylinderGeometry(.63,.48,1,12,8,true),lava,falls,false);
  const sparks=new T.ShaderMaterial({
    uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock; varying float fade;
      void main(){
        float id=float(gl_VertexID);
        float t=fract(id*.618+clock*(.42+.18*sin(id)));
        float a=id*4.3+t*.84;
        vec3 p=vec3(cos(a),0.,sin(a))*(.48+1.6*t);
        p.y=1.5+t*3.;
        fade=1.-t;
        vec4 mv=modelViewMatrix*vec4(position+p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(38./max(1.,-mv.z),1.,4.);
      }`,
    fragmentShader:`varying float fade;void main(){gl_FragColor=vec4(1.,.48,.06,fade);}`
  });
  const geo=new T.BufferGeometry();
  const data=new Float32Array(falls.length*48*3);
  falls.forEach((v,i)=>{for(let j=0;j<48;j++)data.set([v.x,0,v.z],(48*i+j)*3);});
  geo.setAttribute('position',new T.BufferAttribute(data,3));
  world.root.add(new T.Points(geo,sparks));
}
