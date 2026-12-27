import { isKingInCheck } from './attacks';
import { encodeMoveCode } from './bot-tt';
import type {
  ChessBoard,
  ChessColor,
  ChessPieceType,
  ChessPos,
  ChessVariant,
  ResolvedChessMove,
} from './types';

export const PIECE_CENTIPAWNS: Readonly<Record<ChessPieceType, number>> = {
  pawn: 100,
  knight: 320,
  bishop: 335,
  jumper: 430,
  rook: 500,
  sotnykBishop: 540,
  sotnykRook: 720,
  queen: 920,
  king: 20_000,
};

const PAWN_PST_8: readonly number[] = [
  0, 0, 0, 0, 0, 0, 0, 0,
  50, 50, 50, 50, 50, 50, 50, 50,
  12, 12, 22, 32, 32, 22, 12, 12,
  6, 6, 12, 26, 26, 12, 6, 6,
  0, 0, 4, 22, 22, 4, 0, 0,
  5, -4, -8, 2, 2, -8, -4, 5,
  5, 10, 10, -20, -20, 10, 10, 5,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const KNIGHT_PST_8: readonly number[] = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 4, 4, 0, -20, -40,
  -30, 4, 12, 16, 16, 12, 4, -30,
  -30, 6, 16, 22, 22, 16, 6, -30,
  -30, 4, 16, 22, 22, 16, 4, -30,
  -30, 6, 12, 16, 16, 12, 6, -30,
  -40, -20, 0, 6, 6, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const BISHOP_PST_8: readonly number[] = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 4, 0, 0, 0, 0, 4, -10,
  -10, 6, 10, 10, 10, 10, 6, -10,
  -10, 4, 10, 14, 14, 10, 4, -10,
  -10, 6, 8, 14, 14, 8, 6, -10,
  -10, 10, 10, 10, 10, 10, 10, -10,
  -10, 8, 0, 0, 0, 0, 8, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const ROOK_PST_8: readonly number[] = [
  0, 0, 4, 6, 6, 4, 0, 0,
  6, 12, 12, 12, 12, 12, 12, 6,
  -4, 0, 0, 0, 0, 0, 0, -4,
  -4, 0, 0, 0, 0, 0, 0, -4,
  -4, 0, 0, 0, 0, 0, 0, -4,
  -4, 0, 0, 0, 0, 0, 0, -4,
  -4, 0, 0, 0, 0, 0, 0, -4,
  0, 0, 4, 10, 10, 4, 0, 0,
];

const QUEEN_PST_8: readonly number[] = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 0, 0, 0, 0, 0, -10,
  -10, 0, 5, 5, 5, 5, 0, -10,
  -5, 0, 5, 8, 8, 5, 0, -5,
  0, 0, 5, 8, 8, 5, 0, -5,
  -10, 5, 5, 5, 5, 5, 0, -10,
  -10, 0, 5, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const KING_MID_PST_8: readonly number[] = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  20, 32, 12, 0, 0, 12, 32, 20,
];

const KING_END_PST_8: readonly number[] = [
  -40, -25, -20, -15, -15, -20, -25, -40,
  -25, -10, 0, 5, 5, 0, -10, -25,
  -20, 0, 15, 20, 20, 15, 0, -20,
  -15, 5, 20, 28, 28, 20, 5, -15,
  -15, 5, 20, 28, 28, 20, 5, -15,
  -20, 0, 15, 20, 20, 15, 0, -20,
  -25, -10, 0, 5, 5, 0, -10, -25,
  -40, -25, -20, -15, -15, -20, -25, -40,
];

function classicPstBonus(
  type: ChessPieceType,
  row: number,
  col: number,
  color: ChessColor,
  isEndgame: boolean,
): number {
  const r = color === 'white' ? row : 7 - row;
  const idx = r * 8 + col;
  switch (type) {
    case 'pawn':
      return PAWN_PST_8[idx] ?? 0;
    case 'knight':
      return KNIGHT_PST_8[idx] ?? 0;
    case 'bishop':
      return BISHOP_PST_8[idx] ?? 0;
    case 'rook':
      return ROOK_PST_8[idx] ?? 0;
    case 'queen':
      return QUEEN_PST_8[idx] ?? 0;
    case 'king':
      return (isEndgame ? KING_END_PST_8[idx] : KING_MID_PST_8[idx]) ?? 0;
    default:
      return 0;
  }
}

