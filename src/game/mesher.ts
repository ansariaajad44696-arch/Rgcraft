import * as THREE from 'three';
import { BLOCK_DEFS, BlockId, isDoorBlock, PropKind, TILE, TileCoords } from './blocks';
import { getTileUV } from './textures';
import { CHUNK_SIZE, VoxelWorld, WORLD_HEIGHT } from './world';

interface FaceDef {
  dir: [number, number, number];
  corners: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ];
  faceShade: number;
  kind: 'top' | 'bottom' | 'side';
}

const FACES: FaceDef[] = [
  {
    dir: [0, 1, 0],
    corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
    faceShade: 1.0,
    kind: 'top',
  },
  {
    dir: [0, -1, 0],
    corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]],
    faceShade: 0.56,
    kind: 'bottom',
  },
  {
    dir: [0, 0, 1],
    corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    faceShade: 0.87,
    kind: 'side',
  },
  {
    dir: [0, 0, -1],
    corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
    faceShade: 0.77,
    kind: 'side',
  },
  {
    dir: [1, 0, 0],
    corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]],
    faceShade: 0.93,
    kind: 'side',
  },
  {
    dir: [-1, 0, 0],
    corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]],
    faceShade: 0.71,
    kind: 'side',
  },
];

const AO_CURVE = [0.46, 0.67, 0.84, 1.0];

function vertexAO(side1: number, side2: number, corner: number): number {
  if (side1 && side2) return AO_CURVE[0];
  return AO_CURVE[3 - (side1 + side2 + corner)];
}

function tileForFace(id: BlockId, kind: FaceDef['kind']): TileCoords {
  const def = BLOCK_DEFS[id];
  if (kind === 'top') return def.tiles.top;
  if (kind === 'bottom') return def.tiles.bottom;
  return def.tiles.side;
}

interface MeshBuffers {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
  vCount: number;
}

// Emit an arbitrary axis-aligned mini-box (for doors, tables, chairs, beds, lamps, flowers, Xmas trees!)
function emitBox(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  tile: TileCoords,
  tint = 1.0,
) {
  const { u0, v0, u1, v1 } = getTileUV(tile);
  const faceUVs: [number, number][] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];

  for (let f = 0; f < FACES.length; f++) {
    const face = FACES[f];
    const [nx, ny, nz] = face.dir;
    const shade = face.faceShade * tint;
    for (let c = 0; c < 4; c++) {
      const [cx, cy, cz] = face.corners[c];
      buf.positions.push(
        wx + (cx === 0 ? x0 : x1),
        wy + (cy === 0 ? y0 : y1),
        wz + (cz === 0 ? z0 : z1),
      );
      buf.normals.push(nx, ny, nz);
      buf.uvs.push(faceUVs[c][0], faceUVs[c][1]);
      buf.colors.push(shade, shade, shade);
    }
    const v = buf.vCount;
    buf.indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
    buf.vCount += 4;
  }
}

type DoorSideMode = 'single' | 'left' | 'right';

