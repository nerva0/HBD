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
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.enabled = false;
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
    // Динамические тени: один направленный ключевой свет, включается только на качестве «высокое».
    this.shadowLight = new THREE.DirectionalLight(0xb6c8e6, 0);
    this.shadowLight.castShadow = false;
    this.shadowLight.visible = false;
    this.shadowLight.shadow.mapSize.set(1024, 1024);
    const sc = this.shadowLight.shadow.camera;
    sc.left = -13; sc.right = 13; sc.top = 13; sc.bottom = -13; sc.near = 0.5; sc.far = 42;
    this.shadowLight.shadow.bias = -0.0008;
    this.shadowLight.position.set(4, 9, 3);
    this.scene.add(this.shadowLight);
    this.scene.add(this.shadowLight.target);

    this.quality = 'medium';
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.setQuality('medium');
  }

  setQuality(q) {
    this.quality = q;
    this.sampleSeconds = this.sampleFrames = this.fastSamples = 0;
    const dpr = window.devicePixelRatio || 1;
    let pr = 1;
    if (q === 'low') pr = Math.min(dpr, 1) * 0.75;
    else if (q === 'high') pr = Math.min(dpr, 2);
    else pr = Math.min(dpr, 1.25);
    this.renderer.setPixelRatio(Math.max(0.6, pr));
    this.resize();
    const high = q === 'high';
    this.renderer.shadowMap.enabled = high;
    this.shadowLight.visible = high;
    this.shadowLight.castShadow = high;
    this.shadowLight.intensity = high ? 0.42 : 0;
  }

  // Только в режиме «Авто». Медленный подъём предотвращает скачки между двумя разрешениями.
  adapt(dt) {
    if (this.quality !== 'auto' || dt <= 0) return;
    this.sampleSeconds += dt;
    this.sampleFrames++;
    if (this.sampleSeconds < 2) return;
    const fps = this.sampleFrames / this.sampleSeconds;
    this.sampleSeconds = this.sampleFrames = 0;
    this.fastSamples = fps >= 58 ? this.fastSamples + 1 : 0;
    const old = this.renderer.getPixelRatio();
    const max = Math.min(window.devicePixelRatio || 1, 1.25);
    const next = fps < 51 ? Math.max(.65, old - .15) : this.fastSamples >= 3 ? Math.min(max, old + .05) : old;
    if (next !== old) {
      this.fastSamples = 0;
      this.renderer.setPixelRatio(next);
    }
  }

  updateShadowLight(x, y, z) {
    if (!this.shadowLight.visible) return;
    this.shadowLight.position.set(x + 4.2, y + 3.1, z + 3.2);
    this.shadowLight.target.position.set(x, y, z);
    this.shadowLight.target.updateMatrixWorld();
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
