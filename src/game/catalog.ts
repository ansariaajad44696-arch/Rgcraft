export type CategoryId =
  | 'nature'
  | 'builder'
  | 'city'
  | 'rare'
  | 'christmas'
  | 'animals'
  | 'tech'
  | 'fun';

export interface CategoryDef {
  id: CategoryId;
  label: string;
  accent: string;
}

export const INVENTORY_CATEGORIES: CategoryDef[] = [
  { id: 'nature', label: 'Nature Pack', accent: '#69b34c' },
  { id: 'builder', label: 'Builder Pack', accent: '#c98a4b' },
  { id: 'city', label: 'City Pack', accent: '#ffcf4d' },
  { id: 'rare', label: 'Rare Items', accent: '#56c2f0' },
  { id: 'christmas', label: 'Christmas', accent: '#e05656' },
  { id: 'animals', label: 'Animals', accent: '#f2b84b' },
  { id: 'tech', label: 'Tech Pack', accent: '#5de0d0' },
  { id: 'fun', label: 'Fun Pack', accent: '#d972e6' },
];

export type AnimalKind =
  | 'chicken'
  | 'horse'
  | 'cat'
  | 'dog'
  | 'pig'
  | 'cow'
  | 'zebra'
  | 'tiger'
  | 'lion'
  | 'elephant'
  | 'snake'
  | 'panda'
  | 'bear';

export interface AnimalDef {
  kind: AnimalKind;
  name: string;
  swatch: string;
  accent: string;
}

export const ANIMAL_DEFS: AnimalDef[] = [
  { kind: 'chicken', name: 'Chicken', swatch: '#f5f2eb', accent: '#e04f3e' },
  { kind: 'horse', name: 'Horse', swatch: '#8f5d38', accent: '#3d281a' },
  { kind: 'cat', name: 'Cat', swatch: '#e69b4e', accent: '#f7dec0' },
  { kind: 'dog', name: 'Dog', swatch: '#c9a679', accent: '#5e442c' },
  { kind: 'pig', name: 'Pig', swatch: '#eda0aa', accent: '#f7c6cd' },
  { kind: 'cow', name: 'Cow', swatch: '#6d4b34', accent: '#ebe6dc' },
  { kind: 'zebra', name: 'Zebra', swatch: '#f2f2f2', accent: '#20242a' },
  { kind: 'tiger', name: 'Tiger', swatch: '#e8822a', accent: '#231e1b' },
  { kind: 'lion', name: 'Lion', swatch: '#d99e3b', accent: '#6e3d16' },
  { kind: 'elephant', name: 'Elephant', swatch: '#7e8691', accent: '#e6e8ec' },
  { kind: 'snake', name: 'Snake', swatch: '#3e8c45', accent: '#d9483b' },
  { kind: 'panda', name: 'Panda', swatch: '#f5f5f5', accent: '#1e2024' },
  { kind: 'bear', name: 'Bear', swatch: '#593b28', accent: '#8c664a' },
];

export type PropKind =
  | 'door'
  | 'door_cherry'
  | 'door_white'
  | 'door_modern'
  | 'table'
  | 'chair'
  | 'bed'
  | 'lamp'
  | 'street_light'
  | 'bulb'
  | 'stairs'
  | 'window_glass'
  | 'flower_red'
  | 'flower_yellow'
  | 'flower_blue'
  | 'bush'
  | 'fence'
  | 'chest'
  | 'tree_xmas'
  | 'snowman'
  | 'cake'
  | 'monitor'
  | 'speaker'
  | 'slab_wood';

export interface TileCoords {
  col: number;
  row: number;
}

export type SoundKind = 'grass' | 'dirt' | 'stone' | 'wood' | 'leaves' | 'water';