function emitGrandDoor(
  buf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  prop: 'door' | 'door_cherry' | 'door_white',
  doorOpen: boolean,
  sideMode: DoorSideMode,
) {
  const panelTile =
    prop === 'door_cherry'
      ? TILE.WOOD_CHERRY
      : prop === 'door_white'
        ? TILE.WOOD_WHITEWASH
        : TILE.PLANKS;
  const frameTile =
    prop === 'door_cherry'
      ? TILE.WOOD_MAHOGANY
      : prop === 'door_white'
        ? TILE.MARBLE
        : TILE.WOOD_WALNUT;
  const trimTile =
    prop === 'door_cherry'
      ? TILE.WOOD_BIRCH
      : prop === 'door_white'
        ? TILE.WOOD_BIRCH
        : TILE.WOOD_TEAK;
  const kickTile =
    prop === 'door_cherry'
      ? TILE.WOOD_MAHOGANY
      : prop === 'door_white'
        ? TILE.DARK_SLATE
        : TILE.DARK_WOOD;

  // Full 2.0-block-tall outer jamb frame (paired left/right doors share a wide open center!)
  if (sideMode === 'single' || sideMode === 'left') {
    emitBox(buf, wx, wy, wz, 0.0, 0.0, 0.36, 0.08, 2.0, 0.64, frameTile);
  }
  if (sideMode === 'single' || sideMode === 'right') {
    emitBox(buf, wx, wy, wz, 0.92, 0.0, 0.36, 1.0, 2.0, 0.64, frameTile);
  }
  // Ornate header lintel across top at y = 1.91..2.0
  emitBox(buf, wx, wy, wz, 0.0, 1.91, 0.34, 1.0, 2.0, 0.66, frameTile);

  const isRightHinged = sideMode === 'right';
  const z0 = 0.43;
  const z1 = 0.57;

  if (doorOpen) {
    // Swung cleanly 90° open flat against the outer jamb so player walks right through!
    const x0 = isRightHinged ? 0.80 : 0.08;
    const x1 = isRightHinged ? 0.92 : 0.20;
    const hz0 = 0.08;
    const hz1 = 0.94;
    // Main tall wooden slab
    emitBox(buf, wx, wy, wz, x0, 0.0, hz0, x1, 1.91, hz1, panelTile);
    // Top & bottom frame rails
    emitBox(buf, wx, wy, wz, x0 - 0.01, 0.0, hz0, x1 + 0.01, 0.16, hz1, kickTile);
    emitBox(buf, wx, wy, wz, x0 - 0.01, 0.92, hz0, x1 + 0.01, 1.04, hz1, frameTile);
    emitBox(buf, wx, wy, wz, x0 - 0.01, 1.78, hz0, x1 + 0.01, 1.91, hz1, frameTile);
    // Upper glass window band (4-pane feel)
    emitBox(buf, wx, wy, wz, x0 - 0.005, 1.18, 0.24, x1 + 0.005, 1.66, 0.78, TILE.GLASS, 1.08);
    // Cross wood mullions
    emitBox(buf, wx, wy, wz, x0 - 0.012, 1.40, 0.24, x1 + 0.012, 1.45, 0.78, frameTile);
    emitBox(buf, wx, wy, wz, x0 - 0.012, 1.18, 0.49, x1 + 0.012, 1.66, 0.53, frameTile);
    // Gold lever handle on both sides of open leaf
    const hx0 = isRightHinged ? 0.74 : 0.04;
    const hx1 = isRightHinged ? 0.96 : 0.26;
    emitBox(buf, wx, wy, wz, hx0, 0.88, 0.76, hx1, 0.98, 0.88, TILE.GOLD, 1.15);
    return;
  }

  // CLOSED: Grand sculpted 2-block-tall wooden door leaf!
  const lx0 = sideMode === 'right' ? 0.0 : 0.08;
  const lx1 = sideMode === 'left' ? 1.0 : 0.92;

  // Main wooden core body
  emitBox(buf, wx, wy, wz, lx0, 0.0, z0, lx1, 1.91, z1, panelTile);

  // Outer stiles (left & right vertical framing rails)
  emitBox(buf, wx, wy, wz, lx0, 0.0, z0 - 0.02, lx0 + 0.11, 1.91, z1 + 0.02, frameTile);
  emitBox(buf, wx, wy, wz, lx1 - 0.11, 0.0, z0 - 0.02, lx1, 1.91, z1 + 0.02, frameTile);

  // Horizontal rails: heavy bottom kickplate, waist rail, top cornice rail
  emitBox(buf, wx, wy, wz, lx0, 0.0, z0 - 0.025, lx1, 0.18, z1 + 0.025, kickTile);
  emitBox(buf, wx, wy, wz, lx0, 0.86, z0 - 0.025, lx1, 1.02, z1 + 0.025, frameTile);
  emitBox(buf, wx, wy, wz, lx0, 1.76, z0 - 0.025, lx1, 1.91, z1 + 0.025, frameTile);

  // Raised decorative wood inset panel on lower half (both front & back!)
  const px0 = lx0 + 0.18;
  const px1 = lx1 - 0.18;
  emitBox(buf, wx, wy, wz, px0, 0.28, z0 - 0.032, px1, 0.78, z1 + 0.032, trimTile);
  emitBox(buf, wx, wy, wz, px0 + 0.05, 0.34, z0 - 0.038, px1 - 0.05, 0.72, z1 + 0.038, panelTile);

  // Upper Minecraft-style 4-pane glass peek window with crossed wooden mullions
  emitBox(buf, wx, wy, wz, px0 - 0.02, 1.12, z0 - 0.015, px1 + 0.02, 1.66, z1 + 0.015, TILE.GLASS, 1.1);
  // Window frame trim
  emitBox(buf, wx, wy, wz, px0 - 0.04, 1.10, z0 - 0.025, px1 + 0.04, 1.14, z1 + 0.025, trimTile);
  emitBox(buf, wx, wy, wz, px0 - 0.04, 1.64, z0 - 0.025, px1 + 0.04, 1.68, z1 + 0.025, trimTile);
  // Cross mullions inside the window
  const midX = (px0 + px1) * 0.5;
  emitBox(buf, wx, wy, wz, midX - 0.025, 1.12, z0 - 0.022, midX + 0.025, 1.66, z1 + 0.022, frameTile);
  emitBox(buf, wx, wy, wz, px0 - 0.02, 1.37, z0 - 0.022, px1 + 0.02, 1.41, z1 + 0.022, frameTile);

  // Sturdy strap hinges on the outer hinge side
  if (isRightHinged) {
    emitBox(buf, wx, wy, wz, lx1 - 0.14, 0.34, z0 - 0.035, lx1 - 0.01, 0.42, z1 + 0.035, TILE.DARK_SLATE);
    emitBox(buf, wx, wy, wz, lx1 - 0.14, 1.46, z0 - 0.035, lx1 - 0.01, 1.54, z1 + 0.035, TILE.DARK_SLATE);
  } else {
    emitBox(buf, wx, wy, wz, lx0 + 0.01, 0.34, z0 - 0.035, lx0 + 0.14, 0.42, z1 + 0.035, TILE.DARK_SLATE);
    emitBox(buf, wx, wy, wz, lx0 + 0.01, 1.46, z0 - 0.035, lx0 + 0.14, 1.54, z1 + 0.035, TILE.DARK_SLATE);
  }

  // Sculpted bright brass/gold handle, backplate, and keyhole on BOTH sides of the door
  const plateX0 = isRightHinged ? lx0 + 0.07 : lx1 - 0.19;
  const plateX1 = isRightHinged ? lx0 + 0.19 : lx1 - 0.07;
  // Backplate
  emitBox(buf, wx, wy, wz, plateX0, 0.84, z0 - 0.04, plateX1, 1.07, z1 + 0.04, TILE.DARK_SLATE);
  // Protruding gold lever handle grip
  const gripX0 = isRightHinged ? plateX0 + 0.02 : plateX0 - 0.06;
  const gripX1 = isRightHinged ? plateX1 + 0.06 : plateX1 - 0.02;
  emitBox(buf, wx, wy, wz, gripX0, 0.94, z0 - 0.09, gripX1, 1.01, z1 + 0.09, TILE.GOLD, 1.18);
  // Brass keyhole knob below handle
  emitBox(buf, wx, wy, wz, plateX0 + 0.03, 0.87, z0 - 0.055, plateX1 - 0.03, 0.91, z1 + 0.055, TILE.GOLD, 1.05);
}

