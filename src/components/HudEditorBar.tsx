import React from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import {
  HUD_CONTROL_LABELS,
  HudControlConfig,
  HudControlId,
} from '../game/hudLayout';

interface HudEditorBarProps {
  selectedId: HudControlId;
  config: HudControlConfig;
  onChangeScale: (scale: number) => void;
  onChangeOpacity: (opacity: number) => void;
  onApplyOpacityAll: () => void;
  onResetAll: () => void;
  onCancel: () => void;
  onSave: () => void;
}

export function HudEditorBar({
  selectedId,
  config,
  onChangeScale,
  onChangeOpacity,
  onApplyOpacityAll,
  onResetAll,
  onCancel,
  onSave,
}: HudEditorBarProps) {
  return (
    <div
      style={{ touchAction: 'auto' }}
      className="pointer-events-auto absolute left-1/2 top-2.5 z-50 w-[min(640px,94%)] -translate-x-1/2 rounded-2xl border border-[#f7c948]/55 bg-[#101821]/94 px-3 py-2.5 text-white shadow-[0_14px_38px_rgba(0,0,0,0.55)]"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-[#f7c948] px-2 py-0.5 text-[11px] font-bold text-[#182026]">
            {HUD_CONTROL_LABELS[selectedId]}
          </span>
          <span className="hidden text-[11px] text-white/75 sm:inline">
            Drag any button to move
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onResetAll}
            className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 text-[11px] font-semibold text-white hover:bg-white/20"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 text-[11px] font-semibold text-white hover:bg-white/20"
          >
            <X className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </button>
          <button
            type="button"
            onClick={onSave}
            className="flex h-8 cursor-pointer items-center gap-1 rounded-lg bg-[#3db86a] px-3 text-[11px] font-bold text-white hover:bg-[#49c977]"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Save</span>
          </button>
        </div>
      </div>

      {/* Size & Opacity sliders for the selected button */}
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-center sm:gap-3">
        <div className="flex items-center gap-2">
          <span className="w-10 shrink-0 text-[11px] font-semibold text-white/85">
            Size
          </span>
          <input
            type="range"
            min={0.5}
            max={1.6}
            step={0.05}
            value={config.scale}
            onChange={(e) => onChangeScale(parseFloat(e.target.value))}
            className="h-2 flex-1 cursor-pointer appearance-none rounded-lg bg-white/20 accent-[#f7c948]"
          />
          <span className="w-9 shrink-0 text-right font-mono text-[11px] tabular-nums text-[#f7c948]">
            {Math.round(config.scale * 100)}%
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-12 shrink-0 text-[11px] font-semibold text-white/85">
            Opacity
          </span>
          <input
            type="range"
            min={0.2}
            max={1.0}
            step={0.05}
            value={config.opacity}
            onChange={(e) => onChangeOpacity(parseFloat(e.target.value))}
            className="h-2 flex-1 cursor-pointer appearance-none rounded-lg bg-white/20 accent-[#f7c948]"
          />
          <span className="w-9 shrink-0 text-right font-mono text-[11px] tabular-nums text-[#f7c948]">
            {Math.round(config.opacity * 100)}%
          </span>
        </div>

        <button
          type="button"
          onClick={onApplyOpacityAll}
          className="h-7 cursor-pointer rounded-lg border border-white/20 bg-white/10 px-2.5 text-[10px] font-semibold text-white/90 hover:bg-white/20"
        >
          Apply opacity all
        </button>
      </div>
    </div>
  );
}
