import * as THREE from 'three';
import {
  ATLAS_COLS,
  ATLAS_ROWS,
  BLOCK_DEFS,
  BlockId,
  PropKind,
  TILE,
  TILE_SIZE,
  TileCoords,
} from './blocks';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hexToRgb(hex: string): [number, number, number] {
  const val = parseInt(hex.replace('#', ''), 16);
  return [(val >> 16) & 255, (val >> 8) & 255, val & 255];
}

function rgb(r: number, g: number, b: number): string {
  return `rgb(${clampByte(r)},${clampByte(g)},${clampByte(b)})`;
}

function pick<T>(arr: T[], rand: () => number): T {
  return arr[Math.floor(rand() * arr.length)];
}

function px(ctx: CanvasRenderingContext2D, ox: number, oy: number, x: number, y: number, c: string) {
  ctx.fillStyle = c;
  ctx.fillRect(ox + x, oy + y, 1, 1);
}

function paintNoise(ctx: CanvasRenderingContext2D, ox: number, oy: number, seed: number, palette: string[], border?: string) {
  const rand = mulberry32(seed);
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      if (border && (x === 0 || y === 0 || x === 15 || y === 15)) {
        px(ctx, ox, oy, x, y, border);
      } else {
        px(ctx, ox, oy, x, y, pick(palette, rand));
      }
    }
  }
}

function paintGem(ctx: CanvasRenderingContext2D, ox: number, oy: number, seed: number, base: string, hi: string, dark: string) {
  paintNoise(ctx, ox, oy, seed, [base, hi, base, dark], dark);
  for (let i = 2; i < 14; i++) {
    px(ctx, ox, oy, i, 2, hi);
    px(ctx, ox, oy, 2, i, hi);
    px(ctx, ox, oy, i, 13, dark);
    px(ctx, ox, oy, 13, i, dark);
  }
  px(ctx, ox, oy, 5, 5, '#ffffff');
  px(ctx, ox, oy, 6, 5, hi);
  px(ctx, ox, oy, 5, 6, hi);
}

function paintTile(ctx: CanvasRenderingContext2D, tile: TileCoords, fn: (c: CanvasRenderingContext2D, ox: number, oy: number) => void) {
  fn(ctx, tile.col * TILE_SIZE, tile.row * TILE_SIZE);
}

export interface TileUVRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}

export function getTileUV(tile: TileCoords): TileUVRect {
  const atlasW = ATLAS_COLS * TILE_SIZE;
  const atlasH = ATLAS_ROWS * TILE_SIZE;
  const pad = 0.08;
  return {
    u0: (tile.col * TILE_SIZE + pad) / atlasW,
    v0: 1 - ((tile.row + 1) * TILE_SIZE - pad) / atlasH,
    u1: ((tile.col + 1) * TILE_SIZE - pad) / atlasW,
    v1: 1 - (tile.row * TILE_SIZE + pad) / atlasH,
  };
}

