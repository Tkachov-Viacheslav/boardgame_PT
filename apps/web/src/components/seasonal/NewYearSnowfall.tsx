'use client';

import { useEffect, useRef, type CSSProperties } from 'react';

interface SnowflakeSpec {
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  drift: string;
  blur: number;
  crystal: boolean;
  spin: string;
}

const CRYSTAL_ARMS: readonly number[] = [0, 60, 120, 180, 240, 300];

const FLAKE_COUNT = 44;
const PARALLAX_PX = 22;

function CrystalIcon({ spin }: { spin: string }): React.JSX.Element {
  return (
    <svg
      viewBox="-10 -10 20 20"
      className="ny-crystal-icon h-full w-full"
      style={{ animationDuration: spin.replace('-', '') }}
      data-reverse={spin.startsWith('-') ? 'true' : undefined}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinecap="round"
    >
      {CRYSTAL_ARMS.map((angle) => (
        <path
          key={angle}
          transform={`rotate(${angle})`}
          d="M0 0 L0 -9 M0 -5.8 L-2.5 -8 M0 -5.8 L2.5 -8 M0 -3 L-1.6 -4.4 M0 -3 L1.6 -4.4"
        />
      ))}
    </svg>
  );
}

function buildFlake(i: number): SnowflakeSpec {
  const far = i % 3 === 0;
  const crystal = !far && i % 2 === 0;
  const size = crystal ? 11 + (i % 4) * 2 : far ? 2 + (i % 2) : 4 + (i % 3);
  const durationSec = far ? 20 + (i % 6) * 2 : 10 + (i % 7) * 1.5;
  const driftPx = (i % 2 === 0 ? 1 : -1) * (14 + (i % 5) * 7);
  return {
    left: `${((i * 37 + 11) % 98) + 1}%`,
    size,
    duration: `${durationSec.toFixed(1)}s`,
    delay: `${(-((i * 2.7) % durationSec)).toFixed(1)}s`,
    opacity: far ? 0.4 : 0.6 + (i % 3) * 0.12,
    drift: `${driftPx}px`,
    blur: 0,
    crystal,
    spin: `${(8 + (i % 5) * 3) * (i % 4 === 0 ? -1 : 1)}s`,
  };
}

const SNOWFLAKES: readonly SnowflakeSpec[] = Array.from(
  { length: FLAKE_COUNT },
  (_, i) => buildFlake(i),
);

/** Паралакс: сніг м'яко зміщується у протилежний бік від курсора. */
function useSnowParallax(layerRef: React.RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(pointer: fine)');
    if (reduced.matches || !finePointer.matches) {
      return undefined;
    }
    let frame = 0;
    const onMove = (event: PointerEvent): void => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const ratio = event.clientX / window.innerWidth - 0.5;
        const layer = layerRef.current;
        if (layer) {
          layer.style.transform = `translate3d(${(-ratio * 2 * PARALLAX_PX).toFixed(1)}px, 0, 0)`;
        }
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
    };
  }, [layerRef]);
}

export function NewYearSnowfall({
  count = FLAKE_COUNT,
}: {
  count?: number;
}): React.JSX.Element {
  const layerRef = useRef<HTMLDivElement>(null);
  useSnowParallax(layerRef);

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className="pointer-events-none fixed -inset-x-8 inset-y-0 z-30 select-none overflow-hidden transition-transform duration-500 ease-out"
    >
      {SNOWFLAKES.slice(0, count).map((flake, index) => {
        const style = {
          left: flake.left,
          width: `${flake.size}px`,
          height: `${flake.size}px`,
          opacity: flake.opacity,
          animationDuration: flake.duration,
          animationDelay: flake.delay,
          filter: flake.blur ? `blur(${flake.blur}px)` : undefined,
          '--ny-drift': flake.drift,
        } as CSSProperties;

        return (
          <span
            key={index}
            className={`ny-snowflake${flake.crystal ? ' ny-snowflake-crystal' : ''}`}
            style={style}
          >
            {flake.crystal && <CrystalIcon spin={flake.spin} />}
          </span>
        );
      })}
    </div>
  );
}
