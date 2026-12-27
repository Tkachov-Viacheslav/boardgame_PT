'use client';

import type { ChessColor, ChessPieceType, ChessVariant } from '@boardgame/shared';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { cn } from '@/lib/cn';
import { CHESS_PIECE_LABELS, ChessPieceSvg } from './ChessPieceSvg';

export interface OwlPieceMeta {
  readonly number: number;
  readonly type: ChessPieceType;
  readonly nameUk: string;
  readonly shortHintUk: string;
}

export const OWL_PIECE_LIST: readonly OwlPieceMeta[] = [
  {
    number: 1,
    type: 'king',
    nameUk: 'Гетьман (Король)',
    shortHintUk: 'На 1 клітинку в будь-який бік, без рокіровки.',
  },
  {
    number: 2,
    type: 'queen',
    nameUk: 'Отаман (Ферзь)',
    shortHintUk: 'На будь-яку відстань по прямих та діагоналях.',
  },
  {
    number: 3,
    type: 'rook',
    nameUk: 'Пластун загінний (Тура)',
    shortHintUk: 'На будь-яку відстань по горизонталі й вертикалі.',
  },
  {
    number: 4,
    type: 'bishop',
    nameUk: 'Пластун герцівник (Слон)',
    shortHintUk: 'На будь-яку відстань по діагоналях.',
  },
  {
    number: 5,
    type: 'knight',
    nameUk: 'Вершник (Кінь)',
    shortHintUk: 'Стрибає кутом 3×3 на (±2, ±2) через інші фігури.',
  },
  {
    number: 6,
    type: 'pawn',
    nameUk: 'Козак (Пішак)',
    shortHintUk: 'Уперед до 6 клітинок на першому ході, далі по 1; бʼє по діагоналі.',
  },
  {
    number: 7,
    type: 'sotnykRook',
    nameUk: 'Сотник городовий',
    shortHintUk: 'Ходить як Тура; бʼє фігуру й може стати на її місце або пролетіти далі.',
  },
  {
    number: 8,
    type: 'sotnykBishop',
    nameUk: 'Сотник наказний',
    shortHintUk: 'Ходить як Слон; бʼє фігуру й може стати на її місце або пролетіти далі.',
  },
  {
    number: 9,
    type: 'jumper',
    nameUk: 'Стрибунець',
    shortHintUk: 'Перестрибує через 1 клітинку по прямій і діагоналі в усі 8 боків.',
  },
];

export const OWL_PIECE_META_MAP: Readonly<Record<ChessPieceType, OwlPieceMeta>> = {
  king: OWL_PIECE_LIST[0]!,
  queen: OWL_PIECE_LIST[1]!,
  rook: OWL_PIECE_LIST[2]!,
  bishop: OWL_PIECE_LIST[3]!,
  knight: OWL_PIECE_LIST[4]!,
  pawn: OWL_PIECE_LIST[5]!,
  sotnykRook: OWL_PIECE_LIST[6]!,
  sotnykBishop: OWL_PIECE_LIST[7]!,
  jumper: OWL_PIECE_LIST[8]!,
};

export function getChessPieceLabel(type: ChessPieceType, variant: ChessVariant): string {
  return variant === 'owl' ? OWL_PIECE_META_MAP[type].nameUk : CHESS_PIECE_LABELS[type];
}

export interface ChessPieceIconProps {
  type: ChessPieceType;
  color: ChessColor;
  variant: ChessVariant;
  className?: string;
  sizePx?: number;
  sizes?: string;
}

export function ChessPieceIcon({
  type,
  color,
  variant,
  className,
  sizePx = 48,
  sizes,
}: ChessPieceIconProps): React.JSX.Element {
  if (variant !== 'owl') {
    return <ChessPieceSvg type={type} color={color} className={className} />;
  }

  return (
    <AdaptiveImage
      src={`/chess-owl/${color}-${type}.png`}
      alt={OWL_PIECE_META_MAP[type].nameUk}
      width={sizePx}
      height={sizePx}
      sizes={sizes ?? `${sizePx}px`}
      draggable={false}
      className={cn(
        'select-none object-contain drop-shadow-[0_1px_2px_rgba(24,15,8,0.42)]',
        className,
      )}
    />
  );
}