function drawPropIcon(ctx: CanvasRenderingContext2D, prop: PropKind) {
  const r = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  switch (prop) {
    case 'door':
    case 'door_cherry':
    case 'door_white': {
      const frame = prop === 'door_cherry' ? '#6e2c26' : prop === 'door_white' ? '#a69e92' : '#4a2e1a';
      const panel = prop === 'door_cherry' ? '#c97669' : prop === 'door_white' ? '#ede8de' : '#ba8850';
      const trim = prop === 'door_cherry' ? '#e8caa8' : prop === 'door_white' ? '#d4cab8' : '#d6a45c';
      const kick = prop === 'door_cherry' ? '#57201b' : prop === 'door_white' ? '#3d4450' : '#5e3c1f';
      // Outer tall double-door silhouette
      r(14, 4, 36, 56, frame);
      // Left & right warm wood slabs
      r(17, 7, 30, 50, panel);
      // Center vertical divider seam (grand double-door look!)
      r(31, 7, 2, 50, frame);
      // Kickplate & mid rail
      r(17, 49, 30, 8, kick);
      r(17, 29, 30, 5, frame);
      // Upper 4-pane glass windows
      r(20, 11, 9, 14, '#a6dff5');
      r(35, 11, 9, 14, '#a6dff5');
      // Window mullions
      r(24, 11, 1, 14, frame); r(20, 17, 9, 2, frame);
      r(39, 11, 1, 14, frame); r(35, 17, 9, 2, frame);
      // Lower raised wood panels
      r(20, 36, 9, 11, trim); r(21, 37, 7, 9, panel);
      r(35, 36, 9, 11, trim); r(36, 37, 7, 9, panel);
      // Hinge straps
      r(15, 13, 3, 4, '#2c313a'); r(15, 43, 3, 4, '#2c313a');
      r(46, 13, 3, 4, '#2c313a'); r(46, 43, 3, 4, '#2c313a');
      // Twin gleaming brass handles meeting in the center
      r(27, 29, 3, 6, '#f5c842');
      r(34, 29, 3, 6, '#f5c842');
      break;
    }
    case 'door_modern': {
      // Sleek architectural Door Type 2 (dark espresso/slate double door with tall frosted glass strips & long steel bar pulls!)
      r(14, 4, 36, 56, '#1f2833');
      r(17, 7, 30, 50, '#3a4a5e');
      // Center seam
      r(31, 7, 2, 50, '#141a21');
      // Tall vertical glowing aqua frosted glass strips
      r(21, 10, 6, 42, '#9cecff');
      r(37, 10, 6, 42, '#9cecff');
      // Glass diagonal sheen
      r(22, 12, 2, 10, '#e8fbff');
      r(38, 12, 2, 10, '#e8fbff');
      // Horizontal chrome trim slats
      r(17, 20, 14, 2, '#90a4b8'); r(33, 20, 14, 2, '#90a4b8');
      r(17, 38, 14, 2, '#90a4b8'); r(33, 38, 14, 2, '#90a4b8');
      // Sleek long brushed-gold bar pull handles
      r(28, 22, 2, 18, '#ffd447');
      r(34, 22, 2, 18, '#ffd447');
      break;
    }
    case 'window_glass': {
      // Shiny see-through framed window pane
      r(8, 8, 48, 48, '#2d3748');
      r(13, 13, 38, 38, '#7ad8ff');
      r(15, 15, 34, 34, '#a6ebff');
      // Glossy reflection slashes
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(17, 17, 10, 3);
      ctx.fillRect(17, 20, 6, 4);
      ctx.fillRect(36, 32, 8, 3);
      // Thin center mullions
      r(30, 13, 4, 38, '#3d4a5c');
      r(13, 30, 38, 4, '#3d4a5c');
      break;
    }
    case 'bulb': {
      // Glowing bright yellow electric bulb
      ctx.fillStyle = 'rgba(255, 232, 92, 0.35)';
      ctx.beginPath();
      ctx.arc(32, 28, 22, 0, Math.PI * 2);
      ctx.fill();
      r(24, 42, 16, 10, '#687482');
      r(26, 52, 12, 5, '#3b424d');
      r(20, 14, 24, 24, '#ffe647');
      r(18, 18, 28, 16, '#fff27a');
      r(24, 10, 16, 6, '#ffe647');
      r(25, 18, 8, 8, '#ffffff');
      break;
    }
    case 'street_light': {
      r(28, 18, 8, 38, '#363d47');
      r(20, 52, 24, 6, '#232830');
      r(18, 8, 28, 14, '#2b313a');
      r(21, 10, 22, 10, '#fff05e');
      r(25, 12, 12, 6, '#ffffff');
      break;
    }
    case 'stairs': {
      r(8, 38, 48, 18, '#cfd6de');
      r(8, 24, 32, 14, '#dfe5ec');
      r(8, 10, 16, 14, '#eef3f8');
      r(8, 38, 48, 3, '#ffffff');
      r(8, 24, 32, 3, '#ffffff');
      r(8, 10, 16, 3, '#ffffff');
      r(8, 52, 48, 4, '#8e98a6');
      break;
    }
    case 'table':
      r(10, 20, 44, 9, '#b8854f');
      r(12, 16, 40, 6, '#cfa06b');
      r(14, 29, 7, 25, '#85582e');
      r(43, 29, 7, 25, '#85582e');
      break;
    case 'chair':
      r(18, 8, 7, 46, '#7a4f28');
      r(24, 12, 20, 12, '#9e6c3d');
      r(18, 30, 28, 8, '#b8854f');
      r(39, 38, 7, 16, '#7a4f28');
      break;
    case 'bed':
      r(8, 30, 48, 20, '#85582e');
      r(10, 24, 44, 16, '#d94545');
      r(10, 20, 16, 12, '#f4f4f4');
      r(8, 24, 5, 28, '#664020');
      break;
    case 'lamp':
      r(29, 26, 6, 28, '#3b3f46');
      r(22, 50, 20, 5, '#2b2e33');
      r(20, 10, 24, 20, '#ffe173');
      r(24, 14, 16, 12, '#fff5bf');
      r(18, 8, 28, 4, '#2b2e33');
      break;
    case 'flower_red':
      r(30, 30, 5, 26, '#4d9132');
      r(22, 14, 20, 20, '#e64949');
      r(28, 20, 8, 8, '#f5d442');
      break;
    case 'flower_yellow':
      r(30, 30, 5, 26, '#4d9132');
      r(20, 12, 24, 22, '#f5cb3d');
      r(27, 19, 10, 8, '#7a4f24');
      break;
    case 'flower_blue':
      r(30, 30, 5, 26, '#4d9132');
      r(22, 14, 20, 20, '#4d95f5');
      r(28, 20, 8, 8, '#bfe1ff');
      break;
    case 'bush':
      r(12, 22, 40, 32, '#3c7829');
      r(18, 14, 28, 14, '#4e9636');
      r(20, 28, 6, 6, '#e04f4f');
      r(38, 34, 6, 6, '#e04f4f');
      break;
    case 'fence':
      r(10, 14, 10, 42, '#9e6f3d');
      r(44, 14, 10, 42, '#9e6f3d');
      r(8, 24, 48, 7, '#ba8a54');
      r(8, 38, 48, 7, '#ba8a54');
      break;
    case 'chest':
      r(10, 18, 44, 34, '#96612e');
      r(10, 28, 44, 5, '#422c17');
      r(28, 25, 8, 11, '#f2c335');
      break;
    case 'tree_xmas':
      r(27, 46, 10, 12, '#734a26');
      r(12, 34, 40, 14, '#276b35');
      r(18, 22, 28, 14, '#328243');
      r(24, 12, 16, 12, '#3d9950');
      r(28, 4, 8, 8, '#ffd447');
      r(20, 38, 5, 5, '#e84646');
      r(36, 28, 5, 5, '#ffd447');
      break;
    case 'snowman':
      r(16, 36, 32, 20, '#f0f5fa');
      r(20, 20, 24, 18, '#f7fafe');
      r(24, 8, 16, 14, '#ffffff');
      r(20, 20, 24, 4, '#de4545');
      r(30, 14, 8, 4, '#f28c33');
      r(26, 12, 3, 3, '#1e2024');
      r(35, 12, 3, 3, '#1e2024');
      break;
    case 'cake':
      r(10, 30, 44, 22, '#f2d9b6');
      r(10, 22, 44, 12, '#f7f2f4');
      r(18, 18, 6, 6, '#e6495c');
      r(30, 16, 6, 8, '#e6495c');
      r(42, 18, 6, 6, '#e6495c');
      break;
    case 'monitor':
      r(26, 44, 12, 8, '#4a525e');
      r(18, 50, 28, 5, '#3b414a');
      r(8, 12, 48, 32, '#2b3038');
      r(12, 16, 40, 24, '#36b9e8');
      break;
    case 'speaker':
      r(16, 8, 32, 48, '#282c33');
      r(22, 14, 20, 16, '#48505c');
      r(26, 18, 12, 8, '#17191d');
      r(20, 34, 24, 18, '#48505c');
      r(25, 39, 14, 8, '#17191d');
      break;
    case 'slab_wood':
      r(8, 32, 48, 18, '#b58652');
      r(8, 28, 48, 6, '#cfa16d');
      break;
  }
}

