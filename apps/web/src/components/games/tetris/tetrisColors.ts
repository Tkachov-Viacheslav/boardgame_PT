import type { TetrisMode, TetrisPieceType } from '@boardgame/shared';

export interface PieceStyle {
  readonly fill: string;
  readonly border: string;
  readonly ghost: string;
  readonly mini: string;
}

export const TETRIS_PIECE_STYLES: Record<TetrisPieceType, PieceStyle> = {
  I: {
    fill: 'bg-cyan-400 dark:bg-cyan-400',
    border: 'border-cyan-200/80 border-b-cyan-600/80 border-r-cyan-600/80',
    ghost: 'border-cyan-400/70 bg-cyan-400/15',
    mini: 'bg-cyan-400',
  },
  O: {
    fill: 'bg-amber-400 dark:bg-amber-400',
    border: 'border-amber-200/80 border-b-amber-600/80 border-r-amber-600/80',
    ghost: 'border-amber-400/70 bg-amber-400/15',
    mini: 'bg-amber-400',
  },
  T: {
    fill: 'bg-purple-500 dark:bg-purple-500',
    border: 'border-purple-300/80 border-b-purple-700/80 border-r-purple-700/80',
    ghost: 'border-purple-400/70 bg-purple-400/15',
    mini: 'bg-purple-500',
  },
  S: {
    fill: 'bg-emerald-500 dark:bg-emerald-500',
    border: 'border-emerald-300/80 border-b-emerald-700/80 border-r-emerald-700/80',
    ghost: 'border-emerald-400/70 bg-emerald-400/15',
    mini: 'bg-emerald-500',
  },
  Z: {
    fill: 'bg-rose-500 dark:bg-rose-500',
    border: 'border-rose-300/80 border-b-rose-700/80 border-r-rose-700/80',
    ghost: 'border-rose-400/70 bg-rose-400/15',
    mini: 'bg-rose-500',
  },
  J: {
    fill: 'bg-blue-500 dark:bg-blue-500',
    border: 'border-blue-300/80 border-b-blue-700/80 border-r-blue-700/80',
    ghost: 'border-blue-400/70 bg-blue-400/15',
    mini: 'bg-blue-500',
  },
  L: {
    fill: 'bg-orange-500 dark:bg-orange-500',
    border: 'border-orange-300/80 border-b-orange-700/80 border-r-orange-700/80',
    ghost: 'border-orange-400/70 bg-orange-400/15',
    mini: 'bg-orange-500',
  },
};

export const TETRIS_MODE_LABELS_UK: Record<TetrisMode, string> = {
  marathon: 'Марафон',
  sprint: 'Спринт 40',
  ultra: 'Ультра 2 хв',
};
