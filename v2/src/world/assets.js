// Загрузчик ассетов HBD 0.4.0: PBR-текстуры (ambientCG CC0, обработаны) и GLB-модели Blender.
// Все пути локальные (./assets/...), без CDN и сборщика.
import * as THREE from '../../vendor/three/three.module.min.js';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js?v=045';
import { clone as cloneSkeleton } from '../../vendor/three/addons/utils/SkeletonUtils.js?v=045';

const BASE = new URL('../../assets/', import.meta.url);

const TEXTURE_SETS = {
  wall: ['color', 'normal', 'rough'],
  floor: ['color', 'normal', 'rough'],
  ruins: ['color', 'normal', 'rough'],
  wood: ['color', 'normal', 'rough'],
  metal: ['color', 'normal', 'rough', 'metalness'],
  plaster: ['color', 'normal', 'rough'],
  planks: ['color', 'normal', 'rough'],
  slate: ['color', 'normal', 'rough'],
  ice: ['color', 'normal', 'rough'],
};
const MODEL_NAMES = ['chimera', 'shadow', 'hound', 'guard', 'weapons'];
const WEAPON_ROOTS = { file: 'File', hammer: 'Hammer', sword: 'Sword', katana: 'Katana', gun: 'Gun' };

class AssetLib {
  constructor() {
    this.loading = null;
    this.ready = false;
    this.errors = [];
    this.textures = {};
    this.gltfs = {};
    this.progress = 0;
  }

  load(onProgress) {
    if (this.ready) return Promise.resolve(this);
    if (this.loading) return this.loading;
    this.loading = this._load(onProgress).catch((e) => {
      console.error('[HBD assets]', e);
      this.errors.push('load: ' + (e && e.message ? e.message : e));
      this.ready = true;
      return this;
    });
    return this.loading;
  }

  async _load(onProgress) {
    const texLoader = new THREE.TextureLoader();
    const gltfLoader = new GLTFLoader();
    let total = 0;
    for (const kinds of Object.values(TEXTURE_SETS)) total += kinds.length;
    total += MODEL_NAMES.length;
    let done = 0;
    const tick = () => {
      done++;
      this.progress = done / total;
      if (onProgress) { try { onProgress(this.progress); } catch (e) { /* ignore */ } }
    };

    const loadTexSet = async (name, kinds) => {
      const set = {};
      await Promise.all(kinds.map(async (k) => {
        try {
          const url = new URL(`textures/${name}_${k}.jpg`, BASE).href;
          const t = await texLoader.loadAsync(url);
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.colorSpace = k === 'color' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          t.anisotropy = 4;
          t.name = `${name}_${k}`;
          set[k] = t;
        } catch (e) {
          this.errors.push(`tex ${name}_${k}`);
          console.warn('[HBD assets] не загружена текстура', name, k, e && e.message);
        } finally { tick(); }
      }));
      this.textures[name] = set;
    };

    const loadModel = async (name) => {
      try {
        const url = new URL(`models/${name}.glb`, BASE).href;
        const g = await gltfLoader.loadAsync(url);
        this.gltfs[name] = g;
      } catch (e) {
        this.errors.push(`model ${name}`);
        console.warn('[HBD assets] не загружена модель', name, e && e.message);
      } finally { tick(); }
    };

    await Promise.all([
      ...Object.entries(TEXTURE_SETS).map(([n, k]) => loadTexSet(n, k)),
      ...MODEL_NAMES.map((n) => loadModel(n)),
    ]);
    this.ready = true;
    return this;
  }

  hasModel(name) {
    return !!(this.gltfs[name] && this.gltfs[name].scene);
  }

  hasTextures(name, ...kinds) {
    const s = this.textures[name];
    return !!(s && kinds.every((k) => s[k]));
  }

  // Клон модели с собственным скелетом (SkeletonUtils), исходные буферы общие — не dispose'ить!
  // Все SkinnedMesh одной модели вешаются на один общий скелет клона: экономит boneTexture/обновления.
  cloneModel(name) {
    const g = this.gltfs[name];
    if (!g) return null;
    const scene = cloneSkeleton(g.scene);
    let shared = null;
    scene.traverse((o) => {
      if (!o.isSkinnedMesh || !o.skeleton) return;
      if (!shared) { shared = o.skeleton; return; }
      if (o.skeleton !== shared) {
        if (o.skeleton.boneTexture) o.skeleton.dispose();
        o.skeleton = shared;
      }
    });
    return { scene, animations: g.animations || [] };
  }

  // Клон части weapons.glb (File/Hammer/Sword/Katana/Gun), без скелета.
  weapon(id) {
    const g = this.gltfs.weapons;
    const rootName = WEAPON_ROOTS[id];
    if (!g || !rootName) return null;
    const part = g.scene.getObjectByName(rootName);
    if (!part) return null;
    const c = part.clone(true);
    c.position.set(0, 0, 0);
    c.rotation.set(0, 0, 0);
    c.userData.sharedAssets = true;
    // Приглушаем PBR-материалы оружия: у камеры сильный фонарь, блики не должны выжигать клинок.
    if (!this._weaponMats) this._weaponMats = new Map();
    c.traverse((o) => {
      if (!o.isMesh) return;
      const src = Array.isArray(o.material) ? o.material : [o.material];
      const adj = src.map((m) => {
        let cm = this._weaponMats.get(m);
        if (!cm) {
          // Оружие в руках — освещаемый PBR-материал с приглушёнными параметрами (фонарь у камеры не выжигает клинок).
          const col = (m.color ? m.color.clone() : new THREE.Color(0x808080)).multiplyScalar(id === 'file' ? 0.46 : 0.56);
          const em = m.emissive ? m.emissive.clone().multiplyScalar(0.10) : new THREE.Color(0x000000);
          cm = new THREE.MeshStandardMaterial({
            color: col, roughness: Math.max(0.58, m.roughness ?? 0.6), metalness: Math.min(0.32, m.metalness ?? 0.3),
            emissive: em, fog: false,
          });
          cm.userData.shared = true;
          this._weaponMats.set(m, cm);
        }
        return cm;
      });
      o.material = Array.isArray(o.material) ? adj : adj[0];
    });
    return c;
  }
}

export const assets = new AssetLib();
