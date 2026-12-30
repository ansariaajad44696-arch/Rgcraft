export type HudControlId =
  | 'joystick'
  | 'jump'
  | 'break'
  | 'build'
  | 'multi'
  | 'map'
  | 'camera'
  | 'dayNight'
  | 'settings'
  | 'hotbar'
  | 'inventory';

export interface HudControlConfig {
  x: number; // normalized 0..1 center X in stage
  y: number; // normalized 0..1 center Y in stage
  scale: number; // 0.5..1.6
  opacity: number; // 0.2..1.0
}

export type HudLayout = Record<HudControlId, HudControlConfig>;

export const HUD_CONTROL_LABELS: Record<HudControlId, string> = {
  joystick: 'Walk Joystick',
  jump: 'Jump Button',
  break: 'Break Button',
  build: 'Build Button',
  multi: 'Rooms / Multiplayer',
  map: 'Map Button',
  camera: 'Camera 1P/3P',
  dayNight: 'Day / Night',
  settings: 'Settings',
  hotbar: 'Hotbar (8 Slots)',
  inventory: 'Inventory Grid',
};

export const HUD_CONTROL_IDS: HudControlId[] = [
  'joystick',
  'jump',
  'break',
  'build',
  'multi',
  'map',
  'camera',
  'dayNight',
  'settings',
  'hotbar',
  'inventory',
];

export const DEFAULT_HUD_LAYOUT: HudLayout = {
  joystick: { x: 0.095, y: 0.56, scale: 0.92, opacity: 0.9 },
  jump: { x: 0.915, y: 0.49, scale: 1.0, opacity: 0.95 },
  break: { x: 0.915, y: 0.72, scale: 1.0, opacity: 0.92 },
  build: { x: 0.81, y: 0.70, scale: 1.0, opacity: 0.92 },
  multi: { x: 0.58, y: 0.08, scale: 1.0, opacity: 0.9 },
  map: { x: 0.69, y: 0.08, scale: 1.0, opacity: 0.9 },
  camera: { x: 0.80, y: 0.08, scale: 1.0, opacity: 0.9 },
  dayNight: { x: 0.88, y: 0.08, scale: 1.0, opacity: 0.9 },
  settings: { x: 0.95, y: 0.08, scale: 1.0, opacity: 0.9 },
  hotbar: { x: 0.39, y: 0.90, scale: 1.0, opacity: 0.95 },
  inventory: { x: 0.78, y: 0.90, scale: 1.0, opacity: 0.95 },
};

const STORAGE_KEY = 'blockfield_hud_layout_v4';

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function cloneHudLayout(layout: HudLayout): HudLayout {
  const out = {} as HudLayout;
  for (const id of HUD_CONTROL_IDS) {
    out[id] = { ...layout[id] };
  }
  return out;
}

export function loadHudLayout(): HudLayout {
  const base = cloneHudLayout(DEFAULT_HUD_LAYOUT);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<Record<HudControlId, Partial<HudControlConfig>>>;
    for (const id of HUD_CONTROL_IDS) {
      const entry = parsed[id];
      if (!entry) continue;
      if (typeof entry.x === 'number') base[id].x = clamp(entry.x, 0.04, 0.96);
      if (typeof entry.y === 'number') base[id].y = clamp(entry.y, 0.05, 0.95);
      if (typeof entry.scale === 'number') base[id].scale = clamp(entry.scale, 0.5, 1.6);
      if (typeof entry.opacity === 'number') base[id].opacity = clamp(entry.opacity, 0.2, 1.0);
    }
    return base;
  } catch {
    return base;
  }
}

export function saveHudLayout(layout: HudLayout): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layout));
  } catch {
    // Ignore storage quota issues
  }
}