function owlPositionalBonus(
  type: ChessPieceType,
  row: number,
  col: number,
  color: ChessColor,
  size: number,
): number {
  const half = (size - 1) / 2;
  const centerDist = Math.abs(row - half) + Math.abs(col - half);
  const maxDist = size - 1;
  const centrality = Math.round(((maxDist - centerDist) / maxDist) * 26);

  if (type === 'pawn') {
    const progress = color === 'white' ? size - 1 - row : row;
    return progress * 5 + Math.round(centrality * 0.4);
  }
  if (type === 'king') {
    const homeRow = color === 'white' ? size - 1 : 0;
    const distFromHome = Math.abs(row - homeRow);
    return -distFromHome * 8;
  }
  return centrality;
}

const PASSED_PAWN_BONUS_8: readonly number[] = [0, 12, 22, 38, 62, 95, 145, 0];

function evaluateClassicStructure(
  board: ChessBoard,
  perspective: ChessColor,
  isEndgame: boolean,
): number {
  const whitePawnCols = new Int8Array(8);
  const blackPawnCols = new Int8Array(8);
  const whitePawns: Array<{ r: number; c: number }> = [];
  const blackPawns: Array<{ r: number; c: number }> = [];
  const rooks: Array<{ color: ChessColor; c: number }> = [];
  let whiteKing: ChessPos | null = null;
  let blackKing: ChessPos | null = null;

  for (let r = 0; r < 8; r += 1) {
    const row = board[r]!;
    for (let c = 0; c < 8; c += 1) {
      const p = row[c];
      if (!p) continue;
      if (p.type === 'pawn') {
        if (p.color === 'white') {
          whitePawnCols[c]! += 1;
          whitePawns.push({ r, c });
        } else {
          blackPawnCols[c]! += 1;
          blackPawns.push({ r, c });
        }
      } else if (p.type === 'rook') {
        rooks.push({ color: p.color, c });
      } else if (p.type === 'king') {
        if (p.color === 'white') whiteKing = { row: r, col: c };
        else blackKing = { row: r, col: c };
      }
    }
  }

  let whiteScore = 0;
  let blackScore = 0;

  // Здвоєні та ізольовані пішаки
  for (let c = 0; c < 8; c += 1) {
    if (whitePawnCols[c]! > 1) whiteScore -= (whitePawnCols[c]! - 1) * 14;
    if (blackPawnCols[c]! > 1) blackScore -= (blackPawnCols[c]! - 1) * 14;
    if (whitePawnCols[c]! > 0) {
      const hasNeighbor =
        (c > 0 && whitePawnCols[c - 1]! > 0) || (c < 7 && whitePawnCols[c + 1]! > 0);
      if (!hasNeighbor) whiteScore -= 12;
    }
    if (blackPawnCols[c]! > 0) {
      const hasNeighbor =
        (c > 0 && blackPawnCols[c - 1]! > 0) || (c < 7 && blackPawnCols[c + 1]! > 0);
      if (!hasNeighbor) blackScore -= 12;
    }
  }

  // Прохідні пішаки
  const passedScale = isEndgame ? 1.35 : 1;
  for (const wp of whitePawns) {
    const blocked = blackPawns.some((bp) => bp.r < wp.r && Math.abs(bp.c - wp.c) <= 1);
    if (!blocked) {
      whiteScore += Math.round((PASSED_PAWN_BONUS_8[7 - wp.r] ?? 0) * passedScale);
    }
  }
  for (const bp of blackPawns) {
    const blocked = whitePawns.some((wp) => wp.r > bp.r && Math.abs(wp.c - bp.c) <= 1);
    if (!blocked) {
      blackScore += Math.round((PASSED_PAWN_BONUS_8[bp.r] ?? 0) * passedScale);
    }
  }

  // Тури на відкритих та напіввідкритих вертикалях
  for (const rook of rooks) {
    const ownPawns = rook.color === 'white' ? whitePawnCols[rook.c]! : blackPawnCols[rook.c]!;
    const oppPawns = rook.color === 'white' ? blackPawnCols[rook.c]! : whitePawnCols[rook.c]!;
    const bonus = ownPawns === 0 ? (oppPawns === 0 ? 22 : 12) : 0;
    if (rook.color === 'white') whiteScore += bonus;
    else blackScore += bonus;
  }

  // Пішаковий щит короля у мітельшпілі
  if (!isEndgame) {
    if (whiteKing && whiteKing.row >= 6) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const c = whiteKing.col + dc;
        if (c >= 0 && c < 8 && board[whiteKing.row - 1]?.[c]?.type === 'pawn' && board[whiteKing.row - 1]?.[c]?.color === 'white') {
          whiteScore += 10;
        }
      }
    }
    if (blackKing && blackKing.row <= 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const c = blackKing.col + dc;
        if (c >= 0 && c < 8 && board[blackKing.row + 1]?.[c]?.type === 'pawn' && board[blackKing.row + 1]?.[c]?.color === 'black') {
          blackScore += 10;
        }
      }
    }
  }

  return perspective === 'white' ? whiteScore - blackScore : blackScore - whiteScore;
}

