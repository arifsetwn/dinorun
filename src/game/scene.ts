import { litePixelRatio } from './quality';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { terrainTile } from './terrain';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createValleyPanoramaBackdrop } from './backdrop';
import { LANE_WIDTH, type RunnerEngine } from './engine';
import {
  createBoulderModel,
  createEggModel,
  createLogModel,
  createPowerupModel,
  createPteroModel,
  toonMat,
} from './models';
import { SkaterAnimator } from './skaterAnim';

function makeShadow(radiusX: number, radiusZ: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(1, 16),
    new THREE.MeshBasicMaterial({
      color: 0x1e2a22,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(radiusX, radiusZ, 1);
  mesh.position.y = 0.03;
  return mesh;
}

// Static, single-material GLBs can share one draw call per prop. Bake node
// transforms once before cloning. Leave animated or multi-material assets intact.
function batchStaticModel(root: THREE.Group): THREE.Object3D {
  const parts: THREE.Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) parts.push(node);
  });
  if (
    parts.length < 2 ||
    parts.some(
      (m) =>
        m instanceof THREE.SkinnedMesh ||
        Array.isArray(m.material) ||
        m.material !== parts[0].material ||
        m.morphTargetInfluences,
    )
  )
    return root;
  const geometries = parts.map((m) => m.geometry.clone().applyMatrix4(m.matrixWorld));
  const merged = mergeGeometries(geometries);
  return merged ? new THREE.Mesh(merged, parts[0].material) : root;
}