export enum BlockId {
  Air = 0,
  // Core Terrain / Nature Pack
  Grass = 1,
  Dirt = 2,
  Stone = 3,
  Wood = 4,
  Leaves = 5,
  Bedrock = 6,
  Sand = 7,
  Snow = 8,
  Water = 9,
  MossyStone = 10,
  Gravel = 11,
  Cactus = 12,
  FlowerRed = 13,
  FlowerYellow = 14,
  FlowerBlue = 15,
  Bush = 16,
  // Builder Pack
  Planks = 17,
  Brick = 18,
  Cobblestone = 19,
  Marble = 20,
  DarkSlate = 21,
  Glass = 22,
  RoofTile = 23,
  Bookshelf = 24,
  WoodDoor = 25,
  Table = 26,
  Chair = 27,
  Bed = 28,
  Lamp = 29,
  Fence = 30,
  WoodStep = 31,
  // Rare Items
  Gold = 32,
  Diamond = 33,
  Emerald = 34,
  Ruby = 35,
  Amethyst = 36,
  Obsidian = 37,
  GlowCrystal = 38,
  Chest = 39,
  PortalCore = 40,
  // Christmas
  XmasTree = 41,
  Snowman = 42,
  GiftRed = 43,
  GiftGreen = 44,
  GiftGold = 45,
  CandyCane = 46,
  Gingerbread = 47,
  IceBlock = 48,
  FairyLight = 49,
  // Tech Pack
  Steel = 50,
  SolarPanel = 51,
  Monitor = 52,
  Speaker = 53,
  NeonCyan = 54,
  NeonPink = 55,
  BatteryCore = 56,
  ControlPanel = 57,
  // Fun Pack (Colorful blocks + playful props)
  ColorRed = 58,
  ColorOrange = 59,
  ColorYellow = 60,
  ColorGreen = 61,
  ColorCyan = 62,
  ColorBlue = 63,
  ColorPurple = 64,
  ColorPink = 65,
  Rainbow = 66,
  Cake = 67,
  // Beautiful Wood Colors & Designer Patterns
  WoodWalnut = 68,
  WoodBirch = 69,
  WoodCherry = 70,
  WoodMahogany = 71,
  WoodBamboo = 72,
  WoodCedar = 73,
  WoodWhitewash = 74,
  WoodTeak = 75,
  WoodParquet = 76,
  WoodCarved = 77,
  WoodChecker = 78,
  WoodCabin = 79,
  WoodTeal = 80,
  CherryDoor = 81,
  WhiteDoor = 82,
  // City Pack Blocks
  Road = 83,
  WindowGlass = 84,
  Bulb = 85,
  ModernDoor = 86,
  Stairs = 87,
  StreetLight = 88,
}

export interface BlockDefinition {
  id: BlockId;
  name: string;
  category?: CategoryId;
  extraCategories?: CategoryId[];
  breakable: boolean;
  solid: boolean;
  liquid?: boolean;
  transparent?: boolean;
  emissive?: boolean;
  sound: SoundKind;
  particleColor: string;
  prop?: PropKind;
  tiles: {
    top: TileCoords;
    side: TileCoords;
    bottom: TileCoords;
  };
}

export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 10;
export const TILE_SIZE = 16;

// Helper shorthand for atlas coordinates
const t = (col: number, row: number): TileCoords => ({ col, row });

