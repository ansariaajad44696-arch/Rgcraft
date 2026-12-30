import * as THREE from 'three';
import { AnimalKind, BlockId, DEFAULT_HOTBAR_BLOCKS } from './blocks';
import { buildSingleBlockGeometry } from './mesher';
import { JUNGLE_CENTER, WATER_LEVEL, VoxelWorld } from './world';

export interface PlayerAvatar {
  group: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  setSelectedBlock: (id: BlockId) => void;
  update: (walkPhase: number, walkAmount: number, swingProgress: number, pitch: number) => void;
  dispose: () => void;
}

export function createPlayerAvatar(
  atlasTexture: THREE.Texture,
  initialBlock: BlockId,
  options?: { shirtColor?: string; nameLabel?: string },
): PlayerAvatar {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const extraTex: THREE.Texture[] = [];

  const mat = (color: string, roughness = 0.72) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04 });
    mats.push(m);
    return m;
  };
  const geo = (w: number, h: number, d: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    geos.push(g);
    return g;
  };

  const skinMat = mat('#e5b896', 0.76);
  const hairMat = mat('#3b2c22', 0.88);
  const shirtMat = mat(options?.shirtColor ?? '#2e85b8', 0.65);
  const accentMat = mat('#f5c842', 0.55);
  const pantsMat = mat('#2f3f58', 0.82);
  const shoeMat = mat('#36322f', 0.88);
  const eyeMat = mat('#161b22', 0.35);

  const legGeo = geo(0.22, 0.56, 0.22);
  const shoeGeo = geo(0.23, 0.12, 0.26);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.125, 0.66, 0);
  const lLeg = new THREE.Mesh(legGeo, pantsMat);
  lLeg.position.y = -0.28;
  const lShoe = new THREE.Mesh(shoeGeo, shoeMat);
  lShoe.position.set(0, -0.6, -0.015);
  leftLegPivot.add(lLeg, lShoe);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.125, 0.66, 0);
  const rLeg = new THREE.Mesh(legGeo, pantsMat);
  rLeg.position.y = -0.28;
  const rShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rShoe.position.set(0, -0.6, -0.015);
  rightLegPivot.add(rLeg, rShoe);

  const torso = new THREE.Mesh(geo(0.48, 0.62, 0.26), shirtMat);
  torso.position.y = 0.97;
  const backpack = new THREE.Mesh(geo(0.32, 0.34, 0.12), mat('#8b5a36', 0.82));
  backpack.position.set(0, 0.98, 0.17);
  const strap = new THREE.Mesh(geo(0.34, 0.08, 0.13), accentMat);
  strap.position.set(0, 0.96, 0.17);

  const armGeo = geo(0.2, 0.58, 0.2);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.34, 1.24, 0);
  const lArm = new THREE.Mesh(armGeo, skinMat);
  lArm.position.y = -0.29;
  const lSleeve = new THREE.Mesh(geo(0.215, 0.22, 0.215), shirtMat);
  lSleeve.position.y = -0.1;
  leftArmPivot.add(lArm, lSleeve);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.34, 1.24, 0);
  const rArm = new THREE.Mesh(armGeo, skinMat);
  rArm.position.y = -0.29;
  const rSleeve = new THREE.Mesh(geo(0.215, 0.22, 0.215), shirtMat);
  rSleeve.position.y = -0.1;
  rightArmPivot.add(rArm, rSleeve);

  const heldMat = new THREE.MeshStandardMaterial({
    map: atlasTexture,
    vertexColors: true,
    roughness: 0.45,
    metalness: 0.05,
  });
  mats.push(heldMat);

  let currentHeldId: BlockId = initialBlock;
  let currentHeldMesh = new THREE.Mesh(buildSingleBlockGeometry(initialBlock), heldMat);
  currentHeldMesh.scale.setScalar(0.24);
  currentHeldMesh.position.set(0.02, -0.52, -0.16);
  currentHeldMesh.rotation.set(0.25, 0.4, 0);
  rightArmPivot.add(currentHeldMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.28, 0);
  const head = new THREE.Mesh(geo(0.42, 0.42, 0.42), skinMat);
  head.position.y = 0.21;
  const hairCap = new THREE.Mesh(geo(0.44, 0.16, 0.44), hairMat);
  hairCap.position.y = 0.36;
  const hairBack = new THREE.Mesh(geo(0.44, 0.26, 0.12), hairMat);
  hairBack.position.set(0, 0.22, 0.17);
  const eyeGeo = geo(0.07, 0.06, 0.04);
  const lEye = new THREE.Mesh(eyeGeo, eyeMat);
  lEye.position.set(-0.1, 0.21, -0.205);
  const rEye = new THREE.Mesh(eyeGeo, eyeMat);
  rEye.position.set(0.1, 0.21, -0.205);
  headPivot.add(head, hairCap, hairBack, lEye, rEye);

  group.add(leftLegPivot, rightLegPivot, torso, backpack, strap, leftArmPivot, rightArmPivot, headPivot);

  if (options?.nameLabel) {
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 256;
    labelCanvas.height = 64;
    const lctx = labelCanvas.getContext('2d')!;
    lctx.fillStyle = 'rgba(15, 23, 32, 0.78)';
    lctx.beginPath();
    lctx.roundRect(12, 10, 232, 44, 12);
    lctx.fill();
    lctx.font = 'bold 26px system-ui, sans-serif';
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.fillStyle = '#ffffff';
    lctx.fillText(options.nameLabel.slice(0, 16), 128, 33);
    const tex = new THREE.CanvasTexture(labelCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    extraTex.push(tex);
    const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    mats.push(spriteMat);
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(0, 2.08, 0);
    sprite.scale.set(1.5, 0.38, 1);
    group.add(sprite);
  }

  return {
    group,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    setSelectedBlock(id: BlockId) {
      if (id === currentHeldId || !DEFAULT_HOTBAR_BLOCKS.includes(id) && id === BlockId.Air) {
        if (id === currentHeldId) return;
      }
      currentHeldId = id;
      rightArmPivot.remove(currentHeldMesh);
      currentHeldMesh.geometry.dispose();
      currentHeldMesh = new THREE.Mesh(buildSingleBlockGeometry(id), heldMat);
      currentHeldMesh.scale.setScalar(0.24);
      currentHeldMesh.position.set(0.02, -0.52, -0.16);
      currentHeldMesh.rotation.set(0.25, 0.4, 0);
      rightArmPivot.add(currentHeldMesh);
    },
    update(walkPhase, walkAmount, swingProgress, pitch) {
      const legSwing = Math.sin(walkPhase) * 0.62 * walkAmount;
      leftLegPivot.rotation.x = legSwing;
      rightLegPivot.rotation.x = -legSwing;
      leftArmPivot.rotation.x = -legSwing * 0.85;
      const punch = Math.sin(swingProgress * Math.PI) * 1.1;
      rightArmPivot.rotation.x = legSwing * 0.85 + punch;
      rightArmPivot.rotation.z = Math.sin(swingProgress * Math.PI) * -0.18;
      headPivot.rotation.x = Math.max(-0.55, Math.min(0.55, pitch * 0.55));
    },
    dispose() {
      currentHeldMesh.geometry.dispose();
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      extraTex.forEach((t) => t.dispose());
    },
  };
}