function renderIsometricIcon(
  atlasCanvas: HTMLCanvasElement,
  id: BlockId,
): string {
  const def = BLOCK_DEFS[id];
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  if (def.prop) {
    drawPropIcon(ctx, def.prop);
    return c.toDataURL('image/png');
  }

  const drawFace = (
    tile: TileCoords,
    a: number,
    b: number,
    cM: number,
    d: number,
    e: number,
    f: number,
    tint?: string,
  ) => {
    ctx.save();
    ctx.transform(a, b, cM, d, e, f);
    ctx.drawImage(
      atlasCanvas,
      tile.col * TILE_SIZE,
      tile.row * TILE_SIZE,
      TILE_SIZE,
      TILE_SIZE,
      0,
      0,
      TILE_SIZE,
      TILE_SIZE,
    );
    if (tint) {
      ctx.fillStyle = tint;
      ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    }
    ctx.restore();
  };

  const cx = 32;
  const topY = 8;
  const w = 1.5;
  const h = 0.78;
  const sideH = 1.7;

  drawFace(def.tiles.top, w, h, -w, h, cx, topY);
  drawFace(def.tiles.side, w, h, 0, sideH, cx - 16 * w, topY + 16 * h, 'rgba(0,0,0,0.06)');
  drawFace(def.tiles.side, w, -h, 0, sideH, cx, topY + 32 * h, 'rgba(0,0,0,0.20)');

  // Soft glossy sheen across the top face so every block pops shiny & clear
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + 16 * w, topY + 16 * h);
  ctx.lineTo(cx, topY + 32 * h);
  ctx.lineTo(cx - 16 * w, topY + 16 * h);
  ctx.closePath();
  const shine = ctx.createLinearGradient(cx - 16, topY, cx + 16, topY + 26);
  shine.addColorStop(0, 'rgba(255,255,255,0.34)');
  shine.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  shine.addColorStop(1, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = shine;
  ctx.fill();
  ctx.restore();

  // Bright top rim highlight
  ctx.beginPath();
  ctx.moveTo(cx - 16 * w, topY + 16 * h);
  ctx.lineTo(cx, topY);
  ctx.lineTo(cx + 16 * w, topY + 16 * h);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx, topY);
  ctx.lineTo(cx + 16 * w, topY + 16 * h);
  ctx.lineTo(cx + 16 * w, topY + 16 * h + 16 * sideH);
  ctx.lineTo(cx, topY + 32 * h + 16 * sideH);
  ctx.lineTo(cx - 16 * w, topY + 16 * h + 16 * sideH);
  ctx.lineTo(cx - 16 * w, topY + 16 * h);
  ctx.closePath();
  ctx.strokeStyle = 'rgba(18, 24, 30, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  return c.toDataURL('image/png');
}

export interface GeneratedAtlas {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  icons: Record<BlockId, string>;
}