export function evaluateChessBoard(
  board: ChessBoard,
  perspective: ChessColor,
  variant: ChessVariant,
): number {
  const size = board.length;
  let nonKingMaterial = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  for (let r = 0; r < size; r += 1) {
    const row = board[r]!;
    for (let c = 0; c < size; c += 1) {
      const piece = row[c];
      if (!piece || piece.type === 'king') continue;
      nonKingMaterial += PIECE_CENTIPAWNS[piece.type];
      if (piece.type === 'bishop') {
        if (piece.color === 'white') whiteBishops += 1;
        else blackBishops += 1;
      }
    }
  }

  const isEndgame = size === 8 && nonKingMaterial <= 2600;
  let score = 0;

  for (let r = 0; r < size; r += 1) {
    const row = board[r]!;
    for (let c = 0; c < size; c += 1) {
      const piece = row[c];
      if (!piece) continue;
      const base = PIECE_CENTIPAWNS[piece.type];
      const pos =
        size === 8
          ? classicPstBonus(piece.type, r, c, piece.color, isEndgame)
          : owlPositionalBonus(piece.type, r, c, piece.color, size);
      const val = base + pos;
      score += piece.color === perspective ? val : -val;
    }
  }

  if (size === 8) {
    score += evaluateClassicStructure(board, perspective, isEndgame);
  }

  if (whiteBishops >= 2) score += perspective === 'white' ? 28 : -28;
  if (blackBishops >= 2) score += perspective === 'black' ? 28 : -28;

  if (isKingInCheck(board, perspective, variant)) {
    score -= 35;
  }

  return score;
}

export function orderChessMoveScore(
  move: ResolvedChessMove,
  boardSize: number,
  ttMoveCode = 0,
  killer1 = 0,
  killer2 = 0,
): number {
  const code = encodeMoveCode(move.from, move.to);
  if (ttMoveCode !== 0 && code === ttMoveCode) {
    return 1_000_000;
  }
  let score = 0;
  if (move.captured) {
    score += 20_000 + PIECE_CENTIPAWNS[move.captured] * 10 - PIECE_CENTIPAWNS[move.piece.type];
  } else if (code !== 0 && (code === killer1 || code === killer2)) {
    score += 12_000;
  }
  if (move.requiresPromotion) {
    score += 18_500;
  }
  if (move.isCastle) {
    score += 750;
  }
  const half = (boardSize - 1) / 2;
  const dist = Math.abs(move.to.row - half) + Math.abs(move.to.col - half);
  score += Math.round((boardSize - dist) * 4);
  return score;
}

export function sortChessMoves(
  moves: readonly ResolvedChessMove[],
  boardSize: number,
  ttMoveCode = 0,
  killer1 = 0,
  killer2 = 0,
): ResolvedChessMove[] {
  const scored = moves.map((move) => ({
    move,
    score: orderChessMoveScore(move, boardSize, ttMoveCode, killer1, killer2),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.move);
}

export function isCenterSquare(pos: ChessPos, boardSize: number): boolean {
  const half = boardSize / 2;
  return Math.abs(pos.row - (half - 0.5)) <= 1 && Math.abs(pos.col - (half - 0.5)) <= 1;
}
