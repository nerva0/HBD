import * as T from '../../vendor/three/three.module.min.js';
import { assets } from './assets.js?v=062';

const metals = new Map();
export function finish(name, tint, metalness, roughness) {
  const set = assets.textures[name];
  const key = [name,tint,metalness,roughness,!!set].join(':');
  if (!metals.has(key)) {
    const m = new T.MeshStandardMaterial({color:tint, metalness, roughness,
      map:set?.color || null, roughnessMap:set?.rough || null, normalMap:set?.normal || null});
    m.userData.shared = true;
    metals.set(key,m);
  }
  return metals.get(key);
}

// Вытянутые стены, ступени и плиты используют один масштаб камня в мировых координатах.
export function stoneSurface(mat, texture, floor) {
  if (!texture || mat.userData.masonry) return;
  mat.userData.masonry = true;
  mat.map = texture;
  mat.normalMap = null;
  mat.roughnessMap = null;
  mat.bumpMap = texture;
  mat.bumpScale = floor ? .038 : .056;
  mat.color.multiplyScalar(floor ? .76 : 1.12);
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 stonePos;\n' + shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec4 local = vec4(position,1.);
      #ifdef USE_INSTANCING
        local = instanceMatrix*local;
      #endif
      stonePos=(modelMatrix*local).xyz;
      vec2 stoneUV = abs(normal.y)>.5 ? stonePos.xz :
        vec2(abs(normal.x)>.5 ? stonePos.z : stonePos.x, stonePos.y);
      vMapUv = stoneUV / 2.45;
      vBumpMapUv = vMapUv;
    `);
    shader.fragmentShader = 'varying vec3 stonePos;\n' + shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float damp = .5+.26*sin(stonePos.x*1.73+stonePos.z*.8)+.24*cos(stonePos.z*1.64-stonePos.x*.44+stonePos.y);
      diffuseColor.rgb *= mix(vec3(.59,.65,.73),vec3(1.09,1.,.94),damp);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor*(.62+.42*damp),.21,1.);
    `);
  };
}