interface AnimalInstance {
  kind: AnimalKind;
  group: THREE.Group;
  headPivot: THREE.Group;
  legs: THREE.Mesh[];
  trunkPivot?: THREE.Group;
  snakeSegments?: THREE.Group[];
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: 'walk' | 'idle';
  timer: number;
  walkPhase: number;
  speed: number;
  playerSpawned: boolean;
  homeX?: number;
  homeZ?: number;
  homeRadius?: number;
  pairLeader?: AnimalInstance;
  pairOffsetX?: number;
  pairOffsetZ?: number;
  soundTimer: number;
}

export interface AnimalPin {
  x: number;
  z: number;
  kind: AnimalKind;
}

export class AnimalManager {
  public group = new THREE.Group();
  private animals: AnimalInstance[] = [];
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];
  private maxWildAnimals = 8;
  private spawnCooldown = 0;
  private junglePairsSpawned = false;
  private onAnimalSound?: (kind: AnimalKind, volume: number) => void;

  private matCache = new Map<string, THREE.MeshStandardMaterial>();
  private geoCache = new Map<string, THREE.BoxGeometry>();

  public setSoundListener(cb?: (kind: AnimalKind, volume: number) => void) {
    this.onAnimalSound = cb;
  }

  private getMat(color: string, roughness = 0.88): THREE.MeshStandardMaterial {
    let m = this.matCache.get(color);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.0 });
      this.matCache.set(color, m);
      this.sharedMats.push(m);
    }
    return m;
  }

  private getGeo(w: number, h: number, d: number): THREE.BoxGeometry {
    const key = `${w},${h},${d}`;
    let g = this.geoCache.get(key);
    if (!g) {
      g = new THREE.BoxGeometry(w, h, d);
      this.geoCache.set(key, g);
      this.sharedGeos.push(g);
    }
    return g;
  }

  public setMaxAnimals(count: number) {
    this.maxWildAnimals = count;
  }

  public getPins(): AnimalPin[] {
    return this.animals.map((a) => ({ x: a.x, z: a.z, kind: a.kind }));
  }

  private buildAnimalMesh(kind: AnimalKind): {
    root: THREE.Group;
    headPivot: THREE.Group;
    legs: THREE.Mesh[];
    trunkPivot?: THREE.Group;
    snakeSegments?: THREE.Group[];
  } {
    const root = new THREE.Group();
    const headPivot = new THREE.Group();
    const legs: THREE.Mesh[] = [];
    let trunkPivot: THREE.Group | undefined;
    let snakeSegments: THREE.Group[] | undefined;
    const eyeMat = this.getMat('#171a1f', 0.4);

    const addEyes = (zOff: number, xOff = 0.11, yOff = 0.06) => {
      const eg = this.getGeo(0.06, 0.06, 0.03);
      const l = new THREE.Mesh(eg, eyeMat);
      l.position.set(-xOff, yOff, zOff);
      const r = new THREE.Mesh(eg, eyeMat);
      r.position.set(xOff, yOff, zOff);
      headPivot.add(l, r);
    };

    const addLegs = (w: number, h: number, xOff: number, zOff: number, mat: THREE.Material) => {
      const lg = this.getGeo(w, h, w);
      const pts: Array<[number, number]> = [[-xOff, -zOff], [xOff, -zOff], [-xOff, zOff], [xOff, zOff]];
      for (const [lx, lz] of pts) {
        const leg = new THREE.Mesh(lg, mat);
        leg.position.set(lx, h / 2, lz);
        root.add(leg);
        legs.push(leg);
      }
    };

    switch (kind) {
      case 'chicken': {
        const white = this.getMat('#f5f2eb', 0.9);
        const beak = this.getMat('#f0a235', 0.7);
        const comb = this.getMat('#e04338', 0.8);
        const body = new THREE.Mesh(this.getGeo(0.42, 0.34, 0.52), white);
        body.position.y = 0.4;
        const wl = new THREE.Mesh(this.getGeo(0.06, 0.22, 0.34), this.getMat('#e3dfd5'));
        wl.position.set(-0.23, 0.4, 0);
        const wr = wl.clone();
        wr.position.x = 0.23;
        root.add(body, wl, wr);
        headPivot.position.set(0, 0.56, -0.24);
        const head = new THREE.Mesh(this.getGeo(0.28, 0.26, 0.26), white);
        head.position.set(0, 0.08, -0.06);
        const b = new THREE.Mesh(this.getGeo(0.12, 0.08, 0.14), beak);
        b.position.set(0, 0.05, -0.22);
        const c = new THREE.Mesh(this.getGeo(0.08, 0.1, 0.18), comb);
        c.position.set(0, 0.24, -0.06);
        headPivot.add(head, b, c);
        addEyes(-0.195, 0.08, 0.11);
        root.add(headPivot);
        // 2 slender legs
        const lg = this.getGeo(0.07, 0.24, 0.07);
        const l1 = new THREE.Mesh(lg, beak);
        l1.position.set(-0.1, 0.12, 0);
        const l2 = new THREE.Mesh(lg, beak);
        l2.position.set(0.1, 0.12, 0);
        root.add(l1, l2);
        legs.push(l1, l2);
        break;
      }
      case 'horse': {
        const coat = this.getMat('#8f5d38', 0.85);
        const mane = this.getMat('#3b2618', 0.9);
        const body = new THREE.Mesh(this.getGeo(0.68, 0.58, 1.32), coat);
        body.position.y = 1.02;
        const tail = new THREE.Mesh(this.getGeo(0.12, 0.58, 0.14), mane);
        tail.position.set(0, 0.88, 0.72);
        root.add(body, tail);
        headPivot.position.set(0, 1.24, -0.58);
        const neck = new THREE.Mesh(this.getGeo(0.32, 0.56, 0.34), coat);
        neck.position.set(0, 0.2, -0.1);
        neck.rotation.x = 0.25;
        const mStrip = new THREE.Mesh(this.getGeo(0.1, 0.5, 0.12), mane);
        mStrip.position.set(0, 0.24, 0.08);
        const head = new THREE.Mesh(this.getGeo(0.34, 0.32, 0.62), coat);
        head.position.set(0, 0.44, -0.34);
        headPivot.add(neck, mStrip, head);
        addEyes(-0.56, 0.12, 0.5);
        root.add(headPivot);
        addLegs(0.18, 0.74, 0.22, 0.46, coat);
        break;
      }
      case 'zebra': {
        const white = this.getMat('#f2f2f2', 0.9);
        const black = this.getMat('#20242a', 0.88);
        const body = new THREE.Mesh(this.getGeo(0.64, 0.54, 1.24), white);
        body.position.y = 0.96;
        for (const sz of [-0.42, -0.14, 0.14, 0.42]) {
          const s = new THREE.Mesh(this.getGeo(0.66, 0.56, 0.1), black);
          s.position.set(0, 0.96, sz);
          root.add(s);
        }
        root.add(body);
        headPivot.position.set(0, 1.18, -0.54);
        const neck = new THREE.Mesh(this.getGeo(0.3, 0.52, 0.3), white);
        neck.position.set(0, 0.18, -0.08);
        const mane = new THREE.Mesh(this.getGeo(0.08, 0.52, 0.12), black);
        mane.position.set(0, 0.22, 0.08);
        const head = new THREE.Mesh(this.getGeo(0.32, 0.3, 0.56), white);
        head.position.set(0, 0.4, -0.3);
        const snout = new THREE.Mesh(this.getGeo(0.28, 0.24, 0.14), black);
        snout.position.set(0, 0.36, -0.58);
        headPivot.add(neck, mane, head, snout);
        addEyes(-0.5, 0.11, 0.46);
        root.add(headPivot);
        addLegs(0.16, 0.7, 0.2, 0.42, white);
        break;
      }
      case 'tiger': {
        const orange = this.getMat('#e8822a', 0.86);
        const stripe = this.getMat('#231e1b', 0.9);
        const body = new THREE.Mesh(this.getGeo(0.62, 0.5, 1.18), orange);
        body.position.y = 0.68;
        for (const sz of [-0.36, -0.08, 0.2, 0.44]) {
          const s = new THREE.Mesh(this.getGeo(0.64, 0.52, 0.08), stripe);
          s.position.set(0, 0.68, sz);
          root.add(s);
        }
        const tail = new THREE.Mesh(this.getGeo(0.12, 0.12, 0.56), orange);
        tail.position.set(0, 0.74, 0.8);
        root.add(body, tail);
        headPivot.position.set(0, 0.78, -0.6);
        const head = new THREE.Mesh(this.getGeo(0.46, 0.42, 0.42), orange);
        head.position.set(0, 0, -0.14);
        const le = new THREE.Mesh(this.getGeo(0.1, 0.12, 0.08), orange);
        le.position.set(-0.18, 0.24, -0.06);
        const re = le.clone();
        re.position.x = 0.18;
        headPivot.add(head, le, re);
        addEyes(-0.355, 0.13, 0.05);
        root.add(headPivot);
        addLegs(0.18, 0.44, 0.2, 0.4, orange);
        break;
      }
      case 'lion': {
        const gold = this.getMat('#d99e3b', 0.84);
        const mane = this.getMat('#6b3b16', 0.92);
        const snoutMat = this.getMat('#e8c37a', 0.82);
        const body = new THREE.Mesh(this.getGeo(0.68, 0.56, 1.24), gold);
        body.position.y = 0.74;
        const tail = new THREE.Mesh(this.getGeo(0.1, 0.1, 0.62), gold);
        tail.position.set(0, 0.78, 0.82);
        const tuft = new THREE.Mesh(this.getGeo(0.18, 0.18, 0.2), mane);
        tuft.position.set(0, 0.78, 1.14);
        root.add(body, tail, tuft);
        headPivot.position.set(0, 0.88, -0.62);
        const maneBlock = new THREE.Mesh(this.getGeo(0.76, 0.74, 0.48), mane);
        maneBlock.position.set(0, 0.04, -0.06);
        const head = new THREE.Mesh(this.getGeo(0.46, 0.42, 0.4), gold);
        head.position.set(0, 0.02, -0.22);
        const muzzle = new THREE.Mesh(this.getGeo(0.26, 0.18, 0.14), snoutMat);
        muzzle.position.set(0, -0.08, -0.45);
        const le = new THREE.Mesh(this.getGeo(0.12, 0.12, 0.08), gold);
        le.position.set(-0.22, 0.28, -0.14);
        const re = le.clone();
        re.position.x = 0.22;
        headPivot.add(maneBlock, head, muzzle, le, re);
        addEyes(-0.425, 0.13, 0.08);
        root.add(headPivot);
        addLegs(0.2, 0.48, 0.22, 0.42, gold);
        break;
      }
      case 'elephant': {
        const grey = this.getMat('#7a828c', 0.9);
        const earDark = this.getMat('#626a75', 0.92);
        const ivory = this.getMat('#f5f3ea', 0.35);
        const body = new THREE.Mesh(this.getGeo(1.42, 1.24, 1.96), grey);
        body.position.y = 1.48;
        const tail = new THREE.Mesh(this.getGeo(0.1, 0.56, 0.1), earDark);
        tail.position.set(0, 1.18, 1.02);
        root.add(body, tail);
        headPivot.position.set(0, 1.62, -0.96);
        const head = new THREE.Mesh(this.getGeo(1.06, 0.98, 0.88), grey);
        head.position.set(0, 0.06, -0.22);
        const earL = new THREE.Mesh(this.getGeo(0.72, 0.84, 0.12), earDark);
        earL.position.set(-0.74, 0.06, -0.05);
        earL.rotation.y = 0.22;
        const earR = earL.clone();
        earR.position.x = 0.74;
        earR.rotation.y = -0.22;
        const tuskL = new THREE.Mesh(this.getGeo(0.12, 0.12, 0.58), ivory);
        tuskL.position.set(-0.28, -0.26, -0.78);
        tuskL.rotation.x = 0.34;
        const tuskR = tuskL.clone();
        tuskR.position.x = 0.28;
        trunkPivot = new THREE.Group();
        trunkPivot.position.set(0, -0.08, -0.66);
        const t1 = new THREE.Mesh(this.getGeo(0.28, 0.62, 0.26), grey);
        t1.position.set(0, -0.3, -0.04);
        const t2 = new THREE.Mesh(this.getGeo(0.24, 0.48, 0.24), earDark);
        t2.position.set(0, -0.78, -0.1);
        t2.rotation.x = -0.22;
        trunkPivot.add(t1, t2);
        headPivot.add(head, earL, earR, tuskL, tuskR, trunkPivot);
        addEyes(-0.665, 0.28, 0.16);
        root.add(headPivot);
        addLegs(0.38, 0.9, 0.46, 0.66, grey);
        break;
      }
      case 'snake': {
        const scales = this.getMat('#2f7836', 0.58);
        const belly = this.getMat('#80b550', 0.72);
        const tongueMat = this.getMat('#e0342f', 0.4);
        const glowEye = this.getMat('#ffe047', 0.2);
        snakeSegments = [];
        headPivot.position.set(0, 0.18, -0.45);
        const head = new THREE.Mesh(this.getGeo(0.38, 0.22, 0.42), scales);
        head.position.set(0, 0.04, -0.12);
        const lEye = new THREE.Mesh(this.getGeo(0.08, 0.07, 0.05), glowEye);
        lEye.position.set(-0.14, 0.1, -0.28);
        const rEye = lEye.clone();
        rEye.position.x = 0.14;
        const tongue = new THREE.Mesh(this.getGeo(0.06, 0.03, 0.26), tongueMat);
        tongue.position.set(0, -0.01, -0.44);
        headPivot.add(head, lEye, rEye, tongue);
        root.add(headPivot);

        const segSizes: Array<[number, number, number]> = [
          [0.32, 0.2, 0.38],
          [0.3, 0.19, 0.38],
          [0.27, 0.17, 0.38],
          [0.24, 0.15, 0.36],
          [0.19, 0.13, 0.34],
          [0.13, 0.1, 0.32],
        ];
        segSizes.forEach(([sw, sh, sd], idx) => {
          const seg = new THREE.Group();
          const m = new THREE.Mesh(this.getGeo(sw, sh, sd), idx % 2 === 0 ? scales : belly);
          seg.position.set(0, sh / 2 + 0.02, -0.1 + idx * 0.34);
          seg.add(m);
          root.add(seg);
          snakeSegments!.push(seg);
        });
        break;
      }
      case 'panda': {
        const white = this.getMat('#f5f5f5', 0.92);
        const black = this.getMat('#1f2226', 0.9);
        const body = new THREE.Mesh(this.getGeo(0.84, 0.68, 1.04), white);
        body.position.y = 0.68;
        const band = new THREE.Mesh(this.getGeo(0.86, 0.7, 0.34), black);
        band.position.set(0, 0.68, -0.36);
        root.add(body, band);
        headPivot.position.set(0, 0.88, -0.58);
        const head = new THREE.Mesh(this.getGeo(0.56, 0.5, 0.48), white);
        head.position.set(0, 0.04, -0.12);
        const le = new THREE.Mesh(this.getGeo(0.16, 0.16, 0.1), black);
        le.position.set(-0.24, 0.32, -0.06);
        const re = le.clone();
        re.position.x = 0.24;
        const lp = new THREE.Mesh(this.getGeo(0.14, 0.12, 0.04), black);
        lp.position.set(-0.14, 0.08, -0.36);
        const rp = lp.clone();
        rp.position.x = 0.14;
        headPivot.add(head, le, re, lp, rp);
        root.add(headPivot);
        addLegs(0.24, 0.38, 0.26, 0.34, black);
        break;
      }
      case 'bear': {
        const brown = this.getMat('#593b28', 0.92);
        const muzzle = this.getMat('#8c664a', 0.88);
        const body = new THREE.Mesh(this.getGeo(0.86, 0.74, 1.18), brown);
        body.position.y = 0.74;
        root.add(body);
        headPivot.position.set(0, 0.92, -0.62);
        const head = new THREE.Mesh(this.getGeo(0.56, 0.52, 0.5), brown);
        head.position.set(0, 0.04, -0.14);
        const snout = new THREE.Mesh(this.getGeo(0.26, 0.2, 0.18), muzzle);
        snout.position.set(0, -0.06, -0.4);
        const le = new THREE.Mesh(this.getGeo(0.14, 0.14, 0.1), brown);
        le.position.set(-0.24, 0.32, -0.08);
        const re = le.clone();
        re.position.x = 0.24;
        headPivot.add(head, snout, le, re);
        addEyes(-0.395, 0.15, 0.1);
        root.add(headPivot);
        addLegs(0.26, 0.44, 0.26, 0.38, brown);
        break;
      }
      case 'cat': {
        const ginger = this.getMat('#e69b4e', 0.88);
        const tail = new THREE.Mesh(this.getGeo(0.08, 0.08, 0.42), ginger);
        tail.position.set(0, 0.48, 0.48);
        tail.rotation.x = 0.6;
        const body = new THREE.Mesh(this.getGeo(0.36, 0.28, 0.66), ginger);
        body.position.y = 0.36;
        root.add(body, tail);
        headPivot.position.set(0, 0.44, -0.34);
        const head = new THREE.Mesh(this.getGeo(0.32, 0.28, 0.3), ginger);
        head.position.set(0, 0.02, -0.1);
        const le = new THREE.Mesh(this.getGeo(0.08, 0.12, 0.06), ginger);
        le.position.set(-0.1, 0.19, -0.08);
        const re = le.clone();
        re.position.x = 0.1;
        headPivot.add(head, le, re);
        addEyes(-0.255, 0.09, 0.04);
        root.add(headPivot);
        addLegs(0.1, 0.24, 0.12, 0.22, ginger);
        break;
      }
      case 'dog': {
        const tan = this.getMat('#c9a679', 0.88);
        const ear = this.getMat('#6b4d32', 0.9);
        const body = new THREE.Mesh(this.getGeo(0.44, 0.38, 0.78), tan);
        body.position.y = 0.46;
        const tail = new THREE.Mesh(this.getGeo(0.1, 0.1, 0.38), tan);
        tail.position.set(0, 0.56, 0.5);
        tail.rotation.x = 0.5;
        root.add(body, tail);
        headPivot.position.set(0, 0.56, -0.4);
        const head = new THREE.Mesh(this.getGeo(0.38, 0.34, 0.34), tan);
        head.position.set(0, 0.04, -0.12);
        const snout = new THREE.Mesh(this.getGeo(0.18, 0.14, 0.16), this.getMat('#e8d4b7'));
        snout.position.set(0, -0.04, -0.32);
        const le = new THREE.Mesh(this.getGeo(0.1, 0.16, 0.1), ear);
        le.position.set(-0.2, 0.12, -0.06);
        const re = le.clone();
        re.position.x = 0.2;
        headPivot.add(head, snout, le, re);
        addEyes(-0.295, 0.1, 0.08);
        root.add(headPivot);
        addLegs(0.12, 0.3, 0.14, 0.26, tan);
        break;
      }
      case 'cow': {
        const coat = this.getMat('#6d4b34', 0.88);
        const spot = this.getMat('#ebe6dc', 0.92);
        const body = new THREE.Mesh(this.getGeo(0.76, 0.64, 1.12), coat);
        body.position.y = 0.72;
        const patch = new THREE.Mesh(this.getGeo(0.78, 0.34, 0.44), spot);
        patch.position.set(0, 0.8, 0.1);
        root.add(body, patch);
        headPivot.position.set(0, 0.88, -0.58);
        const head = new THREE.Mesh(this.getGeo(0.42, 0.4, 0.4), coat);
        head.position.set(0, 0, -0.14);
        const snout = new THREE.Mesh(this.getGeo(0.32, 0.16, 0.08), this.getMat('#d9b6a8'));
        snout.position.set(0, -0.09, -0.35);
        headPivot.add(head, snout);
        addEyes(-0.345, 0.12, 0.06);
        root.add(headPivot);
        addLegs(0.18, 0.46, 0.24, 0.38, coat);
        break;
      }
      case 'pig': {
        const pink = this.getMat('#eda0aa', 0.84);
        const body = new THREE.Mesh(this.getGeo(0.58, 0.46, 0.86), pink);
        body.position.y = 0.5;
        root.add(body);
        headPivot.position.set(0, 0.58, -0.44);
        const head = new THREE.Mesh(this.getGeo(0.38, 0.36, 0.36), pink);
        head.position.set(0, 0, -0.14);
        const snout = new THREE.Mesh(this.getGeo(0.22, 0.14, 0.08), this.getMat('#f7c6cd'));
        snout.position.set(0, -0.05, -0.34);
        headPivot.add(head, snout);
        addEyes(-0.325, 0.11, 0.06);
        root.add(headPivot);
        addLegs(0.16, 0.3, 0.18, 0.28, pink);
        break;
      }
    }

    return { root, headPivot, legs, trunkPivot, snakeSegments };
  }

  public ensureJunglePairs(world: VoxelWorld) {
    if (this.junglePairsSpawned) return;
    this.junglePairsSpawned = true;

    const pairConfigs: Array<{
      kind: AnimalKind;
      ox: number;
      oz: number;
      sideX: number;
      sideZ: number;
      speed: number;
    }> = [
      { kind: 'tiger', ox: -6.5, oz: -5.5, sideX: 2.3, sideZ: 1.0, speed: 1.9 },
      { kind: 'lion', ox: 6.5, oz: -4.0, sideX: -2.4, sideZ: 1.1, speed: 1.8 },
      { kind: 'elephant', ox: -3.0, oz: 6.0, sideX: 3.4, sideZ: 1.6, speed: 1.1 },
      { kind: 'snake', ox: 5.5, oz: 5.5, sideX: 1.8, sideZ: 0.9, speed: 1.45 },
      { kind: 'bear', ox: 0.0, oz: -9.5, sideX: 2.5, sideZ: 0.9, speed: 1.35 },
    ];

    for (const cfg of pairConfigs) {
      const lx = JUNGLE_CENTER.x + cfg.ox;
      const lz = JUNGLE_CENTER.z + cfg.oz;
      const leader = this.createAnimalInstance(cfg.kind, lx, lz, world, true, {
        homeX: JUNGLE_CENTER.x,
        homeZ: JUNGLE_CENTER.z,
        homeRadius: 34,
        speed: cfg.speed,
      });
      // Companion always spawns beside its partner and follows/walks together forever!
      this.createAnimalInstance(cfg.kind, lx + cfg.sideX, lz + cfg.sideZ, world, true, {
        homeX: JUNGLE_CENTER.x,
        homeZ: JUNGLE_CENTER.z,
        homeRadius: 34,
        speed: cfg.speed * 1.05,
        pairLeader: leader,
        pairOffsetX: cfg.sideX,
        pairOffsetZ: cfg.sideZ,
      });
    }
  }

  private createAnimalInstance(
    kind: AnimalKind,
    wx: number,
    wz: number,
    world: VoxelWorld,
    playerSpawned: boolean,
    opts?: {
      homeX?: number;
      homeZ?: number;
      homeRadius?: number;
      speed?: number;
      pairLeader?: AnimalInstance;
      pairOffsetX?: number;
      pairOffsetZ?: number;
    },
  ): AnimalInstance {
    const sy = Math.max(WATER_LEVEL + 1, world.getSurfaceY(wx, wz));
    const { root, headPivot, legs, trunkPivot, snakeSegments } = this.buildAnimalMesh(kind);
    const yaw = Math.random() * Math.PI * 2;
    root.position.set(wx, sy, wz);
    root.rotation.y = yaw;
    this.group.add(root);

    const inst: AnimalInstance = {
      kind,
      group: root,
      headPivot,
      legs,
      trunkPivot,
      snakeSegments,
      x: wx,
      y: sy,
      z: wz,
      yaw,
      state: 'walk',
      timer: 1.8 + Math.random() * 2.5,
      walkPhase: Math.random() * 6,
      speed:
        opts?.speed ??
        (kind === 'horse' || kind === 'zebra'
          ? 2.1
          : kind === 'tiger' || kind === 'lion'
            ? 1.85
            : kind === 'elephant'
              ? 1.1
              : kind === 'snake'
                ? 1.45
                : 1.25),
      playerSpawned,
      homeX: opts?.homeX,
      homeZ: opts?.homeZ,
      homeRadius: opts?.homeRadius,
      pairLeader: opts?.pairLeader,
      pairOffsetX: opts?.pairOffsetX,
      pairOffsetZ: opts?.pairOffsetZ,
      soundTimer: 2.0 + Math.random() * 6.0,
    };
    this.animals.push(inst);
    return inst;
  }

  public spawnAnimal(
    kind: AnimalKind,
    wx: number,
    wz: number,
    world: VoxelWorld,
    playerSpawned = true,
  ): boolean {
    this.createAnimalInstance(kind, wx, wz, world, playerSpawned);

    // Trigger its sound once on player spawn for immediate lively feedback
    if (playerSpawned && this.onAnimalSound) {
      this.onAnimalSound(kind, 0.72);
    }

    // Keep mobile cap healthy by retiring oldest non-paired animal only when above 44 total
    if (this.animals.length > 44) {
      const idx = this.animals.findIndex((a) => !a.homeX && !a.pairLeader);
      if (idx !== -1) {
        const oldest = this.animals[idx];
        this.group.remove(oldest.group);
        this.animals.splice(idx, 1);
      }
    }
    return true;
  }

  private trySpawnWild(world: VoxelWorld, px: number, pz: number) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 12 + Math.random() * 24;
    const sx = Math.floor(px + Math.cos(angle) * dist) + 0.5;
    const sz = Math.floor(pz + Math.sin(angle) * dist) + 0.5;
    const sy = world.getSurfaceY(sx, sz);
    if (sy <= WATER_LEVEL + 1 || sy > 18) return;

    const wildKinds: AnimalKind[] = ['chicken', 'pig', 'cow', 'panda', 'horse', 'dog', 'cat'];
    const kind = wildKinds[Math.floor(Math.random() * wildKinds.length)];
    this.spawnAnimal(kind, sx, sz, world, false);
  }

  public update(dt: number, world: VoxelWorld, px: number, pz: number) {
    let wildCount = 0;
    for (let i = this.animals.length - 1; i >= 0; i--) {
      const a = this.animals[i];
      if (!a.playerSpawned && !a.homeX && Math.hypot(a.x - px, a.z - pz) > 54) {
        this.group.remove(a.group);
        this.animals.splice(i, 1);
      } else if (!a.playerSpawned) {
        wildCount += 1;
      }
    }

    this.spawnCooldown -= dt;
    if (wildCount < this.maxWildAnimals && this.spawnCooldown <= 0) {
      this.trySpawnWild(world, px, pz);
      this.spawnCooldown = 0.85;
    }

    for (const a of this.animals) {
      // Paired companion animals always walk together alongside their partner!
      if (a.pairLeader) {
        const leader = a.pairLeader;
        const cosY = Math.cos(leader.yaw);
        const sinY = Math.sin(leader.yaw);
        const ox = a.pairOffsetX ?? 2.2;
        const oz = a.pairOffsetZ ?? 1.0;
        const targetX = leader.x + ox * cosY + oz * sinY;
        const targetZ = leader.z - ox * sinY + oz * cosY;
        const dx = targetX - a.x;
        const dz = targetZ - a.z;
        const distToSlot = Math.hypot(dx, dz);

        if (distToSlot > 0.45) {
          const desiredYaw = Math.atan2(-dx, -dz);
          let diff = desiredYaw - a.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          a.yaw += diff * Math.min(1, dt * 6);
          const stepSpeed = Math.min(a.speed * 1.4, distToSlot * 2.1 + 0.3);
          const nx = a.x + (dx / distToSlot) * stepSpeed * dt;
          const nz = a.z + (dz / distToSlot) * stepSpeed * dt;
          const nextY = world.getSurfaceY(nx, nz);
          if (nextY > WATER_LEVEL) {
            a.x = nx;
            a.z = nz;
            a.y += (nextY - a.y) * Math.min(1, dt * 10);
          }
          a.state = 'walk';
          a.walkPhase += dt * (stepSpeed * 4.8);
        } else {
          let diff = leader.yaw - a.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          a.yaw += diff * Math.min(1, dt * 5);
          a.state = leader.state;
          if (a.state === 'walk') a.walkPhase += dt * (a.speed * 4.5);
        }
      } else {
        a.timer -= dt;
        if (a.timer <= 0) {
          if (a.state === 'walk') {
            a.state = 'idle';
            a.timer = 1.4 + Math.random() * 2.4;
          } else {
            a.state = 'walk';
            if (a.homeX !== undefined && a.homeZ !== undefined && a.homeRadius !== undefined) {
              const distHome = Math.hypot(a.x - a.homeX, a.z - a.homeZ);
              if (distHome > a.homeRadius * 0.72) {
                a.yaw = Math.atan2(-(a.homeX - a.x), -(a.homeZ - a.z)) + (Math.random() - 0.5) * 0.6;
              } else {
                a.yaw += (Math.random() - 0.5) * 2.0;
              }
            } else {
              a.yaw += (Math.random() - 0.5) * 2.4;
            }
            a.timer = 2.2 + Math.random() * 3.8;
          }
        }

        if (a.state === 'walk') {
          const nx = a.x - Math.sin(a.yaw) * a.speed * dt;
          const nz = a.z - Math.cos(a.yaw) * a.speed * dt;
          const nextY = world.getSurfaceY(nx, nz);

          if (nextY > WATER_LEVEL + 1 && Math.abs(nextY - a.y) <= 1.6) {
            a.x = nx;
            a.z = nz;
            a.y += (nextY - a.y) * Math.min(1, dt * 10);
            a.walkPhase += dt * (a.speed * 5.0);
          } else {
            a.yaw += Math.PI * 0.65 + (Math.random() - 0.5) * 0.6;
          }
        }
      }

      // Animate legs, elephant trunk, and undulating slithering snake body!
      if (a.state === 'walk') {
        const legSwing = Math.sin(a.walkPhase) * 0.45;
        a.legs.forEach((leg, idx) => {
          leg.rotation.x = idx % 2 === 0 ? legSwing : -legSwing;
        });
        a.headPivot.rotation.x += (0 - a.headPivot.rotation.x) * Math.min(1, dt * 6);
        if (a.trunkPivot) {
          a.trunkPivot.rotation.x = Math.sin(a.walkPhase * 0.8) * 0.22;
        }
      } else {
        for (const leg of a.legs) leg.rotation.x *= Math.max(0, 1 - dt * 10);
        const graze = Math.sin(a.timer * 1.4) > 0.35 ? 0.28 : 0.04;
        a.headPivot.rotation.x += (graze - a.headPivot.rotation.x) * Math.min(1, dt * 4);
        if (a.trunkPivot) {
          a.trunkPivot.rotation.x = Math.sin(performance.now() * 0.002 + a.x) * 0.14;
        }
      }

      if (a.snakeSegments) {
        const slitherTime = a.walkPhase + performance.now() * 0.004;
        a.snakeSegments.forEach((seg, idx) => {
          seg.position.x = Math.sin(slitherTime - idx * 0.85) * (a.state === 'walk' ? 0.16 : 0.05);
        });
        a.headPivot.position.x = Math.sin(slitherTime + 0.5) * (a.state === 'walk' ? 0.08 : 0.02);
      }

      // Proximity sound calls for the scary jungle animal pairs!
      if (
        this.onAnimalSound &&
        (a.kind === 'tiger' ||
          a.kind === 'lion' ||
          a.kind === 'elephant' ||
          a.kind === 'snake' ||
          a.kind === 'bear')
      ) {
        a.soundTimer -= dt;
        if (a.soundTimer <= 0) {
          const dist = Math.hypot(a.x - px, a.z - pz);
          if (dist < 46) {
            const vol = Math.max(0.08, 1 - dist / 46) * 0.85;
            this.onAnimalSound(a.kind, vol);
          }
          a.soundTimer = 5.5 + Math.random() * 8.5;
        }
      }

      a.group.position.set(a.x, a.y, a.z);
      a.group.rotation.y = a.yaw;
    }
  }

  public dispose() {
    this.animals.forEach((a) => this.group.remove(a.group));
    this.animals = [];
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedMats.forEach((m) => m.dispose());
  }
}

