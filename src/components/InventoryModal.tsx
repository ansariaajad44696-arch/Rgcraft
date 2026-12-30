import React, { useState } from 'react';
import {
  Box,
  Building2,
  Cpu,
  Crown,
  Gift,
  Palette,
  PawPrint,
  Trees,
  X,
} from 'lucide-react';
import {
  ANIMAL_DEFS,
  AnimalDef,
  AnimalKind,
  BlockId,
  CategoryId,
  getBlocksForCategory,
  INVENTORY_CATEGORIES,
} from '../game/blocks';

interface InventoryModalProps {
  icons: Record<BlockId, string>;
  selectedBlock: BlockId;
  onSelectBlock: (id: BlockId) => void;
  onSpawnAnimal: (kind: AnimalKind) => void;
  onClose: () => void;
}

const CAT_ICONS: Record<CategoryId, React.ReactNode> = {
  nature: <Trees className="h-4 w-4 shrink-0" />,
  builder: <Box className="h-4 w-4 shrink-0" />,
  city: <Building2 className="h-4 w-4 shrink-0" />,
  rare: <Crown className="h-4 w-4 shrink-0" />,
  christmas: <Gift className="h-4 w-4 shrink-0" />,
  animals: <PawPrint className="h-4 w-4 shrink-0" />,
  tech: <Cpu className="h-4 w-4 shrink-0" />,
  fun: <Palette className="h-4 w-4 shrink-0" />,
};

function AnimalPortrait({ animal }: { animal: AnimalDef }) {
  const { kind, swatch, accent } = animal;
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-11 w-11 drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]"
      aria-hidden="true"
    >
      {/* Ears / Comb */}
      {kind === 'chicken' && <rect x="20" y="5" width="8" height="7" fill={accent} rx="1" />}
      {(kind === 'cat' || kind === 'tiger' || kind === 'dog' || kind === 'bear' || kind === 'panda') && (
        <>
          <rect x="8" y="8" width="9" height="9" fill={kind === 'panda' || kind === 'dog' ? accent : swatch} rx="1" />
          <rect x="31" y="8" width="9" height="9" fill={kind === 'panda' || kind === 'dog' ? accent : swatch} rx="1" />
        </>
      )}
      {(kind === 'horse' || kind === 'zebra') && (
        <>
          <rect x="12" y="6" width="6" height="10" fill={swatch} rx="1" />
          <rect x="30" y="6" width="6" height="10" fill={swatch} rx="1" />
          <rect x="21" y="5" width="6" height="9" fill={accent} />
        </>
      )}
      {kind === 'cow' && (
        <>
          <rect x="7" y="10" width="7" height="6" fill="#d9cbb0" rx="1" />
          <rect x="34" y="10" width="7" height="6" fill="#d9cbb0" rx="1" />
        </>
      )}

      {/* Main voxel head */}
      <rect x="9" y="13" width="30" height="27" fill={swatch} rx="3" stroke="rgba(0,0,0,0.22)" strokeWidth="1.5" />

      {/* Stripes / patches */}
      {kind === 'zebra' && (
        <>
          <rect x="12" y="13" width="4" height="14" fill={accent} />
          <rect x="22" y="13" width="4" height="10" fill={accent} />
          <rect x="32" y="13" width="4" height="14" fill={accent} />
        </>
      )}
      {kind === 'tiger' && (
        <>
          <rect x="9" y="18" width="7" height="3" fill={accent} />
          <rect x="32" y="18" width="7" height="3" fill={accent} />
          <rect x="22" y="13" width="4" height="7" fill={accent} />
        </>
      )}
      {kind === 'cow' && <rect x="9" y="13" width="13" height="12" fill={accent} opacity="0.85" rx="2" />}
      {kind === 'panda' && (
        <>
          <rect x="13" y="21" width="9" height="8" fill={accent} rx="1" />
          <rect x="26" y="21" width="9" height="8" fill={accent} rx="1" />
        </>
      )}

      {/* Eyes */}
      <rect x="16" y="23" width="4" height="4" fill={kind === 'panda' ? '#ffffff' : '#181b20'} />
      <rect x="28" y="23" width="4" height="4" fill={kind === 'panda' ? '#ffffff' : '#181b20'} />

      {/* Snout / Beak */}
      {kind === 'chicken' ? (
        <rect x="19" y="29" width="10" height="6" fill={accent === '#e04f3e' ? '#f2a235' : accent} rx="1" />
      ) : kind === 'pig' ? (
        <rect x="17" y="29" width="14" height="8" fill={accent} rx="2" stroke="rgba(0,0,0,0.18)" strokeWidth="1" />
      ) : (
        <rect x="17" y="30" width="14" height="8" fill={kind === 'zebra' ? accent : kind === 'bear' ? accent : '#e5d4be'} rx="2" />
      )}
    </svg>
  );
}

