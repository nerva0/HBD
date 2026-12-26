// Three.js-движок: рендерер, сцена, камера, базовый свет.
import * as THREE from '../../vendor/three/three.module.min.js';

export class Engine {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(76, window.innerWidth / window.innerHeight, 0.06, 95);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.ambient = new THREE.AmbientLight(0x3a2a24, 0.9);
    this.scene.add(this.ambient);
    this.playerLight = new THREE.PointLight(0xffc27a, 30, 20, 1.35);
    this.scene.add(this.playerLight);

    this.quality = 'medium';
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.setQuality('medium');
  }

  setQuality(q) {
    this.quality = q;
    const dpr = window.devicePixelRatio || 1;
    let pr = 1;
    if (q === 'low') pr = Math.min(dpr, 1) * 0.75;
    else if (q === 'high') pr = Math.min(dpr, 2);
    else pr = Math.min(dpr, 1.25);
    this.renderer.setPixelRatio(Math.max(0.6, pr));
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    this.renderer.dispose();
  }
}
