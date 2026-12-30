import React, { useEffect, useRef, useState } from 'react';
import { Home, Trees, X } from 'lucide-react';
import { MapSnapshot } from '../game/engine';
import { WATER_LEVEL } from '../game/world';

interface MapModalProps {
  mapData: MapSnapshot;
  onGoSpawn: () => void;
  onGoJungle: () => void;
  onClose: () => void;
}

export function MapModal({ mapData, onGoSpawn, onGoJungle, onClose }: MapModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<'village' | 'world'>('world');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 248;
    const isWorld = mode === 'world';
    const centerX = isWorld ? 115 : mapData.px;
    const centerZ = isWorld ? -78 : mapData.pz;
    const span = isWorld ? 560 : 76;
    const step = span / size;

    const img = ctx.createImageData(size, size);
    const data = img.data;
    const jc = mapData.jungleCenter;

    for (let py = 0; py < size; py++) {
      const wz = centerZ + (py - size / 2) * step;
      for (let px = 0; px < size; px++) {
        const wx = centerX + (px - size / 2) * step;
        const h = mapData.getHeight(Math.floor(wx), Math.floor(wz));
        const jDist = Math.hypot(wx - jc.x, wz - jc.z);
        const inJungle = jDist < jc.radius;

        let r = 98;
        let g = 166;
        let b = 62;
        if (h < WATER_LEVEL) {
          r = 44;
          g = 136;
          b = 212;
        } else if (inJungle) {
          const deep = Math.min(1, (jc.radius - jDist) / 36);
          r = Math.round(42 - deep * 24);
          g = Math.round(98 - deep * 44);
          b = Math.round(46 - deep * 22);
        } else if (h <= WATER_LEVEL + 1) {
          r = 222;
          g = 204;
          b = 142;
        } else if (h >= 21) {
          r = 236;
          g = 242;
          b = 248;
        } else if (h >= 18) {
          r = 134;
          g = 140;
          b = 148;
        } else {
          const shade = (h - WATER_LEVEL) * 4;
          r = Math.max(58, Math.min(130, 88 + shade));
          g = Math.max(115, Math.min(198, 152 + shade));
          b = Math.max(40, Math.min(90, 56 + shade * 0.4));
        }

        const idx = (py * size + px) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const toScreen = (wx: number, wz: number) => ({
      sx: size / 2 + (wx - centerX) / step,
      sy: size / 2 + (wz - centerZ) / step,
    });

    const drawLabel = (text: string, x: number, y: number, color: string, font: string) => {
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(10, 18, 14, 0.85)';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };

    // Dark Jungle boundary circle
    const jungleScreen = toScreen(jc.x, jc.z);
    ctx.strokeStyle = 'rgba(130, 230, 145, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(jungleScreen.sx, jungleScreen.sy, jc.radius / step, 0, Math.PI * 2);
    ctx.stroke();

    // Draw saved build pins
    for (const pin of mapData.buildPins) {
      const { sx, sy } = toScreen(pin.x, pin.z);
      if (sx < 2 || sx > size - 2 || sy < 2 || sy > size - 2) continue;
      ctx.fillStyle = '#38d6ff';
      ctx.fillRect(sx - 2.4, sy - 2.4, 4.8, 4.8);
    }

    // Draw animals before labels so text stays readable
    for (const a of mapData.animals) {
      const { sx, sy } = toScreen(a.x, a.z);
      if (sx < 2 || sx > size - 2 || sy < 2 || sy > size - 2) continue;
      ctx.fillStyle =
        a.kind === 'tiger' || a.kind === 'lion'
          ? '#ff9d2e'
          : a.kind === 'elephant'
            ? '#dce3eb'
            : a.kind === 'snake'
              ? '#5cf068'
              : a.kind === 'bear'
                ? '#a86b3c'
                : '#ff6b6b';
      ctx.beginPath();
      ctx.arc(sx, sy, isWorld ? 2.4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dark Jungle label (slightly above center dots in world view)
    if (isWorld) {
      drawLabel('DARK JUNGLE', jungleScreen.sx, jungleScreen.sy - 14, '#d4ffd8', 'bold 10px system-ui, sans-serif');
      drawLabel('Animal Pairs & Birds', jungleScreen.sx, jungleScreen.sy + 21, '#a3e8aa', 'bold 8.5px system-ui, sans-serif');
    } else if (jungleScreen.sx >= 10 && jungleScreen.sx <= size - 10 && jungleScreen.sy >= 10 && jungleScreen.sy <= size - 10) {
      drawLabel('DARK JUNGLE', jungleScreen.sx, jungleScreen.sy - 14, '#d4ffd8', 'bold 10px system-ui, sans-serif');
    }

    // Draw the 5 friends' houses (My House, Imran, Arjabul, Sabir, Soyeb)
    if (isWorld) {
      const { sx, sy } = toScreen(0, 0);
      ctx.fillStyle = '#e04f3e';
      ctx.fillRect(sx - 6, sy - 6, 12, 12);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(sx - 6, sy - 6, 12, 12);
      drawLabel('5-HOUSE VILLAGE', sx + 14, sy + 20, '#fff8c4', 'bold 10px system-ui, sans-serif');
    } else {
      for (const h of mapData.housePins) {
        const { sx, sy } = toScreen(h.x, h.z);
        if (sx < 4 || sx > size - 4 || sy < 4 || sy > size - 4) continue;
        ctx.fillStyle = '#e04f3e';
        ctx.fillRect(sx - 5, sy - 5, 10, 10);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(sx - 5, sy - 5, 10, 10);
        drawLabel(h.label.slice(0, 10), sx, sy - 8, '#fff9d6', 'bold 9.5px system-ui, sans-serif');
      }
    }

    // Draw player directional arrow
    const p = toScreen(mapData.px, mapData.pz);
    ctx.save();
    ctx.translate(p.sx, p.sy);
    ctx.rotate(-mapData.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.5, 6.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-6.5, 6.5);
    ctx.closePath();
    ctx.fillStyle = '#f7c948';
    ctx.fill();
    ctx.strokeStyle = '#182026';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }, [mapData, mode]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="World Map"
      onClick={onClose}
      className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#090f16]/68 p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[95%] w-full max-w-[300px] overflow-y-auto rounded-2xl border border-white/25 bg-[#131c26]/97 p-3 text-white shadow-[0_20px_50px_rgba(0,0,0,0.55)]"
      >
        <div className="flex items-center justify-between pb-2">
          <div>
            <h2 className="font-display text-base font-bold leading-tight">Endless World Map</h2>
            <p className="font-mono text-[10.5px] tabular-nums text-white/70">
              X {Math.floor(mapData.px)} · Z {Math.floor(mapData.pz)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close map"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-white/10 p-0.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setMode('world')}
            className={`cursor-pointer rounded-lg py-1 transition-colors ${
              mode === 'world' ? 'bg-[#f7c948] text-[#182026]' : 'text-white/75 hover:text-white'
            }`}
          >
            Full World
          </button>
          <button
            type="button"
            onClick={() => setMode('village')}
            className={`cursor-pointer rounded-lg py-1 transition-colors ${
              mode === 'village' ? 'bg-[#f7c948] text-[#182026]' : 'text-white/75 hover:text-white'
            }`}
          >
            Village View
          </button>
        </div>

        <canvas
          ref={canvasRef}
          width={248}
          height={248}
          className="mx-auto block aspect-square max-h-[192px] w-auto rounded-xl border border-white/20 shadow-inner"
        />

        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              onGoSpawn();
              onClose();
            }}
            className="flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#f7c948] px-2 text-[11px] font-extrabold text-[#182026] hover:bg-[#ffd65c]"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Village</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onGoJungle();
              onClose();
            }}
            className="flex min-h-[36px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#5ad16d]/60 bg-[#1e4d29] px-2 text-[11px] font-extrabold text-[#d4ffd8] hover:bg-[#276635]"
          >
            <Trees className="h-3.5 w-3.5" />
            <span>Dark Jungle</span>
          </button>
        </div>
      </div>
    </div>
  );
}