export class DinoScene {
  private cameraTarget = new THREE.Vector3();
  private activeIds = new Set<number>();
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.1, 240);
  private renderer: THREE.WebGLRenderer;

  // Polyfork GLB rigs & animators
  private playerRoot = new THREE.Group();
  private riderGroup = new THREE.Group();
  private skateboardObj: THREE.Object3D | null = null;
  private kidObj: THREE.Object3D | null = null;
  private skaterAnim: SkaterAnimator | null = null;
  private playerShadow = makeShadow(0.75, 0.95);
  private shieldBubble: THREE.Mesh;

  private trexRoot = new THREE.Group();
  private trexObj: THREE.Object3D | null = null;
  private trexMixer: THREE.AnimationMixer | null = null;
  private trexActions: Record<string, THREE.AnimationAction> = {};
  private trexCurrentClip = '';
  private trexShadow = makeShadow(1.6, 2.2);

  // Polyfork prehistoric obstacle & scenery templates
  private logTemplate: THREE.Object3D | null = null;
  private boulderTemplate: THREE.Object3D | null = null;
  private flightClip?: THREE.AnimationClip;
  private flights = new WeakMap<THREE.Group, { body: THREE.Object3D; mixer: THREE.AnimationMixer }>();
  private pteroTemplate: THREE.Object3D | null = null;
  private ginkgoTemplate: THREE.Object3D | null = null;
  private fernTemplate: THREE.Object3D | null = null;
  private mushroomTemplate: THREE.Object3D | null = null;
  private nestTemplate: THREE.Object3D | null = null;
  private decorativeLoaded = false;
  private brachioGroup = new THREE.Group();
  private valleyDinos: THREE.Group[] = [];
  private outerProps: THREE.Group[] = [];
  private finishGate = new THREE.Group();

  private props: THREE.Group[] = [];
  private meadow = terrainTile(false, 180);
  private trail = terrainTile(true, LANE_WIDTH * 3 + 1.2);
  private obstacleMeshes = new Map<
    number,
    { kind: 'log' | 'ptero' | 'boulder'; mesh: THREE.Group }
  >();
  private pickupMeshes = new Map<
    number,
    { kind: 'egg' | 'golden_egg' | 'shield' | 'magnet'; mesh: THREE.Group }
  >();
  private obstaclePools: Record<'log' | 'ptero' | 'boulder', THREE.Group[]> = {
    log: [],
    ptero: [],
    boulder: [],
  };
  private pickupPools: Record<'egg' | 'golden_egg' | 'shield' | 'magnet', THREE.Group[]> = {
    egg: [],
    golden_egg: [],
    shield: [],
    magnet: [],
  };
  private skyColorMorning = new THREE.Color(0x74c7ff);
  private skyColorSunset = new THREE.Color(0xf6a96b);
  private currentSky = new THREE.Color(0x74c7ff);
  private fog: THREE.Fog;
  private time = 0;
  private lite = false;
  private reducedMotion = false;
  private container: HTMLElement;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialLite = false,
    private onResize = () => {},
  ) {
    this.container = container;
    this.lite = initialLite;
    this.scene.background = this.currentSky;
    this.fog = new THREE.Fog(this.currentSky.getHex(), 52, 155);
    this.scene.fog = this.fog;

    // Disable MSAA & prefer low-power GPU upfront on low-RAM TVs
    this.renderer = new THREE.WebGLRenderer({
      antialias: !initialLite,
      powerPreference: initialLite ? 'low-power' : 'high-performance',
    });

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xfffdf2, 0x92bfa4, 1.6);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff7df, 1.7);
    sun.position.set(16, 28, 18);
    this.scene.add(sun);

    this.buildWorld();

    // Player group (Raka on Skateboard)
    this.playerRoot.add(this.riderGroup);
    this.shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.25, 18, 16),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
      }),
    );
    this.shieldBubble.position.set(0, 0.95, 0);
    this.shieldBubble.visible = false;
    this.playerRoot.add(this.shieldBubble);
    this.scene.add(this.playerRoot);
    this.scene.add(this.playerShadow);

    // T-Rex group on left-rear flank
    this.trexRoot.position.set(-4.6, 0, -2.5);
    this.scene.add(this.trexRoot);
    this.scene.add(this.trexShadow);

    // Gentle giant Brachiosaurus grazing in the distant valley
    this.brachioGroup.position.set(22, 0, -68);
    this.brachioGroup.rotation.y = -Math.PI / 2.6;
    this.scene.add(this.brachioGroup);

    // Friendly valley dinos (Triceratops on left, Stegosaurus on right) that scroll past slowly
    const trikeGroup = new THREE.Group();
    trikeGroup.position.set(-15.5, 0, -42);
    trikeGroup.rotation.y = Math.PI * 0.35;
    this.scene.add(trikeGroup);
    this.valleyDinos.push(trikeGroup);

    const stegoGroup = new THREE.Group();
    stegoGroup.position.set(16.5, 0, -92);
    stegoGroup.rotation.y = -Math.PI * 0.38;
    this.scene.add(stegoGroup);
    this.valleyDinos.push(stegoGroup);

    // 3D Checkered Finish Gate (appears as Raka nears 500 m!)
    this.buildFinishGate();
    this.finishGate.visible = false;
    this.scene.add(this.finishGate);

    this.camera.position.set(0, 4.4, 7.8);
    this.camera.lookAt(0, 1.35, -18);

    const resize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.resizeBuffer(w, h);
    };
    resize();
    this.resizeObserver = new ResizeObserver(resize);
    this.resizeObserver.observe(container);

    this.loadCoreModels();
    if (!initialLite) {
      this.loadDecorativeModels();
    }
    this.setLite(initialLite);
  }

  private resizeBuffer(w = this.container.clientWidth, h = this.container.clientHeight): void {
    const ratio = this.lite ? litePixelRatio(w, h) : Math.min(window.devicePixelRatio || 1, 1.75);
    const canvas = this.renderer.domElement;
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      this.renderer.setDrawingBufferSize(w, h, ratio);
      this.onResize();
    }
  }

  private loadCoreModels(): void {
    const loader = new GLTFLoader();

    // 1. Skateboard
    loader.load('/models/skateboard.glb', (gltf) => {
      const board = gltf.scene;
      board.scale.set(1.55, 1.3, 1.45);
      board.position.set(0, 0, 0);
      this.skateboardObj = board;
      this.riderGroup.add(board);
    });

    // 2. Beginner Kid Skater (Raka) with smooth procedural Mixamo skateboard animator
    loader.load('/models/kid-skater.glb', (gltf) => {
      const kid = gltf.scene;
      kid.scale.setScalar(1.2);
      kid.position.set(0, 0.2, 0);
      kid.rotation.y = 0;
      this.kidObj = kid;
      this.riderGroup.add(kid);
      this.skaterAnim = new SkaterAnimator(kid);
    });

    // 3. Tyrannosaurus
    loader.load('/models/trex.glb', (gltf) => {
      const trex = gltf.scene;
      trex.scale.setScalar(0.68);
      this.trexObj = trex;
      this.trexRoot.add(trex);

      if (gltf.animations.length > 0) {
        this.trexMixer = new THREE.AnimationMixer(trex);
        for (const clip of gltf.animations) {
          this.trexActions[clip.name] = this.trexMixer.clipAction(clip);
        }
        this.playTrexClip('Idle');
      }
    });

    // 4. Core Gameplay Obstacles & Lightweight Border Foliage
    loader.load('/models/fallen-log.glb', (gltf) => {
      const log = gltf.scene;
      log.scale.set(0.75, 1.05, 1.05);
      this.logTemplate = log;
    });

    loader.load('/models/boulder.glb', (gltf) => {
      const boulder = batchStaticModel(gltf.scene);
      boulder.scale.set(1.05, 1.55, 1.1);
      this.boulderTemplate = boulder;
    });

    loader.load('/models/pteranodon.glb?flight=1', (gltf) => {
      const ptero = gltf.scene;
      ptero.scale.setScalar(1.1);
      this.flightClip = gltf.animations.find(clip => clip.name === 'Fly');
      if (!this.flightClip) return;
      ptero.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.frustumCulled = false;
        }
      });
      this.pteroTemplate = ptero;
    });

    loader.load('/models/ginkgo-tree.glb', (gltf) => {
      this.ginkgoTemplate = batchStaticModel(gltf.scene);
      this.upgradeSceneryProps();
    });

    loader.load('/models/fern-clump.glb', (gltf) => {
      this.fernTemplate = batchStaticModel(gltf.scene);
      this.upgradeSceneryProps();
    });
  }

  /**
   * Skip all five decorative GLBs when starting in Lite mode.
   * Loaded on demand if the user switches from Lite to Full.
   */
  private loadDecorativeModels(): void {
    if (this.decorativeLoaded) return;
    this.decorativeLoaded = true;
    const loader = new GLTFLoader();

    loader.load('/models/mushrooms.glb', (gltf) => {
      this.mushroomTemplate = batchStaticModel(gltf.scene);
      this.upgradeSceneryProps();
    });

    loader.load('/models/dino-nest.glb', (gltf) => {
      this.nestTemplate = batchStaticModel(gltf.scene);
      this.upgradeSceneryProps();
    });

    loader.load('/models/brachiosaurus.glb', (gltf) => {
      const brachio = gltf.scene;
      brachio.scale.setScalar(1.1);
      this.brachioGroup.add(brachio);
    });

    loader.load('/models/triceratops.glb', (gltf) => {
      const trike = gltf.scene;
      trike.scale.setScalar(0.85);
      this.valleyDinos[0]?.add(trike);
    });

    loader.load('/models/stegosaurus.glb', (gltf) => {
      const stego = gltf.scene;
      stego.scale.setScalar(0.85);
      this.valleyDinos[1]?.add(stego);
    });
  }

  private upgradeSceneryProps(): void {
    if (!this.ginkgoTemplate || !this.fernTemplate) return;
    // Inner corridor (close to the track): Ginkgo trees, Fern clumps, Giant Mushrooms, Dino Nests
    for (let i = 0; i < this.props.length; i++) {
      const holder = this.props[i];
      holder.clear();
      if (this.lite && !holder.visible) continue;
      const mod = i % 5;
      if (mod === 0 || mod === 3) {
        const tree = this.ginkgoTemplate.clone();
        const s = 0.52 + (i % 3) * 0.1;
        tree.scale.setScalar(s);
        tree.rotation.y = (i * 1.37) % (Math.PI * 2);
        holder.add(tree);
      } else if (mod === 1 && this.mushroomTemplate) {
        const mush = this.mushroomTemplate.clone();
        mush.scale.setScalar(1.35);
        mush.rotation.y = i * 1.7;
        holder.add(mush);
      } else if (mod === 4 && this.nestTemplate) {
        const nest = this.nestTemplate.clone();
        nest.scale.setScalar(0.9);
        nest.rotation.y = i * 0.9;
        holder.add(nest);
      } else {
        const fern = this.fernTemplate.clone();
        const s = 1.25 + (i % 2) * 0.35;
        fern.scale.setScalar(s);
        fern.rotation.y = (i * 2.1) % (Math.PI * 2);
        holder.add(fern);
      }
    }

    if (this.lite) return;
    // Outer forest layer (fills the left & right valley fields; auto-hidden in Lite mode)
    for (let i = 0; i < this.outerProps.length; i++) {
      const holder = this.outerProps[i];
      holder.clear();
      if (i % 2 === 0) {
        const tree = this.ginkgoTemplate.clone();
        const s = 0.72 + (i % 3) * 0.16;
        tree.scale.setScalar(s);
        tree.rotation.y = (i * 2.4) % (Math.PI * 2);
        holder.add(tree);
      } else {
        const fern = this.fernTemplate.clone();
        fern.scale.setScalar(1.65);
        fern.rotation.y = i * 1.3;
        holder.add(fern);
      }
    }
  }

  private playTrexClip(name: string): void {
    if (!this.trexActions[name] || this.trexCurrentClip === name) return;
    const prev = this.trexActions[this.trexCurrentClip];
    const next = this.trexActions[name];
    next.reset().fadeIn(0.2).play();
    prev?.fadeOut(0.2);
    this.trexCurrentClip = name;
  }

  setLite(lite: boolean): void {
    const changed = lite !== this.lite;
    this.lite = lite;
    this.resizeBuffer();
    if (!lite) this.loadDecorativeModels();
    for (let i = 0; i < this.props.length; i++) {
      this.props[i].visible = !lite || i % 4 < 2;
    }
    for (const p of this.outerProps) p.visible = !lite;
    if (changed) {
      if (lite) for (const prop of this.outerProps) prop.clear();
      this.upgradeSceneryProps();
    }
    this.brachioGroup.visible = !lite;
    for (const d of this.valleyDinos) d.visible = !lite;
  }

  setReducedMotion(on: boolean): void {
    this.reducedMotion = on;
  }

  private buildWorld(): void {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 240),
      toonMat(0xffffff, { map: this.meadow }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.04, -75);
    this.scene.add(ground);

    const trackWidth = LANE_WIDTH * 3 + 1.2;
    const track = new THREE.Mesh(
      new THREE.PlaneGeometry(trackWidth, 240),
      toonMat(0xffffff, { map: this.trail }),
    );
    track.rotation.x = -Math.PI / 2;
    track.position.set(0, 0, -75);
    this.scene.add(track);

    const rimMat = toonMat(0x2d7a46);
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 240), rimMat);
      rim.position.set(side * (trackWidth / 2 + 0.25), 0.1, -75);
      this.scene.add(rim);
    }

    // Curved 2D anime Prehistoric Valley Panorama (1 draw call — downscaled in Lite mode!)
    this.scene.add(createValleyPanoramaBackdrop(this.lite));

    // Prehistoric turquoise river ribbon winding along the left meadow
    const river = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 240),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 }),
    );
    river.rotation.x = -Math.PI / 2;
    river.position.set(-22, 0.01, -75);
    this.scene.add(river);

    // Inner corridor prop holders (Polyfork Ginkgo, Fern, Giant Mushrooms, Dino Nests)
    for (let i = 0; i < 28; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = 12 - i * 4.6;
      const prop = new THREE.Group();
      prop.position.set(side * (trackWidth / 2 + 2.4 + (i % 3) * 1.5), 0, z);
      this.scene.add(prop);
      this.props.push(prop);
    }

    // Outer forest layer filling left & right valley meadows
    for (let i = 0; i < 24; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = 10 - i * 5.6;
      const prop = new THREE.Group();
      prop.position.set(side * (trackWidth / 2 + 9.5 + (i % 4) * 3.8), 0, z);
      this.scene.add(prop);
      this.outerProps.push(prop);
    }
  }

  private buildFinishGate(): void {
    const trackWidth = LANE_WIDTH * 3 + 1.8;
    const pillarMat = toonMat(0x8d5524);
    const goldMat = toonMat(0xffd60a);

    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 5.4, 8), pillarMat);
      pillar.position.set(side * (trackWidth / 2), 2.7, 0);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), goldMat);
      cap.position.set(side * (trackWidth / 2), 5.5, 0);
      this.finishGate.add(pillar, cap);
    }

    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const sq = 32;
    for (let y = 0; y < 128; y += sq) {
      for (let x = 0; x < 512; x += sq) {
        ctx.fillStyle = (x / sq + y / sq) % 2 === 0 ? '#ffffff' : '#1e2a22';
        ctx.fillRect(x, y, sq, sq);
      }
    }
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(140, 22, 232, 84);
    ctx.strokeStyle = '#1e2a22';
    ctx.lineWidth = 8;
    ctx.strokeRect(140, 22, 232, 84);
    ctx.fillStyle = '#1e2a22';
    ctx.font = 'bold 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FINISH!', 256, 66);

    const bannerTex = new THREE.CanvasTexture(c);
    bannerTex.colorSpace = THREE.SRGBColorSpace;
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(trackWidth + 0.4, 1.45, 0.22),
      new THREE.MeshBasicMaterial({ map: bannerTex }),
    );
    banner.position.set(0, 4.65, 0);
    this.finishGate.add(banner);
  }

  private spawnObstacleVisual(kind: 'log' | 'ptero' | 'boulder'): THREE.Group {
    const g = new THREE.Group();
    if (kind === 'log') {
      g.add(this.logTemplate ? this.logTemplate.clone() : createLogModel());
    } else if (kind === 'boulder') {
      g.add(this.boulderTemplate ? this.boulderTemplate.clone() : createBoulderModel());
    } else {
      g.add(makeShadow(1.15, 0.65));
      if (this.pteroTemplate && this.flightClip) {
        const p = SkeletonUtils.clone(this.pteroTemplate);
        // The flight rig already lifts the hips ~1.4 units above its origin.
        p.position.y = 0.42;
        const mixer = new THREE.AnimationMixer(p);
        const action = mixer.clipAction(this.flightClip);
        action.time = Math.random() * this.flightClip.duration;
        action.play();
        this.flights.set(g, { body: p, mixer });
        g.add(p);
      } else {
        g.add(createPteroModel());
      }
    }
    return g;
  }

  private acquireObstacle(kind: 'log' | 'ptero' | 'boulder'): THREE.Group {
    let pooled = this.obstaclePools[kind].pop();
    // Replace a temporary fallback once the rig has loaded.
    if (kind === 'ptero' && pooled && this.flightClip && !this.flights.has(pooled)) {
      this.scene.remove(pooled);
      pooled = undefined;
    }
    if (pooled) {
      pooled.visible = true;
      return pooled;
    }
    const g = this.spawnObstacleVisual(kind);
    this.scene.add(g);
    return g;
  }

  private releaseObstacle(kind: 'log' | 'ptero' | 'boulder', mesh: THREE.Group): void {
    mesh.visible = false;
    this.obstaclePools[kind].push(mesh);
  }

  private acquirePickup(kind: 'egg' | 'golden_egg' | 'shield' | 'magnet'): THREE.Group {
    const pooled = this.pickupPools[kind].pop();
    if (pooled) {
      pooled.visible = true;
      return pooled;
    }
    const g =
      kind === 'egg' || kind === 'golden_egg'
        ? createEggModel(kind === 'golden_egg')
        : createPowerupModel(kind);
    this.scene.add(g);
    return g;
  }

  private releasePickup(kind: 'egg' | 'golden_egg' | 'shield' | 'magnet', mesh: THREE.Group): void {
    mesh.visible = false;
    this.pickupPools[kind].push(mesh);
  }

  update(engine: RunnerEngine, dt: number): void {
    this.time += dt;
    const playing = engine.state.phase === 'playing';
    const isLobby = engine.state.phase === 'lobby';
    // Keep homepage/lobby completely static (road & scenery only scroll while actively playing)
    const scrollSpeed = playing ? engine.state.speed : 0;

    if (this.trexMixer) {
      this.trexMixer.update(dt * (playing ? 1.25 : 0.85));
    }

    const sunsetT = Math.min(1, engine.state.distance / 650);
    this.currentSky.copy(this.skyColorMorning).lerp(this.skyColorSunset, sunsetT);
    this.scene.background = this.currentSky;
    this.fog.color.copy(this.currentSky);

    const dz = scrollSpeed * dt;
    this.trail.offset.y = (this.trail.offset.y + dz / 13) % 1;
    this.meadow.offset.y = this.trail.offset.y;
    for (const prop of this.props) {
      prop.position.z += dz;
      if (prop.position.z > 14) prop.position.z -= 128.8;
    }
    if (!this.lite) {
      for (const prop of this.outerProps) {
        prop.position.z += dz;
        if (prop.position.z > 14) prop.position.z -= 134.4;
      }
      for (const dino of this.valleyDinos) {
        dino.position.z += dz * 0.72;
        if (dino.position.z > 16) dino.position.z -= 135;
      }
    }

    // Gentle distant Brachiosaurus breathing sway
    this.brachioGroup.position.y = Math.sin(this.time * 1.2) * 0.08;

    // Smooth procedural skeletal skateboard animation for Raka!
    const sliding = engine.slideTimer > 0;
    const targetYaw = isLobby ? 0.25 : Math.PI;
    this.playerRoot.rotation.y += (targetYaw - this.playerRoot.rotation.y) * Math.min(1, dt * 8);

    // Face forward toward the camera in Lobby; turn sideways into authentic skate stance during play
    if (this.kidObj) {
      const targetKidYaw = isLobby ? 0 : Math.PI / 2 - 0.1;
      this.kidObj.rotation.y += (targetKidYaw - this.kidObj.rotation.y) * Math.min(1, dt * 10);
    }
    if (this.skateboardObj) {
      const targetBoardYaw = isLobby ? 0.42 : 0;
      this.skateboardObj.rotation.y +=
        (targetBoardYaw - this.skateboardObj.rotation.y) * Math.min(1, dt * 10);
    }

    const skateBob =
      playing && engine.playerY <= 0.08 && !sliding ? Math.sin(this.time * 10) * 0.025 : 0;
    this.playerRoot.position.set(engine.playerX, engine.playerY + skateBob, 0);
    this.playerShadow.position.set(engine.playerX, 0.03, 0);
    this.playerShadow.scale.setScalar(Math.max(0.45, 1 - engine.playerY * 0.18));

    this.skaterAnim?.update(
      {
        dt,
        time: this.time,
        playing,
        isLobby,
        steerTilt: engine.steerTilt,
        playerY: engine.playerY,
        playerVy: engine.playerVy,
        sliding,
        speed: engine.state.speed,
      },
      this.riderGroup,
      this.skateboardObj,
    );

    this.playerRoot.visible = engine.invulnTimer <= 0 || Math.floor(this.time * 16) % 2 === 0;
    this.shieldBubble.visible = engine.state.shieldActive;
    if (engine.state.shieldActive) {
      this.shieldBubble.rotation.y += dt * 1.8;
    }

    // Polyfork T-Rex chasing on the LEFT-REAR FLANK
    const threat = engine.state.trexThreat;
    this.playTrexClip(playing ? 'Run' : 'Idle');

    const targetTrexX = isLobby ? -3.8 : engine.playerX - (5.6 - threat * 2.1);
    const targetTrexZ = isLobby ? -2.8 : 1.5 + (1 - threat) * 1.9;
    this.trexRoot.position.x += (targetTrexX - this.trexRoot.position.x) * Math.min(1, dt * 6);
    this.trexRoot.position.z += (targetTrexZ - this.trexRoot.position.z) * Math.min(1, dt * 6);

    const targetTrexYaw = isLobby ? 0.55 : Math.PI - 0.22;
    this.trexRoot.rotation.y += (targetTrexYaw - this.trexRoot.rotation.y) * Math.min(1, dt * 6);
    this.trexShadow.position.set(this.trexRoot.position.x, 0.03, this.trexRoot.position.z);

    if (this.trexObj) {
      const jaw = this.trexObj.getObjectByName('Jaw');
      if (jaw && engine.roarTimer > 0) {
        jaw.rotation.x = THREE.MathUtils.degToRad(16);
      }
    }

    // Camera framing
    if (isLobby) {
      this.camera.position.lerp(this.cameraTarget.set(2.1, 2.3, 5.8), Math.min(1, dt * 4));
      this.camera.lookAt(1.1, 1.2, -1.2);
    } else {
      const shake =
        !this.reducedMotion && engine.roarTimer > 0
          ? Math.sin(this.time * 55) * 0.14 * engine.roarTimer
          : 0;
      this.camera.position.lerp(
        this.cameraTarget.set(engine.playerX * 0.42 + shake, 3.85 + shake * 0.4, 7.2),
        Math.min(1, dt * 8),
      );
      this.camera.lookAt(engine.playerX * 0.35, 1.45, -18);
    }

    // Show & slide the 3D Finish Gate toward Raka as he nears 500 m
    const remainingMeters = engine.state.targetDistance - engine.state.distance;
    const gateZ = -(remainingMeters / 0.65);
    this.finishGate.visible = !isLobby && gateZ > -145 && gateZ < 14;
    if (this.finishGate.visible) {
      this.finishGate.position.set(0, 0, gateZ);
    }

    const activeIds = this.activeIds;
    activeIds.clear();
    for (const obs of engine.obstacles) {
      activeIds.add(obs.id);
      let entry = this.obstacleMeshes.get(obs.id);
      if (!entry) {
        entry = { kind: obs.kind, mesh: this.acquireObstacle(obs.kind) };
        this.obstacleMeshes.set(obs.id, entry);
      }
      const mesh = entry.mesh;
      mesh.position.set(obs.lane * LANE_WIDTH, 0, obs.z);
      if (obs.kind === 'ptero') {
        const flight = this.flights.get(mesh);
        if (flight) {
          // Advance only active rigs. Vary wingbeats independently of game speed.
          const phase = flight.mixer.time * 2.2 + obs.id;
          flight.mixer.update(playing ? dt * (1.28 + 0.17 * Math.sin(phase)) : 0);
          flight.body.rotation.z = this.reducedMotion ? 0 : 0.055 * Math.sin(phase);
        } else {
          const flap = Math.sin(this.time * 12 + obs.id) * 0.48;
          const lw = mesh.getObjectByName('leftWing');
          const rw = mesh.getObjectByName('rightWing');
          if (lw) lw.rotation.z = flap;
          if (rw) rw.rotation.z = -flap;
        }
      }
    }
    for (const [id, entry] of this.obstacleMeshes) {
      if (!activeIds.has(id)) {
        this.releaseObstacle(entry.kind, entry.mesh);
        this.obstacleMeshes.delete(id);
      }
    }

    // Sync pickups using recycled object pools
    activeIds.clear();
    for (const p of engine.pickups) {
      activeIds.add(p.id);
      let entry = this.pickupMeshes.get(p.id);
      if (!entry) {
        entry = { kind: p.kind, mesh: this.acquirePickup(p.kind) };
        this.pickupMeshes.set(p.id, entry);
      }
      entry.mesh.position.set(p.x, p.y + Math.sin(this.time * 5 + p.id) * 0.12, p.z);
      entry.mesh.rotation.y = this.time * 2.4 + p.id;
    }
    for (const [id, entry] of this.pickupMeshes) {
      if (!activeIds.has(id)) {
        this.releasePickup(entry.kind, entry.mesh);
        this.pickupMeshes.delete(id);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.renderer.dispose();
  }
}
