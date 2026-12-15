import {
  CHESS_PIECE_TYPES,
  type CastlingRights,
  type ChessBoard,
  type ChessColor,
  type ChessPieceType,
  type ChessPos,
} from './types';

export const TT_EXACT = 1;
export const TT_LOWER = 2;
export const TT_UPPER = 3;

const TT_BITS = 14;
const TT_SIZE = 1 << TT_BITS; // 16384 слотів без GC-тиску
const TT_MASK = TT_SIZE - 1;

const PIECE_INDEX: Record<ChessPieceType, number> = {
  pawn: 0,
  knight: 1,
  bishop: 2,
  rook: 3,
  queen: 4,
  king: 5,
  sotnykRook: 6,
  sotnykBishop: 7,
  jumper: 8,
};

// Детермінований PRNG для Zobrist-таблиць (до 16x16, 2 кольори × 9 типів)
function initZobristTables(): {
  pieceHi: Int32Array;
  pieceLo: Int32Array;
  turnHi: number;
  turnLo: number;
  castleHi: Int32Array;
  castleLo: Int32Array;
  epHi: Int32Array;
  epLo: Int32Array;
} {
  let s1 = 0x12345678 | 0;
  let s2 = 0x9e3779b9 | 0;
  const next32 = (): number => {
    s1 = (Math.imul(s1 ^ (s1 >>> 15), 0x85ebca6b) + 0x27d4eb2d) | 0;
    s2 = (Math.imul(s2 ^ (s2 >>> 13), 0xc2b2ae35) ^ s1) | 0;
    return s2;
  };

  const totalPieceSlots = 256 * 2 * CHESS_PIECE_TYPES.length;
  const pieceHi = new Int32Array(totalPieceSlots);
  const pieceLo = new Int32Array(totalPieceSlots);
  for (let i = 0; i < totalPieceSlots; i += 1) {
    pieceHi[i] = next32();
    pieceLo[i] = next32();
  }

  const castleHi = new Int32Array(16);
  const castleLo = new Int32Array(16);
  for (let i = 0; i < 16; i += 1) {
    castleHi[i] = next32();
    castleLo[i] = next32();
  }

  const epHi = new Int32Array(16);
  const epLo = new Int32Array(16);
  for (let i = 0; i < 16; i += 1) {
    epHi[i] = next32();
    epLo[i] = next32();
  }

  return {
    pieceHi,
    pieceLo,
    turnHi: next32(),
    turnLo: next32(),
    castleHi,
    castleLo,
    epHi,
    epLo,
  };
}

const Z = initZobristTables();

export interface ZobristHash {
  readonly hi: number;
  readonly lo: number;
}

export function computeZobristHash(
  board: ChessBoard,
  turnColor: ChessColor,
  castlingRights: CastlingRights,
  enPassantTarget: ChessPos | null,
): ZobristHash {
  let hi = 0;
  let lo = 0;
  const size = board.length;
  const stride = CHESS_PIECE_TYPES.length * 2;

  for (let r = 0; r < size; r += 1) {
    const row = board[r]!;
    for (let c = 0; c < size; c += 1) {
      const piece = row[c];
      if (!piece) continue;
      const sq = r * 16 + c;
      const colorOff = piece.color === 'white' ? 0 : CHESS_PIECE_TYPES.length;
      const idx = sq * stride + colorOff + PIECE_INDEX[piece.type];
      hi ^= Z.pieceHi[idx]!;
      lo ^= Z.pieceLo[idx]!;
    }
  }

  if (turnColor === 'black') {
    hi ^= Z.turnHi;
    lo ^= Z.turnLo;
  }

  const cMask =
    (castlingRights.whiteKingSide ? 1 : 0) |
    (castlingRights.whiteQueenSide ? 2 : 0) |
    (castlingRights.blackKingSide ? 4 : 0) |
    (castlingRights.blackQueenSide ? 8 : 0);
  hi ^= Z.castleHi[cMask]!;
  lo ^= Z.castleLo[cMask]!;

  if (enPassantTarget) {
    hi ^= Z.epHi[enPassantTarget.col & 15]!;
    lo ^= Z.epLo[enPassantTarget.col & 15]!;
  }

  return { hi, lo };
}

export interface TTEntry {
  readonly depth: number;
  readonly score: number;
  readonly flag: number;
  readonly moveCode: number;
}

export function encodeMoveCode(from: ChessPos, to: ChessPos): number {
  return (from.row << 12) | (from.col << 8) | (to.row << 4) | to.col;
}

export class ChessTranspositionTable {
  private readonly keysHi = new Int32Array(TT_SIZE);
  private readonly keysLo = new Int32Array(TT_SIZE);
  private readonly depths = new Int8Array(TT_SIZE);
  private readonly flags = new Uint8Array(TT_SIZE);
  private readonly scores = new Int32Array(TT_SIZE);
  private readonly moves = new Int32Array(TT_SIZE);

  public get(hash: ZobristHash): TTEntry | null {
    const idx = hash.lo & TT_MASK;
    const flag = this.flags[idx]!;
    if (flag === 0) return null;
    if (this.keysHi[idx] !== hash.hi || this.keysLo[idx] !== hash.lo) {
      return null;
    }
    return {
      depth: this.depths[idx]!,
      score: this.scores[idx]!,
      flag,
      moveCode: this.moves[idx]!,
    };
  }

  public set(
    hash: ZobristHash,
    depth: number,
    score: number,
    flag: number,
    moveCode: number,
  ): void {
    const idx = hash.lo & TT_MASK;
    if (
      this.flags[idx] !== 0 &&
      this.keysHi[idx] === hash.hi &&
      this.keysLo[idx] === hash.lo &&
      this.depths[idx]! > depth
    ) {
      return;
    }
    this.keysHi[idx] = hash.hi;
    this.keysLo[idx] = hash.lo;
    this.depths[idx] = depth;
    this.flags[idx] = flag;
    this.scores[idx] = Math.round(score);
    this.moves[idx] = moveCode;
  }
}