/**
 * Door Type 2: Sleek Modern Architectural 2×2 double door
 * Dark slate-espresso panel, tall vertical glowing frosted glass strip,
 * horizontal brushed-steel accent slats, and long vertical gold bar pull handles.
 */
function emitModernDoor(
  buf: MeshBuffers,
  glassBuf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  doorOpen: boolean,
  sideMode: DoorSideMode,
) {
  if (sideMode === 'single' || sideMode === 'left') {
    emitBox(buf, wx, wy, wz, 0.0, 0.0, 0.36, 0.08, 2.0, 0.64, TILE.DARK_SLATE);
  }
  if (sideMode === 'single' || sideMode === 'right') {
    emitBox(buf, wx, wy, wz, 0.92, 0.0, 0.36, 1.0, 2.0, 0.64, TILE.DARK_SLATE);
  }
  emitBox(buf, wx, wy, wz, 0.0, 1.91, 0.34, 1.0, 2.0, 0.66, TILE.DARK_SLATE);

  const isRightHinged = sideMode === 'right';
  const z0 = 0.44;
  const z1 = 0.56;

  if (doorOpen) {
    const x0 = isRightHinged ? 0.80 : 0.08;
    const x1 = isRightHinged ? 0.92 : 0.20;
    emitBox(buf, wx, wy, wz, x0, 0.0, 0.08, x1, 1.91, 0.94, TILE.DOOR_MODERN);
    emitBox(glassBuf, wx, wy, wz, x0 + 0.01, 0.16, 0.32, x1 - 0.01, 1.78, 0.54, TILE.WINDOW_GLASS, 1.1);
    const hx0 = isRightHinged ? 0.75 : 0.05;
    const hx1 = isRightHinged ? 0.95 : 0.25;
    emitBox(buf, wx, wy, wz, hx0, 0.65, 0.78, hx1, 1.25, 0.85, TILE.GOLD, 1.15);
    return;
  }

  const lx0 = sideMode === 'right' ? 0.0 : 0.08;
  const lx1 = sideMode === 'left' ? 1.0 : 0.92;
  // Sleek dark panel core
  emitBox(buf, wx, wy, wz, lx0, 0.0, z0, lx1, 1.91, z1, TILE.DOOR_MODERN);
  // Crisp outer steel trim rails
  emitBox(buf, wx, wy, wz, lx0, 0.0, z0 - 0.02, lx1, 0.10, z1 + 0.02, TILE.STEEL);
  emitBox(buf, wx, wy, wz, lx0, 1.82, z0 - 0.02, lx1, 1.91, z1 + 0.02, TILE.STEEL);
  // Horizontal contemporary chrome slats
  emitBox(buf, wx, wy, wz, lx0 + 0.04, 0.52, z0 - 0.025, lx1 - 0.04, 0.58, z1 + 0.025, TILE.STEEL);
  emitBox(buf, wx, wy, wz, lx0 + 0.04, 1.28, z0 - 0.025, lx1 - 0.04, 1.34, z1 + 0.025, TILE.STEEL);
  // Tall vertical frosted aqua glass vision panel
  const gx0 = isRightHinged ? lx1 - 0.34 : lx0 + 0.14;
  const gx1 = gx0 + 0.20;
  emitBox(glassBuf, wx, wy, wz, gx0, 0.18, z0 - 0.012, gx1, 1.74, z1 + 0.012, TILE.WINDOW_GLASS, 1.15);
  // Vertical long brushed-gold architectural bar pull handles on BOTH sides
  const bx0 = isRightHinged ? lx0 + 0.12 : lx1 - 0.19;
  const bx1 = bx0 + 0.07;
  emitBox(buf, wx, wy, wz, bx0, 0.56, z0 - 0.075, bx1, 1.32, z1 + 0.075, TILE.GOLD, 1.2);
}

