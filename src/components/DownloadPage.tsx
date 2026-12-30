import React, { useState } from 'react';
import { Check, Download, Play, X } from 'lucide-react';
import { usePWAInstall } from '../game/usePWAInstall';

const BANNER_SRC = '/assets/aistudio/IMG-20261229-WA0151_6690add7.webp';

interface DownloadPageProps {
  onPlay: () => void;
}

/**
 * First landing page: Big RG CRAFT banner on top, one big red Download button
 * (triggers real PWA phone installation), and a small Play button below.
 */
export function DownloadPage({ onPlay }: DownloadPageProps) {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [showGuideModal, setShowGuideModal] = useState(false);

  const handleDownloadClick = async () => {
    if (isInstalled) {
      setStatusMsg('RG Craft is already installed on your phone!');
      return;
    }

    if (isInstallable) {
      const result = await install();
      if (result === 'accepted') {
        setStatusMsg('Installing RG Craft on your phone...');
      } else if (result === 'dismissed') {
        setStatusMsg('Install cancelled. Tap Download anytime to install.');
      } else {
        setShowGuideModal(true);
      }
      return;
    }

    // iOS Safari, embedded preview iframe, or browser menu fallback
    setShowGuideModal(true);
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 overflow-hidden bg-gradient-to-b from-[#0b1826] via-[#10263d] to-[#08111b] px-4 py-4 sm:gap-6">
      {/* Big RG CRAFT Banner on Top */}
      <div className="flex w-full max-w-[680px] shrink-0 items-center justify-center">
        <img
          src={BANNER_SRC}
          alt="RG Craft"
          draggable={false}
          className="aspect-[2288/1088] max-h-[46dvh] w-auto max-w-full rounded-2xl border-2 border-[#ffe27a]/80 object-contain shadow-[0_18px_48px_rgba(0,0,0,0.68)] sm:max-h-[50dvh]"
        />
      </div>

      {/* Only One Big Red Download Button + Small Play Button Below */}
      <div className="flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => void handleDownloadClick()}
          className="flex min-h-[60px] min-w-[260px] cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 border-[#ffb4b4]/70 bg-gradient-to-b from-[#ff3b3b] via-[#dc2626] to-[#991b1b] px-10 py-3.5 font-display text-2xl font-black tracking-[0.08em] text-white uppercase shadow-[0_12px_32px_rgba(220,38,38,0.52),inset_0_2px_0_rgba(255,255,255,0.4)] transition-transform hover:brightness-110 active:scale-95 sm:min-h-[68px] sm:min-w-[310px] sm:text-3xl"
        >
          {isInstalled ? (
            <>
              <Check className="h-7 w-7 stroke-[3]" />
              <span>Installed</span>
            </>
          ) : (
            <>
              <Download className="h-7 w-7 stroke-[2.8]" />
              <span>Download</span>
            </>
          )}
        </button>

        {statusMsg && (
          <p className="text-center text-xs font-bold text-[#ffe57f] drop-shadow">
            {statusMsg}
          </p>
        )}

        {/* Small Play Button Below */}
        <button
          type="button"
          onClick={onPlay}
          className="mt-0.5 flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-bold tracking-wider text-white/90 uppercase transition-colors hover:bg-white/20 active:scale-95"
        >
          <Play className="h-3 w-3 fill-current" />
          <span>Play</span>
        </button>
      </div>

      {/* Install Instructions Modal (shown for iOS Safari / in-app browsers without native prompt) */}
      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install RG Craft on your phone"
          onClick={() => setShowGuideModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] rounded-2xl border border-white/25 bg-[#121e2b] p-4 text-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/12 pb-2.5">
              <h2 className="font-display text-base font-bold text-[#ffe57f]">
                Install RG Craft on Phone
              </h2>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-3 space-y-2 text-xs leading-relaxed text-white/90">
                <p>1. Open this page in <strong>Safari</strong>.</p>
                <p>2. Tap the <strong>Share</strong> button at the bottom of your screen.</p>
                <p>3. Tap <strong>Add to Home Screen</strong> to install RG Craft.</p>
              </div>
            ) : isInIframe ? (
              <div className="mt-3 space-y-2 text-xs leading-relaxed text-white/90">
                <p>
                  1. Open this game link directly in your phone&apos;s{' '}
                  <strong>Chrome</strong> browser (outside preview mode).
                </p>
                <p>
                  2. Tap the big red <strong>Download</strong> button (or{' '}
                  <strong>⋮ Menu → Install app</strong>) to install RG Craft on your Home Screen.
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-2 text-xs leading-relaxed text-white/90">
                <p>
                  1. Tap your browser menu (<strong>⋮</strong>) at the top right.
                </p>
                <p>
                  2. Tap <strong>Install app</strong> or{' '}
                  <strong>Add to Home screen</strong> to install RG Craft on your phone.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-4 w-full cursor-pointer rounded-xl bg-[#dc2626] py-2 text-xs font-extrabold text-white hover:bg-[#ef4444]"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
