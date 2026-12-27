'use client';

interface BulbColor {
  color: string;
  glow: string;
}

const BULB_COLORS: readonly BulbColor[] = [
  { color: '#F3BE4F', glow: 'rgba(243, 190, 79, 0.75)' },
  { color: '#D66847', glow: 'rgba(214, 104, 71, 0.7)' },
  { color: '#639667', glow: 'rgba(99, 150, 103, 0.65)' },
  { color: '#7FB2D9', glow: 'rgba(127, 178, 217, 0.7)' },
  { color: '#FFF0C2', glow: 'rgba(255, 240, 194, 0.8)' },
];

const SEGMENT_COUNT = 26;
const BULB_PARAMS: readonly number[] = [0.18, 0.5, 0.82];

interface BulbSpec {
  x: number;
  y: number;
  angle: number;
  color: BulbColor;
  delay: string;
}

/** Точка на квадратичній кривій M0 4 Q50 34 100 4 (t ∈ [0..1]). */
function bulbAt(segment: number, slot: number): BulbSpec {
  const t = BULB_PARAMS[slot]!;
  const index = segment * BULB_PARAMS.length + slot;
  return {
    x: 100 * t,
    y: 4 + 60 * t * (1 - t),
    angle: (0.5 - t) * 40,
    color: BULB_COLORS[index % BULB_COLORS.length]!,
    delay: `${((index * 0.41) % 3).toFixed(2)}s`,
  };
}

function GarlandSegment({ segment }: { segment: number }): React.JSX.Element {
  return (
    <svg viewBox="0 0 100 44" width="100" height="44" className="shrink-0">
      <path
        d="M0 4 Q50 34 100 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="text-[#3f5a3c]/70 dark:text-[#6f8f69]/70"
      />
      {BULB_PARAMS.map((_, slot) => {
        const bulb = bulbAt(segment, slot);
        return (
          <g key={slot} transform={`translate(${bulb.x} ${bulb.y}) rotate(${bulb.angle})`}>
            <rect x="-2" y="0" width="4" height="4" rx="1" fill="#6b5a46" />
            <path
              d="M-3.6 4 Q-4.4 11 0 12.6 Q4.4 11 3.6 4 Z"
              fill={bulb.color.color}
              className="ny-bulb"
              style={{
                animationDelay: bulb.delay,
                filter: `drop-shadow(0 0 4px ${bulb.color.glow})`,
              }}
            />
            <ellipse cx="-1.2" cy="7" rx="0.8" ry="1.6" fill="#fff" opacity="0.55" />
          </g>
        );
      })}
    </svg>
  );
}

export function NewYearGarland({
  compact = false,
}: {
  compact?: boolean;
}): React.JSX.Element {
  const wrapper = compact
    ? 'pointer-events-none absolute inset-x-0 top-0 z-10 flex h-8 select-none overflow-hidden'
    : 'pointer-events-none relative z-30 -mb-8 flex h-11 w-full select-none overflow-hidden';
  const inner = compact ? 'flex w-[143%] origin-top-left scale-[0.7]' : 'flex';

  return (
    <div aria-hidden="true" className={wrapper}>
      <div className={inner}>
      {Array.from({ length: SEGMENT_COUNT }, (_, i) => (
        <GarlandSegment key={i} segment={i} />
      ))}
      </div>
    </div>
  );
}
