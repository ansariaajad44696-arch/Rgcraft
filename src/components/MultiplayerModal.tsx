import React, { useState } from 'react';
import { Check, Copy, Loader2, LogOut, Users, X } from 'lucide-react';
import { MultiplayerState } from '../game/multiplayer';

interface MultiplayerModalProps {
  state: MultiplayerState;
  onSetName: (name: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onClose: () => void;
}

export function MultiplayerModal({
  state,
  onSetName,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onClose,
}: MultiplayerModalProps) {
  const [nameInput, setNameInput] = useState(state.playerName);
  const [codeInput, setCodeInput] = useState('');
  const [copied, setCopied] = useState(false);

  const isBusy = state.status === 'creating' || state.status === 'joining';
  const isConnected = state.status === 'host' || state.status === 'guest';

  const commitName = () => {
    const trimmed = nameInput.trim();
    if (trimmed && trimmed !== state.playerName) {
      onSetName(trimmed);
    }
  };

  const handleCreate = () => {
    commitName();
    onCreateRoom();
  };

  const handleJoin = (e?: React.FormEvent) => {
    e?.preventDefault();
    commitName();
    onJoinRoom(codeInput.trim().toUpperCase());
  };

  const handleCopy = () => {
    if (!state.roomCode) return;
    navigator.clipboard?.writeText(state.roomCode).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Multiplayer Rooms"
      onClick={onClose}
      className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-[#090f16]/68 p-3"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ touchAction: 'auto' }}
        className="max-h-[92%] w-full max-w-[380px] overflow-y-auto rounded-2xl border border-white/25 bg-[#131c26]/97 p-4 text-white shadow-[0_24px_60px_rgba(0,0,0,0.58)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#f7c948]" />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">Multiplayer</h2>
              <p className="text-[11px] font-medium text-white/65">
                {isConnected
                  ? `${state.status === 'host' ? 'Hosting' : 'Joined'} · ${state.playerCount} ${
                      state.playerCount === 1 ? 'player' : 'players'
                    }`
                  : 'Play solo or invite friends'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close multiplayer"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Player Name */}
        <div className="mt-3">
          <label
            htmlFor="mp-name-input"
            className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-white/70"
          >
            Your Name
          </label>
          <input
            id="mp-name-input"
            type="text"
            maxLength={18}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            onBlur={commitName}
            placeholder="Builder"
            disabled={isConnected || isBusy}
            className="h-10 w-full rounded-xl border border-white/20 bg-white/8 px-3 text-sm font-semibold text-white placeholder:text-white/40 focus:border-[#f7c948] focus:outline-none disabled:opacity-60"
          />
        </div>

        {/* Error Message */}
        {state.error && (
          <div className="mt-3 rounded-xl border border-[#f05b4d]/45 bg-[#f05b4d]/18 px-3 py-2 text-xs font-semibold text-[#ffd1cc]">
            {state.error}
          </div>
        )}

        {/* Connected View */}
        {isConnected ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-xl border border-[#f7c948]/45 bg-[#f7c948]/12 p-3 text-center">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-white/75">
                Room Code
              </div>
              <div className="mt-1 flex items-center justify-center gap-2">
                <span className="font-mono text-2xl font-bold tracking-[0.22em] text-[#f7c948]">
                  {state.roomCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copy room code"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-white/12 text-white hover:bg-white/22"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-[#42c76b]" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-white/70">
                Share this code so friends can join and build together.
              </p>
            </div>

            <div className="rounded-xl border border-white/12 bg-white/5 p-2.5">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-white/65">
                Players ({state.playerCount})
              </div>
              <ul className="space-y-1.5">
                {state.peers.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 text-xs font-semibold">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/50"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="truncate text-white/95">{p.name}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={onLeaveRoom}
              className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#f05b4d]/45 bg-[#f05b4d]/20 text-xs font-bold text-[#ffd7d2] hover:bg-[#f05b4d]/32"
            >
              <LogOut className="h-4 w-4" />
              <span>Leave Room (Single Player)</span>
            </button>
          </div>
        ) : (
          /* Disconnected / Idle View */
          <div className="mt-4 space-y-3">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleCreate}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#f7c948] px-4 text-sm font-bold text-[#182026] shadow-md transition-transform hover:bg-[#ffd65c] active:scale-[0.98] disabled:opacity-65"
            >
              {state.status === 'creating' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating Room...</span>
                </>
              ) : (
                <span>Create Room</span>
              )}
            </button>

            <div className="flex items-center gap-2 text-[11px] font-medium text-white/45">
              <div className="h-px flex-1 bg-white/12" />
              <span>OR</span>
              <div className="h-px flex-1 bg-white/12" />
            </div>

            <form onSubmit={handleJoin} className="space-y-2">
              <label
                htmlFor="mp-code-input"
                className="block text-[11px] font-semibold uppercase tracking-wide text-white/70"
              >
                Join Room
              </label>
              <div className="flex gap-2">
                <input
                  id="mp-code-input"
                  type="text"
                  maxLength={8}
                  value={codeInput}
                  onChange={(e) =>
                    setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  }
                  placeholder="ENTER CODE"
                  disabled={isBusy}
                  className="h-11 min-w-0 flex-1 rounded-xl border border-white/20 bg-white/8 px-3 font-mono text-sm font-bold uppercase tracking-[0.18em] text-white placeholder:tracking-normal placeholder:text-white/40 focus:border-[#4ec9f5] focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={isBusy || codeInput.trim().length < 4}
                  className="flex h-11 min-w-[92px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#4ec9f5] px-4 text-xs font-bold text-[#0e1c26] hover:bg-[#70d5f7] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {state.status === 'joining' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span>Join</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