export const TILE = {
  GRASS_TOP: t(0, 0),
  GRASS_SIDE: t(1, 0),
  DIRT: t(2, 0),
  STONE: t(3, 0),
  WOOD_SIDE: t(4, 0),
  WOOD_TOP: t(5, 0),
  LEAVES: t(6, 0),
  BEDROCK: t(7, 0),

  SAND: t(0, 1),
  SNOW_TOP: t(1, 1),
  SNOW_SIDE: t(2, 1),
  WATER: t(3, 1),
  MOSSY: t(4, 1),
  GRAVEL: t(5, 1),
  CACTUS: t(6, 1),
  PLANKS: t(7, 1),

  BRICK: t(0, 2),
  COBBLE: t(1, 2),
  MARBLE: t(2, 2),
  DARK_SLATE: t(3, 2),
  GLASS: t(4, 2),
  ROOF: t(5, 2),
  BOOKSHELF: t(6, 2),
  GOLD: t(7, 2),

  DIAMOND: t(0, 3),
  EMERALD: t(1, 3),
  RUBY: t(2, 3),
  AMETHYST: t(3, 3),
  OBSIDIAN: t(4, 3),
  GLOW: t(5, 3),
  PORTAL: t(6, 3),
  ICE: t(7, 3),

  GIFT_RED: t(0, 4),
  GIFT_GREEN: t(1, 4),
  GIFT_GOLD: t(2, 4),
  CANDY: t(3, 4),
  GINGER: t(4, 4),
  FAIRY: t(5, 4),
  STEEL: t(6, 4),
  SOLAR: t(7, 4),

  NEON_CYAN: t(0, 5),
  NEON_PINK: t(1, 5),
  BATTERY: t(2, 5),
  CONSOLE: t(3, 5),
  RAINBOW: t(4, 5),
  FABRIC_RED: t(5, 5),
  WHITE_WOOL: t(6, 5),
  DARK_WOOD: t(7, 5),

  COL_RED: t(0, 6),
  COL_ORANGE: t(1, 6),
  COL_YELLOW: t(2, 6),
  COL_GREEN: t(3, 6),
  COL_CYAN: t(4, 6),
  COL_BLUE: t(5, 6),
  COL_PURPLE: t(6, 6),
  COL_PINK: t(7, 6),

  // Row 7: Designer Wood Colors
  WOOD_WALNUT: t(0, 7),
  WOOD_BIRCH: t(1, 7),
  WOOD_CHERRY: t(2, 7),
  WOOD_MAHOGANY: t(3, 7),
  WOOD_BAMBOO: t(4, 7),
  WOOD_CEDAR: t(5, 7),
  WOOD_WHITEWASH: t(6, 7),
  WOOD_TEAK: t(7, 7),

  // Row 8: Patterned Designer Woods & City Tiles
  WOOD_PARQUET: t(0, 8),
  WOOD_CARVED: t(1, 8),
  WOOD_CHECKER: t(2, 8),
  WOOD_CABIN: t(3, 8),
  WOOD_TEAL: t(4, 8),
  ROAD_TOP: t(5, 8),
  WINDOW_GLASS: t(6, 8),
  BULB: t(7, 8),

  // Row 9: Extra City Tiles
  DOOR_MODERN: t(0, 9),
  ROAD_SIDE: t(1, 9),
} as const;

const cube = (tile: TileCoords) => ({ top: tile, side: tile, bottom: tile });

