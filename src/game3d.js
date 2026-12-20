import * as THREE from 'three';
import { createTextureLibrary } from './textures.js?v=20261220';
import { createPlayerCar, createTrafficCar } from './models.js?v=20261220';
import {
  BIOMES,
  STAGE_LEN,
  CHECKPOINT_LOCAL_S,
  FINISH_LOCAL_S,
  FORK_WIDEN_START,
  FORK_SPLIT_START,
  RoadCourse,
  buildStageGroup,
  disposeObjectTree,
} from './track3d.js?v=20261220';
import { CarPhysics, TOP_SPEED, BOOST_SPEED, MS_TO_KMH } from './physics.js?v=20261220';
import { SoundEngine, RADIO_STATIONS } from './audio.js?v=20261220';

const STORAGE_BEST_KEY = 'sunset_drive_86_3d_best';
const STORAGE_STATION_KEY = 'sunset_drive_86_station';
const START_TIME = 64.0;

const CAMERA_MODES = [
  { id: 'chase', label: 'CHASE', back: 6.2, height: 2.02, lookAhead: 24.0, baseFov: 54 },
  { id: 'close', label: 'CLOSE', back: 4.8, height: 1.70, lookAhead: 22.0, baseFov: 56 },
  { id: 'bumper', label: 'BUMPER', back: -0.9, height: 1.12, lookAhead: 30.0, baseFov: 66 },
];

const TRAFFIC_SPECS = [
  { variant: 'convertible', color: 0x2692ec },
  { variant: 'coupe', color: 0xf5b800 },
  { variant: 'sedan', color: 0xf2f4f7 },
  { variant: 'pickup', color: 0x2ec4b6 },
  { variant: 'van', color: 0xe64d43 },
  { variant: 'coupe', color: 0x5c7cfa },
  { variant: 'sedan', color: 0xff8c42 },
];

const MAP_NODE_POS = {
  beach: { x: 22, y: 34 },
  canyon: { x: 118, y: 16 },
  riviera: { x: 118, y: 52 },
  alpine: { x: 160, y: 16 },
  neon: { x: 160, y: 52 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const fmtScore = (n) => String(Math.floor(Math.max(0, n))).padStart(6, '0');
const fmtTime = (sec) => {
  const s = Math.max(0, sec);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
};

// Dynamic shader sky dome interpolating smoothly between biomes
function createSkyDome() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x0966c8) },
      uMid: { value: new THREE.Color(0x38b6ff) },
      uHor: { value: new THREE.Color(0xccefff) },
      uSunColor: { value: new THREE.Color(0xfff6c2) },
      uSunDir: { value: new THREE.Vector3(0.32, 0.34, -0.88).normalize() },
      uStars: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uStars;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = h < 0.34
          ? mix(uHor, uMid, smoothstep(0.0, 0.34, h))
          : mix(uMid, uTop, smoothstep(0.34, 0.92, h));

        // Blazing sun disc + soft atmospheric Mie halo
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        float sunDisc = smoothstep(0.9968, 0.9982, sunDot);
        float sunHalo = pow(sunDot, 22.0) * 0.55 + pow(sunDot, 220.0) * 0.9;
        col += uSunColor * (sunHalo * 0.65 + sunDisc * 1.35);

        // Soft drifting cloud bands
        if (d.y > 0.06) {
          vec2 cu = d.xz / (d.y + 0.22) * 0.65 + vec2(uTime * 0.008, 0.0);
          float c1 = sin(cu.x * 2.1 + sin(cu.y * 1.7)) * 0.5 + 0.5;
          float c2 = sin(cu.x * 4.3 - cu.y * 3.1 + 1.4) * 0.5 + 0.5;
          float cloud = smoothstep(0.68, 0.90, c1 * 0.65 + c2 * 0.35) * smoothstep(0.06, 0.22, d.y) * smoothstep(0.85, 0.28, d.y);
          col = mix(col, mix(vec3(1.0), uHor, 0.2), cloud * 0.58);
        }

        // Subtle twinkling twilight stars
        if (uStars > 0.01 && d.y > 0.14) {
          vec2 sg = floor(d.xz / (d.y + 0.1) * 140.0);
          float st = hash(sg);
          if (st > 0.994) {
            float tw = 0.6 + 0.4 * sin(uTime * 3.0 + st * 90.0);
            col += vec3(1.0, 0.97, 0.9) * uStars * tw * smoothstep(0.14, 0.4, d.y);
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(720, 32, 20), mat);
  return { mesh, mat };
}

