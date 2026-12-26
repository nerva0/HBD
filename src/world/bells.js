import * as T from '../../vendor/three/three.module.min.js';
import { finish } from './materials.js?v=062';
import { CELL } from '../data/config.js?v=062';
import { CHAPTERS, WARDEN } from '../data/bells.js?v=062';

function mesh(root, geo, mat, x, y, z) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  root.add(m);
  return m;
}
function ring(root, radius, width, color) {
  const m = mesh(root, new T.RingGeometry(radius - width, radius, 80),
    new T.MeshBasicMaterial({color, side:T.DoubleSide, transparent:true, depthWrite:false}), 0,0,0);
  m.rotation.x = -Math.PI / 2;
  m.visible = false;
  return m;
}
function bell(root, metal, trim) {
  const section = [[.02,1.58],[.25,1.55],[.29,1.48],[.48,1.42],[.6,1.28],[.62,1.19],[.59,1.16],
    [.65,.72],[.78,.34],[.86,.24],[.85,.19],[1,.09],[1,0],[.88,0],[.71,.19],[.5,1.18],[.02,1.35]];
  mesh(root,new T.LatheGeometry(section.map(([x,y])=>new T.Vector2(x,y)),48),metal,0,0,0);
  for (const [r,y] of [[.98,.08],[.79,.335],[.616,1.2]]) {
    mesh(root,new T.TorusGeometry(r,.018,6,48),trim,0,y,0).rotation.x = Math.PI/2;
  }
  // Литой пояс из ромбов и заклёпок движется вместе с чашей.
  const belt = new T.InstancedMesh(new T.OctahedronGeometry(1),trim,72);
  const pose = new T.Object3D();
  for(let i=0;i<72;i++){
    const a=i*Math.PI/12, gem=i<24, upper=i>=48;
    const r=gem?.645:upper?.60:.736;
    pose.position.set(Math.sin(a)*r,gem?.8:upper?1.09:.485,Math.cos(a)*r);
    pose.rotation.set(-.15,a,0);
    pose.scale.set(gem?.072:.03,gem?.195:.042,gem?.06:.036);
    pose.updateMatrix();
    belt.setMatrixAt(i,pose.matrix);
  }
  root.add(belt);
  mesh(root,new T.CylinderGeometry(.038,.05,1.55,10),metal,0,.62,0);
  mesh(root,new T.SphereGeometry(.15,14,10),trim,0,-.12,0);
}

// Один полупрозрачный проход по полу главного зала, без отражающей камеры.
function surface(root, room, id, color, clock) {
  const shader = new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{ time:clock, tint:{value:new T.Color(color)} },
    vertexShader:`varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p; uniform float time; uniform vec3 tint;
      void main(){
        float r=length(p);
        float a=atan(p.y,p.x);
        float t=time;
        float f=0.;
        #ifdef TIDE
          vec2 q=p*.95;
          q+=.14*sin(q.yx*3.+t);
          float waves=sin(q.y*7.+sin(q.x*2.+t)+t*1.4)+sin(q.x*4.-q.y*3.-t);
          f=.025+.31*pow(max(0.,waves*.5),5.)*exp(-abs(q.x)*.18);
        #endif
        #ifdef FORGE
          float d=abs(abs(p.x)-4.5);
          f=(.48+.38*sin(p.y*1.7+t+sin(11.*p.x)))*exp(-d*3.)+.5*exp(-d*14.);
        #endif
        #ifdef ASTRAL
          f=.68*step(.96,cos(r*2.6))+.56*step(.97,cos(a*36.+t*.2))*step(7.,r)*step(r,8.4);
        #endif
        gl_FragColor=vec4(tint,f*(1.-smoothstep(8.,19.,r)));
      }`,
    defines:{[['TIDE','FORGE','ASTRAL'][id-5]]:1},
  });
  mesh(root,new T.PlaneGeometry(room.w*CELL,room.h*CELL),shader,0,.024,0).rotation.x=-Math.PI/2;
}

