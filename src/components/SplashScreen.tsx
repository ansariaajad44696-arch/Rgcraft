import React, { useEffect, useRef, useState } from 'react';

const BANNER_SRC = '/assets/aistudio/IMG-20261229-WA0151_6690add7.webp';

interface SplashScreenProps {
  ready: boolean;
  onDone: () => void;
}

/**
 * Full-screen game banner splash & loading screen using the uploaded RG CRAFT artwork.
 */
export function SplashScreen({ ready, onDone }: SplashScreenProps) {
  const [fading, setFading] = useState(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    if (!ready) return;
    const fadeTimer = window.setTimeout(() => setFading(true), 1750);
    const doneTimer = window.setTimeout(() => onDoneRef.current(), 2100);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [ready]);

  return (
    <div
      role="status"
      aria-label="RG Craft loading screen"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#163452] transition-opacity duration-350 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Uploaded RG CRAFT Banner */}
      <img
        src={BANNER_SRC}
        alt="RG Craft"
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Subtle vignette for rich depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15"
      />

      {/* Glossy diagonal light sheen */}
      <div
        aria-hidden="true"
        className="mc-sheen-bar pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent via-white/22 to-transparent"
      />

      {/* Bottom slim golden progress strip with Loading RG Craft caption */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center">
        <span className="mb-2 rounded-md bg-black/55 px-3 py-0.5 font-display text-xs font-black tracking-[0.16em] text-[#ffe885] uppercase shadow-md sm:text-sm">
          Loading RG Craft...
        </span>
        <div className="h-1.5 w-full bg-black/45">
          <div
            className={`h-full bg-gradient-to-r from-[#56c238] via-[#ffe678] to-[#3ad1f0] transition-all duration-[1800ms] ease-out ${
              ready ? 'w-full' : 'w-1/3'
            }`}
          />
        </div>
      </div>
    </div>
  );
}
