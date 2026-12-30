import React, { useRef, useState } from 'react';
import { clientToStagePoint } from '../game/viewport';

interface TouchJoystickProps {
  onChange: (x: number, y: number) => void;
  stageRef: React.RefObject<HTMLDivElement | null>;
  stageRotated: boolean;
  scale?: number;
  opacity?: number;
  centerXNorm: number; // 0..1
  centerYNorm: number; // 0..1
}

export function TouchJoystick({
  onChange,
  stageRef,
  stageRotated,
  scale = 1,
  opacity = 0.9,
  centerXNorm,
  centerYNorm,
}: TouchJoystickProps) {
  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);

  const outerSize = Math.round(112 * scale);
  const knobSize = Math.round(44 * scale);
  const maxRadius = (outerSize - knobSize) / 2 + Math.round(12 * scale);

  const [state, setState] = useState<{
    active: boolean;
    baseX: number;
    baseY: number;
    knobX: number;
    knobY: number;
  }>({
    active: false,
    baseX: 0,
    baseY: 0,
    knobX: 0,
    knobY: 0,
  });

  const updateFromStagePos = (sx: number, sy: number) => {
    const origin = originRef.current;
    if (!origin) return;

    let dx = sx - origin.x;
    let dy = sy - origin.y;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      const s = maxRadius / dist;
      dx *= s;
      dy *= s;
    }

    setState((prev) => ({
      ...prev,
      active: true,
      knobX: dx,
      knobY: dy,
    }));

    const normDist = dist / maxRadius;
    if (normDist < 0.07) {
      onChange(0, 0);
    } else {
      onChange(dx / maxRadius, -dy / maxRadius);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    const stage = stageRef.current;
    if (!stage) return;

    const pt = clientToStagePoint(e.clientX, e.clientY, stage, stageRotated);
    const pad = outerSize / 2 + 4;
    const clampedX = Math.max(pad, Math.min(pt.width * 0.5 - 8, pt.x));
    const clampedY = Math.max(pad, Math.min(pt.height - pad, pt.y));

    originRef.current = { x: clampedX, y: clampedY };
    pointerIdRef.current = e.pointerId;

    setState({
      active: true,
      baseX: clampedX,
      baseY: clampedY,
      knobX: 0,
      knobY: 0,
    });

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }

    updateFromStagePos(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.stopPropagation();
    const pt = clientToStagePoint(e.clientX, e.clientY, stageRef.current, stageRotated);
    updateFromStagePos(pt.x, pt.y);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== pointerIdRef.current) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    originRef.current = null;
    setState((prev) => ({
      ...prev,
      active: false,
      knobX: 0,
      knobY: 0,
    }));
    onChange(0, 0);
  };

  const baseStyle: React.CSSProperties = state.active
    ? {
        width: outerSize,
        height: outerSize,
        left: state.baseX - outerSize / 2,
        top: state.baseY - outerSize / 2,
        opacity,
        touchAction: 'none',
      }
    : {
        width: outerSize,
        height: outerSize,
        left: `${Math.min(100, centerXNorm * 200)}%`,
        top: `${centerYNorm * 100}%`,
        transform: 'translate(-50%, -50%)',
        opacity,
        touchAction: 'none',
      };

  return (
    <div
      role="application"
      aria-label="Walk joystick"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={{ touchAction: 'none' }}
      className="pointer-events-auto absolute bottom-0 left-0 top-12 w-1/2"
    >
      <div
        style={baseStyle}
        className={`pointer-events-none absolute flex items-center justify-center rounded-full border-2 transition-colors duration-100 ${
          state.active
            ? 'border-white/60 bg-[#0f1720]/48 shadow-[0_8px_28px_rgba(0,0,0,0.28)]'
            : 'border-white/35 bg-[#0f1720]/36 shadow-[0_6px_20px_rgba(0,0,0,0.2)]'
        }`}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 h-2 w-2 rotate-45 border-l-2 border-t-2 border-white/55"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2.5 h-2 w-2 rotate-[225deg] border-l-2 border-t-2 border-white/55"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 h-2 w-2 -rotate-45 border-l-2 border-t-2 border-white/55"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 h-2 w-2 rotate-[135deg] border-l-2 border-t-2 border-white/55"
        />

        <div
          style={{
            width: knobSize,
            height: knobSize,
            transform: `translate3d(${state.knobX}px, ${state.knobY}px, 0)`,
            transition: state.active
              ? 'none'
              : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className={`pointer-events-none rounded-full border ${
            state.active
              ? 'border-white bg-white/92 shadow-[0_4px_14px_rgba(0,0,0,0.34)]'
              : 'border-white/70 bg-white/65 shadow-[0_3px_10px_rgba(0,0,0,0.22)]'
          }`}
        />
      </div>
    </div>
  );
}
