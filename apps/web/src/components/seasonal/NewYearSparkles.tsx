'use client';

interface SparkleSpec {
  left: string;
  top: string;
  size: number;
  delay: string;
}

const SPARKLES: readonly SparkleSpec[] = Array.from({ length: 14 }, (_, i) => ({
  left: `${((i * 53 + 7) % 94) + 3}%`,
  top: `${60 + ((i * 29) % 140)}px`,
  size: 8 + (i % 3) * 3,
  delay: `${((i * 0.63) % 3.5).toFixed(2)}s`,
}));

export function NewYearSparkles(): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-30 h-64 select-none overflow-hidden"
    >
      {SPARKLES.map((s, i) => (
        <svg
          key={i}
          viewBox="0 0 20 20"
          width={s.size}
          height={s.size}
          className="ny-sparkle absolute text-[#E8A93A] dark:text-[#FFE9A8]"
          style={{ left: s.left, top: s.top, animationDelay: s.delay }}
        >
          <path
            d="M10 0 Q11 9 20 10 Q11 11 10 20 Q9 11 0 10 Q9 9 10 0 Z"
            fill="currentColor"
          />
        </svg>
      ))}
    </div>
  );
}
