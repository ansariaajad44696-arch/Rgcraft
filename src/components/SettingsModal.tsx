import React, { useState } from 'react';
import { LogOut, Move, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { GameSettings, GraphicsQuality } from '../game/engine';
import type { AuthAccountSummary } from './LoginScreen';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (partial: Partial<GameSettings>) => void;
  onOpenHudEditor: () => void;
  onApplyOpacityAll: (opacity: number) => void;
  onResetWorld: () => void;
  onClose: () => void;
  showTouchControls: boolean;
  onToggleTouchControls: () => void;
  authAccount?: AuthAccountSummary | null;
  onLogout?: () => void;
}

const QUALITY_OPTIONS: Array<{ id: GraphicsQuality; label: string }> = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];

export function SettingsModal({
  settings,
  onUpdate,
  onOpenHudEditor,
  onApplyOpacityAll,
  onResetWorld,
  onClose,
  showTouchControls,
  onToggleTouchControls,
  authAccount,
  onLogout,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
      className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#090f16]/65 p-3"
      onClick={onClose}
    >
      <div
        style={{ touchAction: 'pan-y' }}
        className="max-h-[92%] w-full max-w-md overflow-y-auto rounded-2xl border border-white/20 bg-[#131b24]/96 p-4 text-white shadow-[0_20px_48px_rgba(0,0,0,0.5)] sm:p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold tracking-tight leading-tight">Settings</h2>
            {authAccount && (
              <p className="truncate font-mono text-[10px] text-white/60">
                {authAccount.displayName} · ID: {authAccount.uid}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {authAccount && onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-[#e05252]/55 bg-[#e05252]/20 px-2.5 text-[11px] font-bold text-[#ffd1cc] hover:bg-[#e05252]/38"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Logout</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/85 hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-3.5 space-y-3.5">
          {/* Primary CTA: Drag & Resize Every Button */}
          <button
            type="button"
            onClick={onOpenHudEditor}
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#f7c948]/60 bg-[#f7c948] text-sm font-bold text-[#182026] shadow-sm transition-colors hover:bg-[#ffd65c]"
          >
            <Move className="h-4 w-4" />
            <span>Customize HUD (Move &amp; Resize Buttons)</span>
          </button>

          {/* Camera Sensitivity */}
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-white/90">
              <span>Camera Sensitivity</span>
              <span className="font-mono tabular-nums text-[#f7c948]">
                {settings.sensitivity.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={2.2}
              step={0.1}
              value={settings.sensitivity}
              onChange={(e) => onUpdate({ sensitivity: parseFloat(e.target.value) })}
              className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-white/20 accent-[#f7c948]"
            />
          </div>

          {/* Button Opacity */}
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-white/90">
              <span>Button Opacity</span>
              <span className="font-mono tabular-nums text-[#f7c948]">
                {Math.round(settings.controlsOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1.0}
              step={0.05}
              value={settings.controlsOpacity}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                onUpdate({ controlsOpacity: v });
                onApplyOpacityAll(v);
              }}
              className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-white/20 accent-[#f7c948]"
            />
          </div>

          {/* Controls Size */}
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-white/90">
              <span>Global Controls Size</span>
              <span className="font-mono tabular-nums text-[#f7c948]">
                {Math.round(settings.controlsSize * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.8}
              max={1.3}
              step={0.05}
              value={settings.controlsSize}
              onChange={(e) => onUpdate({ controlsSize: parseFloat(e.target.value) })}
              className="mt-1.5 h-2 w-full cursor-pointer appearance-none rounded-lg bg-white/20 accent-[#f7c948]"
            />
          </div>

          {/* Graphics Quality */}
          <div>
            <span className="block text-xs font-medium text-white/90">
              Graphics Quality
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl bg-white/10 p-1">
              {QUALITY_OPTIONS.map((opt) => {
                const active = settings.graphicsQuality === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdate({ graphicsQuality: opt.id })}
                    className={`min-h-[36px] cursor-pointer rounded-lg text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#f7c948] text-[#182026]'
                        : 'text-white/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Toggles Row */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdate({ muted: !settings.muted })}
              className={`flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-colors ${
                settings.muted
                  ? 'border-white/15 bg-white/5 text-white/70'
                  : 'border-[#f7c948]/50 bg-[#f7c948]/15 text-white'
              }`}
            >
              {settings.muted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
              <span>Sound {settings.muted ? 'Off' : 'On'}</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdate({ autoDayNight: !settings.autoDayNight })}
              className={`flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border text-xs font-semibold transition-colors ${
                settings.autoDayNight
                  ? 'border-[#f7c948]/50 bg-[#f7c948]/15 text-white'
                  : 'border-white/15 bg-white/5 text-white/70'
              }`}
            >
              <span>Day/Night {settings.autoDayNight ? 'Auto' : 'Fixed'}</span>
            </button>
          </div>

          {/* Touch Controls Visibility + Reset World */}
          <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={onToggleTouchControls}
              className="min-h-[38px] cursor-pointer rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-white/90 hover:bg-white/15"
            >
              Touch HUD: {showTouchControls ? 'On' : 'Off'}
            </button>

            {confirmReset ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[38px] cursor-pointer rounded-xl px-2.5 text-xs font-medium text-white/75 hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onResetWorld();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="min-h-[38px] cursor-pointer rounded-xl bg-[#e05252] px-3 text-xs font-semibold text-white hover:bg-[#ef6262]"
                >
                  Confirm
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-white/90 hover:bg-[#e05252]/80"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset World</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
