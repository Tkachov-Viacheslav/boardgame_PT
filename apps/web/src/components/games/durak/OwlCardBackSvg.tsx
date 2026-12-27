'use client';

import { cn } from '@/lib/cn';

export interface OwlCardBackSvgProps {
  compact?: boolean;
  className?: string;
}

function CardFiligreeFrame({ compact }: { compact: boolean }): React.JSX.Element {
  return (
    <g>
      <rect width="100" height="140" rx="6" fill="#526B4B" />
      <rect
        x="4.5"
        y="4.5"
        width="91"
        height="131"
        rx="4"
        fill="#4A6344"
        stroke="#EADBC0"
        strokeWidth={compact ? '2.2' : '1.4'}
        strokeOpacity="0.85"
      />
      {!compact && (
        <>
          <rect
            x="8"
            y="8"
            width="84"
            height="124"
            rx="2.5"
            fill="none"
            stroke="#EADBC0"
            strokeWidth="0.7"
            strokeOpacity="0.45"
            strokeDasharray="3 2"
          />
          <circle cx="13" cy="13" r="1.6" fill="#F2C12E" fillOpacity="0.75" />
          <circle cx="87" cy="13" r="1.6" fill="#F2C12E" fillOpacity="0.75" />
          <circle cx="13" cy="127" r="1.6" fill="#F2C12E" fillOpacity="0.75" />
          <circle cx="87" cy="127" r="1.6" fill="#F2C12E" fillOpacity="0.75" />
        </>
      )}
    </g>
  );
}

function OwlWingsAndTails(): React.JSX.Element {
  return (
    <g stroke="#1F1915" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      {/* Left wing */}
      <path
        d="M36 69 C28 57, 17 55, 11 58 C14 63, 12 67, 16 70 C19 73, 21 77, 26 78 C30 80, 34 80, 38 77 Z"
        fill="#FFFDF9"
      />
      <path d="M18 63 Q24 62 28 66 M21 70 Q27 69 32 72" stroke="#C7CFD4" strokeWidth="1.7" fill="none" />

      {/* Right wing */}
      <path
        d="M64 69 C72 57, 83 55, 89 58 C86 63, 88 67, 84 70 C81 73, 79 77, 74 78 C70 80, 66 80, 62 77 Z"
        fill="#FFFDF9"
      />
      <path d="M82 63 Q76 62 72 66 M79 70 Q73 69 68 72" stroke="#C7CFD4" strokeWidth="1.7" fill="none" />

      {/* Upper fluttering scarf tail */}
      <path
        d="M62 77 C71 80, 77 73, 85 69 L87 76 C78 80, 72 86, 62 83 Z"
        fill="#D92B2B"
      />
      <path d="M69 78 L71 83 M77 73 L79 79 M84 70 L86 76" stroke="#F2C12E" strokeWidth="2.8" />

      {/* Lower fluttering scarf tail */}
      <path
        d="M61 81 C70 86, 80 86, 82 96 L75 98 C74 91, 66 91, 59 86 Z"
        fill="#D92B2B"
      />
      <path d="M67 84 L65 89 M74 87 L72 92 M79 92 L75 94" stroke="#F2C12E" strokeWidth="2.8" />
    </g>
  );
}

function OwlBodyAndFace({ compact }: { compact: boolean }): React.JSX.Element {
  return (
    <g>
      {/* Plump body & head */}
      <path
        d="M50 43 C63 43, 68 53, 67 68 C67 84, 60 95, 50 96 C40 95, 33 84, 33 68 C32 53, 37 43, 50 43 Z"
        fill="#FFFDF9"
        stroke="#1F1915"
        strokeWidth="2.6"
      />

      {/* Subtle grey speckles on forehead & belly */}
      {!compact && (
        <g fill="#C2CACF">
          <ellipse cx="45" cy="48" rx="1.6" ry="0.9" />
          <ellipse cx="50" cy="47" rx="1.6" ry="0.9" />
          <ellipse cx="55" cy="48" rx="1.6" ry="0.9" />
          <ellipse cx="43" cy="86" rx="2" ry="1.1" />
          <ellipse cx="50" cy="88" rx="2" ry="1.1" />
          <ellipse cx="57" cy="86" rx="2" ry="1.1" />
          <ellipse cx="46" cy="91" rx="1.7" ry="1" />
          <ellipse cx="54" cy="91" rx="1.7" ry="1" />
        </g>
      )}

      {/* Glossy black eyes + specular dots */}
      <circle cx="43" cy="59" r="5" fill="#14110F" />
      <circle cx="57" cy="59" r="5" fill="#14110F" />
      <circle cx="41.4" cy="57.3" r="1.6" fill="#FFFFFF" />
      <circle cx="55.4" cy="57.3" r="1.6" fill="#FFFFFF" />

      {/* Tiny dark triangular beak */}
      <path d="M47.8 64.5 L52.2 64.5 L50 69.5 Z" fill="#2B2623" />

      {/* Red-and-gold striped scarf around neck */}
      <path
        d="M32 72 Q50 77 68 72 L67 81 Q50 86 33 81 Z"
        fill="#D92B2B"
        stroke="#1F1915"
        strokeWidth="2.3"
        strokeLinejoin="round"
      />
      <path d="M39 74 L39 82 M47 75 L47 83 M55 75 L55 83 M62 74 L62 82" stroke="#F2C12E" strokeWidth="3.2" />

      {/* Little clawed feet */}
      <g fill="#FFFDF9" stroke="#1F1915" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M40 96 L43 94 L46 96 L47 99 L39 99 Z" />
        <path d="M54 96 L57 94 L60 96 L61 99 L53 99 Z" />
      </g>
    </g>
  );
}

export function OwlCardBackSvg({ compact = false, className }: OwlCardBackSvgProps): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 100 140"
      aria-hidden="true"
      className={cn('h-full w-full select-none', className)}
    >
      <CardFiligreeFrame compact={compact} />
      <g transform={compact ? 'translate(0 1) scale(1.02)' : undefined}>
        <OwlWingsAndTails />
        <OwlBodyAndFace compact={compact} />
      </g>
    </svg>
  );
}