function emitCasementWindow(
  buf: MeshBuffers,
  glassBuf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  windowOpen: boolean,
  alongZ = false,
  swingDir: 1 | -1 = 1,
) {
  const put = (
    target: MeshBuffers,
    u0: number,
    y0: number,
    v0: number,
    u1: number,
    y1: number,
    v1: number,
    tile: TileCoords,
    shade = 1.0,
  ) => {
    const a = swingDir > 0 ? v0 : 1 - v1;
    const b = swingDir > 0 ? v1 : 1 - v0;
    if (alongZ) {
      emitBox(target, wx, wy, wz, a, y0, u0, b, y1, u1, tile, shade);
    } else {
      emitBox(target, wx, wy, wz, u0, y0, a, u1, y1, b, tile, shade);
    }
  };

  // Outer frame: protruding window sill ledge + header + left/right jambs
  put(buf, -0.02, 0.0, 0.34, 1.02, 0.09, 0.69, TILE.DARK_SLATE);
  put(buf, 0.0, 0.085, 0.35, 1.0, 0.105, 0.68, TILE.STEEL, 1.05);
  put(buf, 0.0, 0.91, 0.38, 1.0, 1.0, 0.62, TILE.DARK_SLATE);
  put(buf, 0.0, 0.09, 0.38, 0.09, 0.91, 0.62, TILE.DARK_SLATE);
  put(buf, 0.91, 0.09, 0.38, 1.0, 0.91, 0.62, TILE.DARK_SLATE);

  // Outer corner hinge knuckles (top & bottom on both sides)
  put(buf, 0.072, 0.17, 0.54, 0.112, 0.25, 0.63, TILE.DARK_SLATE);
  put(buf, 0.072, 0.75, 0.54, 0.112, 0.83, 0.63, TILE.DARK_SLATE);
  put(buf, 0.888, 0.17, 0.54, 0.928, 0.25, 0.63, TILE.DARK_SLATE);
  put(buf, 0.888, 0.75, 0.54, 0.928, 0.83, 0.63, TILE.DARK_SLATE);

  if (windowOpen) {
    // OPEN: Both hinged glass casement sashes swung ~90° wide outward into fresh air!
    const emitOpenWing = (u0: number, u1: number, handleU0: number, handleU1: number) => {
      const midU0 = u0 + 0.015;
      const midU1 = u1 - 0.015;
      // Sash perimeter frame sticking outward (v: 0.55 .. 0.96)
      put(buf, u0, 0.10, 0.55, u1, 0.14, 0.96, TILE.STEEL, 1.06);
      put(buf, u0, 0.86, 0.55, u1, 0.90, 0.96, TILE.STEEL, 1.06);
      put(buf, u0, 0.14, 0.55, u1, 0.86, 0.59, TILE.STEEL, 1.04);
      put(buf, u0, 0.14, 0.92, u1, 0.86, 0.96, TILE.STEEL, 1.08);
      // Horizontal glazing divider bar
      put(buf, u0, 0.48, 0.59, u1, 0.52, 0.92, TILE.STEEL, 1.06);
      // Gleaming transparent glass panes inside open wing
      put(glassBuf, midU0, 0.14, 0.59, midU1, 0.48, 0.92, TILE.WINDOW_GLASS, 1.2);
      put(glassBuf, midU0, 0.52, 0.59, midU1, 0.86, 0.92, TILE.WINDOW_GLASS, 1.2);
      // Brass latch handle on free outer swinging edge
      put(buf, handleU0, 0.44, 0.87, handleU1, 0.56, 0.94, TILE.GOLD, 1.22);
    };

    // Left glass wing swung open outward
    emitOpenWing(0.08, 0.15, 0.055, 0.17);
    // Right glass wing swung open outward
    emitOpenWing(0.85, 0.92, 0.83, 0.945);
    return;
  }

  // CLOSED: Twin framed casement glass sashes locked cleanly at center
  const emitClosedSash = (u0: number, u1: number) => {
    // Sash perimeter rails
    put(buf, u0, 0.09, 0.445, u1, 0.13, 0.555, TILE.STEEL, 1.05);
    put(buf, u0, 0.87, 0.445, u1, 0.91, 0.555, TILE.STEEL, 1.05);
    put(buf, u0, 0.13, 0.445, u0 + 0.035, 0.87, 0.555, TILE.STEEL, 1.05);
    put(buf, u1 - 0.035, 0.13, 0.445, u1, 0.87, 0.555, TILE.STEEL, 1.05);
    // Horizontal glazing bar
    put(buf, u0 + 0.035, 0.48, 0.46, u1 - 0.035, 0.52, 0.54, TILE.STEEL, 1.05);
    // Upper & lower gleaming transparent glass panes
    put(glassBuf, u0 + 0.035, 0.13, 0.475, u1 - 0.035, 0.48, 0.525, TILE.WINDOW_GLASS, 1.18);
    put(glassBuf, u0 + 0.035, 0.52, 0.475, u1 - 0.035, 0.87, 0.525, TILE.WINDOW_GLASS, 1.18);
  };

  emitClosedSash(0.09, 0.495);
  emitClosedSash(0.505, 0.91);

  // Subtle dark center seam + twin bright brass casement latch handles on BOTH sides
  put(buf, 0.495, 0.09, 0.455, 0.505, 0.91, 0.545, TILE.DARK_SLATE);
  put(buf, 0.442, 0.43, 0.395, 0.478, 0.57, 0.605, TILE.GOLD, 1.22);
  put(buf, 0.522, 0.43, 0.395, 0.558, 0.57, 0.605, TILE.GOLD, 1.22);
}

