import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';

import { CAMERA_PRESETS, LANDMARKS, type CameraPreset, type LandmarkInfo } from './landmarks';
import {
  createBrickTextures,
  createCropTexture,
  createPinSpriteTexture,
  createPlasterTextures,
  createWaterNormalMap,
} from './textures';

type LayerKey = 'citadel' | 'lowerTown' | 'docks' | 'foliage' | 'farmlands';

interface LayerDef {
  key: LayerKey;
  label: string;
  objects: THREE.Object3D[];
}

interface PinEntry {
  landmark: LandmarkInfo;
  sprite: THREE.Sprite;
  baseY: number;
  texDefault: THREE.CanvasTexture;
  texSelected: THREE.CanvasTexture;
}

interface FlyTransition {
  startTime: number;
  duration: number;
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  fromFov: number;
  toFov: number;
}

function getEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required DOM element #${id}`);
  return el as T;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function init(): void {
  const viewport = getEl<HTMLDivElement>('viewport');
  const loaderEl = getEl<HTMLDivElement>('loader');
  const loaderStatus = getEl<HTMLParagraphElement>('loader-status');
  const loaderProgress = getEl<HTMLProgressElement>('loader-progress');
  const sunSlider = getEl<HTMLInputElement>('sun-slider');
  const sunReadout = getEl<HTMLSpanElement>('sun-readout');
  const btnPins = getEl<HTMLButtonElement>('btn-pins');
  const btnOrbit = getEl<HTMLButtonElement>('btn-orbit');
  const btnClay = getEl<HTMLButtonElement>('btn-clay');
  const btnWire = getEl<HTMLButtonElement>('btn-wire');
  const layerListEl = getEl<HTMLDivElement>('layer-toggles');
  const statsBadge = getEl<HTMLDivElement>('stats-badge');
  const presetsEl = getEl<HTMLDivElement>('camera-presets');
  const togglePanelBtn = getEl<HTMLButtonElement>('toggle-panel-btn');
  const panelBody = getEl<HTMLDivElement>('panel-body');
  const cardEl = getEl<HTMLElement>('landmark-card');
  const cardArea = getEl<HTMLDivElement>('card-area');
  const cardTitle = getEl<HTMLHeadingElement>('card-title');
  const cardBody = getEl<HTMLParagraphElement>('card-body');
  const cardSource = getEl<HTMLDivElement>('card-source');
  const cardClose = getEl<HTMLButtonElement>('card-close');
  const cardFly = getEl<HTMLButtonElement>('card-fly');

  // --- 1. WebGL 2.0 Renderer (with graceful fallback & diagnostic if Chrome GPU is unavailable) ---
  function createRendererSafely(): THREE.WebGLRenderer | null {
    const attempts: THREE.WebGLRendererParameters[] = [
      { antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false },
      { antialias: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false },
    ];
    for (const opts of attempts) {
      try {
        // Pre-probe WebGL2 without triggering Three.js throw when Chrome's GPU process is unavailable
        const testCanvas = document.createElement('canvas');
        const gl = testCanvas.getContext('webgl2', {
          antialias: opts.antialias,
          powerPreference: opts.powerPreference,
          failIfMajorPerformanceCaveat: false,
        });
        if (!gl) continue;
        return new THREE.WebGLRenderer({ canvas: testCanvas, context: gl, ...opts });
      } catch {
        // Try next fallback configuration
      }
    }
    return null;
  }

  function showWebGLFallback(): void {
    loaderEl.classList.add('is-done');
    const panel = document.getElementById('control-panel');
    const dock = document.querySelector('.md-dock');
    panel?.classList.add('is-hidden-el');
    dock?.classList.add('is-hidden-el');

    const wrap = document.createElement('section');
    wrap.className = 'md-fallback';

    const card = document.createElement('div');
    card.className = 'md-fallback-card';

    const kicker = document.createElement('div');
    kicker.className = 'md-kicker';
    kicker.textContent = 'WebGL 2.0 Context Unavailable in This Browser Window';

    const h1 = document.createElement('h1');
    h1.className = 'md-loader-title';
    h1.textContent = 'Chrome Needs a Quick Relaunch for WebGL';

    const p = document.createElement('p');
    p.className = 'md-fallback-text';
    p.textContent =
      'Chrome could not initialize a WebGL 2.0 GPU context (this commonly happens on macOS when Chrome has a pending "Finish update" relaunch or when graphics acceleration is turned off).';

    const steps = document.createElement('ol');
    steps.className = 'md-fallback-steps';
    for (const text of [
      'Click "Finish update" in the top-right of Chrome (or press ⌘Q and reopen Chrome).',
      'Ensure chrome://settings/system → "Use graphics acceleration when available" is enabled.',
      'Reload http://127.0.0.1:5177/ to explore the interactive 3D city.',
    ]) {
      const li = document.createElement('li');
      li.textContent = text;
      steps.appendChild(li);
    }

    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'md-primary-btn';
    retryBtn.textContent = 'Retry WebGL 3D View';
    retryBtn.addEventListener('click', () => window.location.reload());

    const sub = document.createElement('h2');
    sub.className = 'md-fallback-sub';
    sub.textContent = 'Blender Cycles 1080p Renders (Preview)';

    const grid = document.createElement('div');
    grid.className = 'md-fallback-grid';
    const gallery: Array<[string, string]> = [
      ['./renders/01_aerial_overview.jpg', 'Aerial Overview'],
      ['./renders/02_great_bath_citadel.jpg', 'Western Citadel & Great Bath'],
      ['./renders/03_lower_town_street.jpg', 'Lower Town — First Street'],
      ['./renders/04_river_docks_panorama.jpg', 'Indus River & Eastern Docks'],
    ];
    for (const [src, caption] of gallery) {
      const fig = document.createElement('figure');
      fig.className = 'md-fallback-fig';
      const img = document.createElement('img');
      img.src = src;
      img.alt = caption;
      const cap = document.createElement('figcaption');
      cap.textContent = caption;
      fig.appendChild(img);
      fig.appendChild(cap);
      grid.appendChild(fig);
    }

    card.appendChild(kicker);
    card.appendChild(h1);
    card.appendChild(p);
    card.appendChild(steps);
    card.appendChild(retryBtn);
    card.appendChild(sub);
    card.appendChild(grid);
    wrap.appendChild(card);
    viewport.appendChild(wrap);
  }

  const maybeRenderer = createRendererSafely();
  if (!maybeRenderer) {
    showWebGLFallback();
    return;
  }
  const renderer: THREE.WebGLRenderer = maybeRenderer;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(viewport.clientWidth, viewport.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    statsBadge.textContent = 'WebGL context lost — waiting to restore…';
  });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    statsBadge.textContent = 'WebGL context restored';
  });
  viewport.appendChild(renderer.domElement);

  // --- 2. Scene, Fog & Camera ---
  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2(0xd8b88c, 0.00058);
  scene.fog = fog;

  const initialPreset = CAMERA_PRESETS[0];
  const camera = new THREE.PerspectiveCamera(
    initialPreset.fov,
    viewport.clientWidth / Math.max(1, viewport.clientHeight),
    0.4,
    5000
  );
  camera.position.set(...initialPreset.position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...initialPreset.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.maxPolarAngle = Math.PI * 0.488;
  controls.minDistance = 8;
  controls.maxDistance = 680;
  controls.autoRotateSpeed = 0.45;
  controls.update();

  // --- 3. Physical Sky Dome + Real-time PMREM Environment + Sun & Hemisphere Lighting ---
  const sky = new Sky();
  sky.scale.setScalar(4500);
  scene.add(sky);

  const skyUniforms = sky.material.uniforms;
  skyUniforms['turbidity'].value = 6.5;
  skyUniforms['rayleigh'].value = 2.1;
  skyUniforms['mieCoefficient'].value = 0.006;
  skyUniforms['mieDirectionalG'].value = 0.82;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyEnvScene = new THREE.Scene();
  const skyEnvMesh = new Sky();
  skyEnvMesh.scale.setScalar(100);
  skyEnvScene.add(skyEnvMesh);
  let envRT: THREE.WebGLRenderTarget | null = null;

  const sunLight = new THREE.DirectionalLight(0xffe0b2, 3.1);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(4096, 4096);
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 920;
  const shadowHalf = 225;
  sunLight.shadow.camera.left = -shadowHalf;
  sunLight.shadow.camera.right = shadowHalf;
  sunLight.shadow.camera.top = shadowHalf;
  sunLight.shadow.camera.bottom = -shadowHalf;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.065;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0x9ec0df, 0x8f623d, 0.72);
  scene.add(hemiLight);

  const sunDir = new THREE.Vector3();

  function updateSunLighting(elevationDeg: number): void {
    const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
    // Azimuth matching our Blender SSW golden-hour raking light
    const theta = THREE.MathUtils.degToRad(212);
    sunDir.setFromSphericalCoords(1, phi, theta);

    skyUniforms['sunPosition'].value.copy(sunDir);
    const envU = skyEnvMesh.material.uniforms;
    envU['turbidity'].value = skyUniforms['turbidity'].value;
    envU['rayleigh'].value = skyUniforms['rayleigh'].value;
    envU['mieCoefficient'].value = skyUniforms['mieCoefficient'].value;
    envU['mieDirectionalG'].value = skyUniforms['mieDirectionalG'].value;
    envU['sunPosition'].value.copy(sunDir);

    // Position sun light relative to city center
    sunLight.position.copy(sunDir).multiplyScalar(420);
    sunLight.target.position.set(0, 8, 0);

    // Warm golden-amber at low sun, crisp ivory at midday
    const t = THREE.MathUtils.clamp((elevationDeg - 5) / 55, 0, 1);
    const lowColor = new THREE.Color(0xffb469);
    const highColor = new THREE.Color(0xfff5e4);
    sunLight.color.copy(lowColor).lerp(highColor, Math.pow(t, 0.65));
    sunLight.intensity = THREE.MathUtils.lerp(3.2, 4.1, t);

    hemiLight.intensity = THREE.MathUtils.lerp(0.62, 0.95, t);
    const fogLow = new THREE.Color(0xd5a474);
    const fogHigh = new THREE.Color(0xd9ceb8);
    fog.color.copy(fogLow).lerp(fogHigh, t);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(0.92, 0.98, t);

    // Rebuild PMREM environment for accurate river/bath reflections
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(skyEnvScene, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = THREE.MathUtils.lerp(0.65, 0.9, t);

    // Label readout
    const phase =
      elevationDeg <= 10
        ? 'Dawn'
        : elevationDeg <= 24
          ? 'Golden Hour'
          : elevationDeg <= 46
            ? 'Afternoon'
            : 'Midday';
    sunReadout.textContent = `${phase} · ${Math.round(elevationDeg)}°`;
  }

  updateSunLighting(Number(sunSlider.value));

  // --- 4. Procedural Material Enhancers & Water/Kiln Animation Handles ---
  const brickTerracotta = createBrickTextures([156, 76, 46], [116, 52, 30], [118, 94, 70], 101, 1.5);
  const brickOchre = createBrickTextures([174, 108, 62], [134, 78, 42], [128, 102, 74], 202, 1.5);
  const brickBuff = createBrickTextures([170, 120, 74], [138, 94, 58], [132, 108, 82], 303, 1.4);
  const brickCitadel = createBrickTextures([162, 84, 48], [128, 62, 34], [122, 96, 72], 404, 1.6);
  const brickDark = createBrickTextures([102, 48, 30], [74, 34, 22], [86, 68, 52], 505, 1.7);
  const brickPaving = createBrickTextures([158, 96, 56], [126, 72, 40], [108, 84, 62], 606, 1.8);
  const plasterBund = createPlasterTextures([164, 120, 76], [124, 84, 48], 707, 0.75, true);
  const earthPlain = createPlasterTextures([152, 118, 76], [116, 86, 52], 808, 1.8, false);
  const streetEarth = createPlasterTextures([156, 118, 76], [118, 86, 52], 909, 1.4, false);
  const cropWheat = createCropTexture([178, 138, 56], [132, 98, 34], 1010);
  const cropGreen = createCropTexture([64, 118, 42], [42, 82, 26], 1111);

  const riverNormal = createWaterNormalMap(0.9, 2.2);
  const bathNormal = createWaterNormalMap(1.4, 2.2);
  let kilnEmberMat: THREE.MeshStandardMaterial | null = null;

  const originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const clayMaterial = new THREE.MeshStandardMaterial({
    color: 0xdccab2,
    roughness: 0.88,
    metalness: 0.0,
  });

  function enhanceBlenderMaterial(mat: THREE.Material): THREE.Material {
    if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
    const name = mat.name;

    if (name === 'Brick_Terracotta') {
      mat.color.setHex(0xffffff);
      mat.map = brickTerracotta.map;
      mat.bumpMap = brickTerracotta.bumpMap;
      mat.bumpScale = 0.08;
      mat.roughness = 0.88;
    } else if (name === 'Brick_Ochre') {
      mat.color.setHex(0xffffff);
      mat.map = brickOchre.map;
      mat.bumpMap = brickOchre.bumpMap;
      mat.bumpScale = 0.075;
      mat.roughness = 0.88;
    } else if (name === 'Brick_Buff') {
      mat.color.setHex(0xffffff);
      mat.map = brickBuff.map;
      mat.bumpMap = brickBuff.bumpMap;
      mat.bumpScale = 0.07;
      mat.roughness = 0.89;
    } else if (name === 'Brick_Citadel_Fine') {
      mat.color.setHex(0xffffff);
      mat.map = brickCitadel.map;
      mat.bumpMap = brickCitadel.bumpMap;
      mat.bumpScale = 0.08;
      mat.roughness = 0.85;
    } else if (name === 'Brick_Dark_Kiln') {
      mat.color.setHex(0xffffff);
      mat.map = brickDark.map;
      mat.bumpMap = brickDark.bumpMap;
      mat.bumpScale = 0.09;
      mat.roughness = 0.86;
    } else if (name === 'Paving_Brick') {
      mat.color.setHex(0xffffff);
      mat.map = brickPaving.map;
      mat.bumpMap = brickPaving.bumpMap;
      mat.bumpScale = 0.05;
      mat.roughness = 0.84;
    } else if (name === 'Mudbrick_Bund_Plaster') {
      mat.color.setHex(0xffffff);
      mat.map = plasterBund.map;
      mat.bumpMap = plasterBund.bumpMap;
      mat.bumpScale = 0.09;
      mat.roughness = 0.93;
    } else if (name === 'Alluvial_Plain') {
      mat.color.setHex(0xffffff);
      mat.map = earthPlain.map;
      mat.bumpMap = earthPlain.bumpMap;
      mat.bumpScale = 0.06;
      mat.roughness = 0.96;
    } else if (name === 'Street_Earth') {
      mat.color.setHex(0xffffff);
      mat.map = streetEarth.map;
      mat.bumpMap = streetEarth.bumpMap;
      mat.bumpScale = 0.06;
      mat.roughness = 0.94;
    } else if (name === 'Crop_Rabi_Wheat') {
      mat.color.setHex(0xffffff);
      mat.map = cropWheat;
      mat.roughness = 0.92;
    } else if (name === 'Crop_Kharif_Green') {
      mat.color.setHex(0xffffff);
      mat.map = cropGreen;
      mat.roughness = 0.88;
    } else if (name === 'Indus_River_Water') {
      mat.color.setRGB(0.05, 0.19, 0.21);
      mat.roughness = 0.11;
      mat.metalness = 0.14;
      mat.normalMap = riverNormal;
      mat.normalScale.set(0.24, 0.24);
      mat.envMapIntensity = 1.25;
    } else if (name === 'Great_Bath_Water') {
      mat.color.setRGB(0.05, 0.45, 0.49);
      mat.roughness = 0.06;
      mat.metalness = 0.1;
      mat.transparent = true;
      mat.opacity = 0.84;
      mat.normalMap = bathNormal;
      mat.normalScale.set(0.32, 0.32);
      mat.envMapIntensity = 1.5;
    } else if (name === 'Kiln_Ember_Glow') {
      mat.emissive.setRGB(1.0, 0.38, 0.04);
      mat.emissiveIntensity = 3.6;
      kilnEmberMat = mat;
    } else if (name === 'Date_Palm_Frond') {
      mat.side = THREE.DoubleSide;
      mat.roughness = 0.62;
    } else if (name.startsWith('Cloth_')) {
      mat.side = THREE.DoubleSide;
    }

    mat.needsUpdate = true;
    return mat;
  }

  // --- 5. Layer Registry ---
  const layers: LayerDef[] = [
    { key: 'citadel', label: 'Western Citadel', objects: [] },
    { key: 'lowerTown', label: 'Lower Town & Bund Wall', objects: [] },
    { key: 'docks', label: 'Docks, Boats & Carts', objects: [] },
    { key: 'foliage', label: 'Date Palms & Acacia', objects: [] },
    { key: 'farmlands', label: 'Irrigated Farmlands', objects: [] },
  ];
  const layerMap = new Map<LayerKey, LayerDef>(layers.map((l) => [l.key, l]));

  function registerObjectLayer(obj: THREE.Object3D): void {
    const n = obj.name;
    if (n.includes('Western_Citadel') || n.includes('Great_Bath')) {
      layerMap.get('citadel')?.objects.push(obj);
    } else if (n.includes('Lower_Town')) {
      layerMap.get('lowerTown')?.objects.push(obj);
    } else if (n.includes('Docks_Boats')) {
      layerMap.get('docks')?.objects.push(obj);
    } else if (n.startsWith('DatePalm') || n.startsWith('Acacia')) {
      layerMap.get('foliage')?.objects.push(obj);
    } else if (n.includes('Farmlands')) {
      layerMap.get('farmlands')?.objects.push(obj);
    }
  }

  // Build layer checkboxes safely via DOM API
  for (const layer of layers) {
    const row = document.createElement('label');
    row.className = 'md-layer-row';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = true;
    cb.addEventListener('change', () => {
      for (const obj of layer.objects) {
        obj.visible = cb.checked;
      }
    });
    const span = document.createElement('span');
    span.textContent = layer.label;
    row.appendChild(cb);
    row.appendChild(span);
    layerListEl.appendChild(row);
  }

  // --- 6. Load Exported Blender GLB Scene (Draco-compressed, local JS decoder) ---
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath('./draco/');
  dracoLoader.setDecoderConfig({ type: 'js' });
  const gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(dracoLoader);
  let totalTriangles = 0;
  let totalMeshes = 0;

  gltfLoader.load(
    './mohenjo_daro.glb',
    (gltf) => {
      const root = gltf.scene;
      root.traverse((obj) => {
        registerObjectLayer(obj);
        if (obj instanceof THREE.Mesh) {
          totalMeshes += 1;
          const geom = obj.geometry;
          if (geom.index) {
            totalTriangles += geom.index.count / 3;
          } else if (geom.attributes.position) {
            totalTriangles += geom.attributes.position.count / 3;
          }

          const isTerrainOrWater =
            obj.name.includes('Floodplain') ||
            obj.name.includes('Horizon') ||
            obj.name.includes('River_Surface') ||
            obj.name.includes('Bath_Water');

          obj.castShadow = !isTerrainOrWater;
          obj.receiveShadow = true;

          if (Array.isArray(obj.material)) {
            obj.material = obj.material.map(enhanceBlenderMaterial);
          } else if (obj.material) {
            obj.material = enhanceBlenderMaterial(obj.material);
          }
          originalMaterials.set(obj, obj.material);
        }
      });

      scene.add(root);
      loaderProgress.value = 100;
      loaderStatus.textContent = 'Ready!';
      window.setTimeout(() => loaderEl.classList.add('is-done'), 220);

      const triK = Math.round(totalTriangles / 1000);
      statsBadge.textContent = `${triK}k triangles · ${totalMeshes} meshes · WebGL 2.0`;
    },
    (evt) => {
      if (evt.total > 0) {
        const pct = Math.min(95, Math.round((evt.loaded / evt.total) * 90) + 5);
        loaderProgress.value = pct;
        loaderStatus.textContent = `Streaming Blender glTF (${(evt.loaded / 1048576).toFixed(1)} MB)…`;
      }
    },
    () => {
      loaderStatus.textContent = 'Could not load /mohenjo_daro.glb — run export_glb.py first.';
    }
  );

  // --- 7. Interactive 3D Landmark Pins (WebGL Sprites + Raycaster, zero inline CSS!) ---
  const pinGroup = new THREE.Group();
  pinGroup.name = 'LandmarkPins';
  scene.add(pinGroup);

  const pinEntries: PinEntry[] = LANDMARKS.map((landmark, idx) => {
    const texDefault = createPinSpriteTexture(idx + 1, false);
    const texSelected = createPinSpriteTexture(idx + 1, true);
    const mat = new THREE.SpriteMaterial({
      map: texDefault,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(...landmark.position);
    sprite.scale.set(7.5, 7.5, 1);
    sprite.renderOrder = 10;
    pinGroup.add(sprite);
    return { landmark, sprite, baseY: landmark.position[1], texDefault, texSelected };
  });

  let selectedLandmark: LandmarkInfo | null = null;

  function showLandmarkCard(lm: LandmarkInfo | null): void {
    selectedLandmark = lm;
    for (const p of pinEntries) {
      const mat = p.sprite.material;
      mat.map = lm && p.landmark.id === lm.id ? p.texSelected : p.texDefault;
      mat.needsUpdate = true;
    }
    if (!lm) {
      cardEl.classList.add('is-hidden');
      return;
    }
    cardArea.textContent = lm.area;
    cardTitle.textContent = lm.title;
    cardBody.textContent = lm.summary;
    cardSource.textContent = lm.source;
    cardEl.classList.remove('is-hidden');
  }

  cardClose.addEventListener('click', () => showLandmarkCard(null));
  cardFly.addEventListener('click', () => {
    if (!selectedLandmark) return;
    flyTo(selectedLandmark.cameraPos, selectedLandmark.cameraTarget, 42);
  });

  // --- 8. Smooth Camera Fly-To Transitions & Preset Dock ---
  let activeTransition: FlyTransition | null = null;
  const presetButtons = new Map<string, HTMLButtonElement>();

  function flyTo(
    pos: [number, number, number],
    target: [number, number, number],
    fov = 40,
    durationMs = 1150
  ): void {
    controls.autoRotate = false;
    btnOrbit.classList.remove('is-active');
    activeTransition = {
      startTime: performance.now(),
      duration: durationMs,
      fromPos: camera.position.clone(),
      toPos: new THREE.Vector3(...pos),
      fromTarget: controls.target.clone(),
      toTarget: new THREE.Vector3(...target),
      fromFov: camera.fov,
      toFov: fov,
    };
  }

  function activatePreset(preset: CameraPreset): void {
    for (const [id, btn] of presetButtons) {
      btn.classList.toggle('is-active', id === preset.id);
    }
    flyTo(preset.position, preset.target, preset.fov);
    if (preset.landmarkId) {
      const lm = LANDMARKS.find((l) => l.id === preset.landmarkId) ?? null;
      showLandmarkCard(lm);
    } else {
      showLandmarkCard(null);
    }
  }

  for (const preset of CAMERA_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'md-preset-btn';
    if (preset.id === initialPreset.id) btn.classList.add('is-active');
    btn.textContent = preset.label;
    btn.addEventListener('click', () => activatePreset(preset));
    presetsEl.appendChild(btn);
    presetButtons.set(preset.id, btn);
  }

  // Cancel scripted fly-to if user starts orbiting manually
  controls.addEventListener('start', () => {
    activeTransition = null;
    viewport.classList.add('is-dragging');
  });
  controls.addEventListener('end', () => {
    viewport.classList.remove('is-dragging');
  });

  // --- 9. Raycasting for 3D Landmark Pin Hover & Click ---
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };

  function pickPin(clientX: number, clientY: number): PinEntry | null {
    if (!pinGroup.visible) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(
      pinEntries.map((p) => p.sprite),
      false
    );
    if (hits.length === 0) return null;
    return pinEntries.find((p) => p.sprite === hits[0].object) ?? null;
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
  });

  renderer.domElement.addEventListener('pointermove', (e) => {
    const hit = pickPin(e.clientX, e.clientY);
    viewport.classList.toggle('is-pointer', hit !== null);
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moved > 6) return;
    const hit = pickPin(e.clientX, e.clientY);
    if (hit) {
      showLandmarkCard(hit.landmark);
      flyTo(hit.landmark.cameraPos, hit.landmark.cameraTarget, 42);
    }
  });

  // --- 10. UI Control Handlers ---
  sunSlider.addEventListener('input', () => {
    updateSunLighting(Number(sunSlider.value));
  });

  togglePanelBtn.addEventListener('click', () => {
    const collapsed = panelBody.classList.toggle('is-collapsed');
    togglePanelBtn.textContent = collapsed ? '+' : '−';
    togglePanelBtn.setAttribute('aria-expanded', String(!collapsed));
  });

  btnPins.addEventListener('click', () => {
    pinGroup.visible = !pinGroup.visible;
    btnPins.classList.toggle('is-active', pinGroup.visible);
    if (!pinGroup.visible) showLandmarkCard(null);
  });

  btnOrbit.addEventListener('click', () => {
    controls.autoRotate = !controls.autoRotate;
    btnOrbit.classList.toggle('is-active', controls.autoRotate);
  });

  let isClayMode = false;
  let isWireMode = false;

  function applyInspectionMaterials(): void {
    for (const [mesh, orig] of originalMaterials) {
      if (isClayMode) {
        clayMaterial.wireframe = isWireMode;
        mesh.material = clayMaterial;
      } else {
        mesh.material = orig;
        const mats = Array.isArray(orig) ? orig : [orig];
        for (const m of mats) {
          if ('wireframe' in m) {
            (m as THREE.MeshStandardMaterial).wireframe = isWireMode;
          }
        }
      }
    }
  }

  btnClay.addEventListener('click', () => {
    isClayMode = !isClayMode;
    btnClay.classList.toggle('is-active', isClayMode);
    applyInspectionMaterials();
  });

  btnWire.addEventListener('click', () => {
    isWireMode = !isWireMode;
    btnWire.classList.toggle('is-active', isWireMode);
    applyInspectionMaterials();
  });

  // --- 11. Keyboard Free-Flight (WASD / Arrows) & Number Shortcuts (1-6) ---
  const pressedKeys = new Set<string>();
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const key = e.key.toLowerCase();
    if (key >= '1' && key <= String(CAMERA_PRESETS.length)) {
      const preset = CAMERA_PRESETS[Number(key) - 1];
      if (preset) activatePreset(preset);
      return;
    }
    if (key === ' ') {
      e.preventDefault();
      controls.autoRotate = !controls.autoRotate;
      btnOrbit.classList.toggle('is-active', controls.autoRotate);
      return;
    }
    if (key === 'escape') {
      showLandmarkCard(null);
      return;
    }
    pressedKeys.add(key);
  });
  window.addEventListener('keyup', (e) => {
    pressedKeys.delete(e.key.toLowerCase());
  });

  // --- 12. Resize Handler ---
  window.addEventListener('resize', () => {
    const w = viewport.clientWidth;
    const h = Math.max(1, viewport.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  // --- 13. Main 60 FPS Animation Loop ---
  const clock = new THREE.Clock();
  const moveForward = new THREE.Vector3();
  const moveRight = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0, 1, 0);

  function animate(): void {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.08);
    const elapsed = clock.elapsedTime;

    // Animate water surface ripples & twin kiln ember glow
    riverNormal.offset.y += dt * 0.04;
    riverNormal.offset.x += dt * 0.008;
    bathNormal.offset.x += dt * 0.015;
    bathNormal.offset.y -= dt * 0.012;
    if (kilnEmberMat) {
      kilnEmberMat.emissiveIntensity = 3.2 + Math.sin(elapsed * 4.5) * 0.85;
    }

    // Distance-normalized subtle floating animation for 3D landmark pins
    if (pinGroup.visible) {
      for (let i = 0; i < pinEntries.length; i++) {
        const p = pinEntries[i];
        p.sprite.position.y = p.baseY + Math.sin(elapsed * 2.1 + i * 0.9) * 0.65;
        const dist = camera.position.distanceTo(p.sprite.position);
        const s = THREE.MathUtils.clamp(dist * 0.036, 3.0, 13.5);
        p.sprite.scale.set(s, s, 1);
      }
    }

    // Camera fly-to interpolation
    if (activeTransition) {
      const t = Math.min(1, (performance.now() - activeTransition.startTime) / activeTransition.duration);
      const e = easeInOutCubic(t);
      camera.position.lerpVectors(activeTransition.fromPos, activeTransition.toPos, e);
      controls.target.lerpVectors(activeTransition.fromTarget, activeTransition.toTarget, e);
      camera.fov = THREE.MathUtils.lerp(activeTransition.fromFov, activeTransition.toFov, e);
      camera.updateProjectionMatrix();
      if (t >= 1) activeTransition = null;
    }

    // Smooth WASD / Arrow keyboard fly-cam
    if (pressedKeys.size > 0) {
      const distFactor = Math.max(18, camera.position.distanceTo(controls.target) * 0.55);
      const speed = distFactor * dt;
      camera.getWorldDirection(moveForward);
      moveForward.y = 0;
      if (moveForward.lengthSq() > 0.0001) moveForward.normalize();
      moveRight.crossVectors(moveForward, upAxis).normalize();

      const delta = new THREE.Vector3();
      if (pressedKeys.has('w') || pressedKeys.has('arrowup')) delta.addScaledVector(moveForward, speed);
      if (pressedKeys.has('s') || pressedKeys.has('arrowdown')) delta.addScaledVector(moveForward, -speed);
      if (pressedKeys.has('d') || pressedKeys.has('arrowright')) delta.addScaledVector(moveRight, speed);
      if (pressedKeys.has('a') || pressedKeys.has('arrowleft')) delta.addScaledVector(moveRight, -speed);
      if (pressedKeys.has('e')) delta.y += speed * 0.6;
      if (pressedKeys.has('q')) delta.y -= speed * 0.6;

      if (delta.lengthSq() > 0) {
        activeTransition = null;
        camera.position.add(delta);
        controls.target.add(delta);
      }
    }

    controls.update();
    renderer.render(scene, camera);
  }

  animate();
}

init();
