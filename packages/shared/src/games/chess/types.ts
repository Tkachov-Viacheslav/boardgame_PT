import { z } from 'zod';
import type { GameResult, PlayerInfo } from '../../types';

export const CHESS_BOARD_SIZE = 8;
export const MAX_HALF_MOVE_CLOCK = 100;
export const REPETITION_DRAW_COUNT = 3;

export const CHESS_COLORS = ['white', 'black'] as const;
export type ChessColor = (typeof CHESS_COLORS)[number];

export const CHESS_PIECE_TYPES = [
  'pawn',
  'knight',
  'bishop',
  'rook',
  'queen',
  'king',
] as const;
export type ChessPieceType = (typeof CHESS_PIECE_TYPES)[number];

export const CHESS_PROMOTION_PIECES = ['queen', 'rook', 'bishop', 'knight'] as const;
export type ChessPromotionPiece = (typeof CHESS_PROMOTION_PIECES)[number];

export const CHESS_PIECE_VALUES: Readonly<Record<ChessPieceType, number>> = {
  pawn: 1,
  knight: 3,
  bishop: 3,
  rook: 5,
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

export type ChessConfig = Record<string, never>;

export const ChessConfigSchema = z
  .object({}, { invalid_type_error: 'Некоректні налаштування гри Шахи' })
  .passthrough()
  .optional()
  .transform((): ChessConfig => ({}));

export const ChessPosSchema = z.object(
  {
    row: z
      .number({
        required_error: 'Вкажіть рядок клітинки',
        invalid_type_error: 'Рядок клітинки має бути числом',
      })
      .int('Рядок клітинки має бути цілим числом')
      .min(0, 'Рядок клітинки має бути від 0 до 7')
      .max(CHESS_BOARD_SIZE - 1, 'Рядок клітинки має бути від 0 до 7'),
    col: z
      .number({
        required_error: 'Вкажіть стовпчик клітинки',
        invalid_type_error: 'Стовпчик клітинки має бути числом',
      })
      .int('Стовпчик клітинки має бути цілим числом')
      .min(0, 'Стовпчик клітинки має бути від 0 до 7')
      .max(CHESS_BOARD_SIZE - 1, 'Стовпчик клітинки має бути від 0 до 7'),
  },
  {
    required_error: 'Вкажіть координати клітинки',
    invalid_type_error: 'Координати клітинки мають бути обʼєктом',
  },
);

export const ChessPromotionPieceSchema = z.enum(CHESS_PROMOTION_PIECES, {
  invalid_type_error: 'Некоректна фігура для перетворення пішака',
});

export const ChessMoveSchema = z.object(
  {
    from: ChessPosSchema,
    to: ChessPosSchema,
    promotion: ChessPromotionPieceSchema.optional(),
  },
  {
    required_error: 'Вкажіть параметри ходу',
    invalid_type_error: 'Хід має бути обʼєктом із координатами from і to',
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
  readonly isCastle?: boolean;
  readonly isEnPassant?: boolean;
  readonly promotion?: ChessPromotionPiece;
}

export interface ChessLegalMove {
  readonly from: ChessPos;
  readonly to: ChessPos;
  readonly isCapture: boolean;
  readonly isCastle: boolean;
  readonly isEnPassant: boolean;
  readonly requiresPromotion: boolean;
}

export interface ResolvedChessMove {
  readonly from: ChessPos;
  readonly to: ChessPos;
  readonly piece: ChessPiece;
  readonly captured?: ChessPieceType;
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
