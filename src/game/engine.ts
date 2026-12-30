import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  AnimalKind,
  BLOCK_DEFS,
  BlockId,
  DEFAULT_HOTBAR_BLOCKS,
  isDoorBlock,
  isOpenableBlock,
  isTargetableBlock,
  isWindowBlock,
} from './blocks';
import { AnimalManager, AnimalPin, BirdFlockManager, createPlayerAvatar, PlayerAvatar } from './entities';
import { buildChunkGeometries, buildSingleBlockGeometry } from './mesher';
import {
  MultiplayerManager,
  MultiplayerState,
  RemotePlayerState,
} from './multiplayer';
import { createBlockAtlas, GeneratedAtlas } from './textures';
import { clientDeltaToStage, clientToStagePoint } from './viewport';
import {
  chunkKey,
  getJungleFactor,
  JUNGLE_CENTER,
  JUNGLE_RADIUS,
  VILLAGE_HOUSES,
  VoxelWorld,
  WATER_LEVEL,
  WORLD_HEIGHT,
  worldToChunk,
} from './world';

export type CameraMode = 'first' | 'third';
export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  sensitivity: number; // 0.4 .. 2.2
  graphicsQuality: GraphicsQuality;
  muted: boolean;
  controlsSize: number; // 0.8 .. 1.3
  controlsOpacity: number; // 0.2 .. 1.0
  autoDayNight: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  sensitivity: 1.0,
  graphicsQuality: 'medium',
  muted: false,
  controlsSize: 1.0,
  controlsOpacity: 0.9,
  autoDayNight: true,
};

const SETTINGS_STORAGE_KEY = 'blockfield_settings_v1';
const PLAYER_STORAGE_KEY = 'blockfield_player_v1';

export interface RayHit {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  blockId: BlockId;
  distance: number;
}

export interface EngineSnapshot {
  selectedBlock: BlockId;
  activeSlot: number;
  hotbar: BlockId[];
  targetBlock: BlockId | null;
  targetCanBreak: boolean;
  targetIsDoor: boolean;
  targetIsWindow: boolean;
  targetDoorOpen: boolean;
  cameraMode: CameraMode;
  isDay: boolean;
  settings: GameSettings;
  icons: Record<BlockId, string>;
  pos: { x: number; y: number; z: number };
  zoomLevel: number;
  inJungle: boolean;
  multiplayer: MultiplayerState;
}

export interface HousePin {
  id: string;
  label: string;
  x: number;
  z: number;
}

export interface MapSnapshot {
  px: number;
  pz: number;
  yaw: number;
  animals: AnimalPin[];
  buildPins: Array<{ x: number; z: number }>;
  housePins: HousePin[];
  jungleCenter: { x: number; z: number; radius: number };
  getHeight: (wx: number, wz: number) => number;
}

interface DebrisParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
}

const PLAYER_RADIUS = 0.28;
const PLAYER_HEIGHT = 1.72;
const EYE_HEIGHT = 1.52;
const WALK_SPEED = 5.4;
const SPRINT_SPEED = 7.9;
const GRAVITY = 23.0;
const JUMP_VELOCITY = 8.6;
const REACH_DISTANCE = 6.5;
const COYOTE_TIME = 0.16;
const JUMP_BUFFER_TIME = 0.22;
const THIRD_PERSON_DIST = 4.6;
const FULL_DAY_SECONDS = 160;

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _cSky = new THREE.Color();
const _cFog = new THREE.Color();
const _cSun = new THREE.Color();
const _cHemiTop = new THREE.Color();
const _cHemiBot = new THREE.Color();

const SKY_DAY = new THREE.Color('#56a8f5');
const SKY_SUNSET = new THREE.Color('#eb9357');
const SKY_NIGHT = new THREE.Color('#0c172e');

const FOG_DAY = new THREE.Color('#a6d6ff');
const FOG_SUNSET = new THREE.Color('#f0ae7d');
const FOG_NIGHT = new THREE.Color('#162340');

const SUN_DAY = new THREE.Color('#ffefca');
const SUN_SUNSET = new THREE.Color('#ffba73');
const SUN_NIGHT = new THREE.Color('#94b0eb');

const HEMI_TOP_DAY = new THREE.Color('#bfe3ff');
const HEMI_TOP_NIGHT = new THREE.Color('#2c3f66');
const HEMI_BOT_DAY = new THREE.Color('#4c8f35');
const HEMI_BOT_NIGHT = new THREE.Color('#171e28');

const WATER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying vec3 vNormalDir;
  varying float vWave;
  varying float vFogDepth;

  void main() {
    vec3 pos = position;
    float w1 = sin(pos.x * 1.15 + uTime * 2.15) * 0.045;
    float w2 = cos(pos.z * 0.92 - uTime * 1.75) * 0.04;
    float w3 = sin((pos.x + pos.z) * 1.85 + uTime * 2.9) * 0.02;
    float wave = w1 + w2 + w3;
    // Animate vertical height only on top water surface vertices
    if (normal.y > 0.5) {
      pos.y += wave;
    }
    vWave = wave;
    vWorldPos = pos;
    vNormalDir = normal;
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vFogDepth = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uDayFactor;

  varying vec3 vWorldPos;
  varying vec3 vNormalDir;
  varying float vWave;
  varying float vFogDepth;

  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);

    // Animated multi-layered normal ripple for realistic shiny river reflections!
    float rx = cos(vWorldPos.x * 1.55 + uTime * 2.2) * 0.16 + sin(vWorldPos.z * 2.3 - uTime * 2.7) * 0.10;
    float rz = sin(vWorldPos.z * 1.4 - uTime * 1.9) * 0.16 + cos(vWorldPos.x * 2.1 + uTime * 2.5) * 0.10;
    vec3 n = vNormalDir.y > 0.5 ? normalize(vec3(rx, 1.0, rz)) : normalize(vNormalDir);

    // Vivid electric cerulean-blue river water gradient + moving caustic shimmer
    float causticA = sin(vWorldPos.x * 1.75 + vWorldPos.z * 0.9 + uTime * 2.4);
    float causticB = cos(vWorldPos.z * 1.6 - vWorldPos.x * 1.15 - uTime * 1.85);
    float caustic = pow(max(0.0, (causticA + causticB) * 0.5), 2.4);

    vec3 deepBlue = mix(vec3(0.05, 0.16, 0.34), vec3(0.04, 0.42, 0.94), uDayFactor);
    vec3 shallowBlue = mix(vec3(0.08, 0.28, 0.52), vec3(0.14, 0.72, 1.0), uDayFactor);
    vec3 baseCol = mix(deepBlue, shallowBlue, clamp(vWave * 6.5 + 0.52, 0.0, 1.0));

    // Crisp Fresnel sky sheen
    float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
    vec3 skyReflect = mix(vec3(0.14, 0.24, 0.44), vec3(0.62, 0.88, 1.0), uDayFactor);
    vec3 col = mix(baseCol, skyReflect, fresnel * 0.48);

    // Sparkling moving wave crests & white caustic glints
    col += vec3(0.55, 0.88, 1.0) * caustic * (0.28 + 0.24 * uDayFactor);

    // Crisp sunlight specular sparkle on river waves
    vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
    float spec = pow(max(dot(n, halfVec), 0.0), 64.0);
    col += vec3(1.0, 0.98, 0.88) * spec * (0.35 + 1.05 * uDayFactor);

    // Smooth atmospheric fog matching scene fog
    float fogFactor = smoothstep(uFogNear, uFogFar, vFogDepth);
    col = mix(col, uFogColor, fogFactor);

    gl_FragColor = vec4(col, 0.84);
  }
