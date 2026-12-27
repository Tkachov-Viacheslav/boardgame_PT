import { z } from 'zod';
import type { GameResult, PlayerInfo } from '../../types';

export const CHESS_BOARD_SIZE = 8;
export const OWL_CHESS_BOARD_SIZE = 16;
export const MAX_CHESS_BOARD_SIZE = 16;
export const OWL_PAWN_MAX_FIRST_STEP = 6;
export const MAX_HALF_MOVE_CLOCK = 100;
export const REPETITION_DRAW_COUNT = 3;

export const CHESS_VARIANTS = ['classic', 'owl'] as const;
export type ChessVariant = (typeof CHESS_VARIANTS)[number];

export const CHESS_COLORS = ['white', 'black'] as const;
export type ChessColor = (typeof CHESS_COLORS)[number];

export const CHESS_PIECE_TYPES = [
  'pawn',
  'knight',
  'bishop',
  'rook',
  'queen',
  'king',
  'sotnykRook',
  'sotnykBishop',
  'jumper',
] as const;
export type ChessPieceType = (typeof CHESS_PIECE_TYPES)[number];

export const CHESS_PROMOTION_PIECES = ['queen', 'rook', 'bishop', 'knight'] as const;
export const OWL_CHESS_PROMOTION_PIECES = [
  'queen',
  'sotnykRook',
  'sotnykBishop',
  'rook',
  'bishop',
  'jumper',
  'knight',
] as const;
export const ALL_CHESS_PROMOTION_PIECES = OWL_CHESS_PROMOTION_PIECES;
export type ChessPromotionPiece = (typeof ALL_CHESS_PROMOTION_PIECES)[number];

export const CHESS_PIECE_VALUES: Readonly<Record<ChessPieceType, number>> = {
  pawn: 1,
  knight: 3,
  bishop: 3,
  jumper: 4,
  rook: 5,
  sotnykBishop: 5,
  sotnykRook: 7,
  queen: 9,
  king: 0,
};

export interface ChessPiece {
  readonly color: ChessColor;
  readonly type: ChessPieceType;
}

export type ChessCell = ChessPiece | null;
export type ChessBoard = ChessCell[][];

export interface ChessPos {
  readonly row: number;
  readonly col: number;
}

export interface ChessMove {
  readonly from: ChessPos;
  readonly to: ChessPos;
  readonly promotion?: ChessPromotionPiece;
}

export interface ChessConfig {
  readonly variant: ChessVariant;
}

export const ChessConfigSchema = z
  .object(
    {
      variant: z.enum(CHESS_VARIANTS).optional(),
    },
    { error: 'Некоректні налаштування гри Шахи' },
  )
  .passthrough()
  .optional()
  .transform((val): ChessConfig => ({
    variant: val?.variant ?? 'classic',
  }));

export const ChessPosSchema = z.object(
  {
    row: z
      .number({
        error: (issue) =>
          issue.input === undefined ? 'Вкажіть рядок клітинки' : 'Рядок клітинки має бути числом',
      })
      .int('Рядок клітинки має бути цілим числом')
      .min(0, 'Рядок клітинки має бути від 0 до 15')
      .max(MAX_CHESS_BOARD_SIZE - 1, 'Рядок клітинки має бути від 0 до 15'),
    col: z
      .number({
        error: (issue) =>
          issue.input === undefined
            ? 'Вкажіть стовпчик клітинки'
            : 'Стовпчик клітинки має бути числом',
      })
      .int('Стовпчик клітинки має бути цілим числом')
      .min(0, 'Стовпчик клітинки має бути від 0 до 15')
      .max(MAX_CHESS_BOARD_SIZE - 1, 'Стовпчик клітинки має бути від 0 до 15'),
  },
  {
    error: (issue) =>
      issue.input === undefined
        ? 'Вкажіть координати клітинки'
        : 'Координати клітинки мають бути обʼєктом',
  },
);

export const ChessPromotionPieceSchema = z.enum(ALL_CHESS_PROMOTION_PIECES, {
  error: 'Некоректна фігура для перетворення пішака',
});

export const ChessMoveSchema = z.object(
  {
    from: ChessPosSchema,
    to: ChessPosSchema,
    promotion: ChessPromotionPieceSchema.optional(),
  },
  {
    error: (issue) =>
      issue.input === undefined
        ? 'Вкажіть параметри ходу'
        : 'Хід має бути обʼєктом із координатами from і to',
  },
);

export interface CastlingRights {
  readonly whiteKingSide: boolean;
  readonly whiteQueenSide: boolean;
  readonly blackKingSide: boolean;
  readonly blackQueenSide: boolean;
}

export interface ChessLastMove {
  readonly from: ChessPos;
  readonly to: ChessPos;
  readonly piece: ChessPieceType;
  readonly captured?: ChessPieceType;
  readonly capturedPos?: ChessPos;
  readonly isCastle?: boolean;
  readonly isEnPassant?: boolean;
  readonly promotion?: ChessPromotionPiece;
}

export interface ChessLegalMove {
  readonly from: ChessPos;
  readonly to: ChessPos;
  readonly isCapture: boolean;
  readonly capturedPos?: ChessPos;
  readonly isCastle: boolean;
  readonly isEnPassant: boolean;
  readonly requiresPromotion: boolean;
}

export interface ResolvedChessMove {
  readonly from: ChessPos;
  readonly to: ChessPos;
  readonly piece: ChessPiece;
  readonly captured?: ChessPieceType;
  readonly capturedPos?: ChessPos;
  readonly isCapture: boolean;
  readonly isCastle: boolean;
  readonly castleSide?: 'king' | 'queen';
  readonly isEnPassant: boolean;
  readonly requiresPromotion: boolean;
}

export interface ChessPlayerState extends PlayerInfo {
  readonly color: ChessColor;
}

export interface ChessPlayerSummary extends ChessPlayerState {
  readonly capturedPieces: ChessPieceType[];
  readonly materialAdvantage: number;
}

export interface ChessPlayersState {
  readonly white: ChessPlayerState;
  readonly black: ChessPlayerState;
}

export interface ChessPlayersView {
  readonly white: ChessPlayerSummary;
  readonly black: ChessPlayerSummary;
}

export interface ChessState {
  readonly variant: ChessVariant;
  readonly board: ChessBoard;
  readonly players: ChessPlayersState;
  readonly turnColor: ChessColor;
  readonly castlingRights: CastlingRights;
  readonly enPassantTarget: ChessPos | null;
  readonly halfMoveClock: number;
  readonly moveCount: number;
  readonly capturedByWhite: ChessPieceType[];
  readonly capturedByBlack: ChessPieceType[];
  readonly positionCounts: Readonly<Record<string, number>>;
  readonly lastMove: ChessLastMove | null;
  readonly result: GameResult | null;
}

export interface ChessView {
  readonly variant: ChessVariant;
  readonly board: ChessBoard;
  readonly players: ChessPlayersView;
  readonly turnColor: ChessColor;
  readonly activePlayerId: string | null;
  readonly inCheckColor: ChessColor | null;
  readonly lastMove: ChessLastMove | null;
  readonly legalMoves: ChessLegalMove[];
  readonly moveCount: number;
  readonly result: GameResult | null;
}
