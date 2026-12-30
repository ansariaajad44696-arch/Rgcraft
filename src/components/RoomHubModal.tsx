import React, { useState } from 'react';
import { ArrowLeft, Loader2, Play, Users } from 'lucide-react';
import { MultiplayerState } from '../game/multiplayer';

interface RoomHubModalProps {
  playerName: string;
  mpState: MultiplayerState;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onPlaySolo: () => void;
  onBack: () => void;
}

export function RoomHubModal({
  playerName,
  mpState,
  onCreateRoom,
  onJoinRoom,
  onPlaySolo,
  onBack,
}: RoomHubModalProps) {
  const [codeInput, setCodeInput] = useState('');
  const isBusy = mpState.status === 'creating' || mpState.status === 'joining';

  const handleJoin = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = codeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length < 4) return;
    onJoinRoom(cleaned);
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-[#09121b]/55 p-3">
      <div className="max-h-[94%] w-full max-w-[400px] overflow-y-auto rounded-2xl border border-white/30 bg-[#121c26]/95 p-4 text-white shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
        <div className="flex items-center justify-between border-b border-white/12 pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-[#f7c948]" />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                Hello, {playerName}
              </h2>
              <p className="text-[11px] font-medium text-white/70">
                Create or join a village room, or play solo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to login"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white hover:bg-white/20"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>

        {mpState.error && (
          <div className="mt-3 rounded-xl border border-[#f05b4d]/45 bg-[#f05b4d]/20 px-3 py-2 text-xs font-semibold text-[#ffd1cc]">
            {mpState.error}
          </div>
        )}

        <div className="mt-3.5 space-y-3">
          <button
            type="button"
            disabled={isBusy}
            onClick={onCreateRoom}
            className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#fff2a8]/55 bg-gradient-to-b from-[#ffdf6e] to-[#e6ab22] px-4 text-sm font-extrabold text-[#172028] shadow-md transition-transform active:scale-[0.98] disabled:opacity-60"
          >
            {mpState.status === 'creating' ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Creating Room...</span>
              </>
            ) : (
              <span>Create Room</span>
            )}
          </button>

          <form onSubmit={handleJoin} className="space-y-1.5">
            <label
              htmlFor="hub-code-input"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/75"
            >
              Join Room
            </label>
            <div className="flex gap-2">
              <input
                id="hub-code-input"
                type="text"
                maxLength={8}
                value={codeInput}
                onChange={(e) =>
                  setCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                }
                placeholder="ENTER CODE"
                disabled={isBusy}
                className="h-11 min-w-0 flex-1 rounded-xl border border-white/25 bg-white/10 px-3 font-mono text-sm font-bold uppercase tracking-[0.18em] text-white placeholder:tracking-normal placeholder:text-white/45 focus:border-[#4ec9f5] focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isBusy || codeInput.trim().length < 4}
                className="flex h-11 min-w-[92px] cursor-pointer items-center justify-center rounded-xl bg-[#4ec9f5] px-4 text-xs font-extrabold text-[#0d1c26] hover:bg-[#73d7f8] active:scale-[0.98] disabled:opacity-50"
              >
                {mpState.status === 'joining' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <span>Join</span>
                )}
              </button>
            </div>
          </form>

          <div className="flex items-center gap-2 text-[10px] font-semibold text-white/45">
            <div className="h-px flex-1 bg-white/12" />
            <span>OR</span>
            <div className="h-px flex-1 bg-white/12" />
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={onPlaySolo}
            className="flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 text-xs font-bold text-white hover:bg-white/18 active:scale-[0.98] disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>Play Solo Village</span>
          </button>
        </div>
      </div>
    </div>
  );
}