function emitProp(
  buf: MeshBuffers,
  glassBuf: MeshBuffers,
  glowBuf: MeshBuffers,
  wx: number,
  wy: number,
  wz: number,
  prop: PropKind,
  doorOpen = false,
  doorSide: DoorSideMode = 'single',
  windowAlongZ = false,
  windowSwingDir: 1 | -1 = 1,
) {
  switch (prop) {
    case 'door':
    case 'door_cherry':
    case 'door_white':
      emitGrandDoor(buf, wx, wy, wz, prop, doorOpen, doorSide);
      break;
    case 'door_modern':
      emitModernDoor(buf, glassBuf, wx, wy, wz, doorOpen, doorSide);
      break;
    case 'table':
      emitBox(buf, wx, wy, wz, 0.04, 0.78, 0.04, 0.96, 0.94, 0.96, TILE.PLANKS);
      emitBox(buf, wx, wy, wz, 0.1, 0, 0.1, 0.24, 0.78, 0.24, TILE.DARK_WOOD);
      emitBox(buf, wx, wy, wz, 0.76, 0, 0.1, 0.9, 0.78, 0.24, TILE.DARK_WOOD);
      emitBox(buf, wx, wy, wz, 0.1, 0, 0.76, 0.24, 0.78, 0.9, TILE.DARK_WOOD);
      emitBox(buf, wx, wy, wz, 0.76, 0, 0.76, 0.9, 0.78, 0.9, TILE.DARK_WOOD);
      break;
    case 'chair':
      emitBox(buf, wx, wy, wz, 0.16, 0.4, 0.16, 0.84, 0.54, 0.84, TILE.PLANKS);
      emitBox(buf, wx, wy, wz, 0.18, 0, 0.18, 0.3, 0.4, 0.3, TILE.DARK_WOOD);
      emitBox(buf, wx, wy, wz, 0.7, 0, 0.18, 0.82, 0.4, 0.3, TILE.DARK_WOOD);
      emitBox(buf, wx, wy, wz, 0.18, 0, 0.7, 0.3, 0.4, 0.82, TILE.DARK_WOOD);
      emitBox(buf, wx, wy, wz, 0.7, 0, 0.7, 0.82, 0.4, 0.82, TILE.DARK_WOOD);
      emitBox(buf, wx, wy, wz, 0.16, 0.54, 0.72, 0.84, 1.0, 0.84, TILE.DARK_WOOD);
      break;
    case 'bed':
      emitBox(buf, wx, wy, wz, 0.06, 0, 0.06, 0.94, 0.24, 0.94, TILE.DARK_WOOD);
      emitBox(buf, wx, wy, wz, 0.08, 0.24, 0.08, 0.92, 0.52, 0.92, TILE.FABRIC_RED);
      emitBox(buf, wx, wy, wz, 0.12, 0.5, 0.1, 0.88, 0.64, 0.34, TILE.WHITE_WOOL);
      emitBox(buf, wx, wy, wz, 0.06, 0.24, 0.02, 0.94, 0.82, 0.12, TILE.DARK_WOOD);
      break;
    case 'lamp':
      emitBox(buf, wx, wy, wz, 0.3, 0, 0.3, 0.7, 0.12, 0.7, TILE.DARK_SLATE);
      emitBox(buf, wx, wy, wz, 0.43, 0.12, 0.43, 0.57, 0.56, 0.57, TILE.DARK_SLATE);
      emitBox(glowBuf, wx, wy, wz, 0.28, 0.52, 0.28, 0.72, 0.9, 0.72, TILE.BULB, 1.2);
      emitBox(buf, wx, wy, wz, 0.22, 0.88, 0.22, 0.78, 0.98, 0.78, TILE.DARK_SLATE);
      break;
    case 'street_light':
      // Sleek city street light pole with glowing yellow head!
      emitBox(buf, wx, wy, wz, 0.34, 0, 0.34, 0.66, 0.12, 0.66, TILE.DARK_SLATE);
      emitBox(buf, wx, wy, wz, 0.43, 0.12, 0.43, 0.57, 1.38, 0.57, TILE.DARK_SLATE);
      emitBox(buf, wx, wy, wz, 0.26, 1.24, 0.26, 0.74, 1.38, 0.74, TILE.DARK_SLATE);
      emitBox(glowBuf, wx, wy, wz, 0.28, 1.38, 0.28, 0.72, 1.72, 0.72, TILE.BULB, 1.28);
      emitBox(buf, wx, wy, wz, 0.22, 1.72, 0.22, 0.78, 1.84, 0.78, TILE.DARK_SLATE);
      break;
    case 'bulb':
      // Glowing bright yellow electric bulb
      emitBox(buf, wx, wy, wz, 0.36, 0.0, 0.36, 0.64, 0.22, 0.64, TILE.STEEL);
      emitBox(buf, wx, wy, wz, 0.38, 0.22, 0.38, 0.62, 0.30, 0.62, TILE.DARK_SLATE);
      emitBox(glowBuf, wx, wy, wz, 0.24, 0.30, 0.24, 0.76, 0.82, 0.76, TILE.BULB, 1.3);
      emitBox(glowBuf, wx, wy, wz, 0.30, 0.82, 0.30, 0.70, 0.90, 0.70, TILE.BULB, 1.35);
      break;
    case 'stairs':
      // Crisp 3D marble/stone stepped staircase block
      emitBox(buf, wx, wy, wz, 0.0, 0.0, 0.0, 1.0, 0.34, 1.0, TILE.MARBLE);
      emitBox(buf, wx, wy, wz, 0.0, 0.34, 0.34, 1.0, 0.67, 1.0, TILE.MARBLE);
      emitBox(buf, wx, wy, wz, 0.0, 0.67, 0.67, 1.0, 1.0, 1.0, TILE.MARBLE);
      break;
    case 'window_glass':
      emitCasementWindow(buf, glassBuf, wx, wy, wz, doorOpen, windowAlongZ, windowSwingDir);
      break;
    case 'flower_red':
    case 'flower_yellow':
    case 'flower_blue': {
      const petal =
        prop === 'flower_red'
          ? TILE.COL_RED
          : prop === 'flower_yellow'
            ? TILE.COL_YELLOW
            : TILE.COL_BLUE;
      emitBox(buf, wx, wy, wz, 0.44, 0, 0.44, 0.56, 0.52, 0.56, TILE.LEAVES);
      emitBox(buf, wx, wy, wz, 0.28, 0.46, 0.28, 0.72, 0.76, 0.72, petal);
      emitBox(buf, wx, wy, wz, 0.4, 0.54, 0.4, 0.6, 0.78, 0.6, TILE.COL_YELLOW);
      break;
    }
    case 'bush':
      emitBox(buf, wx, wy, wz, 0.08, 0, 0.08, 0.92, 0.72, 0.92, TILE.LEAVES);
      emitBox(buf, wx, wy, wz, 0.22, 0.7, 0.22, 0.78, 0.92, 0.78, TILE.LEAVES);
      emitBox(buf, wx, wy, wz, 0.2, 0.3, 0.04, 0.32, 0.42, 0.12, TILE.COL_RED);
      emitBox(buf, wx, wy, wz, 0.68, 0.42, 0.88, 0.8, 0.54, 0.96, TILE.COL_RED);
      break;
    case 'fence':
      emitBox(buf, wx, wy, wz, 0.1, 0, 0.42, 0.26, 0.95, 0.58, TILE.WOOD_SIDE);
      emitBox(buf, wx, wy, wz, 0.74, 0, 0.42, 0.9, 0.95, 0.58, TILE.WOOD_SIDE);
      emitBox(buf, wx, wy, wz, 0, 0.26, 0.45, 1.0, 0.4, 0.55, TILE.PLANKS);
      emitBox(buf, wx, wy, wz, 0, 0.62, 0.45, 1.0, 0.76, 0.55, TILE.PLANKS);
      break;
    case 'chest':
      emitBox(buf, wx, wy, wz, 0.1, 0, 0.14, 0.9, 0.74, 0.86, TILE.DARK_WOOD);
      emitBox(buf, wx, wy, wz, 0.08, 0.44, 0.12, 0.92, 0.52, 0.88, TILE.DARK_SLATE);
      emitBox(buf, wx, wy, wz, 0.42, 0.34, 0.08, 0.58, 0.54, 0.16, TILE.GOLD);
      break;
    case 'tree_xmas':
      emitBox(buf, wx, wy, wz, 0.38, 0, 0.38, 0.62, 0.28, 0.62, TILE.WOOD_SIDE);
      emitBox(buf, wx, wy, wz, 0.06, 0.24, 0.06, 0.94, 0.5, 0.94, TILE.LEAVES, 0.92);
      emitBox(buf, wx, wy, wz, 0.18, 0.48, 0.18, 0.82, 0.72, 0.82, TILE.LEAVES);
      emitBox(buf, wx, wy, wz, 0.3, 0.7, 0.3, 0.7, 0.9, 0.7, TILE.LEAVES, 1.08);
      emitBox(buf, wx, wy, wz, 0.4, 0.88, 0.4, 0.6, 1.02, 0.6, TILE.GOLD, 1.15);
      break;
    case 'snowman':
      emitBox(buf, wx, wy, wz, 0.18, 0, 0.18, 0.82, 0.44, 0.82, TILE.SNOW_TOP);
      emitBox(buf, wx, wy, wz, 0.24, 0.42, 0.24, 0.76, 0.78, 0.76, TILE.SNOW_TOP);
      emitBox(buf, wx, wy, wz, 0.22, 0.7, 0.22, 0.78, 0.79, 0.78, TILE.COL_RED);
      emitBox(buf, wx, wy, wz, 0.3, 0.78, 0.3, 0.7, 1.04, 0.7, TILE.SNOW_TOP);
      emitBox(buf, wx, wy, wz, 0.46, 0.88, 0.16, 0.54, 0.94, 0.32, TILE.COL_ORANGE);
      break;
    case 'cake':
      emitBox(buf, wx, wy, wz, 0.12, 0, 0.12, 0.88, 0.42, 0.88, TILE.PLANKS);
      emitBox(buf, wx, wy, wz, 0.12, 0.42, 0.12, 0.88, 0.62, 0.88, TILE.WHITE_WOOL);
      emitBox(buf, wx, wy, wz, 0.28, 0.62, 0.28, 0.4, 0.72, 0.4, TILE.COL_RED);
      emitBox(buf, wx, wy, wz, 0.6, 0.62, 0.6, 0.72, 0.72, 0.72, TILE.COL_RED);
      break;
    case 'monitor':
      emitBox(buf, wx, wy, wz, 0.28, 0, 0.28, 0.72, 0.1, 0.72, TILE.DARK_SLATE);
      emitBox(buf, wx, wy, wz, 0.42, 0.1, 0.48, 0.58, 0.34, 0.6, TILE.STEEL);
      emitBox(buf, wx, wy, wz, 0.08, 0.28, 0.42, 0.92, 0.88, 0.56, TILE.DARK_SLATE);
      emitBox(buf, wx, wy, wz, 0.13, 0.34, 0.4, 0.87, 0.82, 0.44, TILE.NEON_CYAN, 1.1);
      break;
    case 'speaker':
      emitBox(buf, wx, wy, wz, 0.2, 0, 0.24, 0.8, 0.96, 0.76, TILE.DARK_SLATE);
      emitBox(buf, wx, wy, wz, 0.3, 0.16, 0.2, 0.7, 0.46, 0.25, TILE.STEEL);
      emitBox(buf, wx, wy, wz, 0.34, 0.56, 0.2, 0.66, 0.82, 0.25, TILE.STEEL);
      break;
    case 'slab_wood':
      emitBox(buf, wx, wy, wz, 0, 0, 0, 1, 0.5, 1, TILE.PLANKS);
      break;
  }
}