class Outrun3DGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.ui = this.bindDom();

    // Parse optional QA preview / autotest query params
    const params = new URLSearchParams(window.location.search);
    this.autotest = params.get('autotest');
    const previewBiome = params.get('previewStage');
    this.initialBiome = previewBiome && BIOMES[previewBiome] ? previewBiome : 'beach';
    this.isPreviewOnly = Boolean(previewBiome && BIOMES[previewBiome]);

    // WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.SRGBColorSpace) {
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy?.() || 4;
    this.textures = createTextureLibrary(THREE, maxAniso);
    this.audio = new SoundEngine();

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xbfeaff, 140, 520);
    this.camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.3, 950);

    // Sky dome + pre-cached procedural PMREM env maps for all biomes (0ms swap on stage transition!)
    this.sky = createSkyDome();
    this.scene.add(this.sky.mesh);
    this._tmpColor = new THREE.Color();
    this._tmpSunVec = new THREE.Vector3();
    this.envMaps = {};
    this.prebuildEnvMaps();
    this.applyEnvMap(BIOMES[this.initialBiome]);

    // Three-point outdoor lighting
    this.hemiLight = new THREE.HemisphereLight(0x8ad8ff, 0x4b7f42, 0.85);
    this.scene.add(this.hemiLight);
    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.42);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6d0, 1.9);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    const sc = 36;
    this.sunLight.shadow.camera.left = -sc;
    this.sunLight.shadow.camera.right = sc;
    this.sunLight.shadow.camera.top = sc;
    this.sunLight.shadow.camera.bottom = -sc;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Animated coastal ocean plane anchored to absolute stage seaLevel (never floods valleys!)
    const oceanGeo = new THREE.PlaneGeometry(1800, 1800);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0eaad4,
      map: this.textures.water,
      roughness: 0.24,
      metalness: 0.18,
      transparent: true,
      opacity: 1.0,
    });
    this.oceanMesh = new THREE.Mesh(oceanGeo, this.oceanMat);
    this.oceanY = -2.4;
    this.oceanOpacity = 1.0;
    this.oceanMesh.position.y = this.oceanY;
    this.oceanMesh.receiveShadow = true;
    this.scene.add(this.oceanMesh);

    // Hero Player Car (1986 Ferrari Testarossa Convertible)
    this.player = createPlayerCar(THREE, this.textures);
    this.scene.add(this.player.group);

    // Particles (3D smoke, sand, sparks, fireworks) + Slipstream wind ribbons + Persistent Skid Marks
    this.initParticlePool();
    this.initSkidMarks();
    this.initSlipstreamRibbons();

    // State
    this.physics = new CarPhysics();
    this.mode = 'title'; // 'title' | 'countdown' | 'playing' | 'paused' | 'finished' | 'gameover'
    this.bestScore = Number(localStorage.getItem(STORAGE_BEST_KEY) || 0);
    const savedSt = localStorage.getItem(STORAGE_STATION_KEY);
    if (savedSt !== null) {
      const parsed = Number(savedSt);
      const clampedSt = Number.isFinite(parsed)
        ? clamp(Math.floor(parsed), 0, RADIO_STATIONS.length - 1)
        : 0;
      this.audio.setStation(clampedSt);
    } else {
      this.audio.setStation(0);
    }

    // Touch / mobile landscape detection (?mobilePreview=1 enables touch UI on desktop for QA)
    this.isTouch =
      'ontouchstart' in window ||
      (navigator.maxTouchPoints || 0) > 0 ||
      params.get('mobilePreview') === '1';
    this.autoGas = this.isTouch;
    if (this.isTouch) {
      document.body.classList.add('touch-mode');
    }
    this.syncAutoGasUi();

    this.camModeIdx = 0;
    this.camPos = new THREE.Vector3(0, 3, 10);
    this.camLook = new THREE.Vector3(0, 1, -20);
    this.camInitialized = false;
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.globalTime = 0;

    this.course = null;
    this.stageGroups = []; // { stageIndex, group, animated, startGlobalS, endGlobalS }
    this.traffic = [];
    this.routeHistory = [this.initialBiome];
    this.activeBiome = BIOMES[this.initialBiome];
    this.targetBiome = BIOMES[this.initialBiome];
    this.biomeBlend = 1.0;

    this.timeLeft = START_TIME;
    this.elapsedTime = 0;
    this.countdownTimer = 0;
    this.lastDigit = 4;
    this.lastLowSec = 11;
    this.forkAnnounced = false;
    this.checkpointCrossedFor = -1;
    this.calloutTimer = 0;
    this.finishCelebration = 0;

    this.keys = { left: false, right: false, up: false, down: false, drift: false };

    this.buildStationButtons();
    this.syncAudioUi();
    this.bindEvents();
    this.handleResize();

    // Load initial course & attract mode
    this.initCourse(this.initialBiome);
    this.applyBiomeImmediate(BIOMES[this.initialBiome]);
    this.physics.reset(26, 0);
    this.physics.speed = 52;
    this.camInitialized = false;

    if (this.autotest === 'fork') {
      this.startRace(true);
      this.ensurePreviewMounted(0, 'left');
      this.ensurePreviewMounted(0, 'right');
      this.physics.reset(FORK_WIDEN_START - 120, 0);
      this.physics.speed = 68;
      this.mode = 'playing';
      this.ui.countdownOverlay.classList.add('hidden');
      this.camInitialized = false;
    } else if (params.get('previewResult') === '1') {
      this.startRace(true);
      this.physics.score = 110647;
      this.physics.topSpeedKmh = 340;
      this.physics.nearMissCount = 18;
      this.physics.distance = 5780;
      this.elapsedTime = 75.2;
      this.routeHistory = ['beach', 'riviera', 'neon'];
      this.finishRace(true);
      this.ui.resultScreen.classList.remove('hidden');
      this.camInitialized = false;
    } else if (this.isPreviewOnly) {
      this.startRace(true);
      this.physics.reset(80, 0);
      this.physics.speed = 62;
      this.mode = 'playing';
      this.ui.countdownOverlay.classList.add('hidden');
      this.camInitialized = false;
    }

    this.exposeDebugHook();
    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  prebuildEnvMaps() {
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envScene = new THREE.Scene();
      const skyGeo = new THREE.SphereGeometry(20, 16, 12);
      const skyMat = new THREE.MeshBasicMaterial({ color: 0x38b6ff, side: THREE.BackSide });
      envScene.add(new THREE.Mesh(skyGeo, skyMat));

      const gndGeo = new THREE.PlaneGeometry(40, 40);
      const gndMat = new THREE.MeshBasicMaterial({ color: 0x3ca652 });
      const gnd = new THREE.Mesh(gndGeo, gndMat);
      gnd.rotation.x = -Math.PI / 2;
      gnd.position.y = -4;
      envScene.add(gnd);

      const sunGeo = new THREE.SphereGeometry(2.5, 10, 8);
      const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff6c2 });
      const sun = new THREE.Mesh(sunGeo, sunMat);
      sun.position.set(6, 7, -12);
      envScene.add(sun);

      for (const [id, biome] of Object.entries(BIOMES)) {
        skyMat.color.setHex(biome.sky.mid);
        gndMat.color.setHex(biome.groundColor);
        sunMat.color.setHex(biome.sky.sunColor);
        this.envMaps[id] = pmrem.fromScene(envScene).texture;
      }

      skyGeo.dispose();
      skyMat.dispose();
      gndGeo.dispose();
      gndMat.dispose();
      sunGeo.dispose();
      sunMat.dispose();
      pmrem.dispose();
    } catch {
      // Safe fallback if PMREM unsupported in software WebGL
    }
  }

  applyEnvMap(biome) {
    if (!biome) return;
    const cached = this.envMaps?.[biome.id];
    if (cached && this.scene.environment !== cached) {
      this.scene.environment = cached;
    }
  }

  bindDom() {
    const id = (s) => document.getElementById(s);
    return {
      hudTop: id('hud-top'),
      hudBottom: id('hud-bottom'),
      hudScore: id('hud-score'),
      hudCombo: id('hud-combo'),
      hudStatusBadge: id('hud-status-badge'),
      hudTime: id('hud-time'),
      timerPlate: id('timer-plate'),
      hudStageLabel: id('hud-stage-label'),
      hudDistLabel: id('hud-dist-label'),
      hudProgressFill: id('hud-progress-fill'),
      hudProgressCar: id('hud-progress-car'),
      hudRadioName: id('hud-radio-name'),
      btnRadio: id('btn-radio'),
      btnCam: id('btn-cam'),
      btnFullscreen: id('btn-fullscreen'),
      iconFsEnter: id('icon-fs-enter'),
      iconFsExit: id('icon-fs-exit'),
      btnTitleFs: id('btn-title-fs'),
      btnMute: id('btn-mute'),
      iconSoundOn: id('icon-sound-on'),
      iconSoundOff: id('icon-sound-off'),
      btnPause: id('btn-pause'),
      forkBanner: id('fork-banner'),
      forkLeftName: id('fork-left-name'),
      forkRightName: id('fork-right-name'),
      callout: id('callout'),
      countdownOverlay: id('countdown-overlay'),
      countdownText: id('countdown-text'),
      mapCaption: id('map-caption'),
      mapPlayer: id('map-player'),
      mapNodes: {
        beach: id('map-beach'),
        canyon: id('map-canyon'),
        riviera: id('map-riviera'),
        alpine: id('map-alpine'),
        neon: id('map-neon'),
      },
      hudGear: id('hud-gear'),
      hudNeedle: id('hud-needle'),
      hudRpmArc: id('hud-rpm-arc'),
      hudBoostArc: id('hud-boost-arc'),
      hudSpeed: id('hud-speed'),
      mobGear: id('mob-gear'),
      mobSpeed: id('mob-speed'),
      mobRpmFill: id('mob-rpm-fill'),
      mobBoostFill: id('mob-boost-fill'),
      titleScreen: id('title-screen'),
      stationButtons: id('station-buttons'),
      btnPlay: id('btn-play'),
      titleBest: id('title-best'),
      pauseScreen: id('pause-screen'),
      btnResume: id('btn-resume'),
      btnRestartPause: id('btn-restart-pause'),
      btnQuit: id('btn-quit'),
      resultScreen: id('result-screen'),
      resultEyebrow: id('result-eyebrow'),
      resultTitle: id('result-title'),
      resultRoute: id('result-route'),
      resScore: id('res-score'),
      resBest: id('res-best'),
      resTime: id('res-time'),
      resTopSpeed: id('res-topspeed'),
      resNearMiss: id('res-nearmiss'),
      resDistance: id('res-distance'),
      resNewBest: id('res-newbest'),
      btnRaceAgain: id('btn-race-again'),
      btnBackTitle: id('btn-back-title'),
      tcLeft: id('tc-left'),
      tcRight: id('tc-right'),
      tcBrake: id('tc-brake'),
      tcDrift: id('tc-drift'),
      tcGas: id('tc-gas'),
      tcAuto: id('tc-auto'),
      touchSteerPad: id('touch-steer-pad'),
      btnDismissRotate: id('btn-dismiss-rotate'),
    };
  }

  initParticlePool() {
    this.particles = [];
    this.particleGroup = new THREE.Group();
    this.scene.add(this.particleGroup);
    const maxP = 360;
    for (let i = 0; i < maxP; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.smoke,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      this.particleGroup.add(sp);
      this.particles.push({ sprite: sp, active: false, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5, sz: 1, grow: 1, type: 'smoke' });
    }
    this.particleCursor = 0;
  }

  spawnParticle(worldPos, type = 'smoke', vx = 0, vy = 1.2, vz = 0, sz = 0.8) {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    p.active = true;
    p.type = type;
    p.sprite.visible = true;
    p.sprite.position.set(worldPos.x, worldPos.y, worldPos.z);
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = 0;
    p.maxLife = type === 'spark' ? 0.34 : type === 'firework' ? 0.95 : type === 'smoke' ? 1.15 : 0.62;
    p.sz = sz;
    p.grow = type === 'smoke' ? 2.6 : type === 'sand' ? 2.2 : 0.2;
    p.sprite.material.map = type === 'spark' || type === 'firework' ? this.textures.glow : this.textures.smoke;
    p.sprite.material.blending = type === 'spark' || type === 'firework' ? THREE.AdditiveBlending : THREE.NormalBlending;
    p.sprite.material.color.setHex(
      type === 'spark' ? 0xffd250 : type === 'sand' ? 0xebc682 : type === 'firework' ? 0xff5b3e : 0xffffff
    );
    p.sprite.scale.set(sz, sz, 1);
  }

  initSkidMarks() {
    this.maxSkids = 560;
    this.skidWrite = 0;
    this.skidGroup = new THREE.Group();
    this.scene.add(this.skidGroup);
    // Unit quad in XZ plane scaled/oriented per segment to connect prev->curr tire points with ZERO gaps
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x0b0d14,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.skidMesh = new THREE.InstancedMesh(geo, mat, this.maxSkids);
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxSkids; i++) this.skidMesh.setMatrixAt(i, hidden);
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.skidMesh.frustumCulled = false;
    this.skidGroup.add(this.skidMesh);
    this.prevSkidL = new THREE.Vector3();
    this.prevSkidR = new THREE.Vector3();
    this.hasPrevSkid = false;
  }

  stampSkidSegment(prevPt, currPt, width = 0.34) {
    const dx = currPt.x - prevPt.x;
    const dy = currPt.y - prevPt.y;
    const dz = currPt.z - prevPt.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.08 || len > 24.0) return;

    const fwd = new THREE.Vector3(dx, dy, dz).divideScalar(len);
    const upRef = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(upRef, fwd);
    if (right.lengthSq() < 1e-5) return;
    right.normalize();
    const realUp = new THREE.Vector3().crossVectors(fwd, right).normalize();

    const mid = new THREE.Vector3(
      (prevPt.x + currPt.x) * 0.5,
      (prevPt.y + currPt.y) * 0.5 + 0.025,
      (prevPt.z + currPt.z) * 0.5
    );
    const mat = new THREE.Matrix4().makeBasis(
      right.multiplyScalar(width),
      realUp,
      fwd.multiplyScalar(len + 0.14)
    );
    mat.setPosition(mid);
    this.skidMesh.setMatrixAt(this.skidWrite, mat);
    this.skidWrite = (this.skidWrite + 1) % this.maxSkids;
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  clearSkidMarks() {
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxSkids; i++) this.skidMesh.setMatrixAt(i, hidden);
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.hasPrevSkid = false;
  }

  initSlipstreamRibbons() {
    this.slipGroup = new THREE.Group();
    this.slipGroup.visible = false;
    const mat = new THREE.MeshBasicMaterial({
      color: 0xbff4ff,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.slipRings = [];
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.045, 6, 20, Math.PI), mat.clone());
      ring.position.set(0, 0.35, -3.2 - i * 1.4);
      this.slipGroup.add(ring);
      this.slipRings.push(ring);
    }
    this.player.group.add(this.slipGroup);
  }

  // ==================== COURSE & STAGE LIFECYCLE ====================
  clearCourseMeshes() {
    for (const sg of this.stageGroups) {
      this.scene.remove(sg.group);
      disposeObjectTree(THREE, sg.group);
    }
    this.stageGroups = [];
    for (const t of this.traffic) {
      this.scene.remove(t.mesh.group);
      disposeObjectTree(THREE, t.mesh.group);
    }
    this.traffic = [];
    this.clearSkidMarks();
  }

  initCourse(biomeId) {
    this.clearCourseMeshes();
    this.course = new RoadCourse(biomeId, this.isPreviewOnly);
    this.routeHistory = [biomeId];
    this.mountStage(this.course.stages[0]);
    this.spawnTraffic(20);
    this.forkAnnounced = false;
    this.checkpointCrossedFor = -1;
    this.updateRouteMap();
  }

  mountStage(stageData, previewSide = null) {
    // Avoid duplicating a stage group that was already pre-mounted
    const existing = this.stageGroups.find(
      (sg) => sg.stageIndex === stageData.stageIndex && sg.previewSide === previewSide
    );
    if (existing) return existing;

    const { group, animated, stubs } = buildStageGroup(THREE, stageData, this.textures);
    // Keep pre-built candidate stages hidden until fork commit so unchosen biome hills/props NEVER bleed across!
    if (previewSide !== null) {
      group.visible = false;
    }
    this.scene.add(group);
    const entry = {
      stageIndex: stageData.stageIndex,
      previewSide,
      group,
      animated,
      stubs,
      startGlobalS: stageData.startGlobalS,
      endGlobalS: stageData.endGlobalS,
      discardAfterS: null,
    };
    this.stageGroups.push(entry);
    return entry;
  }

  ensurePreviewMounted(stageIndex, side) {
    const previewData = this.course.ensurePreviewStage(stageIndex, side);
    if (!previewData) return null;
    return this.mountStage(previewData, side);
  }

  spawnTraffic(count = 20) {
    const lanes = [-6.4, -2.15, 2.15, 6.4];
    for (let i = 0; i < count; i++) {
      const spec = TRAFFIC_SPECS[i % TRAFFIC_SPECS.length];
      const mesh = createTrafficCar(THREE, this.textures, spec.variant, spec.color, i);
      this.scene.add(mesh.group);
      const lane = lanes[i % lanes.length];
      const s = 65 + i * 28 + Math.random() * 14;
      const spd = 24 + Math.random() * 20;
      this.traffic.push({
        mesh,
        s,
        d: lane,
        targetD: lane,
        speed: spd,
        baseSpeed: spd,
        previewBranch: null,
        nearMissAwarded: false,
      });
    }
  }

  applyBiomeImmediate(biome) {
    this.activeBiome = biome;
    this.targetBiome = biome;
    this.biomeBlend = 1.0;
    this.currentSunAzim = biome.sky.sunAzim;
    this.currentSunElev = biome.sky.sunElev;
    this.sky.mat.uniforms.uTop.value.setHex(biome.sky.top);
    this.sky.mat.uniforms.uMid.value.setHex(biome.sky.mid);
    this.sky.mat.uniforms.uHor.value.setHex(biome.sky.horizon);
    this.sky.mat.uniforms.uSunColor.value.setHex(biome.sky.sunColor);
    this.sky.mat.uniforms.uSunDir.value.set(biome.sky.sunAzim, biome.sky.sunElev, -0.88).normalize();
    this.sky.mat.uniforms.uStars.value = biome.sky.stars;
    this.scene.fog.color.setHex(biome.fogColor);
    this.scene.fog.near = biome.fogNear;
    this.scene.fog.far = biome.fogFar;
    this.hemiLight.color.setHex(biome.hemiSky);
    this.hemiLight.groundColor.setHex(biome.hemiGround);
    this.ambientLight.intensity = biome.ambient * 0.65;
    this.sunLight.intensity = biome.sunIntensity;
    const activeStage = this.course?.stages?.[0];
    this.oceanY = activeStage ? activeStage.seaLevel : (biome.coastal ? -2.4 : -40);
    this.oceanOpacity = biome.coastal ? 1.0 : 0.0;
    this.oceanMesh.position.y = this.oceanY;
    this.oceanMat.opacity = this.oceanOpacity;
    this.oceanMesh.visible = this.oceanOpacity > 0.01;
    this.applyEnvMap(biome);
  }

  blendBiomeTowards(nextBiome, dt) {
    if (this.biomeBlend >= 1) return;
    this.biomeBlend = Math.min(1, this.biomeBlend + dt * 0.42);
    const kFast = 1 - Math.exp(-2.2 * dt);
    const kMed = 1 - Math.exp(-1.8 * dt);
    const tmp = this._tmpColor;

    this.sky.mat.uniforms.uTop.value.lerp(tmp.setHex(nextBiome.sky.top), kFast);
    this.sky.mat.uniforms.uMid.value.lerp(tmp.setHex(nextBiome.sky.mid), kFast);
    this.sky.mat.uniforms.uHor.value.lerp(tmp.setHex(nextBiome.sky.horizon), kFast);
    this.sky.mat.uniforms.uSunColor.value.lerp(tmp.setHex(nextBiome.sky.sunColor), kFast);
    this.currentSunAzim = lerp(this.currentSunAzim ?? nextBiome.sky.sunAzim, nextBiome.sky.sunAzim, kMed);
    this.currentSunElev = lerp(this.currentSunElev ?? nextBiome.sky.sunElev, nextBiome.sky.sunElev, kMed);
    this.sky.mat.uniforms.uSunDir.value.set(this.currentSunAzim, this.currentSunElev, -0.88).normalize();
    this.sky.mat.uniforms.uStars.value = lerp(this.sky.mat.uniforms.uStars.value, nextBiome.sky.stars, kFast);
    this.scene.fog.color.lerp(tmp.setHex(nextBiome.fogColor), kFast);
    this.scene.fog.near = lerp(this.scene.fog.near, nextBiome.fogNear, kMed);
    this.scene.fog.far = lerp(this.scene.fog.far, nextBiome.fogFar, kMed);
    this.hemiLight.color.lerp(tmp.setHex(nextBiome.hemiSky), kFast);
    this.hemiLight.groundColor.lerp(tmp.setHex(nextBiome.hemiGround), kFast);
    this.ambientLight.intensity = lerp(this.ambientLight.intensity, nextBiome.ambient * 0.65, kMed);
    this.sunLight.intensity = lerp(this.sunLight.intensity, nextBiome.sunIntensity, kFast);
    if (this.biomeBlend >= 1) {
      this.activeBiome = nextBiome;
      this.applyEnvMap(nextBiome);
    }
  }

  // ==================== UI & EVENTS ====================
  buildStationButtons() {
    this.ui.stationButtons.innerHTML = '';
    const activeIdx = this.audio.getStationIndex();
    RADIO_STATIONS.forEach((st, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'station-btn' + (idx === activeIdx ? ' selected' : '');
      btn.textContent = st.shortName;
      btn.title = `${st.name} — ${st.genre}`;
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.setStation(idx);
        localStorage.setItem(STORAGE_STATION_KEY, String(idx));
        this.audio.playSfx('ui_click');
        this.syncAudioUi();
      });
      this.ui.stationButtons.appendChild(btn);
    });
    this.ui.titleBest.textContent = `BEST ${fmtScore(this.bestScore)}`;
  }

  syncAudioUi() {
    const idx = this.audio.getStationIndex();
    this.ui.hudRadioName.textContent = (RADIO_STATIONS[idx] || RADIO_STATIONS[0]).shortName;
    this.ui.stationButtons.querySelectorAll('.station-btn').forEach((b, i) => b.classList.toggle('selected', i === idx));
    const muted = this.audio.isMuted();
    this.ui.iconSoundOn.classList.toggle('hidden', muted);
    this.ui.iconSoundOff.classList.toggle('hidden', !muted);
  }

  syncAutoGasUi() {
    if (!this.ui.tcAuto) return;
    this.ui.tcAuto.classList.toggle('active', this.autoGas);
    this.ui.tcAuto.setAttribute('aria-pressed', this.autoGas ? 'true' : 'false');
  }

  bindEvents() {
    window.addEventListener('resize', () => this.handleResize());
    window.addEventListener('pointerdown', () => this.audio.unlock(), { passive: true });

    const setKey = (code, down) => {
      switch (code) {
        case 'ArrowLeft': case 'KeyA': this.keys.left = down; return true;
        case 'ArrowRight': case 'KeyD': this.keys.right = down; return true;
        case 'ArrowUp': case 'KeyW': this.keys.up = down; return true;
        case 'ArrowDown': case 'KeyS': this.keys.down = down; return true;
        case 'ShiftLeft': case 'ShiftRight': case 'Space': this.keys.drift = down; return true;
        default: return false;
      }
    };

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (setKey(e.code, true)) this.audio.unlock();
      if (e.repeat) return;

      if (e.code === 'KeyM') this.toggleMute();
      else if (e.code === 'KeyT') this.cycleRadio();
      else if (e.code === 'KeyC') this.cycleCamera();
      else if (e.code === 'KeyF') this.toggleFullscreen();
      else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.mode === 'playing' || this.mode === 'countdown') this.setPaused(true);
        else if (this.mode === 'paused') this.setPaused(false);
      } else if (e.code === 'KeyR' && this.mode !== 'title') this.startRace(false);
      else if (e.code === 'Enter' && (this.mode === 'title' || this.mode === 'finished' || this.mode === 'gameover')) {
        this.startRace(false);
      }
    });
    window.addEventListener('keyup', (e) => setKey(e.code, false));
    window.addEventListener('blur', () => {
      this.keys.left = this.keys.right = this.keys.up = this.keys.down = this.keys.drift = false;
    });

    this.ui.btnPlay.addEventListener('click', () => this.startRace(false));
    this.ui.btnRaceAgain.addEventListener('click', () => this.startRace(false));
    this.ui.btnRestartPause.addEventListener('click', () => this.startRace(false));
    this.ui.btnResume.addEventListener('click', () => this.setPaused(false));
    this.ui.btnQuit.addEventListener('click', () => this.returnToTitle());
    this.ui.btnBackTitle.addEventListener('click', () => this.returnToTitle());
    this.ui.btnPause.addEventListener('click', () => this.setPaused(this.mode !== 'paused'));
    this.ui.btnMute.addEventListener('click', () => this.toggleMute());
    this.ui.btnRadio.addEventListener('click', () => this.cycleRadio());
    if (this.ui.btnCam) this.ui.btnCam.addEventListener('click', () => this.cycleCamera());
    if (this.ui.btnFullscreen) this.ui.btnFullscreen.addEventListener('click', () => this.toggleFullscreen());
    if (this.ui.btnTitleFs) this.ui.btnTitleFs.addEventListener('click', () => this.toggleFullscreen());
    document.addEventListener('fullscreenchange', () => this.syncFullscreenUi());
    document.addEventListener('webkitfullscreenchange', () => this.syncFullscreenUi());

    if (this.ui.btnDismissRotate) {
      this.ui.btnDismissRotate.addEventListener('click', () => {
        document.body.classList.add('rotate-dismissed');
      });
    }

    if (this.ui.tcAuto) {
      this.ui.tcAuto.addEventListener('click', (e) => {
        e.preventDefault();
        this.audio.unlock();
        this.autoGas = !this.autoGas;
        this.syncAutoGasUi();
        this.audio.playSfx('ui_click');
      });
    }

    // True multi-touch pointer Sets per action so drifting while steering/braking works seamlessly!
    const activePointers = {
      left: new Set(),
      right: new Set(),
      up: new Set(),
      down: new Set(),
      drift: new Set(),
    };
    const syncBtnVisual = (el, on) => {
      if (el) el.classList.toggle('pressed', on);
    };
    const setActionPointer = (k, el, pid, down) => {
      const s = activePointers[k];
      if (!s) return;
      if (down) s.add(pid);
      else s.delete(pid);
      const isDown = s.size > 0;
      this.keys[k] = isDown;
      syncBtnVisual(el, isDown);
    };

    const bindMultiHold = (el, k) => {
      if (!el) return;
      const dn = (e) => {
        e.preventDefault();
        this.audio.unlock();
        el.setPointerCapture?.(e.pointerId);
        setActionPointer(k, el, e.pointerId, true);
      };
      const up = (e) => {
        e.preventDefault();
        setActionPointer(k, el, e.pointerId, false);
      };
      el.addEventListener('pointerdown', dn);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    };
    bindMultiHold(this.ui.tcBrake, 'down');
    bindMultiHold(this.ui.tcDrift, 'drift');
    bindMultiHold(this.ui.tcGas, 'up');

    // Left-thumb steering pad with fluid slide left <-> right tracking
    if (this.ui.touchSteerPad) {
      const steerPad = this.ui.touchSteerPad;
      const steerTouches = new Map(); // pointerId -> 'left' | 'right'
      const applySteerState = () => {
        let l = false;
        let r = false;
        for (const dir of steerTouches.values()) {
          if (dir === 'left') l = true;
          else if (dir === 'right') r = true;
        }
        this.keys.left = l;
        this.keys.right = r;
        syncBtnVisual(this.ui.tcLeft, l);
        syncBtnVisual(this.ui.tcRight, r);
      };
      const pickDir = (clientX) => {
        const rect = steerPad.getBoundingClientRect();
        return clientX < rect.left + rect.width * 0.5 ? 'left' : 'right';
      };
      steerPad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.audio.unlock();
        steerPad.setPointerCapture?.(e.pointerId);
        steerTouches.set(e.pointerId, pickDir(e.clientX));
        applySteerState();
      });
      steerPad.addEventListener('pointermove', (e) => {
        if (!steerTouches.has(e.pointerId)) return;
        e.preventDefault();
        steerTouches.set(e.pointerId, pickDir(e.clientX));
        applySteerState();
      });
      const clearSteer = (e) => {
        if (!steerTouches.has(e.pointerId)) return;
        e.preventDefault();
        steerTouches.delete(e.pointerId);
        applySteerState();
      };
      steerPad.addEventListener('pointerup', clearSteer);
      steerPad.addEventListener('pointercancel', clearSteer);
      steerPad.addEventListener('lostpointercapture', clearSteer);
    }
  }

  isFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  }

  syncFullscreenUi() {
    const active = this.isFullscreen();
    if (this.ui.iconFsEnter) this.ui.iconFsEnter.classList.toggle('hidden', active);
    if (this.ui.iconFsExit) this.ui.iconFsExit.classList.toggle('hidden', !active);
    if (this.ui.btnTitleFs) this.ui.btnTitleFs.textContent = active ? 'EXIT FULL' : 'FULLSCREEN';
    this.handleResize();
  }

  async toggleFullscreen() {
    this.audio.unlock();
    this.audio.playSfx('ui_click');
    const docEl = document.documentElement;
    try {
      if (this.isFullscreen()) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      } else {
        const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
        if (req) {
          await req.call(docEl);
          if (screen.orientation?.lock) {
            screen.orientation.lock('landscape').catch(() => {});
          }
        } else {
          // Graceful iOS Safari fallback: nudge scroll to minimize URL bar & hint PWA fullscreen
          window.scrollTo(0, 1);
          this.showCallout('iOS: SHARE → ADD TO HOME SCREEN', 'normal', 2.4);
        }
      }
    } catch {
      window.scrollTo(0, 1);
      this.showCallout('iOS: SHARE → ADD TO HOME SCREEN', 'normal', 2.4);
    }
    this.syncFullscreenUi();
  }

  toggleMute() {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.syncAudioUi();
  }

  cycleRadio() {
    this.audio.unlock();
    const st = this.audio.nextStation();
    localStorage.setItem(STORAGE_STATION_KEY, String(this.audio.getStationIndex()));
    this.audio.playSfx('ui_click');
    this.syncAudioUi();
    if (this.mode === 'playing') this.showCallout(`FM · ${st.name}`, 'normal', 1.1);
  }

  cycleCamera() {
    this.camModeIdx = (this.camModeIdx + 1) % CAMERA_MODES.length;
    const cm = CAMERA_MODES[this.camModeIdx];
    if (this.ui.btnCam) this.ui.btnCam.textContent = cm.label;
    this.player.group.visible = cm.id !== 'bumper';
    this.showCallout(`CAM · ${cm.label}`, 'normal', 0.75);
  }

  handleResize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  startRace(silent = false) {
    if (!silent) {
      this.audio.unlock();
      this.audio.playSfx('ui_click');
      // On real touch devices, politely attempt fullscreen + landscape lock on Start gesture
      if (this.isTouch && !window.location.search.includes('mobilePreview=1')) {
        try {
          if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
          }
          if (screen.orientation?.lock) {
            screen.orientation.lock('landscape').catch(() => {});
          }
        } catch {
          // Silently ignored on iOS Safari / desktop browsers
        }
      }
    }
    this.initCourse(this.initialBiome);
    this.applyBiomeImmediate(BIOMES[this.initialBiome]);
    this.physics.reset(18, 0);
    this.timeLeft = START_TIME;
    this.elapsedTime = 0;
    this.lastLowSec = 11;
    this.countdownTimer = 2.6;
    this.lastDigit = 4;
    this.camInitialized = false;
    this.player.group.visible = CAMERA_MODES[this.camModeIdx].id !== 'bumper';
    this.mode = 'countdown';

    this.ui.titleScreen.classList.add('hidden');
    this.ui.pauseScreen.classList.add('hidden');
    this.ui.resultScreen.classList.add('hidden');
    this.ui.hudTop.classList.remove('hidden');
    this.ui.hudBottom.classList.remove('hidden');
    this.ui.forkBanner.classList.add('hidden');
    this.ui.countdownOverlay.classList.remove('hidden');
    if (!silent) this.audio.startMusic();
    this.updateHud();
  }

  setPaused(pause) {
    if (pause && (this.mode === 'playing' || this.mode === 'countdown')) {
      this.prevMode = this.mode;
      this.mode = 'paused';
      this.ui.pauseScreen.classList.remove('hidden');
      this.audio.updateEngine({ active: false, speedRatio: 0, rpm: 0, gear: 1 });
    } else if (!pause && this.mode === 'paused') {
      this.mode = this.prevMode || 'playing';
      this.ui.pauseScreen.classList.add('hidden');
      this.lastFrame = performance.now();
    }
  }

  returnToTitle() {
    this.audio.stopMusic();
    this.audio.updateEngine({ active: false, speedRatio: 0, rpm: 0, gear: 1 });
    this.mode = 'title';
    this.initCourse(this.initialBiome);
    this.applyBiomeImmediate(BIOMES[this.initialBiome]);
    this.physics.reset(26, 0);
    this.physics.speed = 52;
    this.camInitialized = false;
    this.player.group.visible = true;
    this.ui.titleScreen.classList.remove('hidden');
    this.ui.pauseScreen.classList.add('hidden');
    this.ui.resultScreen.classList.add('hidden');
    this.ui.hudTop.classList.add('hidden');
    this.ui.hudBottom.classList.add('hidden');
    this.ui.forkBanner.classList.add('hidden');
    this.ui.countdownOverlay.classList.add('hidden');
    this.ui.titleBest.textContent = `BEST ${fmtScore(this.bestScore)}`;
  }

  finishRace(victory) {
    this.mode = victory ? 'finished' : 'gameover';
    this.ui.forkBanner.classList.add('hidden');
    this.ui.countdownOverlay.classList.add('hidden');

    if (victory) {
      const bonus = Math.floor(this.timeLeft * 250);
      this.physics.score += bonus;
      this.finishCelebration = 4.5;
      this.audio.playSfx('finish');
      this.showCallout(`CLEAR BONUS +${bonus}!`, 'good', 2.0);
    } else {
      this.audio.playSfx('gameover');
      this.showCallout('TIME UP!', 'warn', 1.5);
    }

    const finalScore = Math.floor(this.physics.score);
    const isNewBest = finalScore > this.bestScore;
    if (isNewBest) {
      this.bestScore = finalScore;
      localStorage.setItem(STORAGE_BEST_KEY, String(finalScore));
    }

    this.ui.resultEyebrow.textContent = victory ? 'STARLIGHT FINISH' : 'OUT OF TIME';
    this.ui.resultTitle.textContent = victory ? 'SUNSET CLEAR!' : 'RACE OVER';
    this.ui.resultRoute.textContent = this.routeHistory.map((id) => BIOMES[id]?.name || id).join('  →  ');
    this.ui.resScore.textContent = fmtScore(finalScore);
    this.ui.resBest.textContent = fmtScore(this.bestScore);
    this.ui.resTime.textContent = fmtTime(this.elapsedTime);
    this.ui.resTopSpeed.textContent = `${Math.round(this.physics.topSpeedKmh)} KM/H`;
    this.ui.resNearMiss.textContent = String(this.physics.nearMissCount);
    this.ui.resDistance.textContent = `${(this.physics.distance / 1000).toFixed(2)} KM`;
    this.ui.resNewBest.classList.toggle('hidden', !isNewBest);

    setTimeout(() => {
      if (this.mode === 'finished' || this.mode === 'gameover') {
        this.ui.resultScreen.classList.remove('hidden');
      }
    }, victory ? 1400 : 650);
  }

  showCallout(text, tone = 'normal', duration = 1.0) {
    const el = this.ui.callout;
    el.textContent = text;
    el.className = 'callout' + (tone === 'good' ? ' good' : tone === 'warn' ? ' warn' : '');
    void el.offsetWidth;
    this.calloutTimer = duration;
  }

  shake(dur, mag) {
    this.shakeTime = Math.max(this.shakeTime, dur);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  exposeDebugHook() {
    window.__OUTRUN_DEBUG__ = () => {
      const samp = this.course.sample(this.physics.s);
      const pw = this.course.worldPos(this.physics.s, this.physics.d, 0.04);
      const activeStage = this.course.getActiveStage(this.physics.s);
      return {
        mode: this.mode,
        stageIndex: samp.stageIndex,
        biomeId: samp.biomeId,
        route: [...this.routeHistory],
        s: Number(this.physics.s.toFixed(1)),
        d: Number(this.physics.d.toFixed(2)),
        playerY: Number(pw.y.toFixed(2)),
        oceanY: Number(this.oceanY.toFixed(2)),
        oceanOpacity: Number(this.oceanOpacity.toFixed(2)),
        seaLevel: Number(activeStage.seaLevel.toFixed(2)),
        speedKmh: Math.round(this.physics.speed * MS_TO_KMH),
        score: Math.floor(this.physics.score),
        timeLeft: Number(this.timeLeft.toFixed(1)),
        drifting: this.physics.drifting,
        driftDir: this.physics.driftDir,
        driftAngle: Number(this.physics.driftAngle.toFixed(3)),
        driftIntensity: Number(this.physics.driftIntensity.toFixed(2)),
        driftScore: this.physics.driftScore,
        slipstream: Number(this.physics.slipstream.toFixed(2)),
        boostCharge: Math.round(this.physics.boostCharge),
        boosting: this.physics.boostTimer > 0,
        gear: this.physics.gear,
        cameraMode: CAMERA_MODES[this.camModeIdx].id,
        autoGas: this.autoGas,
        isTouch: this.isTouch,
        station: this.audio.getStation().shortName,
      };
    };
  }

  // ==================== MAIN LOOP ====================
  loop(now) {
    const dt = clamp((now - this.lastFrame) / 1000, 0.001, 0.05);
    this.lastFrame = now;
    this.globalTime += dt;

    if (this.mode !== 'paused') {
      this.update(dt);
    }
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.ui.callout.classList.add('hidden');
    }
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    // Animate sky dome & ocean water scroll & lighthouse beams
    this.sky.mat.uniforms.uTime.value = this.globalTime;
    this.textures.water.offset.x += dt * 0.04;
    this.textures.water.offset.y += dt * 0.025;
    for (const sg of this.stageGroups) {
      for (const beam of sg.animated) beam.rotation.y += dt * 1.1;
    }

    this.blendBiomeTowards(this.targetBiome, dt);

    const throttleHeld = Boolean(this.keys.up || (this.autoGas && !this.keys.down));

    // Update active mode physics
    if (this.mode === 'title') {
      this.updateAttract(dt);
    } else if (this.mode === 'countdown') {
      this.countdownTimer -= dt;
      const dig = Math.ceil(this.countdownTimer);
      if (dig < this.lastDigit && dig >= 1 && dig <= 3) {
        this.lastDigit = dig;
        this.ui.countdownText.textContent = String(dig);
        this.audio.playSfx('countdown');
      }
      this.physics.rpm = throttleHeld ? lerp(this.physics.rpm, 0.88, dt * 6) : lerp(this.physics.rpm, 0.2, dt * 4);
      this.audio.updateEngine({ speedRatio: 0.08, rpm: this.physics.rpm, gear: 1, active: true });
      this.physics.stepTraffic(dt, this.traffic, this.course, true);
      if (this.countdownTimer <= 0) {
        this.mode = 'playing';
        this.ui.countdownText.textContent = 'GO!';
        this.audio.playSfx('go');
        if (throttleHeld) this.physics.speed = 10;
        setTimeout(() => this.ui.countdownOverlay.classList.add('hidden'), 500);
      }
    } else if (this.mode === 'finished' || this.mode === 'gameover') {
      this.physics.speed = Math.max(0, this.physics.speed - 18 * dt);
      this.physics.s += this.physics.speed * dt;
      this.physics.stepTraffic(dt, this.traffic, this.course, true);
      if (this.mode === 'finished') this.updateFireworks(dt);
      this.audio.updateEngine({ speedRatio: this.physics.speed / TOP_SPEED, rpm: 0.2, gear: 1, active: this.physics.speed > 4 });
    } else {
      // Active Racing!
      this.elapsedTime += dt;
      if (!this.isPreviewOnly) {
        this.timeLeft = Math.max(0, this.timeLeft - dt);
        const ws = Math.ceil(this.timeLeft);
        if (ws <= 10 && ws >= 1 && ws < this.lastLowSec) {
          this.lastLowSec = ws;
          this.audio.playSfx('low_time');
        } else if (ws > 10) this.lastLowSec = 11;
        if (this.timeLeft <= 0) {
          this.finishRace(false);
          return;
        }
      }

      const roadSample = this.course.sample(this.physics.s);
      const physEvents = this.physics.step(dt, { ...this.keys, autoGas: this.autoGas }, roadSample);
      const trafEvents = this.physics.stepTraffic(dt, this.traffic, this.course, false);
      this.handleEvents([...physEvents, ...trafEvents]);

      // Fork banner, staggered pre-mounting beyond fog & zero-teleport branch commit!
      const curStage = this.course.getCurrentStage();
      const localS = this.physics.s - curStage.startGlobalS;
      if (!curStage.isFinal && !curStage.committedSide) {
        // Pre-mount both candidate next stages on separate frames >950m before the checkpoint
        // so the road ahead NEVER ends in void, NEVER pops in, and NEVER hitches on commit!
        if (localS >= 850) {
          this.ensurePreviewMounted(curStage.stageIndex, 'left');
        }
        if (localS >= 1050) {
          this.ensurePreviewMounted(curStage.stageIndex, 'right');
        }

        if (!this.forkAnnounced && localS >= FORK_WIDEN_START - 210) {
          this.forkAnnounced = true;
          const lb = BIOMES[curStage.biome.nextLeft];
          const rb = BIOMES[curStage.biome.nextRight];
          this.ui.forkLeftName.textContent = lb.name.toUpperCase();
          this.ui.forkRightName.textContent = rb.name.toUpperCase();
          this.ui.forkBanner.classList.remove('hidden');
          this.audio.playSfx('fork');
        }

        // Capture exact pre-commit world camera position & look target so commit has 0.00m camera jump!
        let preCamX = 0, preCamZ = 0, preLookX = 0, preLookZ = 0;
        const cm = CAMERA_MODES[this.camModeIdx];
        if (this.camInitialized && localS >= 1780) {
          const prePose = this.course.sample(this.physics.s);
          preCamX = prePose.x + prePose.rx * this.camLatD - prePose.fx * this.camBackDist;
          preCamZ = prePose.z + prePose.rz * this.camLatD - prePose.fz * this.camBackDist;
          const preLookPose = this.course.sample(this.physics.s + cm.lookAhead);
          preLookX = preLookPose.x + preLookPose.rx * this.camLookD;
          preLookZ = preLookPose.z + preLookPose.rz * this.camLookD;
        }

        // Seamless commit BEFORE gore barrels so next stage is already mounted ahead!
        const commit = this.course.checkForkCommit(this.physics.s, this.physics.d);
        if (commit) {
          this.physics.s = commit.newS;
          this.physics.d = commit.newD; // EXACT sub-millimeter jump!

          // Re-project camera spline-relative offsets into the committed branch basis -> 0.00m camera teleport!
          if (this.camInitialized) {
            const postPose = this.course.sample(this.physics.s);
            const dxC = preCamX - postPose.x;
            const dzC = preCamZ - postPose.z;
            this.camLatD = dxC * postPose.rx + dzC * postPose.rz;
            if (cm.id !== 'bumper') {
              const projectedBack = -(dxC * postPose.fx + dzC * postPose.fz);
              this.camBackDist = clamp(projectedBack, cm.back - 2.0, cm.back + 2.0);
            }
            const postLookPose = this.course.sample(this.physics.s + cm.lookAhead);
            this.camLookD = (preLookX - postLookPose.x) * postLookPose.rx + (preLookZ - postLookPose.z) * postLookPose.rz;
          }

          // Hand off preview traffic smoothly (0m jump on chosen branch!) & project in-fork traffic identically
          const oldStart = commit.oldStage.startGlobalS;
          const lanes = [-6.4, -2.15, 2.15, 6.4];
          for (const car of this.traffic) {
            if (car.previewBranch) {
              if (car.previewBranch === commit.side) {
                car.previewBranch = null; // Already at exact s/d on commit.nextStage!
              } else {
                car.previewBranch = null;
                car.s = commit.nextStage.startGlobalS + 280 + Math.random() * 260;
                car.targetD = lanes[Math.floor(Math.random() * lanes.length)];
                car.d = car.targetD;
                car.nearMissAwarded = false;
              }
              continue;
            }
            const cLocal = car.s - oldStart;
            if (cLocal >= FORK_SPLIT_START) {
              const onRight = car.d >= 0;
              const chosenRight = commit.side === 'right';
              if (onRight === chosenRight) {
                const t = clamp((cLocal - FORK_SPLIT_START) / (STAGE_LEN - FORK_SPLIT_START), 0, 1);
                const u = t * t * (3 - 2 * t);
                const center = (chosenRight ? 1 : -1) * (9.0 + 22.0 * u);
                const duDs = (6 * t * (1 - t)) / (STAGE_LEN - FORK_SPLIT_START);
                const angle = Math.atan((chosenRight ? 1 : -1) * 22.0 * duDs);
                const relD = car.d - center;
                car.d = clamp(relD * Math.cos(angle), -6.8, 6.8);
                car.targetD = car.d;
                car.s += relD * Math.sin(angle);
              } else {
                // Recycle unchosen-branch car smoothly ahead past the checkpoint inside Stage 2!
                car.s = commit.nextStage.startGlobalS + 280 + Math.random() * 260;
                car.targetD = lanes[Math.floor(Math.random() * lanes.length)];
                car.d = car.targetD;
                car.nearMissAwarded = false;
              }
            }
          }

          // Promote & reveal already-built chosen stage (zero rebuild hitch!), hide its fork stub, and keep unchosen hidden!
          const oldGroup = this.stageGroups.find(
            (sg) => sg.stageIndex === commit.oldStage.stageIndex && sg.previewSide === null
          );
          if (oldGroup?.stubs?.[commit.side]) {
            oldGroup.stubs[commit.side].visible = false;
          }
          const chosenGroup = this.stageGroups.find(
            (sg) => sg.stageIndex === commit.nextStage.stageIndex && sg.previewSide === commit.side
          );
          if (chosenGroup) {
            chosenGroup.group.visible = true;
            chosenGroup.previewSide = null;
            chosenGroup.discardAfterS = null;
          } else {
            this.mountStage(commit.nextStage, null);
          }
          const unchosenGroup = this.stageGroups.find(
            (sg) => sg.stageIndex === commit.nextStage.stageIndex && sg.previewSide === commit.unchosenSide
          );
          if (unchosenGroup) {
            unchosenGroup.group.visible = false;
            unchosenGroup.discardAfterS = commit.oldStage.endGlobalS + 120;
          }

          this.routeHistory.push(commit.chosenBiomeId);
          this.forkAnnounced = false;
          this.ui.forkBanner.classList.add('hidden');
        }
      }

      // Detect crossing checkpoint gantry (exact end of previous stage)
      const activeStage = this.course.getActiveStage(this.physics.s);
      if (activeStage.stageIndex > this.checkpointCrossedFor && activeStage.stageIndex > 0) {
        this.checkpointCrossedFor = activeStage.stageIndex;
        const nb = activeStage.biome;
        this.timeLeft += nb.timeBonus;
        this.physics.score += 3500;
        this.targetBiome = nb;
        this.biomeBlend = 0.0;
        this.audio.playSfx('checkpoint');
        this.showCallout(`CHECKPOINT +${nb.timeBonus}s · ${nb.shortName}`, 'good', 1.6);
        this.updateRouteMap();
      }

      // Dispose old stage & unchosen preview meshes cleanly once safely behind player
      for (let i = this.stageGroups.length - 1; i >= 0; i--) {
        const sg = this.stageGroups[i];
        const expireS = sg.discardAfterS !== null ? sg.discardAfterS : sg.endGlobalS + 220;
        if (this.physics.s > expireS) {
          this.scene.remove(sg.group);
          disposeObjectTree(THREE, sg.group);
          this.stageGroups.splice(i, 1);
        }
      }

      // Finish line detection on final stage
      if (!this.isPreviewOnly && activeStage.isFinal && this.physics.s - activeStage.startGlobalS >= FINISH_LOCAL_S) {
        this.finishRace(true);
      }

      this.audio.updateEngine({
        speedRatio: clamp(this.physics.speed / TOP_SPEED, 0, 1.32),
        rpm: this.physics.rpm,
        gear: this.physics.gear,
        braking: this.keys.down && this.physics.speed > 5,
        drifting: this.physics.drifting,
        offroad: this.physics.offroad && this.physics.speed > 8,
        boosting: this.physics.boostTimer > 0,
        slipstream: this.physics.slipstream,
        active: true,
      });
    }

    this.syncWorldTransforms(dt);
    this.updateParticles(dt);
    this.updateCamera(dt);
    this.updateHud();
  }

  updateAttract(dt) {
    this.physics.speed = 50;
    const ahead = this.course.sample(this.physics.s + 26);
    let targetD = clamp(-ahead.curvature * 180, -3.5, 3.5);
    for (const c of this.traffic) {
      const dz = c.s - this.physics.s;
      if (dz > 0 && dz < 42 && Math.abs(c.d - targetD) < 3.2) {
        targetD = c.d > 0 ? -4.2 : 4.2;
      }
    }
    this.physics.steerAngle = lerp(this.physics.steerAngle, clamp((targetD - this.physics.d) * 0.25, -0.45, 0.45), dt * 4);
    this.physics.d = lerp(this.physics.d, targetD, dt * 1.8);
    this.physics.s += this.physics.speed * dt;
    // Loop attract mode cleanly before the fork
    if (this.physics.s > FORK_WIDEN_START - 260) {
      this.physics.s = 30;
      for (const c of this.traffic) c.s = 65 + Math.random() * 600;
    }
    this.physics.stepTraffic(dt, this.traffic, this.course, true);
  }

  handleEvents(events) {
    for (const ev of events) {
      if (ev.type === 'boost') {
        this.audio.playSfx('drift_boost');
        this.shake(0.2, ev.tier === 2 ? 0.34 : 0.24);
        this.showCallout(ev.tier === 2 ? 'SUPER TURBO!' : 'TURBO BOOST!', 'good', 0.9);
      } else if (ev.type === 'drift_ready') {
        this.audio.playSfx('ui_click');
      } else if (ev.type === 'drift_end') {
        this.showCallout(`DRIFT +${ev.score}`, 'good', 0.75);
      } else if (ev.type === 'gear_shift') {
        this.audio.playSfx('gear_shift');
      } else if (ev.type === 'bump') {
        this.audio.playSfx('bump');
        this.shake(0.28, 0.48);
        const wp = this.player.group.position;
        for (let i = 0; i < 8; i++) {
          this.spawnParticle({ x: wp.x, y: wp.y + 0.8, z: wp.z }, 'spark', (Math.random() - 0.5) * 9, 2 + Math.random() * 4, (Math.random() - 0.5) * 9, 0.65);
        }
      } else if (ev.type === 'scrape') {
        this.shake(0.1, 0.16);
        if (Math.random() < 0.6) {
          const wp = this.player.group.position;
          this.spawnParticle({ x: wp.x + ev.side * 0.9, y: wp.y + 0.4, z: wp.z }, 'spark', -ev.side * 5, 2 + Math.random() * 3, 0, 0.55);
        }
      } else if (ev.type === 'near_miss') {
        this.audio.playSfx('near_miss');
        this.showCallout(`NEAR MISS +${ev.points}`, 'good', 0.85);
      } else if (ev.type === 'slipstream') {
        this.audio.playSfx('slipstream');
        this.showCallout('SLIPSTREAM!', 'good', 0.85);
      }
    }
  }

  syncWorldTransforms(dt) {
    // Player world pose from continuous spline
    const pw = this.course.worldPos(this.physics.s, this.physics.d, 0.04);
    const roadPose = this.course.sample(this.physics.s);
    const activeStage = this.course.getActiveStage(this.physics.s);
    const throttleHeld = Boolean(this.keys.up || (this.autoGas && !this.keys.down));

    this.player.group.position.set(pw.x, pw.y, pw.z);
    // Align car forward (-Z) to road heading yaw + smooth drift yaw offset
    this.player.group.rotation.order = 'YXZ';
    this.player.group.rotation.y = -pw.yaw + this.physics.driftAngle;
    this.player.group.rotation.x = Math.atan(pw.slope);
    this.player.group.rotation.z = pw.bank;
    this.player.group.updateMatrixWorld(true);

    this.player.update(dt, {
      speed: this.physics.speed,
      steer: this.physics.steerAngle,
      braking: this.keys.down && this.physics.speed > 5,
      boosting: this.physics.boostTimer > 0,
      drifting: this.physics.drifting,
      driftDir: this.physics.driftDir,
      pitch: pw.slope,
      time: this.globalTime,
      damageFlash: this.physics.damageFlash,
      accelFactor: throttleHeld ? 1 : 0,
    });

    // Slipstream wind tunnel ribbons over car
    this.slipGroup.visible = this.physics.slipstream > 0.16 && this.mode === 'playing';
    if (this.slipGroup.visible) {
      for (let i = 0; i < this.slipRings.length; i++) {
        const t = ((this.globalTime * 4.2 + i * 0.25) % 1);
        const r = this.slipRings[i];
        r.position.z = lerp(-5.5, 2.8, t);
        r.scale.setScalar(lerp(0.55, 1.32, t));
        r.material.opacity = (1 - t) * this.physics.slipstream * 0.62;
      }
    }

    // Massive OutRun 2006 billowing twin white rear-tire smoke contrails & bold skid ribbons!
    const emitRearTires = (type, puffsPerTire = 1, driftBillow = false) => {
      const tireLocal = [
        new THREE.Vector3(-0.92, 0.24, 1.24),
        new THREE.Vector3(0.92, 0.24, 1.24),
      ];
      const dd = this.physics.driftDir || 0;
      for (const local of tireLocal) {
        for (let k = 0; k < puffsPerTire; k++) {
          const jitter = new THREE.Vector3(
            local.x + (Math.random() - 0.5) * (driftBillow ? 0.28 : 0.1),
            local.y + (Math.random() - 0.5) * 0.08,
            local.z + k * 0.28 + (Math.random() - 0.5) * 0.18
          );
          const wp = jitter.applyMatrix4(this.player.group.matrixWorld);
          if (driftBillow) {
            this.spawnParticle(
              wp,
              'smoke',
              -roadPose.fx * 6.0 - dd * roadPose.rx * 2.5 + (Math.random() - 0.5) * 1.6,
              1.1 + Math.random() * 1.3,
              -roadPose.fz * 6.0 - dd * roadPose.rz * 2.5 + (Math.random() - 0.5) * 1.6,
              1.15 + Math.random() * 0.4
            );
          } else {
            this.spawnParticle(
              wp,
              type,
              (Math.random() - 0.5) * 1.4,
              0.9 + Math.random() * 1.2,
              (Math.random() - 0.5) * 1.4,
              type === 'smoke' ? 0.95 : 0.72
            );
          }
        }
      }
    };

    if (this.mode === 'playing') {
      if (this.physics.drifting) {
        const lW = new THREE.Vector3(-0.92, 0.03, 1.18).applyMatrix4(this.player.group.matrixWorld);
        const rW = new THREE.Vector3(0.92, 0.03, 1.18).applyMatrix4(this.player.group.matrixWorld);
        const dd = this.physics.driftDir || 0;

        if (this.hasPrevSkid) {
          this.stampSkidSegment(this.prevSkidL, lW, 0.24);
          this.stampSkidSegment(this.prevSkidR, rW, 0.24);

          // Spawn dense white smoke LOW and trailing BEHIND the rear bumper (keeps taillights & wheels razor-sharp!)
          const trailBack = new THREE.Vector3(-roadPose.fx * 1.15, 0, -roadPose.fz * 1.15);
          const pairs = [
            [this.prevSkidL.clone().add(trailBack), lW.clone().add(trailBack)],
            [this.prevSkidR.clone().add(trailBack), rW.clone().add(trailBack)],
          ];
          for (const [pA, pB] of pairs) {
            const dist = pA.distanceTo(pB);
            if (dist < 24.0) {
              const steps = Math.max(2, Math.min(6, Math.ceil(dist / 0.85)));
              for (let s = 0; s < steps; s++) {
                const frac = s / steps;
                const sp = new THREE.Vector3().lerpVectors(pA, pB, frac);
                sp.y += 0.14 + Math.random() * 0.10;
                sp.x += (Math.random() - 0.5) * 0.22;
                sp.z += (Math.random() - 0.5) * 0.22;
                this.spawnParticle(
                  sp,
                  'smoke',
                  -roadPose.fx * 6.5 - dd * roadPose.rx * 2.0 + (Math.random() - 0.5) * 1.2,
                  0.55 + Math.random() * 0.65,
                  -roadPose.fz * 6.5 - dd * roadPose.rz * 2.0 + (Math.random() - 0.5) * 1.2,
                  1.05 + Math.random() * 0.35
                );
              }
            }
          }
        } else {
          emitRearTires('smoke', 2, true);
        }

        // Low outer-front-tire smoke wisp streaming past the rear fender without fogging the red strakes
        const fWisp = new THREE.Vector3(dd * 1.15, 0.14, -0.35).applyMatrix4(this.player.group.matrixWorld);
        this.spawnParticle(
          fWisp,
          'smoke',
          -roadPose.fx * 6.0 - dd * roadPose.rx * 1.8 + (Math.random() - 0.5) * 0.6,
          0.42 + Math.random() * 0.4,
          -roadPose.fz * 6.0 - dd * roadPose.rz * 1.8 + (Math.random() - 0.5) * 0.6,
          0.68 + Math.random() * 0.22
        );

        this.prevSkidL.copy(lW);
        this.prevSkidR.copy(rW);
        this.hasPrevSkid = true;
      } else {
        this.hasPrevSkid = false;
        if (this.keys.down && this.physics.speed > 26 && !this.physics.offroad) {
          if (Math.random() < 0.7) emitRearTires('smoke', 1, false);
        } else if (this.physics.offroad && this.physics.speed > 12) {
          if (Math.random() < 0.75) emitRearTires('sand', 1, false);
        } else if (this.physics.normalSlipFactor > 0.56 && !this.physics.offroad && Math.random() < 0.32) {
          // Subtle light tire-edge wisp on hard high-speed normal steering slide
          const side = this.physics.steerAngle >= 0 ? -0.92 : 0.92;
          const wp = new THREE.Vector3(side, 0.16, 1.55).applyMatrix4(this.player.group.matrixWorld);
          this.spawnParticle(
            wp,
            'smoke',
            -roadPose.fx * 4.0 + (Math.random() - 0.5) * 0.8,
            0.35 + Math.random() * 0.3,
            -roadPose.fz * 4.0 + (Math.random() - 0.5) * 0.8,
            0.52 + Math.random() * 0.18
          );
        }
      }
    } else {
      this.hasPrevSkid = false;
    }

    // Update all traffic cars on spline (including preview-stage cars ahead of uncommitted forks)
    for (const c of this.traffic) {
      const cw = this.course.worldPos(c.s, c.d, 0.04, c.previewBranch || null);
      c.mesh.group.position.set(cw.x, cw.y, cw.z);
      c.mesh.group.rotation.order = 'YXZ';
      c.mesh.group.rotation.y = -cw.yaw;
      c.mesh.group.rotation.x = Math.atan(cw.slope);
      c.mesh.group.rotation.z = cw.bank;
      const spin = -(c.speed / c.mesh.wheelR) * dt;
      for (const w of c.mesh.wheels) w.rotation.x += spin;
    }

    // Anchor sky dome to player; lock ocean Y to absolute stage seaLevel so water NEVER floods valleys or snaps!
    this.sky.mesh.position.copy(this.player.group.position);
    this.oceanMesh.position.x = pw.x;
    this.oceanMesh.position.z = pw.z;
    const oceanBlend = 1 - Math.exp(-2.8 * dt);
    if (activeStage.biome.coastal) {
      this.oceanY = lerp(this.oceanY, activeStage.seaLevel, oceanBlend);
      if (this.oceanY > pw.y - 2.0) this.oceanY = activeStage.seaLevel;
      this.oceanOpacity = lerp(this.oceanOpacity, 1.0, oceanBlend);
    } else {
      // Smooth opacity fade without abrupt vertical Y snap; only sink once invisible or if road dips close
      this.oceanOpacity = lerp(this.oceanOpacity, 0.0, oceanBlend);
      if (this.oceanOpacity <= 0.015) {
        this.oceanY = activeStage.seaLevel;
      } else if (this.oceanY > pw.y - 1.8) {
        this.oceanY = pw.y - 1.8;
      }
    }
    this.oceanMesh.position.y = this.oceanY;
    this.oceanMat.opacity = this.oceanOpacity;
    this.oceanMesh.visible = this.oceanOpacity > 0.01;

    // Texel-snapped directional sun shadow camera aligned with smoothly interpolated sky sun direction
    const snap = 2.0;
    const tx = Math.round(pw.x / snap) * snap;
    const tz = Math.round(pw.z / snap) * snap;
    const sAz = this.currentSunAzim ?? this.activeBiome?.sky?.sunAzim ?? 0.35;
    const sEl = Math.max(0.28, this.currentSunElev ?? this.activeBiome?.sky?.sunElev ?? 0.35);
    this.sunLight.target.position.set(tx, pw.y, tz);
    this.sunLight.position.set(tx + sAz * 52, pw.y + sEl * 78 + 16, tz - 36);
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const t = p.life / p.maxLife;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      if (p.type === 'spark' || p.type === 'firework') p.vy -= 9.5 * dt;
      const s = p.sz + p.grow * t;
      p.sprite.scale.set(s, s, 1);
      p.sprite.material.opacity = p.type === 'smoke'
        ? (1 - t) * (1 - t * 0.25) * 0.46
        : (1 - t) * 0.92;
    }
  }

  updateFireworks(dt) {
    this.finishCelebration -= dt;
    if (this.finishCelebration > 0 && Math.random() < dt * 4.5) {
      const wp = this.player.group.position;
      const cx = wp.x + (Math.random() - 0.5) * 45;
      const cy = wp.y + 18 + Math.random() * 14;
      const cz = wp.z - 40 - Math.random() * 20;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        this.spawnParticle({ x: cx, y: cy, z: cz }, 'firework', Math.cos(a) * 14, Math.sin(a) * 14 + 4, 0, 1.5);
      }
    }
  }

  updateCamera(dt) {
    const cm = CAMERA_MODES[this.camModeIdx];
    const isBumper = cm.id === 'bumper';
    const speedNorm = clamp(this.physics.speed / TOP_SPEED, 0, 1.3);
    const roadPose = this.course.sample(this.physics.s);
    const di = isBumper ? 0 : this.physics.driftIntensity;
    const pPos = this.player.group.position;
    const aspect = this.camera.aspect || (16 / 9);
    const isPortrait = aspect < 1.05;

    // Smooth ONLY spline-relative offsets (never world-space longitudinal s!), so camera NEVER rubber-bands far behind at 300+ km/h!
    const driftSwing = isBumper ? 0 : this.physics.driftDir * 0.95 * di;
    const attractSwing = this.mode === 'title' ? Math.sin(this.globalTime * 0.45) * 1.4 : 0;
    const targetLatD = clamp(this.physics.d + driftSwing + attractSwing, -(roadPose.halfWidth + 1.2), roadPose.halfWidth + 1.2);
    const targetBack = isBumper
      ? cm.back
      : cm.back + (isPortrait ? 0.95 : 0) - 0.35 * di + (this.physics.boostTimer > 0 ? 0.32 : 0);
    const targetHeight = cm.height + (isPortrait ? 0.35 : 0) - 0.12 * di + (this.mode === 'title' ? 0.45 : 0);
    const targetLookD = this.physics.d * (isBumper ? 0.92 : 0.68);
    const targetLookYOff = isBumper ? 1.05 : 0.92;

    if (!this.camInitialized) {
      this.camLatD = targetLatD;
      this.camBackDist = targetBack;
      this.camHeight = targetHeight;
      this.camLookD = targetLookD;
      this.camLookYOff = targetLookYOff;
      this.camInitialized = true;
    } else {
      const kLat = 1 - Math.exp(-10.5 * dt);
      const kDist = 1 - Math.exp(-8.5 * dt);
      const kLook = 1 - Math.exp(-12.0 * dt);
      this.camLatD = lerp(this.camLatD, targetLatD, kLat);
      this.camBackDist = lerp(this.camBackDist, targetBack, kDist);
      this.camHeight = lerp(this.camHeight, targetHeight, kDist);
      this.camLookD = lerp(this.camLookD, targetLookD, kLook);
      this.camLookYOff = lerp(this.camLookYOff, targetLookYOff, kLook);
    }

    // Exact world camera position anchored to player's longitudinal s (0m rubber-band lag at any speed!)
    this.camPos.set(
      roadPose.x + roadPose.rx * this.camLatD - roadPose.fx * this.camBackDist,
      roadPose.y + this.camHeight,
      roadPose.z + roadPose.rz * this.camLatD - roadPose.fz * this.camBackDist
    );

    const rawLook = this.course.worldPos(this.physics.s + cm.lookAhead, this.camLookD, this.camLookYOff);
    // Anchor look pitch partially to the Ferrari so uphill slopes NEVER shove the car off the bottom edge!
    const yBlend = isBumper ? 0 : (0.42 + 0.15 * di);
    this.camLook.set(
      lerp(rawLook.x, pPos.x + roadPose.fx * 8.0, 0.34 * di),
      lerp(rawLook.y, pPos.y + (isPortrait ? 0.55 : 0.72), yBlend),
      lerp(rawLook.z, pPos.z + roadPose.fz * 8.0, 0.34 * di)
    );

    // Dynamic FOV rush sensation + portrait aspect compensation so 4-lane highway stays framed cleanly on vertical phones!
    let targetFov = cm.baseFov + speedNorm * 6.5 + (this.physics.boostTimer > 0 ? 3.5 : 0) + this.physics.slipstream * 2.5;
    if (aspect < 1.25) {
      targetFov = Math.min(82, targetFov * Math.pow(1.25 / Math.max(0.45, aspect), 0.48));
    }
    this.camera.fov = lerp(this.camera.fov, targetFov, 1 - Math.exp(-6.5 * dt));
    this.camera.updateProjectionMatrix();

    let sx = 0, sy = 0;
    if (this.shakeTime > 0) {
      const m = this.shakeMag * clamp(this.shakeTime * 3.5, 0, 1);
      sx = (Math.random() - 0.5) * m;
      sy = (Math.random() - 0.5) * m;
    }
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);
    // Subtle Dutch horizon tilt leaning into the powerslide!
    this.camera.rotateZ(this.physics.driftDir * 0.034 * di);
  }

  updateRouteMap() {
    const active = this.course.getActiveStage(this.physics.s);
    const currId = active.biomeId;
    Object.entries(this.ui.mapNodes).forEach(([id, el]) => {
      if (!el) return;
      el.classList.toggle('active', id === currId);
      el.classList.toggle('visited', this.routeHistory.includes(id) && id !== currId);
    });
    const pt = MAP_NODE_POS[currId] || { x: 22, y: 34 };
    this.ui.mapPlayer.setAttribute('cx', String(pt.x));
    this.ui.mapPlayer.setAttribute('cy', String(pt.y));
    this.ui.mapCaption.textContent = active.biome.name.toUpperCase();
  }

  updateHud() {
    const active = this.course.getActiveStage(this.physics.s);
    const localS = clamp(this.physics.s - active.startGlobalS, 0, STAGE_LEN);
    const kmh = Math.round(this.physics.speed * MS_TO_KMH);
    const spdStr = String(kmh).padStart(3, '0');
    const gearStr = String(this.physics.gear);
    const rpmFrac = clamp(this.physics.rpm, 0, 1);
    const boostFrac = clamp(this.physics.boostCharge / 100, 0, 1);
    const boostReady = this.physics.driftBoostReady || this.physics.boostTimer > 0;

    this.ui.hudScore.textContent = fmtScore(this.physics.score);
    this.ui.hudCombo.textContent = `×${this.physics.combo}`;
    this.ui.hudCombo.classList.toggle('hidden', this.physics.combo <= 1);

    if (this.physics.drifting && this.physics.driftScore > 20) {
      if (this.physics.driftSuperReady) {
        this.ui.hudStatusBadge.textContent = `SUPER DRIFT! +${this.physics.driftScore}`;
        this.ui.hudStatusBadge.className = 'status-badge drift-ready';
      } else if (this.physics.driftBoostReady) {
        this.ui.hudStatusBadge.textContent = `BOOST READY! +${this.physics.driftScore}`;
        this.ui.hudStatusBadge.className = 'status-badge drift-ready';
      } else {
        this.ui.hudStatusBadge.textContent = `DRIFT +${this.physics.driftScore}`;
        this.ui.hudStatusBadge.className = 'status-badge drift';
      }
    } else if (this.physics.slipstream > 0.25) {
      this.ui.hudStatusBadge.textContent = 'SLIPSTREAM';
      this.ui.hudStatusBadge.className = 'status-badge';
    } else {
      this.ui.hudStatusBadge.className = 'status-badge hidden';
    }

    this.ui.hudTime.textContent = this.timeLeft.toFixed(1);
    this.ui.timerPlate.classList.toggle('low-time', this.timeLeft <= 10 && this.mode === 'playing');
    this.ui.hudStageLabel.textContent = `STG ${active.stageIndex + 1} · ${active.biome.name.toUpperCase()}`;
    this.ui.hudDistLabel.textContent = `${(this.physics.distance / 1000).toFixed(2)} KM`;

    const pct = clamp((localS / STAGE_LEN) * 100, 0, 100);
    this.ui.hudProgressFill.style.width = `${pct}%`;
    this.ui.hudProgressCar.style.left = `${pct}%`;

    this.ui.hudSpeed.textContent = spdStr;
    this.ui.hudGear.textContent = gearStr;
    if (this.ui.hudNeedle) {
      const deg = -90 + clamp(kmh / 350, 0, 1.04) * 180;
      this.ui.hudNeedle.setAttribute('transform', `rotate(${deg.toFixed(1)} 105 106)`);
    }
    if (this.ui.hudRpmArc) {
      this.ui.hudRpmArc.setAttribute('stroke-dashoffset', (273.3 * (1 - rpmFrac)).toFixed(1));
    }
    if (this.ui.hudBoostArc) {
      this.ui.hudBoostArc.setAttribute('stroke-dashoffset', (210.5 * (1 - boostFrac)).toFixed(1));
      this.ui.hudBoostArc.classList.toggle('ready', boostReady);
    }

    // Sync compact mobile telemetry pod (docked above steer pad)
    if (this.ui.mobSpeed) this.ui.mobSpeed.textContent = spdStr;
    if (this.ui.mobGear) this.ui.mobGear.textContent = gearStr;
    if (this.ui.mobRpmFill) this.ui.mobRpmFill.style.width = `${(rpmFrac * 100).toFixed(1)}%`;
    if (this.ui.mobBoostFill) {
      this.ui.mobBoostFill.style.width = `${(boostFrac * 100).toFixed(1)}%`;
      this.ui.mobBoostFill.classList.toggle('ready', boostReady);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new Outrun3DGame();
});