export const BLOCK_DEFS: Record<BlockId, BlockDefinition> = {
  [BlockId.Air]: { id: BlockId.Air, name: 'Air', breakable: false, solid: false, sound: 'dirt', particleColor: '#fff', tiles: cube(TILE.DIRT) },
  [BlockId.Grass]: { id: BlockId.Grass, name: 'Grass', category: 'nature', breakable: true, solid: true, sound: 'grass', particleColor: '#69a63a', tiles: { top: TILE.GRASS_TOP, side: TILE.GRASS_SIDE, bottom: TILE.DIRT } },
  [BlockId.Dirt]: { id: BlockId.Dirt, name: 'Dirt', category: 'nature', breakable: true, solid: true, sound: 'dirt', particleColor: '#8d5f3c', tiles: cube(TILE.DIRT) },
  [BlockId.Stone]: { id: BlockId.Stone, name: 'Stone', category: 'nature', breakable: true, solid: true, sound: 'stone', particleColor: '#858a90', tiles: cube(TILE.STONE) },
  [BlockId.Wood]: { id: BlockId.Wood, name: 'Oak Log', category: 'nature', breakable: true, solid: true, sound: 'wood', particleColor: '#9f7141', tiles: { top: TILE.WOOD_TOP, side: TILE.WOOD_SIDE, bottom: TILE.WOOD_TOP } },
  [BlockId.Leaves]: { id: BlockId.Leaves, name: 'Leaves', category: 'nature', breakable: true, solid: true, sound: 'leaves', particleColor: '#4a8532', tiles: cube(TILE.LEAVES) },
  [BlockId.Bedrock]: { id: BlockId.Bedrock, name: 'Bedrock', breakable: false, solid: true, sound: 'stone', particleColor: '#3f434a', tiles: cube(TILE.BEDROCK) },
  [BlockId.Sand]: { id: BlockId.Sand, name: 'Sand', category: 'nature', breakable: true, solid: true, sound: 'dirt', particleColor: '#dfd09c', tiles: cube(TILE.SAND) },
  [BlockId.Snow]: { id: BlockId.Snow, name: 'Snow', category: 'nature', breakable: true, solid: true, sound: 'grass', particleColor: '#eef4fa', tiles: { top: TILE.SNOW_TOP, side: TILE.SNOW_SIDE, bottom: TILE.STONE } },
  [BlockId.Water]: { id: BlockId.Water, name: 'Water', breakable: false, solid: false, liquid: true, sound: 'water', particleColor: '#3c9ee0', tiles: cube(TILE.WATER) },
  [BlockId.MossyStone]: { id: BlockId.MossyStone, name: 'Moss Stone', category: 'nature', breakable: true, solid: true, sound: 'stone', particleColor: '#6d8a64', tiles: cube(TILE.MOSSY) },
  [BlockId.Gravel]: { id: BlockId.Gravel, name: 'Gravel', category: 'nature', breakable: true, solid: true, sound: 'stone', particleColor: '#928e8a', tiles: cube(TILE.GRAVEL) },
  [BlockId.Cactus]: { id: BlockId.Cactus, name: 'Cactus', category: 'nature', breakable: true, solid: true, sound: 'leaves', particleColor: '#4b8f38', tiles: cube(TILE.CACTUS) },
  [BlockId.FlowerRed]: { id: BlockId.FlowerRed, name: 'Red Flower', category: 'nature', breakable: true, solid: false, sound: 'leaves', particleColor: '#e64949', prop: 'flower_red', tiles: cube(TILE.COL_RED) },
  [BlockId.FlowerYellow]: { id: BlockId.FlowerYellow, name: 'Sunflower', category: 'nature', breakable: true, solid: false, sound: 'leaves', particleColor: '#f5cb3d', prop: 'flower_yellow', tiles: cube(TILE.COL_YELLOW) },
  [BlockId.FlowerBlue]: { id: BlockId.FlowerBlue, name: 'Bluebell', category: 'nature', breakable: true, solid: false, sound: 'leaves', particleColor: '#569ef5', prop: 'flower_blue', tiles: cube(TILE.COL_BLUE) },
  [BlockId.Bush]: { id: BlockId.Bush, name: 'Bush', category: 'nature', breakable: true, solid: true, sound: 'leaves', particleColor: '#457c2d', prop: 'bush', tiles: cube(TILE.LEAVES) },

  // Builder Pack
  [BlockId.Planks]: { id: BlockId.Planks, name: 'Planks', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#b98d59', tiles: cube(TILE.PLANKS) },
  [BlockId.Brick]: { id: BlockId.Brick, name: 'Brick', category: 'builder', extraCategories: ['city'], breakable: true, solid: true, sound: 'stone', particleColor: '#d14b3d', tiles: cube(TILE.BRICK) },
  [BlockId.Cobblestone]: { id: BlockId.Cobblestone, name: 'Cobble', category: 'builder', breakable: true, solid: true, sound: 'stone', particleColor: '#7d8084', tiles: cube(TILE.COBBLE) },
  [BlockId.Marble]: { id: BlockId.Marble, name: 'Marble', category: 'builder', breakable: true, solid: true, sound: 'stone', particleColor: '#f2f0eb', tiles: cube(TILE.MARBLE) },
  [BlockId.DarkSlate]: { id: BlockId.DarkSlate, name: 'Dark Slate', category: 'builder', breakable: true, solid: true, sound: 'stone', particleColor: '#3f4550', tiles: cube(TILE.DARK_SLATE) },
  [BlockId.Glass]: { id: BlockId.Glass, name: 'Glass', category: 'builder', extraCategories: ['city'], breakable: true, solid: true, transparent: true, sound: 'stone', particleColor: '#a6e8ff', tiles: cube(TILE.GLASS) },
  [BlockId.RoofTile]: { id: BlockId.RoofTile, name: 'Red Roof', category: 'builder', extraCategories: ['city'], breakable: true, solid: true, sound: 'stone', particleColor: '#e03c2d', tiles: cube(TILE.ROOF) },
  [BlockId.Bookshelf]: { id: BlockId.Bookshelf, name: 'Bookshelf', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#9c7144', tiles: { top: TILE.PLANKS, side: TILE.BOOKSHELF, bottom: TILE.PLANKS } },
  [BlockId.WoodDoor]: { id: BlockId.WoodDoor, name: 'Wood Door', category: 'builder', extraCategories: ['city'], breakable: true, solid: true, sound: 'wood', particleColor: '#8d5b32', prop: 'door', tiles: cube(TILE.DARK_WOOD) },
  [BlockId.Table]: { id: BlockId.Table, name: 'Table', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#b07f4c', prop: 'table', tiles: cube(TILE.PLANKS) },
  [BlockId.Chair]: { id: BlockId.Chair, name: 'Chair', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#a67443', prop: 'chair', tiles: cube(TILE.DARK_WOOD) },
  [BlockId.Bed]: { id: BlockId.Bed, name: 'Bed', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#d94d4d', prop: 'bed', tiles: cube(TILE.FABRIC_RED) },
  [BlockId.Lamp]: { id: BlockId.Lamp, name: 'Lamp', category: 'builder', extraCategories: ['city'], breakable: true, solid: false, emissive: true, sound: 'stone', particleColor: '#ffe07d', prop: 'lamp', tiles: cube(TILE.GLOW) },
  [BlockId.Fence]: { id: BlockId.Fence, name: 'Fence', category: 'builder', extraCategories: ['city'], breakable: true, solid: true, sound: 'wood', particleColor: '#a67948', prop: 'fence', tiles: cube(TILE.PLANKS) },
  [BlockId.WoodStep]: { id: BlockId.WoodStep, name: 'Wood Slab', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#b88c58', prop: 'slab_wood', tiles: cube(TILE.PLANKS) },

  // Rare Items
  [BlockId.Gold]: { id: BlockId.Gold, name: 'Gold Block', category: 'rare', breakable: true, solid: true, sound: 'stone', particleColor: '#f2c335', tiles: cube(TILE.GOLD) },
  [BlockId.Diamond]: { id: BlockId.Diamond, name: 'Diamond', category: 'rare', breakable: true, solid: true, sound: 'stone', particleColor: '#56e2f5', tiles: cube(TILE.DIAMOND) },
  [BlockId.Emerald]: { id: BlockId.Emerald, name: 'Emerald', category: 'rare', breakable: true, solid: true, sound: 'stone', particleColor: '#37c96b', tiles: cube(TILE.EMERALD) },
  [BlockId.Ruby]: { id: BlockId.Ruby, name: 'Ruby', category: 'rare', breakable: true, solid: true, sound: 'stone', particleColor: '#e03e52', tiles: cube(TILE.RUBY) },
  [BlockId.Amethyst]: { id: BlockId.Amethyst, name: 'Amethyst', category: 'rare', breakable: true, solid: true, sound: 'stone', particleColor: '#a662e8', tiles: cube(TILE.AMETHYST) },
  [BlockId.Obsidian]: { id: BlockId.Obsidian, name: 'Obsidian', category: 'rare', breakable: true, solid: true, sound: 'stone', particleColor: '#2a1f3d', tiles: cube(TILE.OBSIDIAN) },
  [BlockId.GlowCrystal]: { id: BlockId.GlowCrystal, name: 'Glow Block', category: 'rare', breakable: true, solid: true, sound: 'stone', particleColor: '#ffe48a', tiles: cube(TILE.GLOW) },
  [BlockId.Chest]: { id: BlockId.Chest, name: 'Chest', category: 'rare', breakable: true, solid: true, sound: 'wood', particleColor: '#b87d39', prop: 'chest', tiles: cube(TILE.DARK_WOOD) },
  [BlockId.PortalCore]: { id: BlockId.PortalCore, name: 'Portal Core', category: 'rare', breakable: true, solid: true, sound: 'stone', particleColor: '#8d5ef2', tiles: cube(TILE.PORTAL) },

  // Christmas Pack
  [BlockId.XmasTree]: { id: BlockId.XmasTree, name: 'Xmas Tree', category: 'christmas', breakable: true, solid: true, sound: 'leaves', particleColor: '#2f7a3e', prop: 'tree_xmas', tiles: cube(TILE.LEAVES) },
  [BlockId.Snowman]: { id: BlockId.Snowman, name: 'Snowman', category: 'christmas', breakable: true, solid: true, sound: 'grass', particleColor: '#f2f6fa', prop: 'snowman', tiles: cube(TILE.SNOW_TOP) },
  [BlockId.GiftRed]: { id: BlockId.GiftRed, name: 'Red Gift', category: 'christmas', breakable: true, solid: true, sound: 'wood', particleColor: '#de4545', tiles: cube(TILE.GIFT_RED) },
  [BlockId.GiftGreen]: { id: BlockId.GiftGreen, name: 'Green Gift', category: 'christmas', breakable: true, solid: true, sound: 'wood', particleColor: '#369e4d', tiles: cube(TILE.GIFT_GREEN) },
  [BlockId.GiftGold]: { id: BlockId.GiftGold, name: 'Gold Gift', category: 'christmas', breakable: true, solid: true, sound: 'wood', particleColor: '#f0c243', tiles: cube(TILE.GIFT_GOLD) },
  [BlockId.CandyCane]: { id: BlockId.CandyCane, name: 'Candy Block', category: 'christmas', breakable: true, solid: true, sound: 'stone', particleColor: '#f26666', tiles: cube(TILE.CANDY) },
  [BlockId.Gingerbread]: { id: BlockId.Gingerbread, name: 'Gingerbread', category: 'christmas', breakable: true, solid: true, sound: 'wood', particleColor: '#a66838', tiles: cube(TILE.GINGER) },
  [BlockId.IceBlock]: { id: BlockId.IceBlock, name: 'Ice Crystal', category: 'christmas', breakable: true, solid: true, sound: 'stone', particleColor: '#98daf7', tiles: cube(TILE.ICE) },
  [BlockId.FairyLight]: { id: BlockId.FairyLight, name: 'Fairy Lamp', category: 'christmas', breakable: true, solid: true, sound: 'stone', particleColor: '#ffe994', tiles: cube(TILE.FAIRY) },

  // Tech Pack
  [BlockId.Steel]: { id: BlockId.Steel, name: 'Steel Plate', category: 'tech', breakable: true, solid: true, sound: 'stone', particleColor: '#9aa4b0', tiles: cube(TILE.STEEL) },
  [BlockId.SolarPanel]: { id: BlockId.SolarPanel, name: 'Solar Panel', category: 'tech', breakable: true, solid: true, sound: 'stone', particleColor: '#36588c', tiles: { top: TILE.SOLAR, side: TILE.STEEL, bottom: TILE.STEEL } },
  [BlockId.Monitor]: { id: BlockId.Monitor, name: 'Monitor', category: 'tech', breakable: true, solid: true, sound: 'stone', particleColor: '#48c9f0', prop: 'monitor', tiles: cube(TILE.STEEL) },
  [BlockId.Speaker]: { id: BlockId.Speaker, name: 'Speaker', category: 'tech', breakable: true, solid: true, sound: 'wood', particleColor: '#323740', prop: 'speaker', tiles: cube(TILE.DARK_SLATE) },
  [BlockId.NeonCyan]: { id: BlockId.NeonCyan, name: 'Neon Cyan', category: 'tech', breakable: true, solid: true, sound: 'stone', particleColor: '#3cebf5', tiles: cube(TILE.NEON_CYAN) },
  [BlockId.NeonPink]: { id: BlockId.NeonPink, name: 'Neon Pink', category: 'tech', breakable: true, solid: true, sound: 'stone', particleColor: '#f554b8', tiles: cube(TILE.NEON_PINK) },
  [BlockId.BatteryCore]: { id: BlockId.BatteryCore, name: 'Power Core', category: 'tech', breakable: true, solid: true, sound: 'stone', particleColor: '#56e87c', tiles: cube(TILE.BATTERY) },
  [BlockId.ControlPanel]: { id: BlockId.ControlPanel, name: 'Console', category: 'tech', breakable: true, solid: true, sound: 'stone', particleColor: '#4e5968', tiles: { top: TILE.CONSOLE, side: TILE.STEEL, bottom: TILE.STEEL } },

  // Fun Pack
  [BlockId.ColorRed]: { id: BlockId.ColorRed, name: 'Red Block', category: 'fun', breakable: true, solid: true, sound: 'wood', particleColor: '#e64d4d', tiles: cube(TILE.COL_RED) },
  [BlockId.ColorOrange]: { id: BlockId.ColorOrange, name: 'Orange', category: 'fun', breakable: true, solid: true, sound: 'wood', particleColor: '#f28c33', tiles: cube(TILE.COL_ORANGE) },
  [BlockId.ColorYellow]: { id: BlockId.ColorYellow, name: 'Yellow', category: 'fun', breakable: true, solid: true, sound: 'wood', particleColor: '#f2d33b', tiles: cube(TILE.COL_YELLOW) },
  [BlockId.ColorGreen]: { id: BlockId.ColorGreen, name: 'Green', category: 'fun', breakable: true, solid: true, sound: 'wood', particleColor: '#52c45a', tiles: cube(TILE.COL_GREEN) },
  [BlockId.ColorCyan]: { id: BlockId.ColorCyan, name: 'Cyan', category: 'fun', breakable: true, solid: true, sound: 'wood', particleColor: '#3ec7e0', tiles: cube(TILE.COL_CYAN) },
  [BlockId.ColorBlue]: { id: BlockId.ColorBlue, name: 'Blue', category: 'fun', breakable: true, solid: true, sound: 'wood', particleColor: '#467ae8', tiles: cube(TILE.COL_BLUE) },
  [BlockId.ColorPurple]: { id: BlockId.ColorPurple, name: 'Purple', category: 'fun', breakable: true, solid: true, sound: 'wood', particleColor: '#8d56e0', tiles: cube(TILE.COL_PURPLE) },
  [BlockId.ColorPink]: { id: BlockId.ColorPink, name: 'Pink', category: 'fun', breakable: true, solid: true, sound: 'wood', particleColor: '#eb6cb7', tiles: cube(TILE.COL_PINK) },
  [BlockId.Rainbow]: { id: BlockId.Rainbow, name: 'Rainbow', category: 'fun', breakable: true, solid: true, sound: 'wood', particleColor: '#f28cd2', tiles: cube(TILE.RAINBOW) },
  [BlockId.Cake]: { id: BlockId.Cake, name: 'Cake', category: 'fun', breakable: true, solid: true, sound: 'grass', particleColor: '#f7d9e3', prop: 'cake', tiles: cube(TILE.WHITE_WOOL) },

  // Beautiful Wood Colors & Designer Patterns (Builder Pack)
  [BlockId.WoodWalnut]: { id: BlockId.WoodWalnut, name: 'Dark Walnut', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#5c3822', tiles: cube(TILE.WOOD_WALNUT) },
  [BlockId.WoodBirch]: { id: BlockId.WoodBirch, name: 'Birch Wood', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#e2cba5', tiles: cube(TILE.WOOD_BIRCH) },
  [BlockId.WoodCherry]: { id: BlockId.WoodCherry, name: 'Cherry Wood', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#c97b6d', tiles: cube(TILE.WOOD_CHERRY) },
  [BlockId.WoodMahogany]: { id: BlockId.WoodMahogany, name: 'Mahogany', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#7a2e28', tiles: cube(TILE.WOOD_MAHOGANY) },
  [BlockId.WoodBamboo]: { id: BlockId.WoodBamboo, name: 'Bamboo Wood', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#c4b85e', tiles: cube(TILE.WOOD_BAMBOO) },
  [BlockId.WoodCedar]: { id: BlockId.WoodCedar, name: 'Cedar Wood', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#b56235', tiles: cube(TILE.WOOD_CEDAR) },
  [BlockId.WoodWhitewash]: { id: BlockId.WoodWhitewash, name: 'Whitewash', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#e8e2d8', tiles: cube(TILE.WOOD_WHITEWASH) },
  [BlockId.WoodTeak]: { id: BlockId.WoodTeak, name: 'Golden Teak', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#c9933c', tiles: cube(TILE.WOOD_TEAK) },
  [BlockId.WoodParquet]: { id: BlockId.WoodParquet, name: 'Parquet', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#b88248', tiles: cube(TILE.WOOD_PARQUET) },
  [BlockId.WoodCarved]: { id: BlockId.WoodCarved, name: 'Carved Wood', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#8d5b32', tiles: cube(TILE.WOOD_CARVED) },
  [BlockId.WoodChecker]: { id: BlockId.WoodChecker, name: 'Inlay Wood', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#9e7045', tiles: cube(TILE.WOOD_CHECKER) },
  [BlockId.WoodCabin]: { id: BlockId.WoodCabin, name: 'Cabin Wood', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#a67242', tiles: cube(TILE.WOOD_CABIN) },
  [BlockId.WoodTeal]: { id: BlockId.WoodTeal, name: 'Teal Wood', category: 'builder', breakable: true, solid: true, sound: 'wood', particleColor: '#3f8c8f', tiles: cube(TILE.WOOD_TEAL) },
  [BlockId.CherryDoor]: { id: BlockId.CherryDoor, name: 'Cherry Door', category: 'builder', extraCategories: ['city'], breakable: true, solid: true, sound: 'wood', particleColor: '#b8685c', prop: 'door_cherry', tiles: cube(TILE.WOOD_CHERRY) },
  [BlockId.WhiteDoor]: { id: BlockId.WhiteDoor, name: 'White Door', category: 'builder', extraCategories: ['city'], breakable: true, solid: true, sound: 'wood', particleColor: '#e8e2d8', prop: 'door_white', tiles: cube(TILE.WOOD_WHITEWASH) },

  // City Pack Blocks
  [BlockId.Road]: { id: BlockId.Road, name: 'Black Block', category: 'city', breakable: true, solid: true, sound: 'stone', particleColor: '#252930', tiles: { top: TILE.ROAD_TOP, side: TILE.ROAD_SIDE, bottom: TILE.DARK_SLATE } },
  [BlockId.WindowGlass]: { id: BlockId.WindowGlass, name: 'Window Glass', category: 'city', extraCategories: ['builder'], breakable: true, solid: true, transparent: true, sound: 'stone', particleColor: '#b8f0ff', prop: 'window_glass', tiles: cube(TILE.WINDOW_GLASS) },
  [BlockId.Bulb]: { id: BlockId.Bulb, name: 'Bulb', category: 'city', extraCategories: ['builder'], breakable: true, solid: false, emissive: true, sound: 'stone', particleColor: '#ffe94d', prop: 'bulb', tiles: cube(TILE.BULB) },
  [BlockId.ModernDoor]: { id: BlockId.ModernDoor, name: 'Glass Door', category: 'city', extraCategories: ['builder'], breakable: true, solid: true, sound: 'wood', particleColor: '#2d3b4d', prop: 'door_modern', tiles: cube(TILE.DOOR_MODERN) },
  [BlockId.Stairs]: { id: BlockId.Stairs, name: 'Stairs', category: 'city', extraCategories: ['builder'], breakable: true, solid: true, sound: 'stone', particleColor: '#d0d5dc', prop: 'stairs', tiles: cube(TILE.MARBLE) },
  [BlockId.StreetLight]: { id: BlockId.StreetLight, name: 'Light', category: 'city', breakable: true, solid: false, emissive: true, sound: 'stone', particleColor: '#ffea66', prop: 'street_light', tiles: cube(TILE.BULB) },
};

export const DEFAULT_HOTBAR_BLOCKS: BlockId[] = [
  BlockId.Grass,
  BlockId.Brick,
  BlockId.RoofTile,
  BlockId.Road,
  BlockId.WindowGlass,
  BlockId.WoodDoor,
  BlockId.ModernDoor,
  BlockId.Bulb,
];

export function getBlocksForCategory(cat: CategoryId): BlockDefinition[] {
  return Object.values(BLOCK_DEFS).filter(
    (b) => b.category === cat || (b.extraCategories?.includes(cat) ?? false),
  );
}

export function isDoorBlock(id: BlockId): boolean {
  return (
    id === BlockId.WoodDoor ||
    id === BlockId.CherryDoor ||
    id === BlockId.WhiteDoor ||
    id === BlockId.ModernDoor
  );
}

export function isWindowBlock(id: BlockId): boolean {
  return id === BlockId.WindowGlass;
}

export function isOpenableBlock(id: BlockId): boolean {
  return isDoorBlock(id) || isWindowBlock(id);
}

export function isSolidBlock(id: BlockId): boolean {
  const def = BLOCK_DEFS[id];
  return def ? def.solid : false;
}

export function isTargetableBlock(id: BlockId): boolean {
  return id !== BlockId.Air && id !== BlockId.Water;
}

export function isTransparentBlock(id: BlockId): boolean {
  const def = BLOCK_DEFS[id];
  return Boolean(def?.transparent);
}