export interface ChunkGeometries {
  opaque: THREE.BufferGeometry | null;
  glass: THREE.BufferGeometry | null;
  glow: THREE.BufferGeometry | null;
  water: THREE.BufferGeometry | null;
}

function makeBuf(): MeshBuffers {
  return {
    positions: [],
    normals: [],
    uvs: [],
    colors: [],
    indices: [],
    vCount: 0,
  };
}

function finalizeBuf(buf: MeshBuffers): THREE.BufferGeometry | null {
  if (buf.vCount === 0) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(buf.positions, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(buf.normals, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uvs, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(buf.colors, 3));
  g.setIndex(buf.indices);
  g.computeBoundingSphere();
  return g;
}

export function buildChunkGeometries(
  world: VoxelWorld,
  cx: number,
  cz: number,
): ChunkGeometries {
  const buf = makeBuf();
  const glassBuf = makeBuf();
  const glowBuf = makeBuf();

  const wPos: number[] = [];
  const wNorm: number[] = [];
  const wUv: number[] = [];
  const wIdx: number[] = [];
  let wCount = 0;

  const startX = cx * CHUNK_SIZE;
  const startZ = cz * CHUNK_SIZE;
  const waterTile = getTileUV(BLOCK_DEFS[BlockId.Water].tiles.top);

  const pushWaterQuad = (
    x0: number, y0: number, z0: number,
    x1: number, y1: number, z1: number,
    x2: number, y2: number, z2: number,
    x3: number, y3: number, z3: number,
    nx: number, ny: number, nz: number,
  ) => {
    wPos.push(x0, y0, z0, x1, y1, z1, x2, y2, z2, x3, y3, z3);
    wNorm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
    wUv.push(
      waterTile.u0, waterTile.v0,
      waterTile.u1, waterTile.v0,
      waterTile.u1, waterTile.v1,
      waterTile.u0, waterTile.v1,
    );
    wIdx.push(wCount, wCount + 1, wCount + 2, wCount, wCount + 2, wCount + 3);
    wCount += 4;
  };

  for (let y = 0; y < WORLD_HEIGHT; y++) {
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const wz = startZ + lz;
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const wx = startX + lx;
        const id = world.getBlock(wx, y, wz);
        if (id === BlockId.Air) continue;

        if (id === BlockId.Water) {
          const topIsAir = world.getBlock(wx, y + 1, wz) === BlockId.Air;
          const wyTop = topIsAir ? y + 0.88 : y + 1;
          if (topIsAir) {
            pushWaterQuad(wx, wyTop, wz + 1, wx + 1, wyTop, wz + 1, wx + 1, wyTop, wz, wx, wyTop, wz, 0, 1, 0);
          }
          if (world.getBlock(wx, y, wz + 1) === BlockId.Air) {
            pushWaterQuad(wx, y, wz + 1, wx + 1, y, wz + 1, wx + 1, wyTop, wz + 1, wx, wyTop, wz + 1, 0, 0, 1);
          }
          if (world.getBlock(wx, y, wz - 1) === BlockId.Air) {
            pushWaterQuad(wx + 1, y, wz, wx, y, wz, wx, wyTop, wz, wx + 1, wyTop, wz, 0, 0, -1);
          }
          if (world.getBlock(wx + 1, y, wz) === BlockId.Air) {
            pushWaterQuad(wx + 1, y, wz + 1, wx + 1, y, wz, wx + 1, wyTop, wz, wx + 1, wyTop, wz + 1, 1, 0, 0);
          }
          if (world.getBlock(wx - 1, y, wz) === BlockId.Air) {
            pushWaterQuad(wx, y, wz, wx, y, wz + 1, wx, wyTop, wz + 1, wx, wyTop, wz, -1, 0, 0);
          }
          continue;
        }

        const def = BLOCK_DEFS[id];
        if (!def) continue;

        // Custom 3D furniture / city / nature / holiday props merged right into the chunk mesh!
        if (def.prop) {
          if (
            def.prop === 'door' ||
            def.prop === 'door_cherry' ||
            def.prop === 'door_white' ||
            def.prop === 'door_modern'
          ) {
            const isOpen = world.isDoorOpen(wx, y, wz);
            const hasRight = isDoorBlock(world.getBlock(wx + 1, y, wz));
            const hasLeft = isDoorBlock(world.getBlock(wx - 1, y, wz));
            const side: DoorSideMode = hasRight && !hasLeft ? 'left' : hasLeft && !hasRight ? 'right' : 'single';
            emitProp(buf, glassBuf, glowBuf, wx, y, wz, def.prop, isOpen, side);
          } else if (def.prop === 'window_glass') {
            const isOpen = world.isDoorOpen(wx, y, wz);
            const isWallSolid = (tx: number, ty: number, tz: number) => {
              const b = world.getBlock(tx, ty, tz);
              return b !== BlockId.Air && b !== BlockId.Water && b !== BlockId.WindowGlass && !isDoorBlock(b);
            };
            const solidX =
              (isWallSolid(wx - 1, y, wz) ? 1 : 0) + (isWallSolid(wx + 1, y, wz) ? 1 : 0);
            const solidZ =
              (isWallSolid(wx, y, wz - 1) ? 1 : 0) + (isWallSolid(wx, y, wz + 1) ? 1 : 0);
            const alongZ = solidZ > solidX;
            const interiorScore = (dx: number, dz: number) => {
              let score = 0;
              if (world.getBlock(wx + dx, y - 2, wz + dz) === BlockId.Planks) score += 2;
              if (world.getBlock(wx + dx, y + 3, wz + dz) === BlockId.RoofTile) score += 2;
              const above = world.getBlock(wx + dx, y + 2, wz + dz);
              if (above !== BlockId.Air && above !== BlockId.Leaves) score += 1;
              return score;
            };
            const nx = alongZ ? 1 : 0;
            const nz = alongZ ? 0 : 1;
            const swingDir: 1 | -1 =
              interiorScore(nx, nz) > interiorScore(-nx, -nz) ? -1 : 1;
            emitProp(buf, glassBuf, glowBuf, wx, y, wz, def.prop, isOpen, 'single', alongZ, swingDir);
          } else {
            emitProp(buf, glassBuf, glowBuf, wx, y, wz, def.prop);
          }
          continue;
        }

        const targetBuf = def.transparent ? glassBuf : def.emissive ? glowBuf : buf;

        // Standard cube with face culling + baked ambient occlusion
        for (let f = 0; f < FACES.length; f++) {
          const face = FACES[f];
          const [nx, ny, nz] = face.dir;
          const adjX = wx + nx;
          const adjY = y + ny;
          const adjZ = wz + nz;

          const adjId = world.getBlock(adjX, adjY, adjZ);
          const adjDef = BLOCK_DEFS[adjId];
          // Don't cull faces next to transparent glass, non-cube props, or water/air!
          if (adjDef && adjDef.solid && !adjDef.prop && !adjDef.transparent) continue;
          if (def.transparent && adjId === id) continue;

          const tile = tileForFace(id, face.kind);
          const { u0, v0, u1, v1 } = getTileUV(tile);
          const faceUVs: [number, number][] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
          const aoVals: [number, number, number, number] = [1, 1, 1, 1];

          for (let c = 0; c < 4; c++) {
            const [vx, vy, vz] = face.corners[c];
            targetBuf.positions.push(wx + vx, y + vy, wz + vz);
            targetBuf.normals.push(nx, ny, nz);
            targetBuf.uvs.push(faceUVs[c][0], faceUVs[c][1]);

            let s1 = 0;
            let s2 = 0;
            let cr = 0;
            if (ny !== 0) {
              const dx = vx === 0 ? -1 : 1;
              const dz = vz === 0 ? -1 : 1;
              s1 = world.isSolid(adjX + dx, adjY, adjZ) ? 1 : 0;
              s2 = world.isSolid(adjX, adjY, adjZ + dz) ? 1 : 0;
              cr = world.isSolid(adjX + dx, adjY, adjZ + dz) ? 1 : 0;
            } else if (nx !== 0) {
              const dy = vy === 0 ? -1 : 1;
              const dz = vz === 0 ? -1 : 1;
              s1 = world.isSolid(adjX, adjY + dy, adjZ) ? 1 : 0;
              s2 = world.isSolid(adjX, adjY, adjZ + dz) ? 1 : 0;
              cr = world.isSolid(adjX, adjY + dy, adjZ + dz) ? 1 : 0;
            } else {
              const dx = vx === 0 ? -1 : 1;
              const dy = vy === 0 ? -1 : 1;
              s1 = world.isSolid(adjX + dx, adjY, adjZ) ? 1 : 0;
              s2 = world.isSolid(adjX, adjY + dy, adjZ) ? 1 : 0;
              cr = world.isSolid(adjX + dx, adjY + dy, adjZ) ? 1 : 0;
            }

            const ao = def.transparent || def.emissive ? 1.0 : vertexAO(s1, s2, cr);
            aoVals[c] = ao;
            const shade = ao * face.faceShade;
            targetBuf.colors.push(shade, shade, shade);
          }

          if (aoVals[0] + aoVals[2] > aoVals[1] + aoVals[3]) {
            targetBuf.indices.push(targetBuf.vCount, targetBuf.vCount + 1, targetBuf.vCount + 2, targetBuf.vCount, targetBuf.vCount + 2, targetBuf.vCount + 3);
          } else {
            targetBuf.indices.push(targetBuf.vCount + 1, targetBuf.vCount + 2, targetBuf.vCount + 3, targetBuf.vCount + 1, targetBuf.vCount + 3, targetBuf.vCount);
          }
          targetBuf.vCount += 4;
        }
      }
    }
  }

  const opaque = finalizeBuf(buf);
  const glass = finalizeBuf(glassBuf);
  const glow = finalizeBuf(glowBuf);

  let water: THREE.BufferGeometry | null = null;
  if (wCount > 0) {
    water = new THREE.BufferGeometry();
    water.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
    water.setAttribute('normal', new THREE.Float32BufferAttribute(wNorm, 3));
    water.setAttribute('uv', new THREE.Float32BufferAttribute(wUv, 2));
    water.setIndex(wIdx);
    water.computeBoundingSphere();
  }

  return { opaque, glass, glow, water };
}

