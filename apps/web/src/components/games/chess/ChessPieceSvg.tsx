'use client';

import type { ChessColor, ChessPieceType } from '@boardgame/shared';
import { cn } from '@/lib/cn';

export interface ChessPieceSvgProps {
  type: ChessPieceType;
  color: ChessColor;
  className?: string;
}

export const CHESS_PIECE_LABELS: Readonly<Record<ChessPieceType, string>> = {
  pawn: 'Пішак',
  knight: 'Кінь',
  bishop: 'Слон',
  rook: 'Тура',
  queen: 'Ферзь',
  king: 'Король',
  sotnykRook: 'Сотник городовий',
  sotnykBishop: 'Сотник наказний',
  jumper: 'Стрибунець',
};

interface PiecePalette {
  fill: string;
  stroke: string;
  detail: string;
}

function getPalette(color: ChessColor): PiecePalette {
  if (color === 'white') {
    return {
      fill: '#FFFDF8',
      stroke: '#3A2C20',
      detail: '#3A2C20',
    };
  }
  return {
    fill: '#3A2C20',
    stroke: '#1E150E',
    detail: '#EFE3CE',
  };
}

function PawnGlyph({ palette }: { palette: PiecePalette }): React.JSX.Element {
  return (
    <path
      d="M22.5 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm-4.2 9.5c-1.8 1.5-2.8 3.6-2.8 6 0 2 1 3.7 2.5 4.8-3 1.2-6 4.1-6 8.2h21c0-4.1-3-7-6-8.2 1.5-1.1 2.5-2.8 2.5-4.8 0-2.4-1-4.5-2.8-6h-8.4Z"
      fill={palette.fill}
      stroke={palette.stroke}
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function RookGlyph({ palette }: { palette: PiecePalette }): React.JSX.Element {
  return (
    <g
      fill={palette.fill}
      stroke={palette.stroke}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 39h27v-3H9v3Zm3-3v-4h21v4H12Zm-1-22V9h4v2h5V9h5v2h5V9h4v5" />
      <path d="M34 14l-3 3H14l-3-3" />
      <path d="M31 17v12.5H14V17" />
      <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
      <path d="M12 35.5h21" stroke={palette.detail} strokeWidth="1.15" />
      <path d="M14 29.5h17" stroke={palette.detail} strokeWidth="1.15" />
    </g>
  );
}

function KnightGlyph({ palette }: { palette: PiecePalette }): React.JSX.Element {
  return (
    <g
      fill={palette.fill}
      stroke={palette.stroke}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
      <path d="M24 18c.4 2.9-5.6 7.4-8 9-3 2-2.8 4.3-5 4-1-.9 1.4-3 0-3-1 0 .2 1.2-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.9-1.9 2-3.5c-.7-1-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.8-2 2.5-3c1 0 1 3 1 3" />
      <circle cx="15" cy="15.5" r="1.1" fill={palette.detail} stroke="none" />
      <path
        d="M24.5 10.4c5.5 2.4 9.7 9 10 24.6"
        fill="none"
        stroke={palette.detail}
        strokeWidth="1.15"
      />
    </g>
  );
}

function BishopGlyph({ palette }: { palette: PiecePalette }): React.JSX.Element {
  return (
    <g
      fill={palette.fill}
      stroke={palette.stroke}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 36c3.4-1 10.1.4 13.5-2 3.4 2.4 10.1 1 13.5 2 0 0 1.6.5 3 2-.7 1-1.7 1-3 .5-3.4-1-10.1.5-13.5-1-3.4 1.5-10.1 0-13.5 1-1.3.5-2.3.5-3-.5 1.4-1.5 3-2 3-2Z" />
      <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2Z" />
      <circle cx="22.5" cy="8" r="2.5" />
      <path
        d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5"
        fill="none"
        stroke={palette.detail}
        strokeWidth="1.3"
      />
    </g>
  );
}

function QueenGlyph({ palette }: { palette: PiecePalette }): React.JSX.Element {
  return (
    <g
      fill={palette.fill}
      stroke={palette.stroke}
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="6" cy="12" r="2.2" />
      <circle cx="14" cy="9" r="2.2" />
      <circle cx="22.5" cy="8" r="2.2" />
      <circle cx="31" cy="9" r="2.2" />
      <circle cx="39" cy="12" r="2.2" />
      <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26Z" />
      <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0Z" />
      <path
        d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0"
        fill="none"
        stroke={palette.detail}
        strokeWidth="1.2"
      />
    </g>
  );
}

function KingGlyph({ palette }: { palette: PiecePalette }): React.JSX.Element {
  return (
    <g
      fill={palette.fill}
      stroke={palette.stroke}
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M22.5 11.6V6M20 8h5" fill="none" strokeWidth="1.9" />
      <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5Z" />
      <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37Z" />
      <path
        d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0"
        fill="none"
        stroke={palette.detail}
        strokeWidth="1.2"
      />
    </g>
  );
}

export function ChessPieceSvg({
  type,
  color,
  className,
}: ChessPieceSvgProps): React.JSX.Element {
  const palette = getPalette(color);

  return (
    <svg
      viewBox="0 0 45 45"
      aria-hidden="true"
      className={cn(
        'select-none drop-shadow-[0_2px_2px_rgba(32,20,12,0.34)]',
        className,
      )}
    >
      {type === 'pawn' && <PawnGlyph palette={palette} />}
      {type === 'rook' && <RookGlyph palette={palette} />}
      {type === 'knight' && <KnightGlyph palette={palette} />}
      {type === 'bishop' && <BishopGlyph palette={palette} />}
      {type === 'queen' && <QueenGlyph palette={palette} />}
      {type === 'king' && <KingGlyph palette={palette} />}
    </svg>
  );
}
