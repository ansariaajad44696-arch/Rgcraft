import { BlockId, isDoorBlock, isOpenableBlock, isSolidBlock } from './blocks';

export const CHUNK_SIZE = 16;
export const WORLD_HEIGHT = 48;
export const WATER_LEVEL = 7;

// Very large dark jungle located far away (~280 blocks NE) from the sunny 5-house village
export const JUNGLE_CENTER = { x: 235, z: -155 };
export const JUNGLE_RADIUS = 108;

export interface VillageHouseMeta {
  id: string;
  label: string;
  isPlayerHouse?: boolean;
  hx: number;
  hz: number;
  w: number;
  d: number;
  wallId: BlockId;
  doorId: BlockId;
  roofId: BlockId;
  signX: number;
  signY: number;
  signZ: number;
}

export const VILLAGE_HOUSES: VillageHouseMeta[] = [
  {
    id: 'player',
    label: 'My House',
    isPlayerHouse: true,
    hx: -9,
    hz: -10,
    w: 6,
    d: 5,
    wallId: BlockId.Brick,
    doorId: BlockId.WoodDoor,
    roofId: BlockId.RoofTile,
    signX: -6,
    signY: 18.8,
    signZ: -7.5,
  },
  {
    id: 'imran',
    label: 'Imran',
    hx: 4,
    hz: -10,
    w: 6,
    d: 5,
    wallId: BlockId.Marble,
    doorId: BlockId.ModernDoor,
    roofId: BlockId.RoofTile,
    signX: 7,
    signY: 18.8,
    signZ: -7.5,
  },
  {
    id: 'arjabul',
    label: 'Arjabul',
    hx: -19,
    hz: -2,
    w: 6,
    d: 5,
    wallId: BlockId.WoodTeak,
    doorId: BlockId.CherryDoor,
    roofId: BlockId.RoofTile,
    signX: -16,
    signY: 18.8,
    signZ: 0.5,
  },
  {
    id: 'sabir',
    label: 'Sabir',
    hx: 13,
    hz: -2,
    w: 6,
    d: 5,
    wallId: BlockId.Cobblestone,
    doorId: BlockId.WhiteDoor,
    roofId: BlockId.RoofTile,
    signX: 16,
    signY: 18.8,
    signZ: 0.5,
  },
  {
    id: 'soyeb',
    label: 'Soyeb',
    hx: -9,
    hz: 10,
    w: 6,
    d: 5,
    wallId: BlockId.Planks,
    doorId: BlockId.WoodDoor,
    roofId: BlockId.RoofTile,
    signX: -6,
    signY: 18.8,
    signZ: 12.5,
  },
];

export function getJungleFactor(wx: number, wz: number): number {
  const dist = Math.hypot(wx - JUNGLE_CENTER.x, wz - JUNGLE_CENTER.z);
  if (dist >= JUNGLE_RADIUS) return 0;
  const t = Math.max(0, Math.min(1, (JUNGLE_RADIUS - dist) / 28));
  return t * t * (3 - 2 * t);
}

const STORAGE_KEY = 'blockfield_endless_edits_v2';
const LEGACY_STORAGE_KEY = 'blockfield_endless_edits_v1';
const DOORS_STORAGE_KEY = 'blockfield_doors_v1';
const IDB_NAME = 'blockfield_world_db';
const IDB_STORE = 'world_state';

function hash2(x: number, z: number): number {
  let n = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);

  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);

  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, z: number, octaves = 3): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    val += smoothNoise(x * freq, z * freq) * amp;
    norm += amp;
    freq *= 2.03;
    amp *= 0.48;
  }
  return val / norm;
}

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

export function worldToChunk(v: number): number {
  return Math.floor(v / CHUNK_SIZE);
}

interface PlacedEdit {
  wx: number;
  wy: number;
  wz: number;
  id: BlockId;
}

function openWorldDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export class VoxelWorld {
  private chunks: Map<string, Uint8Array> = new Map();
  private edits: Map<string, BlockId> = new Map();
  private chunkEdits: Map<string, Map<string, PlacedEdit>> = new Map();
  private openDoors: Set<string> = new Set();
  private dirtyChunks: Set<string> = new Set();
  private onAsyncHydrate?: () => void;

  constructor(onAsyncHydrate?: () => void) {
    this.onAsyncHydrate = onAsyncHydrate;
    this.loadEditsSync();
    this.loadDoorsSync();
    void this.hydrateFromIndexedDb();
  }

  private localIndex(lx: number, y: number, lz: number): number {
    return (y * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
  }

  public hasChunk(cx: number, cz: number): boolean {
    return this.chunks.has(chunkKey(cx, cz));
  }

  /**
   * Massive, wide, continuous blue rivers throughout the endless world,
   * including a scenic grand river flowing clearly beside the sunny green spawn meadow.
   */
  private getRiverFactor(wx: number, wz: number): number {
    const distFromSpawn = Math.hypot(wx - 0.5, wz - 0.5);
    if (distFromSpawn <= 17) return 0;
    const tDry = Math.min(1, (distFromSpawn - 17) / 8);
    const spawnDryMask = tDry * tDry * (3 - 2 * tDry);

    // Keep the inner heart of the dark jungle dry for the roaming animal pairs
    const distFromJungle = Math.hypot(wx - JUNGLE_CENTER.x, wz - JUNGLE_CENTER.z);
    if (distFromJungle <= 36) return 0;
    const jMask = Math.min(1, (distFromJungle - 36) / 14);
    const jungleDryMask = jMask * jMask * (3 - 2 * jMask);

    const r1 = Math.abs(fbm(wx * 0.0048 + 14.3, wz * 0.0048 - 19.7, 2) - 0.5);
    const w1 = 0.095;
    const f1 = r1 < w1 ? 1 - r1 / w1 : 0;

    const r2 = Math.abs(fbm(wx * 0.0062 - 44.1, wz * 0.0062 + 33.4, 2) - 0.5);
    const w2 = 0.072;
    const f2 = r2 < w2 ? 1 - r2 / w2 : 0;

    // Scenic wide grand river right beside spawn (x ~ -32) stretching far north/south
    const riverCenterX = -32 + Math.sin(wz * 0.036) * 6 + Math.cos(wz * 0.017) * 3;
    const dxSpawnRiver = Math.abs(wx - riverCenterX);
    const halfWidth = 11.0 + smoothNoise(wx * 0.03, wz * 0.03) * 4.0;
    const spawnValleyMask = Math.max(0, 1 - Math.max(0, Math.abs(wz) - 52) / 50);
    const fSpawn = dxSpawnRiver < halfWidth ? (1 - dxSpawnRiver / halfWidth) * spawnValleyMask : 0;

    // Wide scenic northern river channel past z ~ -30 so you see gleaming blue water straight ahead!
    const riverCenterZ = -30 + Math.sin(wx * 0.038) * 6;
    const dzNorthRiver = Math.abs(wz - riverCenterZ);
    const northHalfW = 10.0 + smoothNoise(wx * 0.025 + 5, wz * 0.025) * 3.5;
    const northMask = Math.max(0, 1 - Math.max(0, Math.abs(wx) - 64) / 48);
    const fNorth = dzNorthRiver < northHalfW ? (1 - dzNorthRiver / northHalfW) * northMask : 0;

    const raw = Math.max(f1, f2, fSpawn, fNorth) * spawnDryMask * jungleDryMask;
    return raw * raw * (3 - 2 * raw);
  }

  public getTerrainHeight(wx: number, wz: number): number {
    const distFromOrigin = Math.hypot(wx, wz - 1.5);
    const jungleFactor = getJungleFactor(wx, wz);

    const continent = fbm(wx * 0.006 + 17.3, wz * 0.006 - 8.1, 3);
    const detail = fbm(wx * 0.032 - 4.7, wz * 0.032 + 11.4, 3);
    const mountainMaskRaw = fbm(wx * 0.008 - 31.2, wz * 0.008 + 23.8, 3);
    const mountainMask = Math.max(0, (mountainMaskRaw - 0.52) / 0.48);
    const mountainHeight = mountainMask * mountainMask * 25.0 * (1 - jungleFactor * 0.78);

    const riverFactor = this.getRiverFactor(wx, wz);

    // Baseline sits well above WATER_LEVEL = 7 -> lush vivid GREEN GRASS everywhere!
    let h = 8.8 + continent * 8.0 + (detail - 0.5) * 4.0 + mountainHeight;

    // Gentle rolling floor inside the giant dark jungle so mega-trees and animal pairs roam smoothly
    if (jungleFactor > 0) {
      const jungleFloor = 10.0 + (detail - 0.5) * 2.4;
      h = h * (1 - jungleFactor) + jungleFloor * jungleFactor;
    }

    // Keep a wide dry, flat meadow clearing for the big 5-house village & plazas above water level
    if (distFromOrigin < 29) {
      const t = Math.max(0, Math.min(1, (distFromOrigin - 22) / 7));
      const smooth = t * t * (3 - 2 * t);
      h = 10 + (h - 10) * smooth;
    }

    if (riverFactor > 0) {
      const riverBedY = 3.0 + detail * 1.4;
      h = h * (1 - riverFactor) + riverBedY * riverFactor;
    }

    return Math.max(2, Math.min(WORLD_HEIGHT - 8, Math.round(h)));
  }

  private generateChunk(cx: number, cz: number): Uint8Array {
    const data = new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE);
    const baseX = cx * CHUNK_SIZE;
    const baseZ = cz * CHUNK_SIZE;
    const heights = new Int16Array(CHUNK_SIZE * CHUNK_SIZE);

    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const wz = baseZ + lz;
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = baseX + lx;
        const h = this.getTerrainHeight(wx, wz);
        heights[lz * CHUNK_SIZE + lx] = h;

        const isRiverBed = h <= WATER_LEVEL;
        const isHighRock = h >= 25;
        const isSnowCap = h >= 31;
        const jFactor = getJungleFactor(wx, wz);
        const floorNoise = hash2(wx * 7 + 3, wz * 11 - 5);

        for (let y = 0; y <= Math.max(h, WATER_LEVEL); y++) {
          let block = BlockId.Air;
          if (y === 0) {
            block = BlockId.Bedrock;
          } else if (y > h) {
            if (y <= WATER_LEVEL) block = BlockId.Water;
          } else if (y === h) {
            if (isSnowCap) block = BlockId.Snow;
            else if (isHighRock) block = BlockId.Stone;
            else if (isRiverBed) block = BlockId.Sand;
            else if (jFactor > 0.35 && floorNoise > 0.52) block = BlockId.MossyStone;
            else if (jFactor > 0.55 && floorNoise < 0.24) block = BlockId.Dirt;
            else block = BlockId.Grass;
          } else if (y >= h - 2 && !isHighRock) {
            block = isRiverBed ? BlockId.Sand : BlockId.Dirt;
          } else {
            block = BlockId.Stone;
          }

          if (block !== BlockId.Air) {
            data[this.localIndex(lx, y, lz)] = block;
          }
        }
      }
    }

    // VERY BIG trees everywhere using deterministic 7x7 cell grid (seamless across chunk boundaries!)
    const CELL = 7;
    const minCellX = Math.floor((baseX - 5) / CELL);
    const maxCellX = Math.floor((baseX + CHUNK_SIZE + 5) / CELL);
    const minCellZ = Math.floor((baseZ - 5) / CELL);
    const maxCellZ = Math.floor((baseZ + CHUNK_SIZE + 5) / CELL);

    const setTreeVoxel = (wx: number, wy: number, wz: number, id: BlockId, overwrite = false) => {
      const lx = wx - baseX;
      const lz = wz - baseZ;
      if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE || wy < 1 || wy >= WORLD_HEIGHT) {
        return;
      }
      const idx = this.localIndex(lx, wy, lz);
      if (overwrite || data[idx] === BlockId.Air) {
        data[idx] = id;
      }
    };

    for (let cellZ = minCellZ; cellZ <= maxCellZ; cellZ++) {
      for (let cellX = minCellX; cellX <= maxCellX; cellX++) {
        const tx = cellX * CELL + 1 + Math.floor(hash2(cellX * 13 + 7, cellZ * 17 - 3) * (CELL - 2));
        const tz = cellZ * CELL + 1 + Math.floor(hash2(cellX * 19 - 11, cellZ * 23 + 5) * (CELL - 2));

        // Keep sunny green clearing around big 5-house village & straight road sightline to the bridge & blue river!
        if (Math.hypot(tx - 0.5, tz - 1.5) < 25.5) continue;
        if (Math.abs(tx - 0.5) < 9.5 && tz <= 20 && tz >= -52) continue;

        const h = this.getTerrainHeight(tx, tz);
        if (h <= WATER_LEVEL + 1 || h >= 25) continue;

        const jFactor = getJungleFactor(tx, tz);
        if (jFactor > 0.2) continue; // handled by dense towering Dark Jungle mega-trees below!

        const forestDensity = smoothNoise(tx * 0.032 + 9.2, tz * 0.032 - 4.4);
        const spawnRoll = hash2(tx * 5 + 13, tz * 7 - 29);
        const chance = forestDensity > 0.45 ? 0.72 : 0.46;
        if (spawnRoll > chance) continue;

        const styleRoll = hash2(tx * 11 + 3, tz * 13 + 17);
        const isGiantPine = h >= 16 || styleRoll > 0.54;

        if (isGiantPine) {
          const trunkH = 10 + Math.floor(hash2(tx, tz) * 5);
          if (h + trunkH + 4 >= WORLD_HEIGHT) continue;

          setTreeVoxel(tx, h, tz, BlockId.Dirt, true);
          for (let ty = 1; ty <= trunkH; ty++) {
            setTreeVoxel(tx, h + ty, tz, BlockId.Wood, true);
          }
          if (trunkH >= 12) {
            setTreeVoxel(tx + 1, h + 1, tz, BlockId.Wood, true);
            setTreeVoxel(tx - 1, h + 1, tz, BlockId.Wood, true);
            setTreeVoxel(tx, h + 1, tz + 1, BlockId.Wood, true);
            setTreeVoxel(tx, h + 1, tz - 1, BlockId.Wood, true);
          }

          const tiers = [
            { dy: 4, r: 4 },
            { dy: 5, r: 3 },
            { dy: 7, r: 3.5 },
            { dy: 8, r: 2.5 },
            { dy: 10, r: 2.5 },
            { dy: 11, r: 1.5 },
            { dy: trunkH, r: 1.5 },
            { dy: trunkH + 1, r: 1 },
            { dy: trunkH + 2, r: 0.4 },
          ];
          for (const tier of tiers) {
            const wy = h + tier.dy;
            if (wy < h + 4 || wy >= WORLD_HEIGHT) continue;
            const ri = Math.ceil(tier.r);
            for (let ox = -ri; ox <= ri; ox++) {
              for (let oz = -ri; oz <= ri; oz++) {
                const d = Math.hypot(ox, oz);
                if (d <= tier.r + 0.15) {
                  setTreeVoxel(tx + ox, wy, tz + oz, wy >= 31 ? BlockId.Snow : BlockId.Leaves);
                }
              }
            }
          }
        } else {
          // Massive Broad Oak Tree (2x2 thick trunk, huge 9x9 canopy!)
          const trunkH = 7 + Math.floor(hash2(tx + 3, tz - 5) * 4);
          if (h + trunkH + 5 >= WORLD_HEIGHT) continue;

          for (let ox = 0; ox <= 1; ox++) {
            for (let oz = 0; oz <= 1; oz++) {
              const bh = this.getTerrainHeight(tx + ox, tz + oz);
              setTreeVoxel(tx + ox, bh, tz + oz, BlockId.Dirt, true);
              for (let wy = bh + 1; wy <= h + trunkH; wy++) {
                setTreeVoxel(tx + ox, wy, tz + oz, BlockId.Wood, true);
              }
            }
          }

          const crownCenterY = h + trunkH;
          for (let dy = -2; dy <= 4; dy++) {
            const r = dy === -2 ? 3.3 : dy <= 1 ? 4.2 : dy === 2 ? 3.4 : dy === 3 ? 2.4 : 1.4;
            for (let ox = -4; ox <= 5; ox++) {
              for (let oz = -4; oz <= 5; oz++) {
                const dist = Math.hypot(ox - 0.5, oz - 0.5);
                if (dist <= r) {
                  const jitter = hash2(tx + ox * 3 + dy, tz + oz * 5 - dy);
                  if (dist > r - 0.55 && jitter > 0.72) continue;
                  setTreeVoxel(tx + ox, crownCenterY + dy, tz + oz, BlockId.Leaves);
                }
              }
            }
          }
        }
      }
    }

    // MASSIVE, DENSE, TOWERING DARK JUNGLE MEGA-TREES far away from the village around (235, -155)
    const jDistCenter = Math.hypot(baseX + 8 - JUNGLE_CENTER.x, baseZ + 8 - JUNGLE_CENTER.z);
    if (jDistCenter < JUNGLE_RADIUS + 18) {
      const JCELL = 5;
      const jMinX = Math.floor((baseX - 7) / JCELL);
      const jMaxX = Math.floor((baseX + CHUNK_SIZE + 7) / JCELL);
      const jMinZ = Math.floor((baseZ - 7) / JCELL);
      const jMaxZ = Math.floor((baseZ + CHUNK_SIZE + 7) / JCELL);

      for (let czCell = jMinZ; czCell <= jMaxZ; czCell++) {
        for (let cxCell = jMinX; cxCell <= jMaxX; cxCell++) {
          const tx = cxCell * JCELL + 1 + Math.floor(hash2(cxCell * 29 + 3, czCell * 31 - 7) * (JCELL - 2));
          const tz = czCell * JCELL + 1 + Math.floor(hash2(cxCell * 37 - 5, czCell * 41 + 11) * (JCELL - 2));
          const jf = getJungleFactor(tx, tz);
          if (jf < 0.2) continue;

          // Keep a shadowy central glade inside the dark jungle so the 5 animal pairs are easy to spot walking together!
          if (Math.hypot(tx - JUNGLE_CENTER.x, tz - JUNGLE_CENTER.z) < 15.5) continue;

          const spawnRoll = hash2(tx * 17 + 5, tz * 19 - 13);
          if (spawnRoll > 0.72 + jf * 0.22) continue;

          const h = this.getTerrainHeight(tx, tz);
          if (h <= WATER_LEVEL + 1 || h >= 22) continue;

          const trunkH = 13 + Math.floor(hash2(tx + 9, tz - 3) * 9); // Towering 13-21 block mega trees!
          if (h + trunkH + 5 >= WORLD_HEIGHT) continue;

          // Thick 2x2 buttressed trunk
          for (let ox = 0; ox <= 1; ox++) {
            for (let oz = 0; oz <= 1; oz++) {
              setTreeVoxel(tx + ox, h, tz + oz, BlockId.Dirt, true);
              for (let wy = h + 1; wy <= h + trunkH; wy++) {
                setTreeVoxel(tx + ox, wy, tz + oz, BlockId.Wood, true);
              }
            }
          }
          // Spreading dark roots at base
          setTreeVoxel(tx - 1, h + 1, tz, BlockId.Wood, true);
          setTreeVoxel(tx + 2, h + 1, tz + 1, BlockId.Wood, true);
          setTreeVoxel(tx, h + 1, tz - 1, BlockId.Wood, true);
          setTreeVoxel(tx + 1, h + 1, tz + 2, BlockId.Wood, true);

          // Huge overlapping dark canopy roof (creates dark shade underneath!)
          const topY = h + trunkH;
          for (let dy = -3; dy <= 3; dy++) {
            const rad = dy <= -2 ? 4.4 : dy <= 0 ? 5.6 : dy === 1 ? 4.6 : dy === 2 ? 3.2 : 1.8;
            const ri = Math.ceil(rad);
            for (let ox = -ri; ox <= ri + 1; ox++) {
              for (let oz = -ri; oz <= ri + 1; oz++) {
                const d = Math.hypot(ox - 0.5, oz - 0.5);
                if (d <= rad) {
                  const j = hash2(tx + ox * 3 + dy, tz + oz * 5 - dy);
                  if (d > rad - 0.7 && j > 0.68) continue;
                  setTreeVoxel(tx + ox, topY + dy, tz + oz, BlockId.Leaves);
                  // Hanging jungle vines dropping down from outer canopy edges!
                  if (dy === -2 && d >= rad - 1.2 && j < 0.22) {
                    const vineLen = 3 + Math.floor(j * 22);
                    for (let v = 1; v <= vineLen; v++) {
                      const vy = topY + dy - v;
                      if (vy > h + 2) setTreeVoxel(tx + ox, vy, tz + oz, BlockId.Leaves);
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    // Wildflowers & berry bushes across lush green meadows
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const wz = baseZ + lz;
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = baseX + lx;
        const h = heights[lz * CHUNK_SIZE + lx];
        if (
          h > WATER_LEVEL &&
          h < 20 &&
          data[this.localIndex(lx, h, lz)] === BlockId.Grass &&
          data[this.localIndex(lx, h + 1, lz)] === BlockId.Air
        ) {
          const flora = hash2(wx * 11 - 7, wz * 13 + 19);
          if (flora > 0.974) {
            data[this.localIndex(lx, h + 1, lz)] = BlockId.FlowerRed;
          } else if (flora > 0.956) {
            data[this.localIndex(lx, h + 1, lz)] = BlockId.FlowerYellow;
          } else if (flora > 0.941) {
            data[this.localIndex(lx, h + 1, lz)] = BlockId.FlowerBlue;
          } else if (flora > 0.931) {
            data[this.localIndex(lx, h + 1, lz)] = BlockId.Bush;
          }
        }
      }
    }

    this.stampStarterGazebo(data, baseX, baseZ);

    // ALWAYS re-apply saved player edits LAST so houses & builds stay permanent forever!
    const localEdits = this.chunkEdits.get(chunkKey(cx, cz));
    if (localEdits) {
      localEdits.forEach(({ wx, wy, wz, id }) => {
        if (wy >= 0 && wy < WORLD_HEIGHT) {
          data[this.localIndex(wx - baseX, wy, wz - baseZ)] = id;
        }
      });
    }

    return data;
  }

  private stampStarterGazebo(data: Uint8Array, baseX: number, baseZ: number) {
    const put = (wx: number, wy: number, wz: number, id: BlockId) => {
      const lx = wx - baseX;
      const lz = wz - baseZ;
      if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE || wy < 0 || wy >= WORLD_HEIGHT) {
        return;
      }
      data[this.localIndex(lx, wy, lz)] = id;
    };

    const y0 = 10;

    // 1. Wooden Gazebo tucked neatly on the East grassy courtyard (keeps straight center road wide open!)
    const x0 = 5;
    const z0 = 0;
    if (
      baseX + CHUNK_SIZE > x0 - 1 &&
      baseX <= x0 + 6 &&
      baseZ + CHUNK_SIZE > z0 - 1 &&
      baseZ <= z0 + 5
    ) {
      for (let x = x0; x <= x0 + 5; x++) {
        for (let z = z0; z <= z0 + 4; z++) {
          put(x, y0, z, BlockId.Stone);
          for (let y = y0 + 1; y <= y0 + 6; y++) put(x, y, z, BlockId.Air);
        }
      }
      const corners: Array<[number, number]> = [
        [x0, z0],
        [x0 + 5, z0],
        [x0, z0 + 4],
        [x0 + 5, z0 + 4],
      ];
      for (const [cx, cz] of corners) {
        for (let y = 1; y <= 3; y++) put(cx, y0 + y, cz, BlockId.Wood);
      }
      for (let x = x0; x <= x0 + 5; x++) {
        for (let z = z0; z <= z0 + 4; z++) put(x, y0 + 4, z, BlockId.Wood);
      }
      for (let x = x0 + 1; x <= x0 + 4; x++) {
        for (let z = z0 + 1; z <= z0 + 3; z++) put(x, y0 + 5, z, BlockId.Wood);
      }
      put(x0 + 2, y0 + 3, z0 + 2, BlockId.Bulb);
    }

    // 2. Straight Front-to-Back Road (black asphalt with white stripe running along Z straight to the bridge!)
    for (let z = -52; z <= 18; z++) {
      const isBridgeDeck = z <= -19 && z >= -41;
      const deckY = y0;
      const isApproach = !isBridgeDeck;

      if (isApproach) {
        const groundY = z < -41 ? Math.max(WATER_LEVEL + 1, Math.min(y0, this.getTerrainHeight(0, z))) : y0;
        for (let x = 0; x <= 1; x++) {
          put(x, groundY, z, BlockId.Road);
          put(x, groundY + 1, z, BlockId.Air);
          put(x, groundY + 2, z, BlockId.Air);
          put(x, groundY + 3, z, BlockId.Air);
          // Fill underneath approach road cleanly if crossing a dip
          for (let fy = groundY - 1; fy >= WATER_LEVEL - 1; fy--) {
            if (fy <= 0) break;
            if (this.getTerrainHeight(x, z) < fy) {
              put(x, fy, z, BlockId.Stone);
            }
          }
        }
        // Crisp light stone curb shoulders inside the village
        if (z >= -18 && z <= 10) {
          put(-1, y0, z, BlockId.Stone);
          put(2, y0, z, BlockId.Stone);
          put(-1, y0 + 1, z, BlockId.Air);
          put(2, y0 + 1, z, BlockId.Air);
        }
      } else {
        // Clear headroom above the bridge
        for (let x = -2; x <= 3; x++) {
          for (let y = deckY + 1; y <= deckY + 5; y++) put(x, y, z, BlockId.Air);
        }
        // Straight black-and-white asphalt road right across the bridge!
        put(0, deckY, z, BlockId.Road);
        put(1, deckY, z, BlockId.Road);
        // Side timber walkways
        put(-1, deckY, z, BlockId.Planks);
        put(2, deckY, z, BlockId.Planks);
        // Solid stone parapet trim & wooden underside girders floating over blue water (WATER_LEVEL = 7)
        put(-2, deckY, z, BlockId.Stone);
        put(3, deckY, z, BlockId.Stone);
        put(-1, deckY - 1, z, BlockId.Stone);
        put(0, deckY - 1, z, BlockId.Wood);
        put(1, deckY - 1, z, BlockId.Wood);
        put(2, deckY - 1, z, BlockId.Stone);

        // Bridge side railings with glowing marble/bulb lantern posts
        const isPost = z === -19 || z === -25 || z === -30 || z === -35 || z === -41;
        put(-2, deckY + 1, z, isPost ? BlockId.Marble : BlockId.Stone);
        put(3, deckY + 1, z, isPost ? BlockId.Marble : BlockId.Stone);
        if (isPost) {
          put(-2, deckY + 2, z, BlockId.Bulb);
          put(3, deckY + 2, z, BlockId.Bulb);
        }

        // Sturdy stone bridge piers reaching straight down into the sandy riverbed!
        if (z === -21 || z === -27 || z === -33 || z === -39) {
          for (let py = 2; py <= deckY - 1; py++) {
            put(-2, py, z, BlockId.Stone);
            put(-1, py, z, BlockId.Stone);
            put(2, py, z, BlockId.Stone);
            put(3, py, z, BlockId.Stone);
          }
        }
      }
    }

    // Glowing Street Lights lining both sides of the straight village road
    for (const lz of [6, -2, -10]) {
      put(-2, y0 + 1, lz, BlockId.StreetLight);
      put(3, y0 + 1, lz, BlockId.StreetLight);
    }

    // 3. Stepped Stone & Marble River Ghats beside the bridge leading gently down into the bright blue river!
    const buildGhat = (gx0: number, gx1: number, outerLampX: number) => {
      for (let x = gx0; x <= gx1; x++) {
        // Upper riverbank landing
        for (let z = -15; z >= -17; z--) {
          put(x, y0, z, BlockId.Marble);
          for (let fy = y0 - 1; fy >= 4; fy--) put(x, fy, z, BlockId.Stone);
          for (let y = y0 + 1; y <= y0 + 4; y++) put(x, y, z, BlockId.Air);
        }
        // Wide descending ghat steps straight down to & slightly into the water (WATER_LEVEL = 7)
        const steps: Array<[number, number]> = [
          [-18, 9],
          [-19, 9],
          [-20, 8],
          [-21, 8],
          [-22, 7],
          [-23, 7],
          [-24, 6],
        ];
        for (const [sz, sy] of steps) {
          put(x, sy, sz, sz === -22 || sz === -23 ? BlockId.Marble : BlockId.Stone);
          for (let fy = sy - 1; fy >= 3; fy--) put(x, fy, sz, BlockId.Stone);
          for (let ay = sy + 1; ay <= y0 + 3; ay++) {
            put(x, ay, sz, ay <= WATER_LEVEL && sz <= -21 ? BlockId.Water : BlockId.Air);
          }
        }
      }
      // Subtle outer corner lantern bollard framing the river ghat
      put(outerLampX, y0 + 1, -17, BlockId.Marble);
      put(outerLampX, y0 + 2, -17, BlockId.Bulb);
    };
    buildGhat(-8, -3, -8);
    buildGhat(4, 9, 9);

    // Cross-village stone walkway linking Arjabul's house (West) and Sabir's house (East) straight to the main road
    for (let x = -18; x <= 17; x++) {
      for (let z = 4; z <= 5; z++) {
        if (x >= 0 && x <= 1) continue; // keep center asphalt stripe crisp
        put(x, y0, z, BlockId.Stone);
        put(x, y0 + 1, z, BlockId.Air);
        put(x, y0 + 2, z, BlockId.Air);
      }
    }
    // Extra streetlights framing the big 5-house village plaza
    for (const [lx, lz] of [[-12, 4], [11, 4], [-11, 14], [3, 14]] as Array<[number, number]>) {
      put(lx, y0 + 1, lz, BlockId.StreetLight);
    }

    // 4. Big Village: 5 Houses for Me, Imran, Arjabul, Sabir, and Soyeb!
    const buildHouse = (
      hx: number,
      hz: number,
      w: number,
      d: number,
      wallId: BlockId,
      doorId: BlockId,
      roofId: BlockId,
      faceNorth = false,
    ) => {
      if (
        baseX + CHUNK_SIZE <= hx - 2 ||
        baseX > hx + w + 2 ||
        baseZ + CHUNK_SIZE <= hz - 2 ||
        baseZ > hz + d + 2
      ) {
        return;
      }
      for (let x = hx; x < hx + w; x++) {
        for (let z = hz; z < hz + d; z++) {
          put(x, y0, z, BlockId.Planks);
          for (let y = 1; y <= 7; y++) put(x, y0 + y, z, BlockId.Air);
        }
      }
      // Walls (4 blocks tall)
      for (let y = 1; y <= 4; y++) {
        for (let x = hx; x < hx + w; x++) {
          put(x, y0 + y, hz, wallId);
          put(x, y0 + y, hz + d - 1, wallId);
        }
        for (let z = hz; z < hz + d; z++) {
          put(hx, y0 + y, z, wallId);
          put(hx + w - 1, y0 + y, z, wallId);
        }
      }
      const frontZ = faceNorth ? hz : hz + d - 1;
      const backZ = faceNorth ? hz + d - 1 : hz;
      const stoopZ = faceNorth ? hz - 1 : hz + d;

      // Windows (openable shiny transparent Window Glass!)
      put(hx + 1, y0 + 2, frontZ, BlockId.WindowGlass);
      put(hx + w - 2, y0 + 2, frontZ, BlockId.WindowGlass);
      put(hx, y0 + 2, hz + Math.floor(d / 2), BlockId.WindowGlass);
      put(hx + w - 1, y0 + 2, hz + Math.floor(d / 2), BlockId.WindowGlass);
      put(hx + Math.floor(w / 2), y0 + 2, backZ, BlockId.WindowGlass);

      // Grand 2-wide × 2-tall double doorway
      const dx = hx + Math.floor(w / 2) - 1;
      put(dx, y0 + 1, frontZ, doorId);
      put(dx + 1, y0 + 1, frontZ, doorId);
      put(dx, y0 + 2, frontZ, BlockId.Air);
      put(dx + 1, y0 + 2, frontZ, BlockId.Air);

      // Short marble entry stoop
      put(dx, y0, stoopZ, BlockId.Marble);
      put(dx + 1, y0, stoopZ, BlockId.Marble);

      // Cozy interior touches (ceiling bulb + bed)
      put(hx + Math.floor(w / 2), y0 + 4, hz + Math.floor(d / 2), BlockId.Bulb);
      put(hx + 1, y0 + 1, backZ + (faceNorth ? -1 : 1), BlockId.Bed);

      // Stepped Vivid Red Roof with slight overhang
      for (let x = hx - 1; x <= hx + w; x++) {
        for (let z = hz - 1; z <= hz + d; z++) {
          put(x, y0 + 5, z, roofId);
        }
      }
      for (let x = hx; x < hx + w; x++) {
        for (let z = hz; z < hz + d; z++) {
          put(x, y0 + 6, z, roofId);
        }
      }
      for (let x = hx + 1; x < hx + w - 1; x++) {
        for (let z = hz + 1; z < hz + d - 1; z++) {
          put(x, y0 + 7, z, roofId);
        }
      }
    };

    for (const h of VILLAGE_HOUSES) {
      buildHouse(h.hx, h.hz, h.w, h.d, h.wallId, h.doorId, h.roofId, h.id === 'soyeb');
    }
  }

  public ensureChunk(cx: number, cz: number): Uint8Array {
    const key = chunkKey(cx, cz);
    let data = this.chunks.get(key);
    if (!data) {
      data = this.generateChunk(cx, cz);
      this.chunks.set(key, data);
    }
    return data;
  }

  public unloadFarChunks(centerCx: number, centerCz: number, maxRadius: number): string[] {
    const removed: string[] = [];
    this.chunks.forEach((_, key) => {
      const [cx, cz] = key.split(',').map(Number);
      if (Math.abs(cx - centerCx) > maxRadius || Math.abs(cz - centerCz) > maxRadius) {
        this.chunks.delete(key);
        this.dirtyChunks.delete(key);
        removed.push(key);
      }
    });
    return removed;
  }

  public getBlock(wx: number, wy: number, wz: number): BlockId {
    const iy = Math.floor(wy);
    if (iy < 0 || iy >= WORLD_HEIGHT) return BlockId.Air;
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    const cx = worldToChunk(ix);
    const cz = worldToChunk(iz);
    const data = this.chunks.get(chunkKey(cx, cz));
    if (!data) return BlockId.Air;
    return data[this.localIndex(ix - cx * CHUNK_SIZE, iy, iz - cz * CHUNK_SIZE)] as BlockId;
  }

  public isDoorOpen(wx: number, wy: number, wz: number): boolean {
    return this.openDoors.has(`${Math.floor(wx)},${Math.floor(wy)},${Math.floor(wz)}`);
  }

  public toggleDoor(wx: number, wy: number, wz: number): { toggled: boolean; open: boolean } {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    if (!isOpenableBlock(this.getBlock(ix, iy, iz))) {
      return { toggled: false, open: false };
    }
    const key = `${ix},${iy},${iz}`;
    const nextOpen = !this.openDoors.has(key);
    this.applyRemoteDoor(ix, iy, iz, nextOpen, true);
    return { toggled: true, open: nextOpen };
  }

  public applyRemoteDoor(wx: number, wy: number, wz: number, open: boolean, persist = true) {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    const centerId = this.getBlock(ix, iy, iz);
    const setDoorKey = (x: number, y: number, z: number) => {
      const k = `${x},${y},${z}`;
      if (open) this.openDoors.add(k);
      else this.openDoors.delete(k);
      this.markDirtyAround(x, z);
    };
    setDoorKey(ix, iy, iz);
    // Only pair-toggle adjacent leaves for double doors, never neighboring independent windows.
    if (isDoorBlock(centerId)) {
      if (isDoorBlock(this.getBlock(ix + 1, iy, iz))) setDoorKey(ix + 1, iy, iz);
      if (isDoorBlock(this.getBlock(ix - 1, iy, iz))) setDoorKey(ix - 1, iy, iz);
    }
    if (persist) this.saveDoors();
  }

  public isSolid(wx: number, wy: number, wz: number): boolean {
    const iy = Math.floor(wy);
    if (iy < 0) return true;
    if (iy >= WORLD_HEIGHT) return false;
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    const id = this.getBlock(ix, iy, iz);
    if (isOpenableBlock(id)) return !this.isDoorOpen(ix, iy, iz);
    if (iy > 0 && id === BlockId.Air) {
      const below = this.getBlock(ix, iy - 1, iz);
      if (isDoorBlock(below)) return !this.isDoorOpen(ix, iy - 1, iz);
    }
    return isSolidBlock(id);
  }

  public isWater(wx: number, wy: number, wz: number): boolean {
    return this.getBlock(wx, wy, wz) === BlockId.Water;
  }

  private recordEdit(wx: number, wy: number, wz: number, id: BlockId) {
    const eKey = `${wx},${wy},${wz}`;
    this.edits.set(eKey, id);
    const cKey = chunkKey(worldToChunk(wx), worldToChunk(wz));
    let bucket = this.chunkEdits.get(cKey);
    if (!bucket) {
      bucket = new Map();
      this.chunkEdits.set(cKey, bucket);
    }
    bucket.set(eKey, { wx, wy, wz, id });
  }

  public setBlock(wx: number, wy: number, wz: number, id: BlockId): boolean {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    if (iy < 1 || iy >= WORLD_HEIGHT) return false;

    const cx = worldToChunk(ix);
    const cz = worldToChunk(iz);
    const data = this.ensureChunk(cx, cz);
    const idx = this.localIndex(ix - cx * CHUNK_SIZE, iy, iz - cz * CHUNK_SIZE);
    const prevId = data[idx] as BlockId;
    if (prevId === id) return false;

    data[idx] = id;
    this.recordEdit(ix, iy, iz, id);
    this.saveEdits();

    if (isOpenableBlock(prevId) && !isOpenableBlock(id)) {
      this.openDoors.delete(`${ix},${iy},${iz}`);
      this.saveDoors();
    }

    this.markDirtyAround(ix, iz);
    return true;
  }

  public applyRemoteEdit(wx: number, wy: number, wz: number, id: BlockId): boolean {
    const ix = Math.floor(wx);
    const iy = Math.floor(wy);
    const iz = Math.floor(wz);
    if (iy < 1 || iy >= WORLD_HEIGHT) return false;
    this.recordEdit(ix, iy, iz, id);
    this.saveEdits();
    const cx = worldToChunk(ix);
    const cz = worldToChunk(iz);
    const data = this.chunks.get(chunkKey(cx, cz));
    if (data) {
      const idx = this.localIndex(ix - cx * CHUNK_SIZE, iy, iz - cz * CHUNK_SIZE);
      const prevId = data[idx] as BlockId;
      if (prevId === id) return false;
      data[idx] = id;
      if (isOpenableBlock(prevId) && !isOpenableBlock(id)) {
        this.openDoors.delete(`${ix},${iy},${iz}`);
        this.saveDoors();
      }
      this.markDirtyAround(ix, iz);
    }
    return true;
  }

  public importWorldSnapshot(edits: Array<[string, number]>, openDoors: string[]): boolean {
    let changed = false;
    if (Array.isArray(edits)) {
      for (const [key, id] of edits) {
        if (typeof key !== 'string' || id < 0 || id > 250) continue;
        const parts = key.split(',').map(Number);
        if (parts.length !== 3 || !parts.every(Number.isFinite)) continue;
        const [wx, wy, wz] = parts;
        if (this.edits.get(key) === id) continue;
        this.recordEdit(wx, wy, wz, id as BlockId);
        const cx = worldToChunk(wx);
        const cz = worldToChunk(wz);
        const data = this.chunks.get(chunkKey(cx, cz));
        if (data && wy >= 0 && wy < WORLD_HEIGHT) {
          data[this.localIndex(wx - cx * CHUNK_SIZE, wy, wz - cz * CHUNK_SIZE)] = id;
          this.markDirtyAround(wx, wz);
        }
        changed = true;
      }
    }
    if (Array.isArray(openDoors)) {
      for (const key of openDoors) {
        if (typeof key !== 'string' || this.openDoors.has(key)) continue;
        this.openDoors.add(key);
        const parts = key.split(',').map(Number);
        if (parts.length === 3 && parts.every(Number.isFinite)) {
          this.markDirtyAround(parts[0], parts[2]);
          changed = true;
        }
      }
    }
    if (changed) {
      this.saveEdits();
      this.saveDoors();
    }
    return changed;
  }

  public getSerializedEdits(): Array<[string, number]> {
    const entries: Array<[string, number]> = [];
    this.edits.forEach((id, key) => entries.push([key, id]));
    return entries;
  }

  public getOpenDoorsList(): string[] {
    return Array.from(this.openDoors);
  }

  private markDirtyAround(wx: number, wz: number) {
    const cx = worldToChunk(wx);
    const cz = worldToChunk(wz);
    this.dirtyChunks.add(chunkKey(cx, cz));
    const lx = wx - cx * CHUNK_SIZE;
    const lz = wz - cz * CHUNK_SIZE;
    if (lx === 0 && this.hasChunk(cx - 1, cz)) this.dirtyChunks.add(chunkKey(cx - 1, cz));
    if (lx === CHUNK_SIZE - 1 && this.hasChunk(cx + 1, cz)) this.dirtyChunks.add(chunkKey(cx + 1, cz));
    if (lz === 0 && this.hasChunk(cx, cz - 1)) this.dirtyChunks.add(chunkKey(cx, cz - 1));
    if (lz === CHUNK_SIZE - 1 && this.hasChunk(cx, cz + 1)) this.dirtyChunks.add(chunkKey(cx, cz + 1));
  }

  public consumeDirtyChunks(): Array<[number, number]> {
    const list: Array<[number, number]> = [];
    for (const key of this.dirtyChunks) {
      if (!this.chunks.has(key)) continue;
      const [cx, cz] = key.split(',').map(Number);
      list.push([cx, cz]);
    }
    this.dirtyChunks.clear();
    return list;
  }

  public getSurfaceY(wx: number, wz: number): number {
    const ix = Math.floor(wx);
    const iz = Math.floor(wz);
    if (!this.chunks.has(chunkKey(worldToChunk(ix), worldToChunk(iz)))) {
      return this.getTerrainHeight(ix, iz) + 1;
    }
    for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
      if (isSolidBlock(this.getBlock(ix, y, iz))) return y + 1;
    }
    return 1;
  }

  public getSpawnPoint(): { x: number; y: number; z: number; yaw: number } {
    this.ensureChunk(0, 0);
    this.ensureChunk(-1, -1);
    this.ensureChunk(0, -1);
    this.ensureChunk(-1, 0);
    const x = 0.5;
    const z = 3.5;
    const y = this.getSurfaceY(x, z);
    return { x, y, z, yaw: 0.05 };
  }

  public getJungleSpawnPoint(): { x: number; y: number; z: number; yaw: number } {
    const x = JUNGLE_CENTER.x;
    const z = JUNGLE_CENTER.z + 11.5;
    this.ensureChunk(worldToChunk(x), worldToChunk(z));
    const y = this.getSurfaceY(x, z);
    return { x, y: Math.max(WATER_LEVEL + 2, y), z, yaw: 0 };
  }

  public getBuildPins(): Array<{ x: number; z: number }> {
    const pins: Array<{ x: number; z: number }> = [];
    this.chunkEdits.forEach((bucket) => {
      let sumX = 0;
      let sumZ = 0;
      let count = 0;
      bucket.forEach((e) => {
        if (e.id !== BlockId.Air) {
          sumX += e.wx;
          sumZ += e.wz;
          count++;
        }
      });
      if (count >= 2) {
        pins.push({ x: sumX / count + 0.5, z: sumZ / count + 0.5 });
      }
    });
    return pins;
  }

  public flushSave() {
    this.saveEdits();
    this.saveDoors();
  }

  private saveEdits() {
    const entries = this.getSerializedEdits();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Fall through to IndexedDB backup
    }
    void this.saveKeyToIdb(STORAGE_KEY, entries);
  }

  private loadEditsSync() {
    for (const keyName of [STORAGE_KEY, LEGACY_STORAGE_KEY]) {
      try {
        const raw = localStorage.getItem(keyName);
        if (!raw) continue;
        const entries = JSON.parse(raw) as Array<[string, number]>;
        if (!Array.isArray(entries)) continue;
        for (const [key, id] of entries) {
          if (typeof key === 'string' && id >= 0 && id <= 250) {
            const parts = key.split(',').map(Number);
            if (parts.length === 3 && parts.every(Number.isFinite)) {
              this.recordEdit(parts[0], parts[1], parts[2], id as BlockId);
            }
          }
        }
      } catch {
        // Ignore malformed entries
      }
    }
  }

  private saveDoors() {
    const list = Array.from(this.openDoors);
    try {
      localStorage.setItem(DOORS_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore quota
    }
    void this.saveKeyToIdb(DOORS_STORAGE_KEY, list);
  }

  private loadDoorsSync() {
    try {
      const raw = localStorage.getItem(DOORS_STORAGE_KEY);
      if (!raw) return;
      const list = JSON.parse(raw) as string[];
      if (!Array.isArray(list)) return;
      for (const key of list) {
        if (typeof key === 'string') this.openDoors.add(key);
      }
    } catch {
      // Ignore malformed
    }
  }

  private async saveKeyToIdb(key: string, value: unknown): Promise<void> {
    const db = await openWorldDb();
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
    } catch {
      // Ignore IDB errors
    }
  }

  private async readKeyFromIdb<T>(key: string): Promise<T | null> {
    const db = await openWorldDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve((req.result as T) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  private async hydrateFromIndexedDb() {
    const idbEdits = await this.readKeyFromIdb<Array<[string, number]>>(STORAGE_KEY);
    let addedAny = false;
    if (Array.isArray(idbEdits)) {
      for (const [key, id] of idbEdits) {
        if (typeof key === 'string' && id >= 0 && id <= 250 && !this.edits.has(key)) {
          const parts = key.split(',').map(Number);
          if (parts.length === 3 && parts.every(Number.isFinite)) {
            const [wx, wy, wz] = parts;
            this.recordEdit(wx, wy, wz, id as BlockId);
            const cx = worldToChunk(wx);
            const cz = worldToChunk(wz);
            const data = this.chunks.get(chunkKey(cx, cz));
            if (data && wy >= 0 && wy < WORLD_HEIGHT) {
              data[this.localIndex(wx - cx * CHUNK_SIZE, wy, wz - cz * CHUNK_SIZE)] = id;
              this.markDirtyAround(wx, wz);
            }
            addedAny = true;
          }
        }
      }
    }
    const idbDoors = await this.readKeyFromIdb<string[]>(DOORS_STORAGE_KEY);
    if (Array.isArray(idbDoors)) {
      for (const key of idbDoors) {
        if (typeof key === 'string' && !this.openDoors.has(key)) {
          this.openDoors.add(key);
          const parts = key.split(',').map(Number);
          if (parts.length === 3 && parts.every(Number.isFinite)) {
            this.markDirtyAround(parts[0], parts[2]);
            addedAny = true;
          }
        }
      }
    }
    if (addedAny && this.onAsyncHydrate) this.onAsyncHydrate();
  }

  public reset() {
    this.edits.clear();
    this.chunkEdits.clear();
    this.openDoors.clear();
    this.chunks.clear();
    this.dirtyChunks.clear();
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      localStorage.removeItem(DOORS_STORAGE_KEY);
    } catch {
      // Ignore
    }
    void (async () => {
      const db = await openWorldDb();
      if (!db) return;
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).clear();
      } catch {
        // Ignore
      }
    })();
  }
}
