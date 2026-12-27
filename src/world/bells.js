import { foundry } from './foundry.js?v=063';
import * as T from '../../vendor/three/three.module.min.js';
import { finish } from './materials.js?v=063';
import { CELL } from '../data/config.js?v=063';
import { CHAPTERS, WARDEN } from '../data/bells.js?v=063';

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
          float crest=sin(r*6.8-t*2.+.42*waves);
          f=.03+.42*pow(max(0.,waves*.5),4.)+.18*pow(max(0.,crest),16.)*exp(-r*.16);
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
    if(zone.id!==9){
    surface(pivot,hall,zone.id===8?5:zone.id,spec.color,clock);
    compass(world,pivot,zone.id);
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
    } else if(zone.id===8){
      school(world,pivot.position,metal,glow,clock);
    } else if(zone.id===6) {
      foundry(world,pivot.position,clock);
    } else {
      const star=new T.ShaderMaterial({
        uniforms:{clock},
        vertexShader:`varying vec3 n; varying vec3 p;
          void main(){n=normalMatrix*normal;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec3 n;varying vec3 p;uniform float clock;
          void main(){
            float d=length(p.xz);
            float a=sin(p.y*14.+sin(d*11.+clock)+sin(p.x*5.-clock));
            float b=sin(p.x*18.+2.*a+p.z*19.+clock*.56);
            float rim=pow(1.-abs(normalize(n).z),2.);
            vec3 c=mix(vec3(.23,.096,.52),vec3(.98,.68,.98),.47+.28*a+.16*b);
            gl_FragColor=vec4(c+rim*vec3(.75,.9,1.),1.);
          }`
      });
      const planet=mesh(pivot,new T.SphereGeometry(1.48,36,24),star,0,7,0);
      orbits.push(planet);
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
    }
    for(const pr of zone.content.props) {
      const node=new T.Group();
      node.position.set(pr.x,pr.y,pr.z);
      root.add(node);
      const lamp=new T.MeshBasicMaterial({color:spec.color});
      if(zone.id===9){
        mesh(node,new T.CylinderGeometry(.42,.85,3,8),metal,0,1.5,0);
        mesh(node,new T.CylinderGeometry(.72,.72,1.45,8),lamp,0,3.7,0);
        mesh(node,new T.ConeGeometry(1,1,8),metal,0,4.92,0);
        for(let i=0;i<8;i++)mesh(node,new T.CylinderGeometry(.05,.05,1.55,5),metal,.73*Math.sin(i*Math.PI/4),3.7,.73*Math.cos(i*Math.PI/4));
      }else if(zone.id===8) { valve(node,metal,lamp); } else if(zone.id===5) {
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

// Гравировка под центральным механизмом. Один материал и один плоский меш.
function compass(world,pivot,id){
  const cv=document.createElement('canvas');
  cv.width=cv.height=1024;
  const c=cv.getContext('2d');
  c.translate(512,512);
  c.strokeStyle=id===5?'#88d0cf':'#f8bc73';
  c.fillStyle=id===5?'#244659':'#382330';
  function circle(r,width){
    c.lineWidth=width;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
  }
  function needle(r,l,w){
    c.beginPath();c.moveTo(0,r);c.lineTo(w,r+l*.34);c.lineTo(0,r+l);
    c.lineTo(-w,r+l*.34);c.closePath();c.fill();c.stroke();
  }
  for(const r of [98,113,289,305,412,426,483,491])circle(r,r===426?7:3);
  for(let i=0;i<120;i++){
    c.rotate(Math.PI/60);
    if(i%5===0)needle(434,42,10);
    else c.fillRect(-2,442,4,26);
    if(i%15===0)needle(79,324,44);
    else if(i%5===0)needle(116,164,18);
    if(i%3===0)needle(318,80,19);
  }
  const map=new T.CanvasTexture(cv);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  world._texDispose.push(map);
  const material=new T.MeshBasicMaterial({map,transparent:true,opacity:.59,depthWrite:false});
  mesh(pivot,new T.PlaneGeometry(17,17),material,0,.031,0).rotation.x=-Math.PI/2;
}

function valve(root,metal,lamp){
  mesh(root,new T.CylinderGeometry(.36,.51,1.3,12),metal,0,.65,0);
  mesh(root,new T.TorusGeometry(.8,.095,9,36),lamp,0,1.42,0);
  for(let i=0;i<4;i++)mesh(root,new T.CylinderGeometry(.045,.045,1.6,6),metal,0,1.42,0).rotation.z=i*Math.PI/4;
  mesh(root,new T.CylinderGeometry(.18,.18,.32,10),metal,0,1.42,0).rotation.x=Math.PI/2;
}

// Урок навигации. Ряды парт, лодка на стапеле и подвесная модель созвездий.
function school(world,c,brass,glow,clock){
  const wood=[], iron=[], pages=[], wax=[], lights=[], lines=[];
  function box(list,x,y,z,sx,sy,sz,ry=0,rz=0){
    list.push({x:c.x+x,y,z:c.z+z,sx,sy,sz,ry,rz});
  }
  for(const side of [-1,1])for(let row=0;row<5;row++){
    const z=4*row-6;
    for(const n of [4,10]){
      const x=side*n;
      box(wood,x,.94,z,3.2,.14,1.2);
      box(wood,x,.51,z+1,2.9,.13,.43);
      for(const d of [-1,1]){
        box(iron,x+d*1.3,.44,z,.12,.9,1);
        box(wood,x+d*1.3,.24,z+1,.15,.48,.4);
        box(pages,x+d*.75,1.021,z,.49,.024,.33,Math.sin(row+n+d)*.35);
      }
      world.solids.add(c.x+x,c.z+z+.3,3.2,1.85);
      box(wax,x,1.16,z,.1,.32,.1);
      box(lights,x,1.38,z,.055,.14,.055);
    }
  }
  // Наборный корпус с выгнутыми бортами и шпангоутами.
  const bx=-5,bz=-13;
  for(let i=-8;i<=8;i++){
    const t=i/9, x=bx+i*.46, w=1.35*(1-t*t), y=.48+t*t*.57;
    box(wood,x,y,bz,.48,.16,w*2);
    for(const d of [-1,1]){
      for(let j=0;j<4;j++)box(wood,x,y+j*.19,bz+d*(w+j*.09),.55,.18,.09,d*t*.58);
      box(iron,x,y+.82,bz+d*(w+.29),.59,.07,.1,d*t*.58);
    }
    if(i%4===0)box(wood,x,y+.46,bz,.39,.12,2*w+.42);
    if(i%5===0)box(wood,x,y/2,bz,.27,y,2.3);
  }
  world.solids.add(c.x+bx,c.z+bz,8.2,3.3);
  for(let i=0;i<31;i++){
    const a=i*2.39996,r=2+Math.sqrt(i)*1.25;
    const x=r*Math.cos(a),z=r*Math.sin(a)-2,y=5.1+Math.sin(i*1.76)*1.7;
    box(lines,x,y+(11-y)/2,z,.019,11-y,.019);
    box(lights,x,y,z,.19,.4,.19,a);
    box(iron,x,y-.25,z,.35,.08,.35,a);
    box(iron,x,y+.25,z,.35,.08,.35,a);
  }
  const cube=new T.BoxGeometry();
  world._inst(cube,finish('wood',0x93532c,.08,.7),wood,false);
  world._inst(cube,brass,iron.concat(lines),false);
  world._inst(cube,new T.MeshStandardMaterial({color:0xf5dfad}),pages.concat(wax),false);
  world._inst(new T.OctahedronGeometry(.84),new T.MeshBasicMaterial({color:0xffe6a1}),lights,false);
  // Мягкое свечение фонарей, без добавления точечных источников света.
  const haze=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock},
    vertexShader:`varying vec2 v;uniform float clock; varying float flicker;
      void main(){v=uv-.5;vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
      flicker=.88+.12*sin(clock*3.+instanceMatrix[3].x);p.xy+=position.xy*2.;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 v;varying float flicker;
      void main(){gl_FragColor=vec4(1.,.51,.13,.54*flicker*pow(max(0.,1.-2.*length(v)),3.));}`});
  world._inst(new T.PlaneGeometry(),haze,lights,false);
}
