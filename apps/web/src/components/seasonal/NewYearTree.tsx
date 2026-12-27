'use client';

import type { MouseEvent } from 'react';
import { burstConfetti } from './confetti';
import { playJingle } from './newYearSound';

interface Ornament {
  cx: number;
  cy: number;
  color: string;
}

const ORNAMENTS: readonly Ornament[] = [
  { cx: 40, cy: 52, color: '#F3BE4F' },
  { cx: 58, cy: 70, color: '#D66847' },
  { cx: 30, cy: 86, color: '#7FB2D9' },
  { cx: 66, cy: 104, color: '#F3BE4F' },
  { cx: 44, cy: 114, color: '#D66847' },
  { cx: 24, cy: 124, color: '#FFF0C2' },
  { cx: 78, cy: 128, color: '#7FB2D9' },
];

export function Tree({ className }: { className: string }): React.JSX.Element {
  const handleClick = (event: MouseEvent<SVGSVGElement>): void => {
    const rect = event.currentTarget.getBoundingClientRect();
    burstConfetti(rect.left + rect.width / 2, rect.top + rect.height * 0.3);
    playJingle();
  };

  return (
    <svg
      viewBox="0 0 100 150"
      width="100"
      height="150"
      role="presentation"
      onClick={handleClick}
      className={`pointer-events-auto fixed bottom-2 z-20 hidden cursor-pointer select-none transition-transform hover:scale-105 2xl:block ${className}`}
    >
      <rect x="45" y="134" width="10" height="14" rx="1.5" fill="#6b4a2f" />
      <path d="M50 22 L78 66 H22 Z" fill="#3f6b45" />
      <path d="M50 48 L86 100 H14 Z" fill="#35603c" />
      <path d="M50 78 L94 136 H6 Z" fill="#2c5233" />
      <path
        d="M50 4 l3.2 7 7.4 .8 -5.6 5 1.7 7.4 -6.7 -3.9 -6.7 3.9 1.7 -7.4 -5.6 -5 7.4 -.8 Z"
        fill="#F3BE4F"
        className="ny-bulb"
        style={{ filter: 'drop-shadow(0 0 5px rgba(243,190,79,0.85))' }}
      />
      {ORNAMENTS.map((o, i) => (
        <circle
          key={i}
          cx={o.cx}
          cy={o.cy}
          r="3.6"
          fill={o.color}
          className="ny-bulb"
          style={{
            animationDelay: `${(i * 0.5).toFixed(1)}s`,
            filter: `drop-shadow(0 0 3px ${o.color})`,
          }}
        />
      ))}
    </svg>
  );
}