export function buildBells(world, zone) {
  const spec = CHAPTERS[zone.id];
  const root = world.root;
  const pulse = ring(root,1,.09,0x93f6ff);
  const warning = zone.id === 7 ? ring(root,WARDEN.radius,.24,0xff6037) : null;
  const clock = {value:0}, nodes = [], orbits = [];
  let pendulum;
  let crown;
  if (warning) {
    crown = new T.Group();
    root.add(crown);
    const brass = new T.MeshBasicMaterial({color:0xffba70});
    mesh(crown,new T.TorusGeometry(.87,.026,6,56),brass,0,0,0);
    const rays = new T.InstancedMesh(new T.ConeGeometry(.055,.48,5),brass,16);
    const transform = new T.Object3D();
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      transform.position.set(-Math.sin(a),Math.cos(a),0);
      transform.rotation.z=a;
      transform.updateMatrix();
      rays.setMatrixAt(i,transform.matrix);
    }
    crown.add(rays);
  }
  if (spec) {
    const hall = zone.roomById.hall, pivot = new T.Group();
    root.add(pivot);
    const [cx,cz] = zone.def.landmark;
    pivot.position.set((cx+.5)*CELL,0,(cz+.5)*CELL);
    const metal = finish('metal',0xd39b69,.55,.49).clone();
    metal.side=T.DoubleSide;
    const trim = new T.MeshBasicMaterial({color:0xffcb78});
    const glow = new T.MeshBasicMaterial({color:spec.color});
    surface(pivot,hall,zone.id,spec.color,clock);
    const light = new T.PointLight(spec.color,68,22,1.5);
    light.position.y=3.6;
    pivot.add(light);
    if(zone.id===5) {
      pendulum=new T.Group();
      pendulum.position.y=9.6;
      pivot.add(pendulum);
      const shell=new T.Group();
      shell.scale.setScalar(3.2);
      shell.position.y=-5.4;
      pendulum.add(shell);
      bell(shell,metal,trim);
      const links=[];
      for(let i=0;i<9;i++) links.push({x:pivot.position.x,y:9.75+i*.32,z:pivot.position.z,sy:1.55,ry:(i%2)*Math.PI/2});
      world._inst(new T.TorusGeometry(.165,.049,6,16),metal,links,false);
    } else if(zone.id===6) {
      const blocks=[], slits=[];
      for(const side of [-1,1]) for(let i=-2;i<=2;i++){
        const x=pivot.position.x+side*7.5,z=pivot.position.z+i*6;
        blocks.push({x,y:7,z,sx:3,sy:6.5,sz:3.3});
        for(let j=0;j<4;j++) slits.push({x:x-side*1.53,y:4.2+j*.4,z,sx:.05,sy:.16,sz:2.8});
      }
      world._inst(new T.BoxGeometry(),metal,blocks,false);
      world._inst(new T.BoxGeometry(),glow,slits,false);
    } else {
      mesh(pivot,new T.IcosahedronGeometry(1.45,2),glow,0,7,0);
      for(let i=0;i<5;i++){
        const orbit=mesh(pivot,new T.TorusGeometry(2.35+i*.55,.054,8,96),i%2?trim:metal,0,7,0);
        orbit.rotation.x=i*.66;
        mesh(orbit,new T.SphereGeometry(.22,12,8),glow,2.35+i*.55,0,0);
        orbits.push(orbit);
      }
    }
    addGallery(world,pivot.position,hall,metal,glow,spec.color);
    // Лёгкие столбы света с мягкими краями, без экранной постобработки.
    const shaft = new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      uniforms:{c:{value:new T.Color(spec.color)}},
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 v;uniform vec3 c;void main(){
        float w=sin(v.x*3.14159);
        gl_FragColor=vec4(c,.115*w*w*v.y*(.8+.2*sin(v.x*32.)));}`,
      side:T.DoubleSide,
    });
    const beams=[];
    for(const side of [-1,1]) for(let i=-1;i<=1;i++) {
      beams.push({x:pivot.position.x+side*hall.w*.95,y:hall.ceil*.5,z:pivot.position.z+i*9,rz:-side*.32,sy:hall.ceil*1.08,sx:5});
    }
    world._inst(new T.PlaneGeometry(1,1),shaft,beams,false);
    for(const pr of zone.content.props) {
      const node=new T.Group();
      node.position.set(pr.x,pr.y,pr.z);
      root.add(node);
      const lamp=new T.MeshBasicMaterial({color:spec.color});
      if(zone.id===5) {
        node.position.y+=1.25;
        bell(node,metal,lamp);
      } else {
        mesh(node,new T.CylinderGeometry(.65,.92,1.2,8),metal,0,.6,0);
        mesh(node,new T.OctahedronGeometry(.55),lamp,0,1.94,0);
      }
      const halo=ring(node,1.38,.08,spec.color);
      halo.visible=true;
      halo.position.y=pr.y-node.position.y+.06;
      nodes.push({lamp,halo});
    }
  }
  return {
    pulse,warning,crown,
    sync(flags) {
      nodes.forEach(({lamp,halo},i)=>{
        const done=flags.bells?.includes(zone.id+':'+i);
        lamp.color.setHex(done?0x4dd986:spec.color);
        halo.visible=!done;
      });
    },
    update(time){
      clock.value=time;
      if(pendulum)pendulum.rotation.z=Math.sin(time*1.4)*.085;
      for(let i=0;i<orbits.length;i++){
        orbits[i].rotation.y=time*(.12+i*.04);
        orbits[i].rotation.z=time*.38+i;
      }
    },
  };
}

// Боковые аркады, подвесы и галереи собраны в общие буферы.
function addGallery(world, center, hall, metal, glow, color) {
  const beams=[], cables=[], windows=[], spikes=[];
  const h=hall.ceil, width=hall.w*CELL/2;
  for (const side of [-1,1]) {
    const x=center.x+side*(width-1.6);
    for(let i=-3;i<=3;i++){
      const z=center.z+i*5.6;
      beams.push({x,y:4.3,z,sx:3.4,sy:.48,sz:5.65});
      for(let j=0;j<7;j++)beams.push({x:x-side*1.55,y:5.1,z:z+j*.8-2.4,sx:.095,sy:1.2,sz:.095});
      beams.push({x:x-side*1.55,y:5.7,z,sx:.17,sy:.14,sz:5.6});
      beams.push({x:x-side*.75,y:3.45,z,sx:2.5,sy:.3,sz:.35,rz:-side*.72});
      windows.push({x:center.x+side*(width-.16),y:h*.67,z,ry:-side*Math.PI/2,sx:3.8,sy:h*.49});
      if(i%2===0)continue;
      for(let k=0;k<24;k++){
        const f=k/23;
        const y=h-.1-Math.sin(f*Math.PI)*h*.31;
        cables.push({x:center.x+side*f*(width-2),y,z,rz:Math.atan(-side*Math.cos(f*Math.PI)*h*.31*Math.PI/(width-2)),rx:k%2*Math.PI/2,sx:(width-2)/23*.74});
      }
      spikes.push({x:x-side*1.55,y:6.65,z,sx:.4,sy:2,sz:.4});
    }
  }
  world._inst(new T.BoxGeometry(),metal,beams,false);
  world._inst(new T.ConeGeometry(1,1,6),glow,spikes,false);
  world._inst(new T.TorusGeometry(1,.17,4,10).scale(1,.19,.19),metal,cables,false);
  const glass=new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(color)}},side:T.DoubleSide,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform vec3 tint;
      void main(){
        vec2 p=vec2(abs(v.x-.5)*2.,v.y);
        float edge=p.y+.33*pow(p.x,1.6);
        if(edge>1.) discard;
        vec2 q=vec2(p.x,(p.y-.71)*3.65);
        float petal=cos(8.*atan(q.y,q.x));
        float tracery=abs(length(q)-.42-petal*.12);
        float lead=min(abs(length(q)-.7),tracery);
        if(p.y<.51) lead=min(p.x,abs(p.x-.49));
        float bars=smoothstep(.018,.049,lead)*step(.026,abs(fract(p.y*8.)-.5));
        float light=bars*step(edge,.967)*step(p.x,.92)*(.33+.56*p.y);
        gl_FragColor=vec4(tint*light+.024,1.);
      }`,
  });
  world._inst(new T.PlaneGeometry(),glass,windows,false);
}
