import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';

export interface AuthAccountSummary {
  uid: string;
  displayName: string;
  provider: 'google' | 'facebook';
}

interface LoginScreenProps {
  initialName: string;
  onPlay: (name: string) => void;
  authAccount?: AuthAccountSummary | null;
  authLoading?: boolean;
  authMessage?: string | null;
  onGoogleLogin?: () => void;
  onFacebookLogin?: () => void;
  onSignOut?: () => void;
}

/** Crisp, lightweight pure-SVG blocky voxel hero character holding a shiny golden block (zero download on 1GB RAM). */
function VoxelHeroCharacter() {
  return (
    <svg
      viewBox="0 0 180 230"
      className="h-[175px] w-auto drop-shadow-[0_14px_22px_rgba(0,0,0,0.54)] sm:h-[235px]"
      aria-hidden="true"
    >
      <ellipse cx="88" cy="216" rx="46" ry="9" fill="rgba(0,0,0,0.38)" />
      {/* Legs */}
      <rect x="64" y="156" width="21" height="52" rx="1" fill="#2c4a8a" stroke="#141e38" strokeWidth="2.5" />
      <rect x="89" y="156" width="21" height="52" rx="1" fill="#3558a3" stroke="#141e38" strokeWidth="2.5" />
      <rect x="64" y="198" width="21" height="12" rx="1" fill="#3b3f47" />
      <rect x="89" y="198" width="21" height="12" rx="1" fill="#4b5059" />
      {/* Left Arm */}
      <g>
        <rect x="38" y="96" width="21" height="56" rx="1" fill="#e5b38c" stroke="#694226" strokeWidth="2.5" />
        <rect x="38" y="96" width="21" height="24" rx="1" fill="#24a6b5" stroke="#124e57" strokeWidth="2.5" />
      </g>
      {/* Torso */}
      <rect x="60" y="94" width="54" height="64" rx="1" fill="#2bc4d6" stroke="#10535c" strokeWidth="2.5" />
      <rect x="64" y="98" width="46" height="8" fill="#6ae6f5" opacity="0.55" />
      <rect x="60" y="148" width="54" height="9" fill="#5c3b22" />
      <rect x="81" y="149" width="12" height="7" fill="#f7c948" />
      {/* Right Arm + shiny golden block */}
      <g transform="rotate(-18 124 106)">
        <rect x="115" y="96" width="21" height="52" rx="1" fill="#f0bf99" stroke="#694226" strokeWidth="2.5" />
        <rect x="115" y="96" width="21" height="22" rx="1" fill="#2bc4d6" stroke="#10535c" strokeWidth="2.5" />
        <g transform="translate(116, 128)">
          <polygon points="16,-6 30,2 16,10 2,2" fill="#fff08c" stroke="#6e4806" strokeWidth="1.5" />
          <polygon points="2,2 16,10 16,24 2,16" fill="#f7c948" stroke="#6e4806" strokeWidth="1.5" />
          <polygon points="30,2 16,10 16,24 30,16" fill="#d99714" stroke="#6e4806" strokeWidth="1.5" />
        </g>
      </g>
      {/* Head */}
      <rect x="53" y="26" width="68" height="66" rx="2" fill="#f0bf99" stroke="#694226" strokeWidth="3" />
      <rect x="112" y="29" width="7" height="60" fill="#d49e77" opacity="0.72" />
      <path d="M53,28 H121 V48 H113 V40 H102 V46 H65 V40 H59 V48 H53 Z" fill="#4f2f18" />
      <rect x="57" y="30" width="56" height="6" fill="#784b2a" opacity="0.78" />
      <rect x="65" y="54" width="13" height="10" fill="#ffffff" />
      <rect x="70" y="55" width="7" height="9" fill="#2b5bb8" />
      <rect x="96" y="54" width="13" height="10" fill="#ffffff" />
      <rect x="98" y="55" width="7" height="9" fill="#2b5bb8" />
      <rect x="76" y="72" width="22" height="5" rx="1" fill="#8f5436" />
      <rect x="78" y="76" width="18" height="3" fill="#ffffff" opacity="0.75" />
    </svg>
  );
}