export function InventoryModal({
  icons,
  selectedBlock,
  onSelectBlock,
  onSpawnAnimal,
  onClose,
}: InventoryModalProps) {
  const [activeCat, setActiveCat] = useState<CategoryId>('nature');
  const [toast, setToast] = useState<string | null>(null);

  const blocks = activeCat === 'animals' ? [] : getBlocksForCategory(activeCat);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 1100);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Inventory"
      onClick={onClose}
      className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#090f16]/68 p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ touchAction: 'auto' }}
        className="flex h-[min(540px,94%)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/25 bg-[#131c26]/97 text-white shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-2">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-bold tracking-tight">Inventory</h2>
            {toast && (
              <span className="text-xs font-semibold text-[#f7c948]">
                {toast}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inventory"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Body: Left Category Sidebar + Right Item Grid */}
        <div className="flex min-h-0 flex-1">
          {/* Left Categories */}
          <nav
            aria-label="Inventory categories"
            style={{ touchAction: 'pan-y' }}
            className="flex w-[124px] shrink-0 flex-col gap-1 overflow-y-auto border-r border-white/10 bg-[#0d141b]/70 p-2 sm:w-[164px]"
          >
            {INVENTORY_CATEGORIES.map((cat) => {
              const active = activeCat === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCat(cat.id)}
                  className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl px-2.5 text-left text-xs font-semibold transition-colors sm:px-3 sm:text-[13px] ${
                    active
                      ? 'bg-[#f7c948] text-[#182026] shadow-sm'
                      : 'text-white/85 hover:bg-white/10'
                  }`}
                >
                  <span style={{ color: active ? '#182026' : cat.accent }}>
                    {CAT_ICONS[cat.id]}
                  </span>
                  <span className="truncate">{cat.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Item Grid */}
          <div
            style={{ touchAction: 'pan-y' }}
            className="min-w-0 flex-1 overflow-y-auto p-3 sm:p-4"
          >
            {activeCat === 'animals' ? (
              <>
                <p className="mb-3 text-xs font-medium text-white/75">
                  Tap any animal to spawn it right in front of you.
                </p>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                  {ANIMAL_DEFS.map((animal) => (
                    <button
                      key={animal.kind}
                      type="button"
                      onClick={() => {
                        onSpawnAnimal(animal.kind);
                        showToast(`Spawned ${animal.name}!`);
                      }}
                      className="flex min-h-[86px] cursor-pointer flex-col items-center justify-center rounded-xl border border-white/15 bg-white/8 p-2.5 transition-all hover:border-[#f7c948]/70 hover:bg-white/15 active:scale-95"
                    >
                      <AnimalPortrait animal={animal} />
                      <span className="mt-1.5 text-xs font-semibold text-white">
                        {animal.name}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p className="mb-1.5 text-[11px] font-medium text-white/80">
                  Tap any item to equip it in your selected hotbar slot.
                </p>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-5">
                  {blocks.map((def) => {
                    const active = selectedBlock === def.id;
                    const icon = icons[def.id];
                    return (
                      <button
                        key={def.id}
                        type="button"
                        onClick={() => {
                          onSelectBlock(def.id);
                          showToast(`Equipped ${def.name}`);
                        }}
                        className={`flex min-h-[76px] cursor-pointer flex-col items-center justify-center rounded-xl border bg-gradient-to-b px-1.5 py-1.5 transition-all active:scale-95 ${
                          active
                            ? 'border-[#f7c948] from-[#f7c948]/34 via-[#f7c948]/14 to-black/15 text-white shadow-[0_0_16px_rgba(247,201,72,0.35),inset_0_1px_0_rgba(255,255,255,0.45)]'
                            : 'border-white/24 from-white/18 via-white/7 to-black/12 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] hover:border-white/45 hover:from-white/26'
                        }`}
                      >
                        {icon ? (
                          <img
                            src={icon}
                            alt={def.name}
                            draggable={false}
                            className="h-10 w-10 object-contain brightness-110 contrast-105 drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)] sm:h-11 sm:w-11"
                          />
                        ) : (
                          <span
                            className="h-8 w-8 rounded-md shadow-inner"
                            style={{ backgroundColor: def.particleColor }}
                          />
                        )}
                        <span className="mt-1 line-clamp-2 w-full break-words text-center text-[11px] font-bold leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
                          {def.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