`;

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function isLowMemoryDevice(): boolean {
  try {
    const nav = navigator as { deviceMemory?: number; hardwareConcurrency?: number };
    if (typeof nav.deviceMemory === 'number' && nav.deviceMemory <= 2) return true;
    if (typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency <= 4) {
      return /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    }
    return /Android.*(Lite|Go)/i.test(navigator.userAgent);
  } catch {
    return false;
  }
}

const PLAYER_NAME_KEY = 'blockfield_player_name_v1';

function loadSettings(): GameSettings {
  const lowMem = isLowMemoryDevice();
  const base: GameSettings = {
    ...DEFAULT_SETTINGS,
    graphicsQuality: lowMem ? 'low' : 'medium',
  };
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      sensitivity: Math.max(0.4, Math.min(2.2, Number(parsed.sensitivity) || 1.0)),
      graphicsQuality:
        parsed.graphicsQuality === 'low' ||
        parsed.graphicsQuality === 'medium' ||
        parsed.graphicsQuality === 'high'
          ? parsed.graphicsQuality
          : base.graphicsQuality,
      muted: Boolean(parsed.muted),
      controlsSize: Math.max(0.8, Math.min(1.3, Number(parsed.controlsSize) || 1.0)),
      controlsOpacity: Math.max(0.2, Math.min(1.0, Number(parsed.controlsOpacity) || 0.9)),
      autoDayNight: parsed.autoDayNight !== undefined ? Boolean(parsed.autoDayNight) : true,
    };
  } catch {
    return base;
  }
}

function saveSettings(settings: GameSettings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues.
  }
}

function radiusForQuality(q: GraphicsQuality): number {
  if (q === 'low') return 2;
  if (q === 'high') return 6;
  return 4;
}

export class VoxelGameEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: EngineSnapshot) => void;
  private isSoftwareGl: boolean;
  private settings: GameSettings;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private world: VoxelWorld;
  private atlas: GeneratedAtlas;
  private sound = new SoundEngine();

  private chunkMaterial: THREE.MeshStandardMaterial;
  private glassMaterial: THREE.MeshPhysicalMaterial;
  private glowMaterial: THREE.MeshStandardMaterial;
  private waterMaterial: THREE.ShaderMaterial;
  private opaqueMeshes: Map<string, THREE.Mesh> = new Map();
  private glassMeshes: Map<string, THREE.Mesh> = new Map();
  private glowMeshes: Map<string, THREE.Mesh> = new Map();
  private waterMeshes: Map<string, THREE.Mesh> = new Map();
  private worldGroup = new THREE.Group();

  private multiplayer!: MultiplayerManager;
  private multiplayerState: MultiplayerState = {
    status: 'idle',
    roomCode: null,
    playerName: 'Builder',
    playerCount: 1,
    peers: [],
    error: null,
  };
  private remoteAvatars = new Map<
    string,
    { avatar: PlayerAvatar; target: RemotePlayerState; walkPhase: number; curPos: THREE.Vector3 }
  >();
  private lastPlayerSave = 0;

  private skyGroup = new THREE.Group();
  private sunDisc: THREE.Mesh;
  private moonDisc: THREE.Mesh;
  private stars: THREE.Points;
  private cloudsGroup = new THREE.Group();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.Fog;
  private skyBgColor = new THREE.Color();

  // Day-night cycle: 0.25 = noon, 0.5 = sunset, 0.75 = midnight, 0.0 = dawn
  private timeOfDay = 0.22;

  private highlightBox: THREE.LineSegments;
  private handGroup = new THREE.Group();
  private heldBlockMat!: THREE.MeshStandardMaterial;
  private heldBlockMesh: THREE.Mesh | null = null;
  private avatar: PlayerAvatar;
  private animals: AnimalManager;
  private birds: BirdFlockManager;
  private houseSignsGroup = new THREE.Group();
  private horizonMesh: THREE.Mesh | null = null;
  private houseSignSprites = new Map<string, { sprite: THREE.Sprite; tex: THREE.CanvasTexture; mat: THREE.SpriteMaterial }>();

  private debrisParticles: DebrisParticle[] = [];
  private debrisGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private debrisMaterials = new Map<string, THREE.MeshLambertMaterial>();

  // Player state
  private pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private yaw = 0;
  private pitch = -0.05;
  private grounded = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private jumpHeld = false;
  private walkBobPhase = 0;
  private walkBobAmount = 0;
  private stepDistAccum = 0;
  private swingTimer = 0;
  private hotbar: BlockId[] = [...DEFAULT_HOTBAR_BLOCKS];
  private activeSlot = 0;
  private selectedBlock: BlockId = DEFAULT_HOTBAR_BLOCKS[0];
  private cameraMode: CameraMode = 'first';
  private thirdCamDist = THIRD_PERSON_DIST;
  private zoomFactorTarget = 1.0;
  private zoomFactor = 1.0;
  private zoomHoldDir: -1 | 0 | 1 = 0;
  private currentHit: RayHit | null = null;
  private jungleDarkBlend = 0;
  private pinchStartDist: number | null = null;
  private pinchStartZoom = 1.0;
  private touchPoints = new Map<number, { x: number; y: number }>();

  // Modes & input
  private playing = false;
  private orbitAngle = 0.55;
  private keys = new Set<string>();
  private moveTouchVec = { x: 0, y: 0 };
  private isBreakingHeld = false;
  private breakRepeatTimer = 0;
  private isPointerLocked = false;
  private activeLookPointerId: number | null = null;
  private splitScreenLook = true;
  private stageRotated = false;
  private lookLastX = 0;
  private lookLastY = 0;
  private lookStartX = 0;
  private lookStartY = 0;
  private lookStartTime = 0;
  private lookStartButton = 0;

  private frameId = 0;
  private lastTime = 0;
  private disposed = false;
  private lastTargetKey = '';
  private lastHudPush = 0;
  private onWorldMutated?: () => void;
  private contextLostHandler: (e: Event) => void;
  private contextRestoredHandler: () => void;

  constructor(container: HTMLElement, onSnapshot: (snap: EngineSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.settings = loadSettings();
    this.sound.setMuted(this.settings.muted);

    this.world = new VoxelWorld(() => {
      const dirty = this.world.consumeDirtyChunks();
      for (const [cx, cz] of dirty) this.buildAndAttachChunk(cx, cz);
    });

    const lowMem = isLowMemoryDevice() || this.settings.graphicsQuality === 'low';
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !lowMem,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Skip heavy environment map baking on 1GB/2GB RAM phones for super fast loading & low memory!
    if (!lowMem) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environmentIntensity = 0.26;
      pmrem.dispose();
    }

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(68, w / Math.max(1, h), 0.1, 2600);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.renderer.setSize(w, h);

    this.fog = new THREE.Fog('#a6d6ff', 92, 270);
    this.scene.fog = this.fog;
    this.skyBgColor.set('#56a8f5');
    this.scene.background = this.skyBgColor;

    this.hemiLight = new THREE.HemisphereLight('#bfe3ff', '#4c8f35', 0.84);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffefca', 2.25);
    this.sunLight.position.set(52, 54, 34);
    if (!this.isSoftwareGl) {
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 8;
      this.sunLight.shadow.camera.far = 150;
      const d = 38;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.04;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Sky dome objects: Sun disc with soft golden halo, Moon disc, Starfield
    this.sunDisc = new THREE.Mesh(
      new THREE.BoxGeometry(10, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#fff8c4', fog: false }),
    );
    const sunHalo = new THREE.Mesh(
      new THREE.BoxGeometry(17, 17, 17),
      new THREE.MeshBasicMaterial({
        color: '#ffdd73',
        transparent: true,
        opacity: 0.28,
        fog: false,
        depthWrite: false,
      }),
    );
    this.sunDisc.add(sunHalo);
    this.moonDisc = new THREE.Mesh(
      new THREE.BoxGeometry(8, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#e6eeff', fog: false }),
    );
    this.stars = this.buildStars();
    this.skyGroup.add(this.sunDisc, this.moonDisc, this.stars);
    this.scene.add(this.skyGroup);

    this.buildClouds();
    this.scene.add(this.cloudsGroup);

    // Textures & shared shiny materials (crisp color clarity without white glare!)
    const maxAniso = lowMem ? 1 : Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.atlas = createBlockAtlas(maxAniso);

    this.chunkMaterial = new THREE.MeshStandardMaterial({
      map: this.atlas.texture,
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.06,
      envMapIntensity: 0.28,
    });
    this.glassMaterial = new THREE.MeshPhysicalMaterial({
      map: this.atlas.texture,
      color: '#dcf7ff',
      transparent: true,
      opacity: 0.44,
      roughness: 0.06,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.glowMaterial = new THREE.MeshStandardMaterial({
      map: this.atlas.texture,
      emissiveMap: this.atlas.texture,
      emissive: new THREE.Color('#ffea4f'),
      emissiveIntensity: 1.35,
      roughness: 0.24,
      metalness: 0.05,
    });
    this.waterMaterial = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.35).normalize() },
        uFogColor: { value: this.fog.color.clone() },
        uFogNear: { value: this.fog.near },
        uFogFar: { value: this.fog.far },
        uDayFactor: { value: 1.0 },
      },
    });

    this.scene.add(this.worldGroup);

    // Very light crisp target block outline
    const boxGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006));
    const boxMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.26,
    });
    this.highlightBox = new THREE.LineSegments(boxGeo, boxMat);
    this.highlightBox.visible = false;
    this.scene.add(this.highlightBox);

    // First-person held block & third-person articulated player character
    this.buildHeldBlockViewmodel();
    this.avatar = createPlayerAvatar(this.atlas.texture, this.selectedBlock);
    this.avatar.group.visible = false;
    this.scene.add(this.avatar.group);

    // Roaming voxel animals + permanent paired scary jungle animals + birds
    this.animals = new AnimalManager();
    this.animals.setSoundListener((kind, vol) => this.sound.playAnimalSound(kind, vol));
    this.animals.ensureJunglePairs(this.world);
    this.scene.add(this.animals.group);

    this.birds = new BirdFlockManager();
    this.birds.setChirpListener((vol) => this.sound.playBirdChirp(vol));
    this.scene.add(this.birds.group);

    // Floating 3D name signs above all 5 friends' houses (My House, Imran, Arjabul, Sabir, Soyeb)
    this.buildHouseSigns();
    this.scene.add(this.houseSignsGroup);

    // Lightweight distant horizon terrain skirt showing vast landscape + dark jungle canopy far away
    this.buildHorizonSkirt();

    // Initialize real PeerJS multiplayer manager
    this.multiplayer = new MultiplayerManager({
      onStateChange: (state) => {
        this.multiplayerState = state;
        this.pushSnapshot(true);
      },
      getWorldSnapshot: () => ({
        edits: this.world.getSerializedEdits(),
        openDoors: this.world.getOpenDoorsList(),
      }),
      getLocalPlayerState: () => ({
        x: Number(this.pos.x.toFixed(2)),
        y: Number(this.pos.y.toFixed(2)),
        z: Number(this.pos.z.toFixed(2)),
        yaw: Number(this.yaw.toFixed(3)),
        pitch: Number(this.pitch.toFixed(3)),
        blockId: this.selectedBlock,
        walking: Math.hypot(this.vel.x, this.vel.z) > 0.35,
      }),
      onWorldInit: (edits, openDoors) => {
        if (this.world.importWorldSnapshot(edits, openDoors)) {
          const dirty = this.world.consumeDirtyChunks();
          for (const [cx, cz] of dirty) this.buildAndAttachChunk(cx, cz);
        }
      },
      onRemoteBlock: (wx, wy, wz, id) => {
        if (this.world.applyRemoteEdit(wx, wy, wz, id)) {
          const dirty = this.world.consumeDirtyChunks();
          for (const [cx, cz] of dirty) this.buildAndAttachChunk(cx, cz);
        }
      },
      onRemoteDoor: (wx, wy, wz, open) => {
        this.world.applyRemoteDoor(wx, wy, wz, open, true);
        const dirty = this.world.consumeDirtyChunks();
        for (const [cx, cz] of dirty) this.buildAndAttachChunk(cx, cz);
      },
      onRemotePlayer: (player) => this.upsertRemotePlayer(player),
      onRemotePlayerLeave: (id) => this.removeRemotePlayer(id),
    });
    try {
      const savedName = localStorage.getItem(PLAYER_NAME_KEY);
      if (savedName) {
        this.multiplayer.setPlayerName(savedName);
        this.updateHouseSignLabel('player', savedName);
      }
    } catch {
      // Ignore storage read issues
    }

    // Apply graphics quality, restore saved player state, and stream initial chunks
    this.applyGraphicsSettings();
    const restored = this.loadPlayerState();
    if (!restored) {
      this.resetPlayerToSpawn();
    }
    this.streamChunksImmediate(worldToChunk(this.pos.x), worldToChunk(this.pos.z), 2);
    if (!restored) {
      this.pos.y = this.world.getSurfaceY(this.pos.x, this.pos.z) + 0.02;
    } else {
      const surf = this.world.getSurfaceY(this.pos.x, this.pos.z);
      if (this.pos.y < surf - 0.5 && this.overlapsSolid(this.pos.x, this.pos.y, this.pos.z)) {
        this.pos.y = surf + 0.02;
      }
    }
    this.updateDayNightVisuals(0);
    this.syncCameraToPlayer(1);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.contextLostHandler = (e) => {
      e.preventDefault();
      this.stopLoop();
    };
    this.contextRestoredHandler = () => {
      this.startLoop();
    };

    this.bindEvents();
    this.pushSnapshot(true);
    this.startLoop();
  }

  private buildStars(): THREE.Points {
    const count = 160;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44;
      const r = 135;
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = Math.max(16, r * Math.cos(phi));
      arr[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const mat = new THREE.PointsMaterial({
      color: '#f2f6ff',
      size: 1.8,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    return new THREE.Points(geo, mat);
  }

  private buildClouds() {
    const cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      emissive: 0xdbeeff,
      emissiveIntensity: 0.28,
    });
    const puffOffsets: Array<[number, number, number, number, number]> = [
      [-32, 36, -24, 10, 6],
      [-6, 38, -30, 12, 7],
      [24, 37, -18, 9, 6],
      [-28, 36, 12, 11, 7],
      [4, 39, 6, 13, 8],
      [34, 37, 18, 9, 6],
      [-14, 38, 34, 11, 6],
      [20, 36, 38, 10, 6],
    ];
    for (const [x, y, z, sx, sz] of puffOffsets) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(sx, 1.4, sz), cloudMat);
      base.position.set(x, y, z);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.56, 0.9, sz * 0.56), cloudMat);
      cap.position.set(x + sx * 0.08, y + 1.0, z - sz * 0.06);
      this.cloudsGroup.add(base, cap);
    }
  }

  private buildHeldBlockViewmodel() {
    this.handGroup.position.set(0.55, -0.46, -0.78);
    this.handGroup.rotation.set(0.18, -0.58, 0.06);
    this.camera.add(this.handGroup);

    this.heldBlockMat = new THREE.MeshStandardMaterial({
      map: this.atlas.texture,
      vertexColors: true,
      roughness: 0.48,
      metalness: 0.06,
      envMapIntensity: 0.32,
    });
    this.rebuildHeldBlockMesh(this.selectedBlock);
    this.handGroup.visible = false;
  }

  private rebuildHeldBlockMesh(id: BlockId) {
    if (this.heldBlockMesh) {
      this.handGroup.remove(this.heldBlockMesh);
      this.heldBlockMesh.geometry.dispose();
    }
    const geo = buildSingleBlockGeometry(id);
    const mesh = new THREE.Mesh(geo, this.heldBlockMat);
    mesh.scale.setScalar(isDoorBlock(id) ? 0.21 : 0.32);
    this.handGroup.add(mesh);
    this.heldBlockMesh = mesh;
  }

  private applyGraphicsSettings() {
    const q = this.settings.graphicsQuality;
    const maxDpr = this.isSoftwareGl ? 1 : q === 'low' ? 1 : q === 'medium' ? 1.25 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));

    const enableShadows = !this.isSoftwareGl && q !== 'low';
    this.renderer.shadowMap.enabled = enableShadows;
    this.renderer.shadowMap.type = q === 'high' ? THREE.PCFShadowMap : THREE.BasicShadowMap;
    this.sunLight.castShadow = enableShadows;

    this.opaqueMeshes.forEach((m) => {
      m.castShadow = enableShadows;
      m.receiveShadow = enableShadows;
    });

    const r = radiusForQuality(q);
    this.fog.near = q === 'low' ? 62 : q === 'high' ? 140 : 96;
    this.fog.far = q === 'low' ? Math.max(175, r * 52) : q === 'high' ? 430 : 280;

    this.animals.setMaxAnimals(q === 'low' ? 5 : q === 'medium' ? 8 : 12);
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight,
    );
  }

  private createHouseLabelTexture(label: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 68;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(18, 28, 38, 0.86)';
    ctx.strokeStyle = '#f7c948';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 10, 236, 48, 14);
    ctx.fill();
    ctx.stroke();
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff6cc';
    ctx.fillText(label.slice(0, 16), 128, 35);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildHouseSigns() {
    for (const h of VILLAGE_HOUSES) {
      const tex = this.createHouseLabelTexture(h.label);
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(h.signX, h.signY, h.signZ);
      sprite.scale.set(4.2, 1.12, 1);
      this.houseSignsGroup.add(sprite);
      this.houseSignSprites.set(h.id, { sprite, tex, mat });
    }
  }

  private updateHouseSignLabel(id: string, label: string) {
    const entry = this.houseSignSprites.get(id);
    if (!entry) return;
    const nextLabel = label.trim() ? label.trim().slice(0, 16) : 'My House';
    const nextTex = this.createHouseLabelTexture(nextLabel);
    entry.mat.map = nextTex;
    entry.mat.needsUpdate = true;
    entry.tex.dispose();
    entry.tex = nextTex;
  }

  /**
   * Very lightweight distant terrain mesh (1 single draw call!) so you see rolling hills, rivers,
   * and the far-away Dark Jungle stretching continuously to the horizon beyond loaded chunks.
   */
  private buildHorizonSkirt() {
    const segs = 46;
    const span = 820;
    const geo = new THREE.PlaneGeometry(span, span, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(posAttr.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const wx = posAttr.getX(i);
      const wz = posAttr.getZ(i);
      const d = Math.hypot(wx, wz);
      // Tuck slightly below active voxel chunks near the center so it never z-fights loaded blocks!
      const rawH = this.world.getTerrainHeight(wx, wz);
      const jf = getJungleFactor(wx, wz);
      const y = d < 62 ? Math.min(rawH - 2.6, WATER_LEVEL - 1.2) : rawH + jf * 13.5 - 0.5;
      posAttr.setY(i, y);

      if (rawH <= WATER_LEVEL) {
        col.set('#1f88e5');
      } else if (jf > 0.25) {
        col.set('#1c4d24').lerp(new THREE.Color('#0f2d16'), jf * 0.7);
      } else if (rawH >= 28) {
        col.set('#dde6f0');
      } else if (rawH >= 22) {
        col.set('#7a828c');
      } else {
        col.set('#4aa835');
      }
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    this.horizonMesh = mesh;
    this.scene.add(mesh);
  }

  public updateSettings(partial: Partial<GameSettings>) {
    this.settings = { ...this.settings, ...partial };
    saveSettings(this.settings);
    this.sound.setMuted(this.settings.muted);
    if (partial.graphicsQuality !== undefined) {
      this.applyGraphicsSettings();
    }
    this.pushSnapshot(true);
  }

  public toggleCameraMode() {
    this.cameraMode = this.cameraMode === 'first' ? 'third' : 'first';
    if (this.playing) {
      this.handGroup.visible = this.cameraMode === 'first';
      this.avatar.group.visible = this.cameraMode === 'third';
    }
    this.thirdCamDist = THIRD_PERSON_DIST;
    this.pushSnapshot(true);
  }

  public toggleDayNight() {
    // Jump cleanly between bright midday (0.24) and crisp starry night (0.76).
    const currentlyDay = this.timeOfDay > 0.05 && this.timeOfDay < 0.55;
    this.timeOfDay = currentlyDay ? 0.76 : 0.24;
    this.updateDayNightVisuals(0);
    this.pushSnapshot(true);
  }

  public toggleMute() {
    this.sound.unlock();
    this.updateSettings({ muted: !this.settings.muted });
  }

  public startGame() {
    this.sound.unlock();
    this.playing = true;
    this.handGroup.visible = this.cameraMode === 'first';
    this.avatar.group.visible = this.cameraMode === 'third';
    this.syncCameraToPlayer(1);
    this.pushSnapshot(true);
  }

  public stopGame() {
    this.playing = false;
    this.handGroup.visible = false;
    this.avatar.group.visible = false;
    this.keys.clear();
    this.isBreakingHeld = false;
    this.jumpHeld = false;
  }

  public resetPlayerToSpawn() {
    const sp = this.world.getSpawnPoint();
    this.pos.set(sp.x, sp.y + 0.02, sp.z);
    this.vel.set(0, 0, 0);
    this.yaw = sp.yaw;
    this.pitch = -0.05;
    this.grounded = true;
    this.streamChunksImmediate(worldToChunk(this.pos.x), worldToChunk(this.pos.z), 2);
    this.pushSnapshot(true);
  }

  public goToJungle() {
    this.sound.unlock();
    const sp = this.world.getJungleSpawnPoint();
    this.pos.set(sp.x, sp.y + 0.1, sp.z);
    this.vel.set(0, 0, 0);
    this.yaw = sp.yaw;
    this.pitch = -0.04;
    this.grounded = true;
    this.streamChunksImmediate(worldToChunk(this.pos.x), worldToChunk(this.pos.z), 2);
    this.pos.y = this.world.getSurfaceY(this.pos.x, this.pos.z) + 0.08;
    this.pushSnapshot(true);
  }

  public setZoomHold(dir: -1 | 0 | 1) {
    this.zoomHoldDir = dir;
  }

  public zoomBy(delta: number) {
    // delta < 0 zooms IN (smaller FOV / closer camera), delta > 0 zooms OUT (very far wide overview)
    this.zoomFactorTarget = Math.max(0.32, Math.min(18.0, this.zoomFactorTarget * Math.exp(delta)));
  }

  public resetZoom() {
    this.zoomFactorTarget = 1.0;
  }

  public resetWorld() {
    this.sound.unlock();
    this.clearMeshMap(this.opaqueMeshes);
    this.clearMeshMap(this.glassMeshes);
    this.clearMeshMap(this.glowMeshes);
    this.clearMeshMap(this.waterMeshes);

    this.world.reset();
    try {
      localStorage.removeItem(PLAYER_STORAGE_KEY);
    } catch {
      // Ignore
    }
    this.resetPlayerToSpawn();
    this.streamChunksImmediate(worldToChunk(this.pos.x), worldToChunk(this.pos.z), 2);
    this.pos.y = this.world.getSurfaceY(this.pos.x, this.pos.z) + 0.02;
    this.pushSnapshot(true);
  }

  public createMultiplayerRoom() {
    this.sound.unlock();
    this.multiplayer.createRoom();
  }

  public joinMultiplayerRoom(code: string) {
    this.sound.unlock();
    this.multiplayer.joinRoom(code);
  }

  public leaveMultiplayerRoom() {
    this.multiplayer.leaveRoom();
  }

  public setMultiplayerName(name: string) {
    const trimmed = name.trim().slice(0, 18);
    if (trimmed) {
      try {
        localStorage.setItem(PLAYER_NAME_KEY, trimmed);
      } catch {
        // Ignore storage quota issues
      }
      this.updateHouseSignLabel('player', trimmed);
    }
    this.multiplayer.setPlayerName(name);
  }

  public setWorldMutatedListener(cb?: () => void) {
    this.onWorldMutated = cb;
  }

  public getVillageSaveData() {
    return {
      edits: this.world.getSerializedEdits(),
      openDoors: this.world.getOpenDoorsList(),
      posX: this.pos.x,
      posY: this.pos.y,
      posZ: this.pos.z,
      yaw: this.yaw,
    };
  }

  public applyCloudVillage(data: {
    edits: Array<[string, number]>;
    openDoors: string[];
    posX: number;
    posY: number;
    posZ: number;
    yaw: number;
  }) {
    const changed = this.world.importWorldSnapshot(data.edits, data.openDoors);
    if (changed) {
      const dirty = this.world.consumeDirtyChunks();
      for (const [cx, cz] of dirty) this.buildAndAttachChunk(cx, cz);
    }
    if (!this.playing) {
      this.pos.set(data.posX, data.posY, data.posZ);
      this.yaw = data.yaw;
      this.streamChunksImmediate(worldToChunk(this.pos.x), worldToChunk(this.pos.z), 2);
      const surf = this.world.getSurfaceY(this.pos.x, this.pos.z);
      if (this.pos.y < surf - 0.5 && this.overlapsSolid(this.pos.x, this.pos.y, this.pos.z)) {
        this.pos.y = surf + 0.02;
      }
      this.syncCameraToPlayer(1);
    }
    this.pushSnapshot(true);
  }

  public selectHotbarSlot(index: number) {
    if (index < 0 || index >= this.hotbar.length) return;
    this.activeSlot = index;
    this.selectedBlock = this.hotbar[index];
    this.rebuildHeldBlockMesh(this.selectedBlock);
    this.avatar.setSelectedBlock(this.selectedBlock);
    this.swingTimer = Math.max(this.swingTimer, 0.14);
    this.pushSnapshot(true);
  }

  public equipBlockFromInventory(id: BlockId) {
    if (!BLOCK_DEFS[id] || id === BlockId.Air || id === BlockId.Water) return;
    const existing = this.hotbar.indexOf(id);
    if (existing !== -1) {
      this.selectHotbarSlot(existing);
      return;
    }
    this.hotbar[this.activeSlot] = id;
    this.selectHotbarSlot(this.activeSlot);
  }

  public spawnAnimalInFront(kind: AnimalKind) {
    this.sound.unlock();
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    const sx = Math.floor(this.pos.x + fx * 3.2) + 0.5;
    const sz = Math.floor(this.pos.z + fz * 3.2) + 0.5;
    this.animals.spawnAnimal(kind, sx, sz, this.world, true);
    this.sound.playPlace('grass');
    this.spawnBreakParticles(sx - 0.5, this.world.getSurfaceY(sx, sz), sz - 0.5, BlockId.Snow);
    this.pushSnapshot(true);
  }

  public getMapData(): MapSnapshot {
    return {
      px: this.pos.x,
      pz: this.pos.z,
      yaw: this.yaw,
      animals: this.animals.getPins(),
      buildPins: this.world.getBuildPins(),
      housePins: VILLAGE_HOUSES.map((h) => ({
        id: h.id,
        label: h.isPlayerHouse ? this.multiplayerState.playerName || 'My House' : h.label,
        x: h.signX,
        z: h.signZ,
      })),
      jungleCenter: { x: JUNGLE_CENTER.x, z: JUNGLE_CENTER.z, radius: JUNGLE_RADIUS },
      getHeight: (wx: number, wz: number) => this.world.getTerrainHeight(wx, wz),
    };
  }

  public selectBlock(id: BlockId) {
    this.equipBlockFromInventory(id);
  }

  public cycleBlock(dir: 1 | -1) {
    const next = (this.activeSlot + dir + this.hotbar.length) % this.hotbar.length;
    this.selectHotbarSlot(next);
  }

  public setMoveTouchVector(x: number, y: number) {
    this.moveTouchVec.x = Math.max(-1, Math.min(1, x));
    this.moveTouchVec.y = Math.max(-1, Math.min(1, y));
  }

  public setJumpHeld(held: boolean) {
    this.jumpHeld = held;
    if (held) {
      this.triggerJump();
    }
  }

  public triggerJump() {
    this.sound.unlock();
    if (!this.playing) return;
    this.jumpBufferTimer = JUMP_BUFFER_TIME;

    if (this.isInWater()) {
      this.vel.y = Math.max(this.vel.y, 5.8);
      this.jumpBufferTimer = 0;
      return;
    }

    // Foot support probe ensures standing on block edges/slabs still counts as grounded!
    const onGround = this.grounded || this.coyoteTimer > 0 || this.overlapsSolid(this.pos.x, this.pos.y - 0.09, this.pos.z);
    if (onGround) {
      this.pos.y += 0.04;
      this.vel.y = JUMP_VELOCITY;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.sound.playJump();
    }
  }

  public setBreakHeld(held: boolean) {
    this.sound.unlock();
    this.isBreakingHeld = held;
    if (held) {
      this.breakTargetedBlock();
      this.breakRepeatTimer = 0.24;
    }
  }

  public setSplitScreenLook(enabled: boolean) {
    this.splitScreenLook = enabled;
  }

  public setStageRotated(rotated: boolean) {
    this.stageRotated = rotated;
    this.onResize();
  }

  public forceResize() {
    this.onResize();
  }

  public lookByDelta(dx: number, dy: number, isTouch: boolean) {
    if (!this.playing) return;
    const scale = this.settings.sensitivity;
    const sensX = (isTouch ? 0.0056 : 0.004) * scale;
    const sensY = (isTouch ? 0.0046 : 0.0036) * scale;
    this.yaw -= dx * sensX;
    this.pitch = Math.max(-1.44, Math.min(1.44, this.pitch - dy * sensY));
  }

  public triggerPlace() {
    this.sound.unlock();
    this.placeBlockAtTarget();
  }

  private toggleDoorAt(x: number, y: number, z: number): boolean {
    const id = this.world.getBlock(x, y, z);
    const res = this.world.toggleDoor(x, y, z);
    if (!res.toggled) return false;
    const dirty = this.world.consumeDirtyChunks();
    for (const [cx, cz] of dirty) this.buildAndAttachChunk(cx, cz);
    this.multiplayer.broadcastDoorToggle(Math.floor(x), Math.floor(y), Math.floor(z), res.open);
    if (isWindowBlock(id)) {
      this.sound.playWindow(res.open);
    } else {
      this.sound.playDoor(res.open);
    }
    this.swingTimer = 0.18;
    this.updateRaycast();
    this.onWorldMutated?.();
    this.pushSnapshot(true);
    return true;
  }

  public toggleTargetedDoor(): boolean {
    if (!this.playing) return false;
    this.updateRaycast();
    const hit = this.currentHit;
    if (!hit || !isOpenableBlock(hit.blockId)) return false;
    return this.toggleDoorAt(hit.x, hit.y, hit.z);
  }

  /**
   * Raycast directly from a screen tap position so tapping on any visible door or window opens/closes it.
   */
  public tryToggleDoorAtClientPoint(clientX: number, clientY: number): boolean {
    if (!this.playing) return false;
    const pt = clientToStagePoint(clientX, clientY, this.container, this.stageRotated);
    const ndcX = (pt.x / Math.max(1, pt.width)) * 2 - 1;
    const ndcY = -((pt.y / Math.max(1, pt.height)) * 2 - 1);

    _rayOrigin.copy(this.camera.position);
    _rayDir.set(ndcX, ndcY, 0.5).unproject(this.camera).sub(_rayOrigin).normalize();
    const maxReach = this.cameraMode === 'third' ? REACH_DISTANCE + 4.5 : REACH_DISTANCE + 2.0;

    const hit = this.raycastVoxels(
      _rayOrigin.x,
      _rayOrigin.y,
      _rayOrigin.z,
      _rayDir.x,
      _rayDir.y,
      _rayDir.z,
      maxReach,
    );
    if (!hit || !isOpenableBlock(hit.blockId)) return false;
    return this.toggleDoorAt(hit.x, hit.y, hit.z);
  }

  private removeMeshKey(map: Map<string, THREE.Mesh>, key: string) {
    const prev = map.get(key);
    if (prev) {
      this.worldGroup.remove(prev);
      prev.geometry.dispose();
      map.delete(key);
    }
  }

  private clearMeshMap(map: Map<string, THREE.Mesh>) {
    map.forEach((m) => {
      this.worldGroup.remove(m);
      m.geometry.dispose();
    });
    map.clear();
  }

  private buildAndAttachChunk(cx: number, cz: number) {
    const key = chunkKey(cx, cz);
    this.world.ensureChunk(cx, cz);

    this.removeMeshKey(this.opaqueMeshes, key);
    this.removeMeshKey(this.glassMeshes, key);
    this.removeMeshKey(this.glowMeshes, key);
    this.removeMeshKey(this.waterMeshes, key);

    const { opaque, glass, glow, water } = buildChunkGeometries(this.world, cx, cz);
    if (opaque) {
      const m = new THREE.Mesh(opaque, this.chunkMaterial);
      const enableShadows = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
      m.castShadow = enableShadows;
      m.receiveShadow = enableShadows;
      this.worldGroup.add(m);
      this.opaqueMeshes.set(key, m);
    }
    if (glass) {
      const gm = new THREE.Mesh(glass, this.glassMaterial);
      gm.renderOrder = 2;
      this.worldGroup.add(gm);
      this.glassMeshes.set(key, gm);
    }
    if (glow) {
      const lm = new THREE.Mesh(glow, this.glowMaterial);
      this.worldGroup.add(lm);
      this.glowMeshes.set(key, lm);
    }
    if (water) {
      const wm = new THREE.Mesh(water, this.waterMaterial);
      wm.renderOrder = 1;
      this.worldGroup.add(wm);
      this.waterMeshes.set(key, wm);
    }
  }

  private streamChunksImmediate(centerCx: number, centerCz: number, radius: number) {
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        this.world.ensureChunk(centerCx + dx, centerCz + dz);
      }
    }
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        this.buildAndAttachChunk(centerCx + dx, centerCz + dz);
      }
    }
  }

  private updateChunkStreaming() {
    const centerCx = worldToChunk(this.pos.x);
    const centerCz = worldToChunk(this.pos.z);
    const radius = radiusForQuality(this.settings.graphicsQuality);

    const removed = this.world.unloadFarChunks(centerCx, centerCz, radius + 1);
    for (const key of removed) {
      this.removeMeshKey(this.opaqueMeshes, key);
      this.removeMeshKey(this.glassMeshes, key);
      this.removeMeshKey(this.glowMeshes, key);
      this.removeMeshKey(this.waterMeshes, key);
    }

    // Prioritize rebuilding dirty edited chunks immediately.
    const dirty = this.world.consumeDirtyChunks();
    for (const [cx, cz] of dirty) {
      this.buildAndAttachChunk(cx, cz);
    }

    // Stream up to 2 missing chunks per frame (closest first) for stutter-free endless travel.
    const pending: Array<{ cx: number; cz: number; d: number }> = [];
    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const cx = centerCx + dx;
        const cz = centerCz + dz;
        const key = chunkKey(cx, cz);
        if (!this.opaqueMeshes.has(key)) {
          pending.push({ cx, cz, d: dx * dx + dz * dz });
        }
      }
    }
    if (pending.length > 0) {
      pending.sort((a, b) => a.d - b.d);
      const budget =
        this.isSoftwareGl || this.settings.graphicsQuality === 'low' ? 1 : 2;
      for (let i = 0; i < Math.min(budget, pending.length); i++) {
        this.buildAndAttachChunk(pending[i].cx, pending[i].cz);
      }
    }
  }

  private spawnBreakParticles(bx: number, by: number, bz: number, id: BlockId) {
    const color = BLOCK_DEFS[id].particleColor;
    let mat = this.debrisMaterials.get(color);
    if (!mat) {
      mat = new THREE.MeshLambertMaterial({ color });
      this.debrisMaterials.set(color, mat);
    }

    for (let i = 0; i < 9; i++) {
      const mesh = new THREE.Mesh(this.debrisGeo, mat);
      mesh.position.set(
        bx + 0.15 + Math.random() * 0.7,
        by + 0.15 + Math.random() * 0.7,
        bz + 0.15 + Math.random() * 0.7,
      );
      mesh.scale.setScalar(0.6 + Math.random() * 0.55);
      this.scene.add(mesh);
      this.debrisParticles.push({
        mesh,
        vx: (Math.random() - 0.5) * 3.8,
        vy: 1.8 + Math.random() * 3.0,
        vz: (Math.random() - 0.5) * 3.8,
        rx: (Math.random() - 0.5) * 9,
        ry: (Math.random() - 0.5) * 9,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.22,
      });
    }
  }

  private breakTargetedBlock() {
    if (!this.playing) return;
    this.updateRaycast();
    const hit = this.currentHit;
    if (!hit) return;
    const def = BLOCK_DEFS[hit.blockId];
    if (!def.breakable) return;

    if (this.world.setBlock(hit.x, hit.y, hit.z, BlockId.Air)) {
      const dirty = this.world.consumeDirtyChunks();
      for (const [cx, cz] of dirty) this.buildAndAttachChunk(cx, cz);
      this.multiplayer.broadcastBlockEdit(hit.x, hit.y, hit.z, BlockId.Air);
      this.spawnBreakParticles(hit.x, hit.y, hit.z, hit.blockId);
      this.sound.playBreak(def.sound);
      this.swingTimer = 0.22;
      this.updateRaycast();
      this.onWorldMutated?.();
      this.pushSnapshot(true);
    }
  }

  private playerIntersectsBlock(bx: number, by: number, bz: number): boolean {
    return (
      this.pos.x + PLAYER_RADIUS > bx &&
      this.pos.x - PLAYER_RADIUS < bx + 1 &&
      this.pos.y + PLAYER_HEIGHT > by &&
      this.pos.y < by + 1 &&
      this.pos.z + PLAYER_RADIUS > bz &&
      this.pos.z - PLAYER_RADIUS < bz + 1
    );
  }

  private placeBlockAtTarget() {
    if (!this.playing) return;
    this.updateRaycast();
    const hit = this.currentHit;
    if (!hit) return;

    const tx = hit.x + hit.nx;
    const ty = hit.y + hit.ny;
    const tz = hit.z + hit.nz;
    if (ty < 0 || ty >= WORLD_HEIGHT) return;
    const existing = this.world.getBlock(tx, ty, tz);
    if (existing !== BlockId.Air && existing !== BlockId.Water) return;

    // Special placement for grand 2-block-tall & 2-block-wide Minecraft-style double doors!
    if (isDoorBlock(this.selectedBlock)) {
      if (ty + 1 >= WORLD_HEIGHT) return;
      const above = this.world.getBlock(tx, ty + 1, tz);
      if (above !== BlockId.Air && above !== BlockId.Water) return;

      let placed = false;
      // Prefer placing a grand 2-wide × 2-tall double door (check right, then left)
      const rightEmpty =
        (this.world.getBlock(tx + 1, ty, tz) === BlockId.Air ||
          this.world.getBlock(tx + 1, ty, tz) === BlockId.Water) &&
        (this.world.getBlock(tx + 1, ty + 1, tz) === BlockId.Air ||
          this.world.getBlock(tx + 1, ty + 1, tz) === BlockId.Water);
      const leftEmpty =
        (this.world.getBlock(tx - 1, ty, tz) === BlockId.Air ||
          this.world.getBlock(tx - 1, ty, tz) === BlockId.Water) &&
        (this.world.getBlock(tx - 1, ty + 1, tz) === BlockId.Air ||
          this.world.getBlock(tx - 1, ty + 1, tz) === BlockId.Water);

      const alreadyNextToDoor =
        isDoorBlock(this.world.getBlock(tx + 1, ty, tz)) ||
        isDoorBlock(this.world.getBlock(tx - 1, ty, tz));

      if (!alreadyNextToDoor && rightEmpty) {
        const a = this.world.setBlock(tx, ty, tz, this.selectedBlock);
        const b = this.world.setBlock(tx + 1, ty, tz, this.selectedBlock);
        if (a) this.multiplayer.broadcastBlockEdit(tx, ty, tz, this.selectedBlock);
        if (b) this.multiplayer.broadcastBlockEdit(tx + 1, ty, tz, this.selectedBlock);
        placed = a || b;
      } else if (!alreadyNextToDoor && leftEmpty) {
        const a = this.world.setBlock(tx - 1, ty, tz, this.selectedBlock);
        const b = this.world.setBlock(tx, ty, tz, this.selectedBlock);
        if (a) this.multiplayer.broadcastBlockEdit(tx - 1, ty, tz, this.selectedBlock);
        if (b) this.multiplayer.broadcastBlockEdit(tx, ty, tz, this.selectedBlock);
        placed = a || b;
      } else {
        placed = this.world.setBlock(tx, ty, tz, this.selectedBlock);
        if (placed) this.multiplayer.broadcastBlockEdit(tx, ty, tz, this.selectedBlock);
      }

      if (placed) {
        const dirty = this.world.consumeDirtyChunks();
        for (const [cx, cz] of dirty) this.buildAndAttachChunk(cx, cz);
        this.sound.playPlace(BLOCK_DEFS[this.selectedBlock].sound);
        this.swingTimer = 0.2;
        this.updateRaycast();
        this.pushSnapshot(true);
      }
      return;
    }

    if (this.playerIntersectsBlock(tx, ty, tz)) return;

    if (this.world.setBlock(tx, ty, tz, this.selectedBlock)) {
      const dirty = this.world.consumeDirtyChunks();
      for (const [cx, cz] of dirty) this.buildAndAttachChunk(cx, cz);
      this.multiplayer.broadcastBlockEdit(tx, ty, tz, this.selectedBlock);
      this.sound.playPlace(BLOCK_DEFS[this.selectedBlock].sound);
      this.swingTimer = 0.2;
      this.updateRaycast();
      this.onWorldMutated?.();
      this.pushSnapshot(true);
    }
  }

  private raycastVoxels(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    maxDist: number,
  ): RayHit | null {
    let x = Math.floor(ox);
    let y = Math.floor(oy);
    let z = Math.floor(oz);

    const stepX = dx >= 0 ? 1 : -1;
    const stepY = dy >= 0 ? 1 : -1;
    const stepZ = dz >= 0 ? 1 : -1;

    const invX = dx !== 0 ? Math.abs(1 / dx) : 1e30;
    const invY = dy !== 0 ? Math.abs(1 / dy) : 1e30;
    const invZ = dz !== 0 ? Math.abs(1 / dz) : 1e30;

    let tMaxX = dx >= 0 ? (x + 1 - ox) * invX : (ox - x) * invX;
    let tMaxY = dy >= 0 ? (y + 1 - oy) * invY : (oy - y) * invY;
    let tMaxZ = dz >= 0 ? (z + 1 - oz) * invZ : (oz - z) * invZ;

    let nx = 0;
    let ny = 0;
    let nz = 0;
    let dist = 0;

    for (let i = 0; i < 26; i++) {
      const blockId = this.world.getBlock(x, y, z);
      if (isTargetableBlock(blockId)) {
        return { x, y, z, nx, ny, nz, blockId, distance: dist };
      }
      // Hit upper half of a 2-block-tall door cleanly!
      if (y > 0 && blockId === BlockId.Air) {
        const below = this.world.getBlock(x, y - 1, z);
        if (isDoorBlock(below)) {
          return { x, y: y - 1, z, nx, ny, nz, blockId: below, distance: dist };
        }
      }

      if (tMaxX < tMaxY) {
        if (tMaxX < tMaxZ) {
          dist = tMaxX;
          if (dist > maxDist) break;
          x += stepX;
          tMaxX += invX;
          nx = -stepX;
          ny = 0;
          nz = 0;
        } else {
          dist = tMaxZ;
          if (dist > maxDist) break;
          z += stepZ;
          tMaxZ += invZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      } else {
        if (tMaxY < tMaxZ) {
          dist = tMaxY;
          if (dist > maxDist) break;
          y += stepY;
          tMaxY += invY;
          nx = 0;
          ny = -stepY;
          nz = 0;
        } else {
          dist = tMaxZ;
          if (dist > maxDist) break;
          z += stepZ;
          tMaxZ += invZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      }
    }
    return null;
  }

  private updateRaycast() {
    if (!this.playing) {
      this.currentHit = null;
      this.highlightBox.visible = false;
      return;
    }
    _rayOrigin.set(this.pos.x, this.pos.y + EYE_HEIGHT, this.pos.z);
    // Cast along the camera's forward look direction from player eye height so third-person aiming matches crosshair closely.
    this.camera.getWorldDirection(_rayDir);
    const maxReach = this.cameraMode === 'third' ? REACH_DISTANCE + 1.2 : REACH_DISTANCE;
    this.currentHit = this.raycastVoxels(
      _rayOrigin.x,
      _rayOrigin.y,
      _rayOrigin.z,
      _rayDir.x,
      _rayDir.y,
      _rayDir.z,
      maxReach,
    );
    if (this.currentHit) {
      if (isDoorBlock(this.currentHit.blockId)) {
        this.highlightBox.scale.set(1, 2, 1);
        this.highlightBox.position.set(
          this.currentHit.x + 0.5,
          this.currentHit.y + 1.0,
          this.currentHit.z + 0.5,
        );
      } else {
        this.highlightBox.scale.set(1, 1, 1);
        this.highlightBox.position.set(
          this.currentHit.x + 0.5,
          this.currentHit.y + 0.5,
          this.currentHit.z + 0.5,
        );
      }
      this.highlightBox.visible = true;
    } else {
      this.highlightBox.visible = false;
    }
  }

  private overlapsSolid(px: number, py: number, pz: number): boolean {
    const minX = Math.floor(px - PLAYER_RADIUS);
    const maxX = Math.floor(px + PLAYER_RADIUS);
    const minY = Math.floor(py);
    const maxY = Math.floor(py + PLAYER_HEIGHT - 0.001);
    const minZ = Math.floor(pz - PLAYER_RADIUS);
    const maxZ = Math.floor(pz + PLAYER_RADIUS);

    for (let y = minY; y <= maxY; y++) {
      for (let z = minZ; z <= maxZ; z++) {
        for (let x = minX; x <= maxX; x++) {
          if (this.world.isSolid(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  private isInWater(): boolean {
    return (
      this.world.isWater(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.35), Math.floor(this.pos.z)) ||
      this.world.isWater(Math.floor(this.pos.x), Math.floor(this.pos.y + 1.0), Math.floor(this.pos.z))
    );
  }

  private stepPhysics(dt: number) {
    let inForward = this.moveTouchVec.y;
    let inStrafe = this.moveTouchVec.x;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inForward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inStrafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inStrafe -= 1;

    const len = Math.hypot(inForward, inStrafe);
    if (len > 1) {
      inForward /= len;
      inStrafe /= len;
    }

    const inWater = this.isInWater();
    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speed = inWater ? 3.8 : sprinting ? SPRINT_SPEED : WALK_SPEED;

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const targetVx = (_forward.x * inForward + _right.x * inStrafe) * speed;
    const targetVz = (_forward.z * inForward + _right.z * inStrafe) * speed;
    const accel = inWater ? 7 : this.grounded ? 16 : 6.5;
    const blend = 1 - Math.exp(-accel * dt);
    this.vel.x += (targetVx - this.vel.x) * blend;
    this.vel.z += (targetVz - this.vel.z) * blend;

    if (inWater) {
      this.vel.y += (-3.4 - this.vel.y) * Math.min(1, dt * 4);
      if (this.jumpBufferTimer > 0) {
        this.vel.y = Math.max(this.vel.y, 5.8);
        this.jumpBufferTimer = 0;
      } else if (this.jumpHeld || this.keys.has('Space')) {
        this.vel.y = Math.min(6.4, this.vel.y + 24 * dt);
      }
      this.grounded = false;
      this.coyoteTimer = 0;
    } else {
      const footSolid = this.grounded || this.overlapsSolid(this.pos.x, this.pos.y - 0.09, this.pos.z);
      if (footSolid) this.coyoteTimer = COYOTE_TIME;
      else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
        if (this.coyoteTimer > 0) {
          this.pos.y += 0.04;
          this.vel.y = JUMP_VELOCITY;
          this.grounded = false;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          this.sound.playJump();
        }
      }
      this.vel.y = Math.max(-34, this.vel.y - GRAVITY * dt);
    }

    // Generate land seamlessly on the fly if walking into a brand new endless chunk!
    const prevX = this.pos.x;
    const nextX = this.pos.x + this.vel.x * dt;
    const cxNext = worldToChunk(nextX);
    const czCur = worldToChunk(this.pos.z);
    if (!this.world.hasChunk(cxNext, czCur)) {
      this.world.ensureChunk(cxNext, czCur);
      this.buildAndAttachChunk(cxNext, czCur);
    }
    if (!this.overlapsSolid(nextX, this.pos.y + 0.02, this.pos.z)) {
      this.pos.x = nextX;
    } else {
      this.vel.x = 0;
    }

    const prevZ = this.pos.z;
    const nextZ = this.pos.z + this.vel.z * dt;
    const cxCur = worldToChunk(this.pos.x);
    const czNext = worldToChunk(nextZ);
    if (!this.world.hasChunk(cxCur, czNext)) {
      this.world.ensureChunk(cxCur, czNext);
      this.buildAndAttachChunk(cxCur, czNext);
    }
    if (!this.overlapsSolid(this.pos.x, this.pos.y + 0.02, nextZ)) {
      this.pos.z = nextZ;
    } else {
      this.vel.z = 0;
    }

    const nextY = this.pos.y + this.vel.y * dt;
    // Ignore floor overlap while moving UP so feet grazing a ground block never cancel a jump!
    const yCheck = this.vel.y > 0 ? nextY + 0.08 : nextY;
    if (!this.overlapsSolid(this.pos.x, yCheck, this.pos.z)) {
      this.pos.y = nextY;
      this.grounded = this.vel.y <= 0 && this.overlapsSolid(this.pos.x, nextY - 0.05, this.pos.z);
    } else {
      if (this.vel.y < 0) {
        this.pos.y = Math.floor(this.pos.y + 0.01);
        this.grounded = true;
      } else if (this.vel.y > 0) {
        this.pos.y = Math.floor(nextY + PLAYER_HEIGHT) - PLAYER_HEIGHT - 0.01;
      }
      this.vel.y = 0;
    }

    if (this.pos.y < -5) {
      this.pos.y = this.world.getSurfaceY(this.pos.x, this.pos.z) + 1;
      this.vel.y = 0;
    }

    const movedDist = Math.hypot(this.pos.x - prevX, this.pos.z - prevZ);
    const moveRatio = Math.min(1, movedDist / Math.max(0.001, dt * WALK_SPEED));
    this.walkBobAmount += (moveRatio - this.walkBobAmount) * (1 - Math.exp(-10 * dt));
    if (movedDist > 0.001) {
      this.walkBobPhase += dt * (sprinting ? 13 : 9.8);
      if (this.grounded) {
        this.stepDistAccum += movedDist;
        if (this.stepDistAccum >= 1.85) {
          this.stepDistAccum = 0;
          const under = this.world.getBlock(
            Math.floor(this.pos.x),
            Math.floor(this.pos.y - 0.1),
            Math.floor(this.pos.z),
          );
          if (under !== BlockId.Air) {
            this.sound.playStep(BLOCK_DEFS[under].sound);
          }
        }
      }
    }

    if (this.isBreakingHeld) {
      this.breakRepeatTimer -= dt;
      if (this.breakRepeatTimer <= 0) {
        this.breakTargetedBlock();
        this.breakRepeatTimer = 0.24;
      }
    }
  }

  private syncCameraToPlayer(dt: number) {
    // Keep player avatar synced at feet.
    this.avatar.group.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.avatar.group.rotation.y = this.yaw;

    const swingNorm = this.swingTimer / 0.22;
    this.avatar.update(this.walkBobPhase, this.walkBobAmount, swingNorm, this.pitch);

    // Smooth continuous camera zoom interpolation (works silky-smooth in both 1P and 3P!)
    if (this.zoomHoldDir !== 0) {
      this.zoomFactorTarget = Math.max(
        0.32,
        Math.min(18.0, this.zoomFactorTarget * Math.exp(this.zoomHoldDir * dt * 1.35)),
      );
    }
    this.zoomFactor = THREE.MathUtils.damp(this.zoomFactor, this.zoomFactorTarget, 8.5, Math.max(0.001, dt));

    if (this.cameraMode === 'first') {
      const targetFov = THREE.MathUtils.clamp(68 * Math.min(1.6, this.zoomFactor), 20, 108);
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = targetFov;
        this.camera.updateProjectionMatrix();
      }
      const bobY = this.grounded ? Math.sin(this.walkBobPhase * 2) * 0.03 * this.walkBobAmount : 0;
      const bobX = this.grounded ? Math.cos(this.walkBobPhase) * 0.018 * this.walkBobAmount : 0;
      this.camera.position.set(
        this.pos.x + Math.cos(this.yaw) * bobX,
        this.pos.y + EYE_HEIGHT + bobY,
        this.pos.z - Math.sin(this.yaw) * bobX,
      );
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    } else {
      if (Math.abs(this.camera.fov - 68) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 68, 8, Math.max(0.001, dt));
        this.camera.updateProjectionMatrix();
      }
      // Third-person camera with huge smooth zoom-out (aerial overview of the entire 5-house village!)
      this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
      const eyeX = this.pos.x;
      const eyeY = this.pos.y + 1.56;
      const eyeZ = this.pos.z;

      const maxTargetDist = THIRD_PERSON_DIST * this.zoomFactor;
      this.camera.getWorldDirection(_rayDir);
      const backX = -_rayDir.x;
      const backY = -_rayDir.y;
      const backZ = -_rayDir.z;

      // Only raycast anti-clip when reasonably close so wide aerial zoom sees over roofs cleanly!
      let desiredDist = maxTargetDist;
      if (maxTargetDist < 12) {
        const hit = this.raycastVoxels(eyeX, eyeY, eyeZ, backX, backY, backZ, maxTargetDist);
        if (hit) desiredDist = Math.max(0.95, hit.distance - 0.35);
      }
      this.thirdCamDist = THREE.MathUtils.damp(this.thirdCamDist, desiredDist, 11, Math.max(0.001, dt));

      const sideX = Math.cos(this.yaw) * (maxTargetDist < 10 ? 0.42 : 0);
      const sideZ = -Math.sin(this.yaw) * (maxTargetDist < 10 ? 0.42 : 0);
      const aerialLift = Math.max(0, (this.thirdCamDist - 8) * 0.45);

      this.camera.position.set(
        eyeX + backX * this.thirdCamDist + sideX,
        Math.max(WATER_LEVEL + 0.3, eyeY + backY * this.thirdCamDist + 0.25 + aerialLift),
        eyeZ + backZ * this.thirdCamDist + sideZ,
      );
      if (aerialLift > 0.5) {
        this.camera.lookAt(eyeX, eyeY + 0.5, eyeZ);
      }
    }
  }

  private updateHandAnimation(dt: number) {
    if (this.swingTimer > 0) {
      this.swingTimer = Math.max(0, this.swingTimer - dt);
    }
    if (!this.playing || this.cameraMode !== 'first') return;

    const swing = Math.sin((this.swingTimer / 0.22) * Math.PI);
    const bobX = Math.cos(this.walkBobPhase) * 0.022 * this.walkBobAmount;
    const bobY = Math.abs(Math.sin(this.walkBobPhase)) * 0.024 * this.walkBobAmount;

    this.handGroup.position.set(
      0.55 + bobX - swing * 0.14,
      -0.46 - bobY - swing * 0.12,
      -0.78 - swing * 0.18,
    );
    this.handGroup.rotation.set(
      0.18 + swing * 0.62,
      -0.58 - swing * 0.28,
      0.06 + swing * 0.15,
    );
  }

  private updateDayNightVisuals(dt: number) {
    if (this.settings.autoDayNight) {
      this.timeOfDay = (this.timeOfDay + dt / FULL_DAY_SECONDS) % 1;
    }

    // Sun angle around X axis (0.25 = overhead midday, 0.75 = nadir midnight)
    const angle = this.timeOfDay * Math.PI * 2;
    const elev = Math.sin(angle); // +1 noon, 0 horizon, -1 midnight
    const horiz = Math.cos(angle);

    // Center sky dome and drifting clouds over player so endless exploration never leaves them behind.
    this.skyGroup.position.set(this.pos.x, this.pos.y, this.pos.z);
    this.cloudsGroup.position.x = this.pos.x + ((performance.now() * 0.0005) % 48) - 24;
    this.cloudsGroup.position.z = this.pos.z;

    const orbitR = 128;
    this.sunDisc.position.set(horiz * orbitR, elev * orbitR, -28);
    this.moonDisc.position.set(-horiz * orbitR, -elev * orbitR, 28);
    this.sunDisc.visible = elev > -0.15;
    this.moonDisc.visible = elev < 0.25;

    // Smoothly blend Day <-> Sunset <-> Night colors
    const dayFactor = THREE.MathUtils.clamp((elev + 0.12) / 0.55, 0, 1);
    const sunsetFactor = THREE.MathUtils.clamp(1 - Math.abs(elev) / 0.3, 0, 1);

    // Darken lighting & thicken emerald-indigo mist smoothly when deep inside the giant Dark Jungle!
    const targetJungleDark = getJungleFactor(this.pos.x, this.pos.z);
    this.jungleDarkBlend = THREE.MathUtils.damp(this.jungleDarkBlend, targetJungleDark, 2.2, Math.max(0.001, dt));
    const jd = this.jungleDarkBlend;

    _cSky.copy(SKY_NIGHT).lerp(SKY_DAY, dayFactor).lerp(SKY_SUNSET, sunsetFactor * 0.85);
    _cFog.copy(FOG_NIGHT).lerp(FOG_DAY, dayFactor).lerp(FOG_SUNSET, sunsetFactor * 0.85);
    _cSun.copy(SUN_NIGHT).lerp(SUN_DAY, dayFactor).lerp(SUN_SUNSET, sunsetFactor * 0.75);
    _cHemiTop.copy(HEMI_TOP_NIGHT).lerp(HEMI_TOP_DAY, dayFactor);
    _cHemiBot.copy(HEMI_BOT_NIGHT).lerp(HEMI_BOT_DAY, dayFactor);

    if (jd > 0.01) {
      _cSky.lerp(new THREE.Color('#0c1f14'), jd * 0.82);
      _cFog.lerp(new THREE.Color('#13281b'), jd * 0.82);
      _cHemiTop.lerp(new THREE.Color('#274732'), jd * 0.78);
    }

    this.skyBgColor.copy(_cSky);
    this.fog.color.copy(_cFog);
    const q = this.settings.graphicsQuality;
    const baseNear = q === 'low' ? 62 : q === 'high' ? 140 : 96;
    const baseFar = q === 'low' ? 175 : q === 'high' ? 430 : 280;
    this.fog.near = THREE.MathUtils.lerp(baseNear, 14, jd * 0.82);
    this.fog.far = THREE.MathUtils.lerp(baseFar, 62, jd * 0.78);

    this.sunLight.color.copy(_cSun);
    this.sunLight.intensity = (0.5 + dayFactor * 1.85) * (1 - jd * 0.72);

    // Keep shadow camera tightly tracking the player across the infinite world with angled sunlit shadows.
    const lightX = elev >= 0 ? horiz : -horiz;
    const lightY = Math.max(0.32, Math.abs(elev));
    this.sunLight.position.set(
      this.pos.x + lightX * 48 + 20,
      this.pos.y + lightY * 52,
      this.pos.z + 28,
    );
    this.sunLight.target.position.set(this.pos.x, this.pos.y, this.pos.z);

    this.hemiLight.color.copy(_cHemiTop);
    this.hemiLight.groundColor.copy(_cHemiBot);
    this.hemiLight.intensity = (0.36 + dayFactor * 0.52) * (1 - jd * 0.45);
    this.scene.environmentIntensity = (0.08 + dayFactor * 0.2) * (1 - jd * 0.65);

    // Update animated river water shader uniforms cleanly
    this.waterMaterial.uniforms.uFogColor.value.copy(_cFog);
    this.waterMaterial.uniforms.uFogNear.value = this.fog.near;
    this.waterMaterial.uniforms.uFogFar.value = this.fog.far;
    this.waterMaterial.uniforms.uDayFactor.value = dayFactor;
    this.waterMaterial.uniforms.uSunDir.value.set(lightX * 0.7 + 0.25, lightY, 0.42).normalize();

    // Boost glowing yellow bulbs warmly at night!
    this.glowMaterial.emissiveIntensity = 1.25 + (1 - dayFactor) * 0.85;

    // Fade twinkling stars smoothly in at dusk/night
    (this.stars.material as THREE.PointsMaterial).opacity = Math.max(0, 1 - dayFactor * 1.4);

    // Subtle sunlit cloud tint at sunset/night
    this.cloudsGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const m = o.material as THREE.MeshLambertMaterial;
        m.color.set('#ffffff').lerp(new THREE.Color('#ffd9bd'), sunsetFactor * 0.65).lerp(new THREE.Color('#42516e'), (1 - dayFactor) * 0.7);
      }
    });
  }

  private updateDebris(dt: number) {
    for (let i = this.debrisParticles.length - 1; i >= 0; i--) {
      const p = this.debrisParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.debrisParticles.splice(i, 1);
        continue;
      }
      p.vy -= 18 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.y += p.ry * dt;
      p.mesh.scale.setScalar((1 - p.life / p.maxLife) * 0.9);
    }
  }

  private updateOrbitCamera(dt: number) {
    // Scenic village view looking straight down the front-to-back road past both block houses toward the bridge & blue river!
    this.orbitAngle += dt * 0.08;
    const tx = 0.8;
    const tz = -16.5;
    const sway = Math.sin(this.orbitAngle) * 3.2;
    this.camera.position.set(sway, 16.4, 9.2 + Math.cos(this.orbitAngle * 0.6) * 1.4);
    this.camera.lookAt(tx, 11.1, tz);
  }

  private upsertRemotePlayer(player: RemotePlayerState) {
    let entry = this.remoteAvatars.get(player.id);
    if (!entry) {
      const avatar = createPlayerAvatar(this.atlas.texture, player.blockId, {
        shirtColor: player.color,
        nameLabel: player.name,
      });
      avatar.group.position.set(player.x, player.y, player.z);
      this.scene.add(avatar.group);
      entry = {
        avatar,
        target: player,
        walkPhase: 0,
        curPos: new THREE.Vector3(player.x, player.y, player.z),
      };
      this.remoteAvatars.set(player.id, entry);
    } else {
      entry.target = player;
      entry.avatar.setSelectedBlock(player.blockId);
    }
  }

  private removeRemotePlayer(id: string) {
    const entry = this.remoteAvatars.get(id);
    if (!entry) return;
    this.scene.remove(entry.avatar.group);
    entry.avatar.dispose();
    this.remoteAvatars.delete(id);
  }

  private updateRemotePlayers(dt: number) {
    const blend = 1 - Math.exp(-12 * dt);
    this.remoteAvatars.forEach((entry) => {
      entry.curPos.lerp(
        new THREE.Vector3(entry.target.x, entry.target.y, entry.target.z),
        blend,
      );
      entry.avatar.group.position.copy(entry.curPos);
      entry.avatar.group.rotation.y = entry.target.yaw;
      if (entry.target.walking) entry.walkPhase += dt * 9.5;
      entry.avatar.update(
        entry.walkPhase,
        entry.target.walking ? 1 : 0,
        0,
        entry.target.pitch,
      );
    });
  }

  private pushSnapshot(force = false) {
    const now = performance.now();
    const isDoor = this.currentHit ? isDoorBlock(this.currentHit.blockId) : false;
    const isWindow = this.currentHit ? isWindowBlock(this.currentHit.blockId) : false;
    const isOpenable = isDoor || isWindow;
    const doorOpen =
      this.currentHit && isOpenable
        ? this.world.isDoorOpen(this.currentHit.x, this.currentHit.y, this.currentHit.z)
        : false;
    const targetKey = this.currentHit
      ? `${this.currentHit.blockId}:${isOpenable ? (doorOpen ? '1' : '0') : ''}`
      : 'none';
    if (!force && targetKey === this.lastTargetKey && now - this.lastHudPush < 350) {
      return;
    }
    this.lastTargetKey = targetKey;
    this.lastHudPush = now;
    this.onSnapshot({
      selectedBlock: this.selectedBlock,
      activeSlot: this.activeSlot,
      hotbar: [...this.hotbar],
      targetBlock: this.currentHit ? this.currentHit.blockId : null,
      targetCanBreak: this.currentHit ? BLOCK_DEFS[this.currentHit.blockId].breakable : false,
      targetIsDoor: isDoor,
      targetIsWindow: isWindow,
      targetDoorOpen: doorOpen,
      cameraMode: this.cameraMode,
      isDay: this.timeOfDay > 0.05 && this.timeOfDay < 0.55,
      settings: { ...this.settings },
      icons: this.atlas.icons,
      pos: {
        x: Math.floor(this.pos.x),
        y: Math.floor(this.pos.y),
        z: Math.floor(this.pos.z),
      },
      zoomLevel: Number((1 / Math.max(0.25, this.zoomFactor)).toFixed(2)),
      inJungle: this.jungleDarkBlend > 0.3,
      multiplayer: this.multiplayerState,
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = this.lastTime > 0 ? (now - this.lastTime) / 1000 : 1 / 60;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);

    this.waterMaterial.uniforms.uTime.value = now * 0.001;
    this.updateChunkStreaming();
    this.updateDayNightVisuals(dt);
    this.updateDebris(dt);
    this.updateRemotePlayers(dt);
    this.animals.update(dt, this.world, this.pos.x, this.pos.z);
    this.birds.update(dt, this.pos.x, this.pos.z);

    if (this.playing) {
      this.stepPhysics(dt);
      this.syncCameraToPlayer(dt);
      this.updateHandAnimation(dt);
      this.updateRaycast();
      this.pushSnapshot(false);
      if (now - this.lastPlayerSave > 2000) {
        this.lastPlayerSave = now;
        this.savePlayerState();
      }
    } else {
      this.updateOrbitCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private startLoop() {
    this.stopLoop();
    this.lastTime = performance.now();
    this.tick();
  }

  private stopLoop() {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  }

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);
    if (!this.playing) return;

    if (e.code === 'Space') this.setJumpHeld(true);
    else if (e.code.startsWith('Digit')) {
      const idx = parseInt(e.code.slice(5), 10) - 1;
      if (idx >= 0 && idx < 8) this.selectHotbarSlot(idx);
    } else if (e.code === 'KeyE' || e.code === 'KeyB') this.breakTargetedBlock();
    else if (e.code === 'KeyP') this.placeBlockAtTarget();
    else if (e.code === 'KeyC' || e.code === 'KeyV') this.toggleCameraMode();
    else if (e.code === 'Equal' || e.code === 'NumpadAdd') this.zoomBy(-0.22);
    else if (e.code === 'Minus' || e.code === 'NumpadSubtract') this.zoomBy(0.22);
    else if (e.code === 'Digit0') this.resetZoom();
    else if (e.code === 'KeyR') this.resetPlayerToSpawn();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'Space') this.setJumpHeld(false);
  };

  private onBlur = () => {
    this.keys.clear();
    this.isBreakingHeld = false;
    this.jumpHeld = false;
    this.zoomHoldDir = 0;
  };

  private onPointerLockChange = () => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
  };

  private onMouseMoveLocked = (e: MouseEvent) => {
    if (!this.playing || !this.isPointerLocked) return;
    this.lookByDelta(e.movementX * 0.65, e.movementY * 0.65, false);
  };

  private onPointerDown = (e: PointerEvent) => {
    if (!this.playing) return;
    this.sound.unlock();

    if (e.pointerType === 'touch') {
      this.touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touchPoints.size === 2) {
        const pts = Array.from(this.touchPoints.values());
        this.pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.pinchStartZoom = this.zoomFactorTarget;
        this.activeLookPointerId = null;
        return;
      }
    }

    if (this.isPointerLocked && e.pointerType === 'mouse') {
      if (e.button === 0) this.setBreakHeld(true);
      else if (e.button === 2) this.placeBlockAtTarget();
      return;
    }

    if (this.splitScreenLook && e.pointerType === 'touch') {
      const pt = clientToStagePoint(e.clientX, e.clientY, this.container, this.stageRotated);
      if (pt.x < pt.width * 0.5) return;
    }

    if (this.activeLookPointerId === null) {
      this.activeLookPointerId = e.pointerId;
      this.lookLastX = e.clientX;
      this.lookLastY = e.clientY;
      this.lookStartX = e.clientX;
      this.lookStartY = e.clientY;
      this.lookStartTime = performance.now();
      this.lookStartButton = e.button;
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore unsupported capture
      }
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.playing || this.isPointerLocked) return;

    if (e.pointerType === 'touch' && this.touchPoints.has(e.pointerId)) {
      this.touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touchPoints.size === 2 && this.pinchStartDist && this.pinchStartDist > 12) {
        const pts = Array.from(this.touchPoints.values());
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (d > 8) {
          this.zoomFactorTarget = Math.max(
            0.32,
            Math.min(18.0, this.pinchStartZoom * (this.pinchStartDist / d)),
          );
        }
        return;
      }
    }

    if (e.pointerId !== this.activeLookPointerId) return;

    const rawDx = e.clientX - this.lookLastX;
    const rawDy = e.clientY - this.lookLastY;
    this.lookLastX = e.clientX;
    this.lookLastY = e.clientY;
    const { dx, dy } = clientDeltaToStage(rawDx, rawDy, this.stageRotated);
    this.lookByDelta(dx, dy, e.pointerType === 'touch');
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      this.touchPoints.delete(e.pointerId);
      if (this.touchPoints.size < 2) this.pinchStartDist = null;
    }

    if (this.isPointerLocked && e.pointerType === 'mouse') {
      if (e.button === 0) this.setBreakHeld(false);
      return;
    }
    if (e.pointerId === this.activeLookPointerId) {
      const moved = Math.hypot(e.clientX - this.lookStartX, e.clientY - this.lookStartY);
      const elapsed = performance.now() - this.lookStartTime;
      if (moved < 12 && elapsed < 300) {
        // Quick tap directly on a door opens/closes it on both touch and desktop!
        if (this.tryToggleDoorAtClientPoint(e.clientX, e.clientY)) {
          this.activeLookPointerId = null;
          return;
        }
        if (e.pointerType === 'touch') {
          this.triggerJump();
        } else if (e.pointerType === 'mouse') {
          if (this.lookStartButton === 0) this.breakTargetedBlock();
          else if (this.lookStartButton === 2) this.placeBlockAtTarget();
        }
      }
      this.activeLookPointerId = null;
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (!this.playing) return;
    if (Math.abs(e.deltaY) < 4) return;
    if (e.ctrlKey || e.shiftKey) {
      this.zoomBy(e.deltaY > 0 ? 0.16 : -0.16);
      return;
    }
    this.cycleBlock(e.deltaY > 0 ? 1 : -1);
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private savePlayerState() {
    try {
      localStorage.setItem(
        PLAYER_STORAGE_KEY,
        JSON.stringify({
          x: Number(this.pos.x.toFixed(2)),
          y: Number(this.pos.y.toFixed(2)),
          z: Number(this.pos.z.toFixed(2)),
          yaw: Number(this.yaw.toFixed(3)),
          pitch: Number(this.pitch.toFixed(3)),
          activeSlot: this.activeSlot,
          hotbar: this.hotbar,
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }

  private loadPlayerState(): boolean {
    try {
      const raw = localStorage.getItem(PLAYER_STORAGE_KEY);
      if (!raw) return false;
      const p = JSON.parse(raw) as {
        x?: number;
        y?: number;
        z?: number;
        yaw?: number;
        pitch?: number;
        activeSlot?: number;
        hotbar?: BlockId[];
      };
      if (
        typeof p.x !== 'number' ||
        typeof p.y !== 'number' ||
        typeof p.z !== 'number' ||
        !Number.isFinite(p.x) ||
        !Number.isFinite(p.y) ||
        !Number.isFinite(p.z)
      ) {
        return false;
      }
      this.pos.set(p.x, Math.max(2, Math.min(WORLD_HEIGHT - 2, p.y)), p.z);
      this.yaw = typeof p.yaw === 'number' && Number.isFinite(p.yaw) ? p.yaw : 0;
      this.pitch = typeof p.pitch === 'number' && Number.isFinite(p.pitch) ? p.pitch : -0.05;
      if (Array.isArray(p.hotbar) && p.hotbar.length === 8) {
        this.hotbar = p.hotbar.map((id, i) => (BLOCK_DEFS[id] ? id : DEFAULT_HOTBAR_BLOCKS[i]));
      }
      if (typeof p.activeSlot === 'number' && p.activeSlot >= 0 && p.activeSlot < 8) {
        this.activeSlot = p.activeSlot;
      }
      this.selectedBlock = this.hotbar[this.activeSlot];
      this.rebuildHeldBlockMesh(this.selectedBlock);
      this.avatar.setSelectedBlock(this.selectedBlock);
      return true;
    } catch {
      return false;
    }
  }

  private onPageHide = () => {
    this.world.flushSave();
    this.savePlayerState();
  };

  private onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      this.world.flushSave();
      this.savePlayerState();
    }
  };

  private bindEvents() {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pagehide', this.onPageHide);
    window.addEventListener('beforeunload', this.onPageHide);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMoveLocked);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('webglcontextlost', this.contextLostHandler);
    dom.addEventListener('webglcontextrestored', this.contextRestoredHandler);
  }

  public dispose() {
    this.disposed = true;
    this.world.flushSave();
    this.savePlayerState();
    this.multiplayer.dispose();
    this.remoteAvatars.forEach((e) => {
      this.scene.remove(e.avatar.group);
      e.avatar.dispose();
    });
    this.remoteAvatars.clear();
    this.stopLoop();

    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pagehide', this.onPageHide);
    window.removeEventListener('beforeunload', this.onPageHide);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMoveLocked);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerup', this.onPointerUp);
    dom.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('webglcontextlost', this.contextLostHandler);
    dom.removeEventListener('webglcontextrestored', this.contextRestoredHandler);

    this.clearMeshMap(this.opaqueMeshes);
    this.clearMeshMap(this.glassMeshes);
    this.clearMeshMap(this.glowMeshes);
    this.clearMeshMap(this.waterMeshes);
    this.chunkMaterial.dispose();
    this.glassMaterial.dispose();
    this.glowMaterial.dispose();
    this.waterMaterial.dispose();
    this.atlas.texture.dispose();
    this.debrisGeo.dispose();
    this.debrisMaterials.forEach((m) => m.dispose());
    if (this.heldBlockMesh) this.heldBlockMesh.geometry.dispose();
    this.heldBlockMat.dispose();
    this.avatar.dispose();
    this.animals.dispose();
    this.birds.dispose();
    this.houseSignSprites.forEach((e) => {
      this.houseSignsGroup.remove(e.sprite);
      e.tex.dispose();
      e.mat.dispose();
    });
    this.houseSignSprites.clear();
    if (this.horizonMesh) {
      this.scene.remove(this.horizonMesh);
      this.horizonMesh.geometry.dispose();
      (this.horizonMesh.material as THREE.Material).dispose();
      this.horizonMesh = null;
    }
    this.sound.dispose();

    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