export function LoginScreen({
  initialName,
  onPlay,
  authAccount,
  authLoading = false,
  authMessage,
  onGoogleLogin,
  onFacebookLogin,
  onSignOut,
}: LoginScreenProps) {
  const [name, setName] = useState(initialName || 'Builder');

  useEffect(() => {
    if (initialName && initialName.trim()) {
      setName(initialName.trim().slice(0, 18));
    }
  }, [initialName]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = name.trim().slice(0, 18) || 'Builder';
    onPlay(cleaned);
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-[#091520]/66 via-[#0c1d2b]/14 to-[#091520]/46 px-3 py-1.5 sm:px-8 sm:py-2 lg:py-4">
      {/* Top Uploaded RG CRAFT Logo + Title */}
      <div className="flex items-center justify-center gap-3">
        <img
          src="/assets/aistudio/IMG-20261229-WA0151_6690add7.webp"
          alt="RG Craft"
          draggable={false}
          className="h-[58px] w-auto max-w-[72%] rounded-xl border-2 border-[#ffe27a]/75 object-cover shadow-[0_10px_28px_rgba(0,0,0,0.62)] sm:h-[74px] lg:h-[104px]"
        />
        <span className="font-display text-xl font-black tracking-[0.12em] text-[#ffe57f] drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)] sm:text-3xl">
          RG CRAFT
        </span>
      </div>

      {/* Main Split Row: Big Voxel Character in front of straight road/village/bridge + Minecraft-style login card */}
      <div className="mx-auto flex w-full max-w-4xl flex-1 items-center justify-around gap-3 py-1 sm:gap-8">
        <div className="flex shrink-0 items-end justify-center">
          <VoxelHeroCharacter />
        </div>

        <form
          onSubmit={handleSubmit}
          className="mc-panel flex w-full max-w-[318px] flex-col overflow-hidden rounded-lg bg-[#2f343c]/95 text-white"
        >
          {/* Classic Minecraft grass-block top border trim */}
          <div
            aria-hidden="true"
            className="h-2.5 w-full border-b-2 border-[#59381f]"
            style={{
              background:
                'repeating-linear-gradient(90deg, #56c238 0 18px, #41a328 18px 34px, #68d647 34px 48px)',
            }}
          />

          <div className="flex flex-col gap-2 p-2.5 sm:gap-2.5 sm:px-3.5 sm:py-3 lg:p-4">
            {/* Player Name */}
            <div>
              <label
                htmlFor="login-player-name"
                className="mb-0.5 block text-[10px] font-black uppercase tracking-wider text-[#d9e1ea]"
              >
                Player Name
              </label>
              <input
                id="login-player-name"
                type="text"
                maxLength={18}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                className="h-9 w-full rounded border-t-2 border-l-2 border-r-2 border-b-2 border-t-[#15181c] border-l-[#15181c] border-r-[#5a6370] border-b-[#5a6370] bg-[#1a1f26] px-3 text-sm font-bold text-white placeholder:text-white/40 focus:border-[#f7c948] focus:outline-none sm:h-10"
              />
            </div>

            {/* When logged in: show Player ID cleanly and hide Google/Facebook login buttons */}
            {authAccount && (
              <div className="flex items-center justify-between rounded border-2 border-[#4e8f3b] bg-[#1e2f1d] px-2.5 py-1.5 text-xs">
                <span className="font-bold uppercase tracking-wider text-[#9cf282]">
                  ID
                </span>
                <span className="truncate font-mono text-[11px] font-bold text-white">
                  {authAccount.uid}
                </span>
              </div>
            )}

            {/* Big Beveled Minecraft-style Emerald PLAY Button */}
            <button
              type="submit"
              className="mc-btn-green flex min-h-[46px] w-full cursor-pointer items-center justify-center rounded font-display text-xl font-black tracking-[0.14em] text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)] transition-transform hover:brightness-105 sm:min-h-[52px] sm:text-2xl"
            >
              PLAY
            </button>

            {/* Show Continue with Google / Facebook ONLY if not yet logged in */}
            {!authAccount && (
              <>
                <div className="flex items-center gap-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-white/55">
                  <div className="h-px flex-1 bg-white/20" />
                  <span>Save Account</span>
                  <div className="h-px flex-1 bg-white/20" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => onGoogleLogin?.()}
                    className="mc-btn-light flex h-8 w-full cursor-pointer items-center justify-center gap-2 rounded bg-white px-3 text-xs font-extrabold text-[#1f2937] transition-transform hover:brightness-95 disabled:opacity-65 sm:h-9"
                  >
                    {authLoading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#4285F4]" />
                    ) : (
                      <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                    )}
                    <span>Continue with Google</span>
                  </button>

                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => onFacebookLogin?.()}
                    className="mc-btn-fb flex h-8 w-full cursor-pointer items-center justify-center gap-2 rounded px-3 text-xs font-extrabold text-white transition-transform hover:brightness-105 disabled:opacity-65 sm:h-9"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 fill-white" aria-hidden="true">
                      <path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.99 3.66 9.12 8.44 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99C18.34 21.12 22 16.99 22 12z" />
                    </svg>
                    <span>Continue with Facebook</span>
                  </button>
                </div>
              </>
            )}

            {authMessage && !authAccount && (
              <div className="rounded border border-[#f7c948]/40 bg-[#1a222b] px-2.5 py-1.5 text-center text-[10px] font-semibold leading-snug text-[#ffe894]">
                {authMessage}
              </div>
            )}
          </div>
        </form>
      </div>

      <div className="h-1" />
    </div>
  );
}