interface FlyingBird {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radius: number;
  height: number;
  angle: number;
  speed: number;
  flapPhase: number;
  bobAmp: number;
}

/**
 * Lightweight flock of flapping 3D composite voxel birds soaring over the Dark Jungle and Village sky.
 */
export class BirdFlockManager {
  public group = new THREE.Group();
  private birds: FlyingBird[] = [];
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];
  private chirpTimer = 3.5;
  private onChirp?: (volume: number) => void;

  constructor() {
    const bodyGeo = new THREE.BoxGeometry(0.28, 0.2, 0.56);
    const headGeo = new THREE.BoxGeometry(0.22, 0.2, 0.24);
    const beakGeo = new THREE.BoxGeometry(0.1, 0.08, 0.18);
    const wingGeo = new THREE.BoxGeometry(0.58, 0.06, 0.34);
    const tailGeo = new THREE.BoxGeometry(0.2, 0.06, 0.28);
    this.sharedGeos.push(bodyGeo, headGeo, beakGeo, wingGeo, tailGeo);

    const palettes = [
      { body: '#e63946', wing: '#f4a261', beak: '#ffd166' }, // Scarlet macaw
      { body: '#2a9d8f', wing: '#52b788', beak: '#f4a261' }, // Emerald parrot
      { body: '#264653', wing: '#457b9d', beak: '#ffbe0b' }, // Toucan / blue bird
      { body: '#f7c948', wing: '#e76f51', beak: '#2b2d42' }, // Golden oriole
      { body: '#2b2d42', wing: '#4a4e69', beak: '#e9c46a' }, // Jungle crow
    ];

    const matsByPalette = palettes.map((p) => {
      const bm = new THREE.MeshStandardMaterial({ color: p.body, roughness: 0.72 });
      const wm = new THREE.MeshStandardMaterial({ color: p.wing, roughness: 0.75 });
      const km = new THREE.MeshStandardMaterial({ color: p.beak, roughness: 0.55 });
      this.sharedMats.push(bm, wm, km);
      return { bm, wm, km };
    });

    const spawnBird = (cx: number, cz: number, radius: number, height: number, scale: number, palIdx: number) => {
      const root = new THREE.Group();
      const { bm, wm, km } = matsByPalette[palIdx % matsByPalette.length];

      const body = new THREE.Mesh(bodyGeo, bm);
      const head = new THREE.Mesh(headGeo, bm);
      head.position.set(0, 0.08, -0.34);
      const beak = new THREE.Mesh(beakGeo, km);
      beak.position.set(0, 0.05, -0.5);
      const tail = new THREE.Mesh(tailGeo, wm);
      tail.position.set(0, 0.03, 0.36);

      const leftWing = new THREE.Mesh(wingGeo, wm);
      leftWing.position.set(-0.34, 0.04, 0);
      const rightWing = new THREE.Mesh(wingGeo, wm);
      rightWing.position.set(0.34, 0.04, 0);

      root.add(body, head, beak, tail, leftWing, rightWing);
      root.scale.setScalar(scale);
      this.group.add(root);

      this.birds.push({
        group: root,
        leftWing,
        rightWing,
        centerX: cx,
        centerZ: cz,
        radius,
        height,
        angle: Math.random() * Math.PI * 2,
        speed: (0.28 + Math.random() * 0.25) * (Math.random() > 0.35 ? 1 : -1),
        flapPhase: Math.random() * Math.PI * 2,
        bobAmp: 0.8 + Math.random() * 1.4,
      });
    };

    // 14 vibrant birds circling over and inside the giant Dark Jungle!
    for (let i = 0; i < 14; i++) {
      spawnBird(
        JUNGLE_CENTER.x + (Math.random() - 0.5) * 34,
        JUNGLE_CENTER.z + (Math.random() - 0.5) * 34,
        14 + Math.random() * 34,
        24 + Math.random() * 14,
        0.95 + Math.random() * 0.55,
        i,
      );
    }

    // 6 cheerful songbirds soaring above the sunny 5-house village
    for (let i = 0; i < 6; i++) {
      spawnBird(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        16 + Math.random() * 24,
        22 + Math.random() * 10,
        0.85 + Math.random() * 0.35,
        i,
      );
    }
  }

  public setChirpListener(cb?: (volume: number) => void) {
    this.onChirp = cb;
  }

  public update(dt: number, px: number, pz: number) {
    let closestDist = 999;
    for (const b of this.birds) {
      b.angle += b.speed * dt;
      b.flapPhase += dt * (8.5 + Math.abs(b.speed) * 4);
      const bx = b.centerX + Math.cos(b.angle) * b.radius;
      const bz = b.centerZ + Math.sin(b.angle) * b.radius;
      const by = b.height + Math.sin(b.flapPhase * 0.25) * b.bobAmp;
      b.group.position.set(bx, by, bz);

      // Face tangent direction along circular orbit
      const dir = b.speed >= 0 ? 1 : -1;
      const tx = -Math.sin(b.angle) * dir;
      const tz = Math.cos(b.angle) * dir;
      b.group.rotation.y = Math.atan2(-tx, -tz);

      const flap = Math.sin(b.flapPhase) * 0.65;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;

      const d = Math.hypot(bx - px, bz - pz);
      if (d < closestDist) closestDist = d;
    }

    if (this.onChirp) {
      this.chirpTimer -= dt;
      if (this.chirpTimer <= 0) {
        if (closestDist < 58) {
          this.onChirp(Math.max(0.12, 1 - closestDist / 58) * 0.65);
        }
        this.chirpTimer = 4.2 + Math.random() * 5.0;
      }
    }
  }

  public dispose() {
    this.birds.forEach((b) => this.group.remove(b.group));
    this.birds = [];
    this.sharedGeos.forEach((g) => g.dispose());
    this.sharedMats.forEach((m) => m.dispose());
  }
}