export function buildSingleBlockGeometry(id: BlockId): THREE.BufferGeometry {
  const def = BLOCK_DEFS[id];
  const buf = makeBuf();

  if (def && def.prop) {
    if (
      def.prop === 'door' ||
      def.prop === 'door_cherry' ||
      def.prop === 'door_white' ||
      def.prop === 'door_modern'
    ) {
      emitProp(buf, buf, buf, -0.5, -1.0, -0.5, def.prop, false, 'single');
    } else {
      emitProp(buf, buf, buf, -0.5, -0.5, -0.5, def.prop);
    }
  } else {
    let v = 0;
    for (const face of FACES) {
      const [nx, ny, nz] = face.dir;
      const tile = tileForFace(id, face.kind);
      const { u0, v0, u1, v1 } = getTileUV(tile);
      const faceUVs: [number, number][] = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      for (let c = 0; c < 4; c++) {
        const [vx, vy, vz] = face.corners[c];
        buf.positions.push(vx - 0.5, vy - 0.5, vz - 0.5);
        buf.normals.push(nx, ny, nz);
        buf.uvs.push(faceUVs[c][0], faceUVs[c][1]);
        buf.colors.push(face.faceShade, face.faceShade, face.faceShade);
      }
      buf.indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
      v += 4;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.colors, 3));
  geo.setIndex(buf.indices);
  return geo;
}