export function createBlockAtlas(maxAnisotropy: number): GeneratedAtlas {
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLS * TILE_SIZE;
  canvas.height = ATLAS_ROWS * TILE_SIZE;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  // Row 0: Core Nature
  paintTile(ctx, TILE.GRASS_TOP, (c, ox, oy) =>
    paintNoise(c, ox, oy, 101, ['#5e9e35', '#67a83c', '#70b243', '#79ba4b', '#559130']),
  );
  paintTile(ctx, TILE.DIRT, (c, ox, oy) =>
    paintNoise(c, ox, oy, 202, ['#875b39', '#7c5233', '#91633f', '#734b2e', '#9a6c46']),
  );
  paintTile(ctx, TILE.GRASS_SIDE, (c, ox, oy) => {
    paintNoise(c, ox, oy, 202, ['#875b39', '#7c5233', '#91633f', '#734b2e']);
    const d = [3, 4, 3, 5, 4, 3, 2, 4, 5, 3, 4, 3, 2, 4, 3, 4];
    for (let x = 0; x < 16; x++) {
      px(c, ox, oy, x, d[x], '#54351e');
      for (let y = 0; y < d[x]; y++) {
        px(c, ox, oy, x, y, y === 0 ? '#7ec04e' : y === d[x] - 1 ? '#4a8329' : '#66ab3c');
      }
    }
  });
  paintTile(ctx, TILE.STONE, (c, ox, oy) => {
    const rand = mulberry32(404);
    for (let y = 0; y < 16; y++) {
      const shift = y % 5 === 0 ? -8 : y % 4 === 2 ? 5 : 0;
      for (let x = 0; x < 16; x++) {
        const [r, g, b] = hexToRgb(pick(['#878c92', '#7d8288', '#91969c', '#757a80'], rand));
        const j = (rand() - 0.5) * 14 + shift;
        px(c, ox, oy, x, y, rgb(r + j, g + j, b + j));
      }
    }
  });
  paintTile(ctx, TILE.WOOD_SIDE, (c, ox, oy) => {
    const rand = mulberry32(505);
    for (let x = 0; x < 16; x++) {
      const g = x % 4 === 1;
      for (let y = 0; y < 16; y++) {
        const n = (rand() - 0.5) * 14;
        px(c, ox, oy, x, y, rgb((g ? 88 : 118) + n, (g ? 60 : 82) + n, (g ? 33 : 48) + n));
      }
    }
  });
  paintTile(ctx, TILE.WOOD_TOP, (c, ox, oy) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const edge = x === 0 || y === 0 || x === 15 || y === 15;
        const d = Math.round(Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)));
        px(c, ox, oy, x, y, edge ? '#684727' : d % 2 === 0 ? '#bd925b' : '#9c7344');
      }
    }
  });
  paintTile(ctx, TILE.LEAVES, (c, ox, oy) =>
    paintNoise(c, ox, oy, 707, ['#3e7529', '#498632', '#55963a', '#2e5c1f', '#63a845']),
  );
  paintTile(ctx, TILE.BEDROCK, (c, ox, oy) =>
    paintNoise(c, ox, oy, 808, ['#2c3035', '#373b42', '#444951', '#24272c']),
  );

  // Row 1: Extended Nature & Planks
  paintTile(ctx, TILE.SAND, (c, ox, oy) =>
    paintNoise(c, ox, oy, 909, ['#dfd19d', '#d7c68f', '#e7dbab', '#ceb982']),
  );
  paintTile(ctx, TILE.SNOW_TOP, (c, ox, oy) =>
    paintNoise(c, ox, oy, 1010, ['#f0f5fa', '#e6edf6', '#f7fafe', '#dce6f2']),
  );
  paintTile(ctx, TILE.SNOW_SIDE, (c, ox, oy) => {
    paintNoise(c, ox, oy, 404, ['#878c92', '#7d8288', '#91969c']);
    const d = [4, 5, 3, 4, 6, 4, 3, 5, 4, 3, 5, 4, 3, 4, 5, 3];
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < d[x]; y++) px(c, ox, oy, x, y, y === d[x] - 1 ? '#cdd9e7' : '#f1f6fb');
    }
  });
  paintTile(ctx, TILE.WATER, (c, ox, oy) => {
    const rand = mulberry32(1212);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        px(c, ox, oy, x, y, (x + y * 2) % 9 === 0 ? '#7ecbf5' : pick(['#3a97d8', '#42a2e2', '#328bc9'], rand));
      }
    }
  });
  paintTile(ctx, TILE.MOSSY, (c, ox, oy) =>
    paintNoise(c, ox, oy, 1313, ['#7f8580', '#878c92', '#528246', '#628f4e', '#757a7e']),
  );
  paintTile(ctx, TILE.GRAVEL, (c, ox, oy) =>
    paintNoise(c, ox, oy, 1414, ['#9a9490', '#7e7975', '#b0aba5', '#6e6a67']),
  );
  paintTile(ctx, TILE.CACTUS, (c, ox, oy) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        px(c, ox, oy, x, y, x % 4 === 0 ? '#366b28' : '#539c3e');
      }
    }
  });
  paintTile(ctx, TILE.PLANKS, (c, ox, oy) => {
    const rand = mulberry32(1515);
    for (let y = 0; y < 16; y++) {
      const seam = y % 4 === 0;
      const hi = y % 4 === 1;
      const board = Math.floor(y / 4);
      const tone = board % 2 === 0 ? 0 : 8;
      for (let x = 0; x < 16; x++) {
        const vSeam = (board % 2 === 0 ? x === 7 : x === 13);
        const grain = Math.sin((x + board * 5) * 0.55 + y * 0.4) * 7 + (rand() - 0.5) * 9;
        if (seam || vSeam) {
          px(c, ox, oy, x, y, rgb(104, 68, 36));
        } else if (hi) {
          px(c, ox, oy, x, y, rgb(212 + grain + tone, 169 + grain + tone, 112 + grain * 0.7));
        } else {
          px(c, ox, oy, x, y, rgb(186 + grain + tone, 140 + grain + tone, 86 + grain * 0.7));
        }
      }
    }
    // Subtle dark wood nail pegs near board ends
    px(ctx, ox, oy, 6, 2, '#694423'); px(ctx, ox, oy, 8, 2, '#694423');
    px(ctx, ox, oy, 12, 6, '#694423'); px(ctx, ox, oy, 14, 6, '#694423');
    px(ctx, ox, oy, 6, 10, '#694423'); px(ctx, ox, oy, 12, 14, '#694423');
  });

  // Row 2: Builder & Gold
  paintTile(ctx, TILE.BRICK, (c, ox, oy) => {
    for (let y = 0; y < 16; y++) {
      const mortarY = y % 4 === 3;
      const offset = Math.floor(y / 4) % 2 === 0 ? 0 : 4;
      for (let x = 0; x < 16; x++) {
        const mortarX = (x + offset) % 8 === 7;
        const hi = y % 4 === 0 && !mortarX;
        px(
          c,
          ox,
          oy,
          x,
          y,
          mortarY || mortarX
            ? '#f0ece4'
            : hi
              ? '#eb6554'
              : (x + y) % 5 === 0
                ? '#c43e30'
                : '#d94f40',
        );
      }
    }
  });
  paintTile(ctx, TILE.COBBLE, (c, ox, oy) => {
    paintNoise(c, ox, oy, 1616, ['#989fa6', '#848b92', '#aeb5bd', '#737980']);
    for (let x = 0; x < 16; x++) { px(c, ox, oy, x, 5, '#596068'); px(c, ox, oy, x, 11, '#596068'); }
  });
  paintTile(ctx, TILE.MARBLE, (c, ox, oy) =>
    paintNoise(c, ox, oy, 1717, ['#f5f3ef', '#ebe8e2', '#e4e0d8', '#ffffff'], '#dbd6cc'),
  );
  paintTile(ctx, TILE.DARK_SLATE, (c, ox, oy) =>
    paintNoise(c, ox, oy, 1818, ['#434954', '#393e48', '#4f5662', '#313640'], '#282c34'),
  );
  paintTile(ctx, TILE.GLASS, (c, ox, oy) => {
    paintNoise(c, ox, oy, 1919, ['#c2f0ff', '#d4f5ff', '#b0e6fa'], '#57a8cc');
    for (let i = 2; i < 11; i++) {
      px(c, ox, oy, i, 12 - i, '#ffffff');
      if (i < 9) px(c, ox, oy, i + 1, 12 - i, '#eefaff');
    }
    px(c, ox, oy, 12, 12, '#ffffff');
    px(c, ox, oy, 11, 12, '#e6f9ff');
  });
  paintTile(ctx, TILE.ROOF, (c, ox, oy) => {
    for (let y = 0; y < 16; y++) {
      const seam = y % 4 === 3;
      const hi = y % 4 === 0;
      for (let x = 0; x < 16; x++) {
        const edge = (x + Math.floor(y / 4) * 3) % 6 === 0;
        px(
          c,
          ox,
          oy,
          x,
          y,
          seam ? '#8f1f19' : hi ? '#ff6454' : edge ? '#f04d3e' : '#de3528',
        );
      }
    }
  });
  paintTile(ctx, TILE.BOOKSHELF, (c, ox, oy) => {
    paintNoise(c, ox, oy, 2020, ['#9c7144', '#8f653b'], '#6b4726');
    const bookColors = ['#d94545', '#4287f5', '#4aa854', '#e8b93c', '#8e55d4'];
    for (let shelf = 0; shelf < 2; shelf++) {
      const sy = shelf * 8 + 1;
      for (let x = 1; x < 15; x += 2) {
        const bc = bookColors[(x + shelf * 3) % bookColors.length];
        for (let dy = 0; dy < 5; dy++) px(c, ox, oy, x, sy + dy, bc);
      }
    }
  });
  paintTile(ctx, TILE.GOLD, (c, ox, oy) => paintGem(c, ox, oy, 2121, '#f2c335', '#ffe173', '#c29217'));

  // Row 3: Rare & Ice
  paintTile(ctx, TILE.DIAMOND, (c, ox, oy) => paintGem(c, ox, oy, 2222, '#4adcf0', '#a6f4ff', '#229bb0'));
  paintTile(ctx, TILE.EMERALD, (c, ox, oy) => paintGem(c, ox, oy, 2323, '#38c76c', '#82f2aa', '#1f8a46'));
  paintTile(ctx, TILE.RUBY, (c, ox, oy) => paintGem(c, ox, oy, 2424, '#e03e52', '#ff8291', '#991e2e'));
  paintTile(ctx, TILE.AMETHYST, (c, ox, oy) => paintGem(c, ox, oy, 2525, '#a662e8', '#d2a3ff', '#6d35a6'));
  paintTile(ctx, TILE.OBSIDIAN, (c, ox, oy) => paintNoise(c, ox, oy, 2626, ['#221933', '#2e2245', '#171124', '#3b2c59']));
  paintTile(ctx, TILE.GLOW, (c, ox, oy) => paintGem(c, ox, oy, 2727, '#ffd966', '#fff2b3', '#cc9829'));
  paintTile(ctx, TILE.PORTAL, (c, ox, oy) => paintGem(c, ox, oy, 2828, '#8d5ef2', '#d2b8ff', '#4b239c'));
  paintTile(ctx, TILE.ICE, (c, ox, oy) => paintGem(c, ox, oy, 2929, '#8fd8f7', '#d9f4ff', '#5cb2db'));

  // Row 4: Christmas & Tech
  const paintGift = (c: CanvasRenderingContext2D, ox: number, oy: number, base: string, ribbon: string) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        px(c, ox, oy, x, y, x === 7 || x === 8 || y === 7 || y === 8 ? ribbon : base);
      }
    }
  };
  paintTile(ctx, TILE.GIFT_RED, (c, ox, oy) => paintGift(c, ox, oy, '#d63e3e', '#ffd447'));
  paintTile(ctx, TILE.GIFT_GREEN, (c, ox, oy) => paintGift(c, ox, oy, '#309646', '#f24b4b'));
  paintTile(ctx, TILE.GIFT_GOLD, (c, ox, oy) => paintGift(c, ox, oy, '#e8ba3a', '#f7f7f7'));
  paintTile(ctx, TILE.CANDY, (c, ox, oy) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        px(c, ox, oy, x, y, (x + y) % 6 < 3 ? '#e84646' : '#fafafa');
      }
    }
  });
  paintTile(ctx, TILE.GINGER, (c, ox, oy) => {
    paintNoise(c, ox, oy, 3030, ['#a86a3a', '#965c30', '#b87a46'], '#f5efe6');
    for (let x = 2; x < 14; x += 4) px(c, ox, oy, x, 7, '#e84646');
  });
  paintTile(ctx, TILE.FAIRY, (c, ox, oy) => {
    paintNoise(c, ox, oy, 3131, ['#273447', '#1e2836']);
    const bulbs = ['#ff6b6b', '#ffd447', '#5de08d', '#5cb8ff'];
    for (let i = 0; i < 8; i++) px(c, ox, oy, (i * 5 + 2) % 14 + 1, (i * 3 + 2) % 14 + 1, bulbs[i % bulbs.length]);
  });
  paintTile(ctx, TILE.STEEL, (c, ox, oy) => paintNoise(c, ox, oy, 3232, ['#98a2ad', '#8d97a3', '#a6b0bc'], '#66707a'));
  paintTile(ctx, TILE.SOLAR, (c, ox, oy) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        px(c, ox, oy, x, y, x % 5 === 0 || y % 5 === 0 ? '#a8b8cc' : '#264d85');
      }
    }
  });

  // Row 5: Tech Neon & Fun Extras
  paintTile(ctx, TILE.NEON_CYAN, (c, ox, oy) => paintGem(c, ox, oy, 3333, '#2ee0ed', '#a8fbff', '#169aa6'));
  paintTile(ctx, TILE.NEON_PINK, (c, ox, oy) => paintGem(c, ox, oy, 3434, '#eb4cb2', '#ffa8e2', '#a62678'));
  paintTile(ctx, TILE.BATTERY, (c, ox, oy) => {
    paintNoise(c, ox, oy, 3535, ['#313842', '#3d4652'], '#20262e');
    for (let y = 3; y < 13; y++) for (let x = 4; x < 12; x++) px(c, ox, oy, x, y, y % 3 === 0 ? '#2b333d' : '#56e87c');
  });
  paintTile(ctx, TILE.CONSOLE, (c, ox, oy) => {
    paintNoise(c, ox, oy, 3636, ['#46505e', '#3a4350'], '#252b33');
    px(c, ox, oy, 3, 4, '#f05252'); px(c, ox, oy, 6, 4, '#ffd447'); px(c, ox, oy, 9, 4, '#4ee075');
    for (let x = 3; x < 13; x++) { px(c, ox, oy, x, 9, '#3ec7e0'); px(c, ox, oy, x, 10, '#3ec7e0'); }
  });
  paintTile(ctx, TILE.RAINBOW, (c, ox, oy) => {
    const bands = ['#e64d4d', '#f28c33', '#f2d33b', '#52c45a', '#3ec7e0', '#467ae8', '#8d56e0', '#eb6cb7'];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(c, ox, oy, x, y, bands[Math.floor(y / 2)]);
  });
  paintTile(ctx, TILE.FABRIC_RED, (c, ox, oy) => paintNoise(c, ox, oy, 3737, ['#d94545', '#c93b3b', '#e65555']));
  paintTile(ctx, TILE.WHITE_WOOL, (c, ox, oy) => paintNoise(c, ox, oy, 3838, ['#f2f0ec', '#e6e3dd', '#faf8f5']));
  paintTile(ctx, TILE.DARK_WOOD, (c, ox, oy) => {
    const rand = mulberry32(3939);
    for (let y = 0; y < 16; y++) {
      const seam = y % 4 === 0;
      const hi = y % 4 === 1;
      for (let x = 0; x < 16; x++) {
        const grain = Math.sin(x * 0.5 + y * 1.1) * 7 + (rand() - 0.5) * 8;
        px(
          c, ox, oy, x, y,
          seam ? rgb(56, 32, 16) : hi ? rgb(134 + grain, 88 + grain, 48 + grain * 0.6) : rgb(112 + grain, 70 + grain, 36 + grain * 0.6),
        );
      }
    }
  });

  // Row 6: Colorful Fun Blocks
  const solidPalette: Array<[TileCoords, string, string]> = [
    [TILE.COL_RED, '#e64d4d', '#c93636'],
    [TILE.COL_ORANGE, '#f28c33', '#cf6e1d'],
    [TILE.COL_YELLOW, '#f2d33b', '#cfa91f'],
    [TILE.COL_GREEN, '#52c45a', '#389c40'],
    [TILE.COL_CYAN, '#3ec7e0', '#249ab0'],
    [TILE.COL_BLUE, '#467ae8', '#2a57bf'],
    [TILE.COL_PURPLE, '#8d56e0', '#6934b8'],
    [TILE.COL_PINK, '#eb6cb7', '#c44b92'],
  ];
  for (const [tile, col, border] of solidPalette) {
    paintTile(ctx, tile, (c, ox, oy) => paintNoise(c, ox, oy, tile.col * 77 + 12, [col, col, col], border));
  }

  // Helper for rich wood planks with bevel highlights, staggered end seams, organic grain & knots
  const paintRichPlanks = (
    c: CanvasRenderingContext2D,
    ox: number,
    oy: number,
    seed: number,
    baseHex: string,
    hiHex: string,
    seamHex: string,
    vertical = false,
  ) => {
    const rand = mulberry32(seed);
    const [br, bg, bb] = hexToRgb(baseHex);
    const [hr, hg, hb] = hexToRgb(hiHex);
    const knotX = Math.floor(3 + rand() * 10);
    const knotY = Math.floor(2 + rand() * 12);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const u = vertical ? y : x;
        const v = vertical ? x : y;
        const board = Math.floor(v / 4);
        const isHSeam = v % 4 === 0;
        const isVSeam = (board % 2 === 0 ? u === 5 : u === 12);
        const isHi = v % 4 === 1;
        const grain = Math.sin(u * 0.65 + board * 2.1 + Math.sin(v * 0.8) * 1.4) * 9 + (rand() - 0.5) * 8;
        const dKnot = Math.hypot(x - knotX, y - knotY);
        if (isHSeam || isVSeam) {
          px(c, ox, oy, x, y, seamHex);
        } else if (dKnot < 1.35) {
          px(c, ox, oy, x, y, seamHex);
        } else if (isHi) {
          px(c, ox, oy, x, y, rgb(hr + grain * 0.6, hg + grain * 0.6, hb + grain * 0.6));
        } else {
          const shift = board % 2 === 0 ? 4 : -4;
          px(c, ox, oy, x, y, rgb(br + grain + shift, bg + grain + shift, bb + grain * 0.8 + shift));
        }
      }
    }
  };

  // Row 7: Designer Wood Colors
  paintTile(ctx, TILE.WOOD_WALNUT, (c, ox, oy) =>
    paintRichPlanks(c, ox, oy, 4101, '#5b3924', '#7a5034', '#382114'),
  );
  paintTile(ctx, TILE.WOOD_BIRCH, (c, ox, oy) =>
    paintRichPlanks(c, ox, oy, 4102, '#e3cfa9', '#f2e4c7', '#b59d74'),
  );
  paintTile(ctx, TILE.WOOD_CHERRY, (c, ox, oy) =>
    paintRichPlanks(c, ox, oy, 4103, '#c77569', '#df9387', '#8a443b'),
  );
  paintTile(ctx, TILE.WOOD_MAHOGANY, (c, ox, oy) =>
    paintRichPlanks(c, ox, oy, 4104, '#7d2f28', '#a3443b', '#4d1915'),
  );
  paintTile(ctx, TILE.WOOD_BAMBOO, (c, ox, oy) =>
    paintRichPlanks(c, ox, oy, 4105, '#c4ba5c', '#ded681', '#857d36', true),
  );
  paintTile(ctx, TILE.WOOD_CEDAR, (c, ox, oy) =>
    paintRichPlanks(c, ox, oy, 4106, '#b86234', '#d47f50', '#783a1b'),
  );
  paintTile(ctx, TILE.WOOD_WHITEWASH, (c, ox, oy) =>
    paintRichPlanks(c, ox, oy, 4107, '#e6e0d5', '#f5f1e9', '#b8b0a2'),
  );
  paintTile(ctx, TILE.WOOD_TEAK, (c, ox, oy) =>
    paintRichPlanks(c, ox, oy, 4108, '#cc953d', '#e3b25d', '#875c1d'),
  );

  // Row 8: Patterned Designer Woods
  paintTile(ctx, TILE.WOOD_PARQUET, (c, ox, oy) => {
    const rand = mulberry32(4201);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const band = Math.floor((x + y) / 4) % 2;
        const seam = ((x + y) % 4 === 0) || ((x - y + 16) % 8 === 0);
        const n = (rand() - 0.5) * 10;
        if (seam) {
          px(c, ox, oy, x, y, '#6b4423');
        } else if (band === 0) {
          px(c, ox, oy, x, y, rgb(206 + n, 152 + n, 88 + n * 0.6));
        } else {
          px(c, ox, oy, x, y, rgb(166 + n, 112 + n, 60 + n * 0.6));
        }
      }
    }
  });

  paintTile(ctx, TILE.WOOD_CARVED, (c, ox, oy) => {
    paintRichPlanks(c, ox, oy, 4202, '#996538', '#b8824f', '#573519');
    // Outer frame bevel
    for (let i = 0; i < 16; i++) {
      px(c, ox, oy, i, 0, '#4f2f16'); px(c, ox, oy, i, 15, '#4f2f16');
      px(c, ox, oy, 0, i, '#4f2f16'); px(c, ox, oy, 15, i, '#4f2f16');
      if (i > 0 && i < 15) {
        px(c, ox, oy, i, 1, '#c99661'); px(c, ox, oy, 1, i, '#c99661');
        px(c, ox, oy, i, 14, '#6b4222'); px(c, ox, oy, 14, i, '#6b4222');
      }
    }
    // Center carved diamond inlay
    for (let y = 3; y <= 12; y++) {
      for (let x = 3; x <= 12; x++) {
        const manhattan = Math.abs(x - 7.5) + Math.abs(y - 7.5);
        if (manhattan <= 4.2 && manhattan >= 3.0) {
          px(c, ox, oy, x, y, '#e3be7a');
        } else if (manhattan < 2.2) {
          px(c, ox, oy, x, y, '#6e4321');
        }
      }
    }
    px(c, ox, oy, 7, 7, '#f2cf7e'); px(c, ox, oy, 8, 7, '#f2cf7e');
    px(c, ox, oy, 7, 8, '#f2cf7e'); px(c, ox, oy, 8, 8, '#f2cf7e');
  });

  paintTile(ctx, TILE.WOOD_CHECKER, (c, ox, oy) => {
    const rand = mulberry32(4203);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const cell = (Math.floor(x / 4) + Math.floor(y / 4)) % 2;
        const seam = x % 4 === 0 || y % 4 === 0;
        const n = (rand() - 0.5) * 9;
        if (seam) {
          px(c, ox, oy, x, y, '#472a16');
        } else if (cell === 0) {
          px(c, ox, oy, x, y, rgb(224 + n, 191 + n, 138 + n * 0.6));
        } else {
          px(c, ox, oy, x, y, rgb(118 + n, 72 + n, 40 + n * 0.6));
        }
      }
    }
  });

  paintTile(ctx, TILE.WOOD_CABIN, (c, ox, oy) => {
    const rand = mulberry32(4204);
    const stripes = ['#d9b689', '#a66e3f', '#82502c', '#c9935b'];
    for (let y = 0; y < 16; y++) {
      const band = Math.floor(y / 2);
      const isSeam = y % 2 === 0;
      const [br, bg, bb] = hexToRgb(stripes[band % stripes.length]);
      for (let x = 0; x < 16; x++) {
        const n = (rand() - 0.5) * 10;
        px(c, ox, oy, x, y, isSeam ? rgb(br - 24, bg - 20, bb - 16) : rgb(br + n, bg + n, bb + n));
      }
    }
  });

  paintTile(ctx, TILE.WOOD_TEAL, (c, ox, oy) =>
    paintRichPlanks(c, ox, oy, 4205, '#3d8f91', '#5eb3b5', '#235a5c'),
  );

  // City Pack Tiles: Road (black asphalt with bright white center dashed line!), Window Glass, Glowing Bulb, Door Modern
  paintTile(ctx, TILE.ROAD_TOP, (c, ox, oy) => {
    paintNoise(c, ox, oy, 4301, ['#1d2128', '#232830', '#191d24', '#282e38']);
    // Subtle crisp pale side shoulder curbs
    for (let y = 0; y < 16; y++) {
      px(c, ox, oy, 0, y, '#6a7280');
      px(c, ox, oy, 15, y, '#6a7280');
    }
    // Bold bright white dashed center lane stripe!
    for (let y = 2; y <= 13; y++) {
      if (y === 7 || y === 8) continue;
      px(c, ox, oy, 7, y, '#ffffff');
      px(c, ox, oy, 8, y, '#ffffff');
    }
  });

  paintTile(ctx, TILE.ROAD_SIDE, (c, ox, oy) => {
    paintNoise(c, ox, oy, 4302, ['#242933', '#2c323e', '#1e222b']);
    for (let x = 0; x < 16; x++) {
      px(c, ox, oy, x, 0, '#788291');
      px(c, ox, oy, x, 1, '#586170');
    }
  });

  paintTile(ctx, TILE.WINDOW_GLASS, (c, ox, oy) => {
    // Crystal-clear bright aqua window pane with shiny frame & specular streaks
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const frame = x === 0 || y === 0 || x === 15 || y === 15;
        const innerFrame = x === 1 || y === 1 || x === 14 || y === 14;
        const mullion = x === 7 || x === 8 || y === 7 || y === 8;
        if (frame) px(c, ox, oy, x, y, '#28323e');
        else if (innerFrame || mullion) px(c, ox, oy, x, y, '#4a5a6e');
        else px(c, ox, oy, x, y, (x + y) % 5 === 0 ? '#d8f8ff' : '#8ce4ff');
      }
    }
    // Glossy white window diagonal shine
    px(c, ox, oy, 3, 3, '#ffffff'); px(c, ox, oy, 4, 3, '#ffffff'); px(c, ox, oy, 3, 4, '#ffffff');
    px(c, ox, oy, 11, 10, '#ffffff'); px(c, ox, oy, 12, 10, '#ffffff');
    px(c, ox, oy, 10, 12, '#e8fbff');
  });

  paintTile(ctx, TILE.BULB, (c, ox, oy) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - 7.5, y - 7.5);
        if (d < 3.0) px(c, ox, oy, x, y, '#ffffff');
        else if (d < 5.5) px(c, ox, oy, x, y, '#fff475');
        else if (d < 7.5) px(c, ox, oy, x, y, '#ffd426');
        else px(c, ox, oy, x, y, '#f5b800');
      }
    }
  });

  paintTile(ctx, TILE.DOOR_MODERN, (c, ox, oy) => {
    const rand = mulberry32(4305);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const edge = x === 0 || x === 15 || y === 0 || y === 15;
        const slat = y % 4 === 0;
        const n = (rand() - 0.5) * 6;
        if (edge) px(c, ox, oy, x, y, '#1d2530');
        else if (slat) px(c, ox, oy, x, y, '#293545');
        else px(c, ox, oy, x, y, rgb(58 + n, 76 + n, 98 + n));
      }
    }
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.anisotropy = Math.max(1, Math.min(maxAnisotropy, 4));
  texture.needsUpdate = true;

  const icons = {} as Record<BlockId, string>;
  for (const def of Object.values(BLOCK_DEFS)) {
    if (def.id === BlockId.Air || def.id === BlockId.Bedrock || def.id === BlockId.Water) continue;
    icons[def.id] = renderIsometricIcon(canvas, def.id);
  }

  return { canvas, texture, icons };
}
