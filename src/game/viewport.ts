export function isAutoRotatedPortrait(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerHeight > window.innerWidth;
}

/**
 * Converts a browser client point (clientX, clientY) into coordinates inside
 * the landscape stage element. When the stage is CSS-rotated +90deg clockwise
 * on a portrait phone, screen +Y maps to stage +X and screen -X maps to stage +Y.
 */
export function clientToStagePoint(
  clientX: number,
  clientY: number,
  stageEl: HTMLElement | null,
  rotated: boolean,
): { x: number; y: number; width: number; height: number } {
  if (!stageEl) {
    return {
      x: clientX,
      y: clientY,
      width: window.innerWidth,
      height: window.innerHeight,
    };
  }
  const rect = stageEl.getBoundingClientRect();
  if (!rotated) {
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
      width: rect.width || window.innerWidth,
      height: rect.height || window.innerHeight,
    };
  }
  // Rotated +90deg clockwise:
  // visual top-left of stage corresponds to (rect.right, rect.top) in client coords.
  // Moving down visually (+stageY) moves left in client coords (-clientX).
  // Moving right visually (+stageX) moves down in client coords (+clientY).
  return {
    x: clientY - rect.top,
    y: rect.right - clientX,
    width: rect.height || window.innerHeight,
    height: rect.width || window.innerWidth,
  };
}

/**
 * Converts a pointer movement delta from client space into landscape stage space.
 */
export function clientDeltaToStage(
  dx: number,
  dy: number,
  rotated: boolean,
): { dx: number; dy: number } {
  if (!rotated) return { dx, dy };
  return { dx: dy, dy: -dx };
}

/**
 * Best-effort request for fullscreen + hardware landscape orientation lock.
 * Safe inside iframes and browsers (like iOS Safari) that ignore or reject these APIs.
 */
export function requestLandscapeFullscreen(): void {
  try {
    const docEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
      msRequestFullscreen?: () => Promise<void> | void;
    };
    const isFs =
      document.fullscreenElement ||
      (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement;

    if (!isFs) {
      if (docEl.requestFullscreen) {
        void docEl.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions).catch(() => {});
      } else if (docEl.webkitRequestFullscreen) {
        void docEl.webkitRequestFullscreen();
      } else if (docEl.msRequestFullscreen) {
        void docEl.msRequestFullscreen();
      }
    }
  } catch {
    // Ignore unsupported fullscreen API
  }

  try {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      void orient.lock('landscape').catch(() => {});
    }
  } catch {
    // Ignore unsupported orientation lock (e.g. desktop / iframe / iOS Safari)
  }
}
