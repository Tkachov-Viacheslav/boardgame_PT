import { isSquareAttacked } from './attacks';
import { cloneBoard, findKingPos, getOpponentColor, isInBounds, samePos } from './board';
import {
  OWL_PAWN_MAX_FIRST_STEP,
  type CastlingRights,
  type ChessBoard,
  type ChessColor,
  type ChessLegalMove,
  type ChessPiece,
  type ChessPos,
  type ChessPromotionPiece,
  type ChessState,
  type ChessVariant,
  type ResolvedChessMove,
} from './types';

const KNIGHT_STEPS: readonly (readonly [number, number])[] = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1],
];

const OWL_KNIGHT_STEPS: readonly (readonly [number, number])[] = [
  [-2, -2], [-2, 2], [2, -2], [2, 2],
];

const JUMPER_STEPS: readonly (readonly [number, number])[] = [
  [-2, 0], [2, 0], [0, -2], [0, 2],
  [-2, -2], [-2, 2], [2, -2], [2, 2],
];

const KING_STEPS: readonly (readonly [number, number])[] = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1],
  [0, 1], [1, -1], [1, 0], [1, 1],
];

const BISHOP_DIRS: readonly (readonly [number, number])[] = [
  [-1, -1], [-1, 1], [1, -1], [1, 1],
];

const ROOK_DIRS: readonly (readonly [number, number])[] = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
];

const QUEEN_DIRS: readonly (readonly [number, number])[] = [...BISHOP_DIRS, ...ROOK_DIRS];

function makeMove(
  from: ChessPos,
  to: ChessPos,
  piece: ChessPiece,
  extras: Partial<Omit<ResolvedChessMove, 'from' | 'to' | 'piece'>> = {},
): ResolvedChessMove {
  return {
    from,
    to,
    piece,
    isCapture: extras.isCapture ?? false,
    isCastle: extras.isCastle ?? false,
    isEnPassant: extras.isEnPassant ?? false,
    requiresPromotion: extras.requiresPromotion ?? false,
    ...(extras.captured ? { captured: extras.captured } : {}),
    ...(extras.capturedPos ? { capturedPos: extras.capturedPos } : {}),
    ...(extras.castleSide ? { castleSide: extras.castleSide } : {}),
  };
}

function generatePawnMoves(
  board: ChessBoard,
  from: ChessPos,
  piece: ChessPiece,
  enPassantTarget: ChessPos | null,
  variant: ChessVariant,
): ResolvedChessMove[] {
  const size = board.length;
  const moves: ResolvedChessMove[] = [];
  const dir = piece.color === 'white' ? -1 : 1;
  const startRow = piece.color === 'white' ? size - 2 : 1;
  const promoRow = piece.color === 'white' ? 0 : size - 1;
  const maxForward = from.row === startRow ? (variant === 'owl' ? OWL_PAWN_MAX_FIRST_STEP : 2) : 1;

  for (let step = 1; step <= maxForward; step += 1) {
    const nextRow = from.row + dir * step;
    if (!isInBounds(nextRow, from.col, size) || board[nextRow]?.[from.col] !== null) {
      break;
    }
    moves.push(
      makeMove(from, { row: nextRow, col: from.col }, piece, {
        requiresPromotion: nextRow === promoRow,
      }),
    );
  }

  const attackRow = from.row + dir;
  for (const dCol of [-1, 1]) {
    const targetCol = from.col + dCol;
    if (!isInBounds(attackRow, targetCol, size)) continue;
    const target: ChessPos = { row: attackRow, col: targetCol };
    const occupant = board[attackRow]?.[targetCol];
    if (occupant && occupant.color !== piece.color) {
      moves.push(
        makeMove(from, target, piece, {
          captured: occupant.type,
          capturedPos: target,
          isCapture: true,
          requiresPromotion: attackRow === promoRow,
        }),
      );
    } else if (variant === 'classic' && enPassantTarget && samePos(target, enPassantTarget)) {
      const sidePiece = board[from.row]?.[targetCol];
      if (sidePiece && sidePiece.color !== piece.color && sidePiece.type === 'pawn') {
        moves.push(makeMove(from, target, piece, { captured: 'pawn', isCapture: true, isEnPassant: true }));
      }
    }
  }
  return moves;
}

function generateStepMoves(
  board: ChessBoard,
  from: ChessPos,
  piece: ChessPiece,
  steps: readonly (readonly [number, number])[],
): ResolvedChessMove[] {
  const size = board.length;
  const moves: ResolvedChessMove[] = [];
  for (const [dRow, dCol] of steps) {
    const row = from.row + dRow;
    const col = from.col + dCol;
    if (!isInBounds(row, col, size)) continue;
    const occupant = board[row]?.[col];
    if (occupant && occupant.color === piece.color) continue;
    const to: ChessPos = { row, col };
    moves.push(
      makeMove(from, to, piece, {
        captured: occupant?.type,
        ...(occupant ? { capturedPos: to } : {}),
        isCapture: Boolean(occupant),
      }),
    );
  }
  return moves;
}

function generateSlidingMoves(
  board: ChessBoard,
  from: ChessPos,
  piece: ChessPiece,
  directions: readonly (readonly [number, number])[],
): ResolvedChessMove[] {
  const size = board.length;
  const moves: ResolvedChessMove[] = [];
  for (const [dRow, dCol] of directions) {
    let row = from.row + dRow;
    let col = from.col + dCol;
    while (isInBounds(row, col, size)) {
      const occupant = board[row]?.[col];
      const to: ChessPos = { row, col };
      if (!occupant) {
        moves.push(makeMove(from, to, piece));
      } else {
        if (occupant.color !== piece.color) {
          moves.push(
            makeMove(from, to, piece, {
              captured: occupant.type,
              capturedPos: to,
              isCapture: true,
            }),
          );
        }
        break;
      }
      row += dRow;
      col += dCol;
    }
  }
  return moves;
}

function generateSotnykMoves(
  board: ChessBoard,
  from: ChessPos,
  piece: ChessPiece,
  directions: readonly (readonly [number, number])[],
): ResolvedChessMove[] {
  const size = board.length;
  const moves: ResolvedChessMove[] = [];
  for (const [dRow, dCol] of directions) {
    let row = from.row + dRow;
    let col = from.col + dCol;
    let capturedHit: { pos: ChessPos; type: ChessPiece['type'] } | null = null;
    while (isInBounds(row, col, size)) {
      const occupant = board[row]?.[col];
      const to: ChessPos = { row, col };
      if (!capturedHit) {
        if (!occupant) {
          moves.push(makeMove(from, to, piece));
        } else if (occupant.color !== piece.color) {
          capturedHit = { pos: to, type: occupant.type };
          moves.push(
            makeMove(from, to, piece, {
              captured: capturedHit.type,
              capturedPos: capturedHit.pos,
              isCapture: true,
            }),
          );
        } else {
          break;
        }
      } else {
        if (occupant) break;
        moves.push(
          makeMove(from, to, piece, {
            captured: capturedHit.type,
            capturedPos: capturedHit.pos,
            isCapture: true,
          }),
        );
      }
      row += dRow;
      col += dCol;
    }
  }
  return moves;
}

function generateCastlingMoves(
  board: ChessBoard,
  from: ChessPos,
  piece: ChessPiece,
  rights: CastlingRights,
): ResolvedChessMove[] {
  const homeRow = piece.color === 'white' ? 7 : 0;
  const opponent = getOpponentColor(piece.color);
  if (from.row !== homeRow || from.col !== 4 || isSquareAttacked(board, from, opponent)) {
    return [];
  }

  const moves: ResolvedChessMove[] = [];
  const canKing = piece.color === 'white' ? rights.whiteKingSide : rights.blackKingSide;
  const canQueen = piece.color === 'white' ? rights.whiteQueenSide : rights.blackQueenSide;

  if (canKing && board[homeRow]?.[7]?.type === 'rook' && board[homeRow]?.[7]?.color === piece.color) {
    const empty = board[homeRow]?.[5] === null && board[homeRow]?.[6] === null;
    const safe =
      !isSquareAttacked(board, { row: homeRow, col: 5 }, opponent) &&
      !isSquareAttacked(board, { row: homeRow, col: 6 }, opponent);
    if (empty && safe) {
      moves.push(makeMove(from, { row: homeRow, col: 6 }, piece, { isCastle: true, castleSide: 'king' }));
    }
  }

  if (canQueen && board[homeRow]?.[0]?.type === 'rook' && board[homeRow]?.[0]?.color === piece.color) {
    const empty = board[homeRow]?.[1] === null && board[homeRow]?.[2] === null && board[homeRow]?.[3] === null;
    const safe =
      !isSquareAttacked(board, { row: homeRow, col: 3 }, opponent) &&
      !isSquareAttacked(board, { row: homeRow, col: 2 }, opponent);
    if (empty && safe) {
      moves.push(makeMove(from, { row: homeRow, col: 2 }, piece, { isCastle: true, castleSide: 'queen' }));
    }
  }

  return moves;
}

function generatePseudoMovesForPiece(
  board: ChessBoard,
  from: ChessPos,
  piece: ChessPiece,
  castlingRights: CastlingRights,
  enPassantTarget: ChessPos | null,
  variant: ChessVariant,
): ResolvedChessMove[] {
  switch (piece.type) {
    case 'pawn':
      return generatePawnMoves(board, from, piece, enPassantTarget, variant);
    case 'knight':
      return generateStepMoves(board, from, piece, variant === 'owl' ? OWL_KNIGHT_STEPS : KNIGHT_STEPS);
    case 'jumper':
      return generateStepMoves(board, from, piece, JUMPER_STEPS);
    case 'bishop':
      return generateSlidingMoves(board, from, piece, BISHOP_DIRS);
    case 'rook':
      return generateSlidingMoves(board, from, piece, ROOK_DIRS);
    case 'sotnykRook':
      return generateSotnykMoves(board, from, piece, ROOK_DIRS);
    case 'sotnykBishop':
      return generateSotnykMoves(board, from, piece, BISHOP_DIRS);
    case 'queen':
      return generateSlidingMoves(board, from, piece, QUEEN_DIRS);
    case 'king':
      return variant === 'classic'
        ? [
            ...generateStepMoves(board, from, piece, KING_STEPS),
            ...generateCastlingMoves(board, from, piece, castlingRights),
          ]
        : generateStepMoves(board, from, piece, KING_STEPS);
  }
}

export function applyMoveToBoard(
  board: ChessBoard,
  move: ResolvedChessMove,
  promotion: ChessPromotionPiece = 'queen',
): ChessBoard {
  const next = cloneBoard(board);
  const placedType = move.requiresPromotion ? promotion : move.piece.type;
  next[move.from.row]![move.from.col] = null;
  if (move.capturedPos) {
    next[move.capturedPos.row]![move.capturedPos.col] = null;
  }
  if (move.isEnPassant) {
    next[move.from.row]![move.to.col] = null;
  }
  next[move.to.row]![move.to.col] = { color: move.piece.color, type: placedType };
  if (move.isCastle) {
    const row = move.from.row;
    const [fromCol, toCol] = move.castleSide === 'king' ? [7, 5] : [0, 3];
    next[row]![toCol] = next[row]![fromCol] ?? null;
    next[row]![fromCol] = null;
  }
  return next;
}

function isMoveLegalOnScratchBoard(
  scratch: ChessBoard,
  move: ResolvedChessMove,
  color: ChessColor,
  ownKingPos: ChessPos | null,
  variant: ChessVariant,
): boolean {
  const prevFrom = scratch[move.from.row]![move.from.col] ?? null;
  const prevTo = scratch[move.to.row]![move.to.col] ?? null;
  const hasSeparateCap = Boolean(move.capturedPos && !samePos(move.capturedPos, move.to));
  const prevCap = hasSeparateCap ? (scratch[move.capturedPos!.row]![move.capturedPos!.col] ?? null) : null;
  const prevEp = move.isEnPassant ? (scratch[move.from.row]![move.to.col] ?? null) : null;
  const castleCols = move.isCastle ? (move.castleSide === 'king' ? [7, 5] : [0, 3]) : null;
  const prevRook = castleCols ? (scratch[move.from.row]![castleCols[0]!] ?? null) : null;

  scratch[move.from.row]![move.from.col] = null;
  if (hasSeparateCap) scratch[move.capturedPos!.row]![move.capturedPos!.col] = null;
  if (move.isEnPassant) scratch[move.from.row]![move.to.col] = null;
  scratch[move.to.row]![move.to.col] = { color: move.piece.color, type: move.piece.type };
  if (castleCols) {
    scratch[move.from.row]![castleCols[1]!] = prevRook;
    scratch[move.from.row]![castleCols[0]!] = null;
  }

  const checkKingPos = move.piece.type === 'king' ? move.to : ownKingPos;
  const isLegal = checkKingPos
    ? !isSquareAttacked(scratch, checkKingPos, getOpponentColor(color), variant)
    : true;

  if (castleCols) {
    scratch[move.from.row]![castleCols[0]!] = prevRook;
    scratch[move.from.row]![castleCols[1]!] = null;
  }
  scratch[move.to.row]![move.to.col] = prevTo;
  if (move.isEnPassant) scratch[move.from.row]![move.to.col] = prevEp;
  if (hasSeparateCap) scratch[move.capturedPos!.row]![move.capturedPos!.col] = prevCap;
  scratch[move.from.row]![move.from.col] = prevFrom;
  return isLegal;
}

export function getLegalMovesForColor(
  board: ChessBoard,
  color: ChessColor,
  castlingRights: CastlingRights,
  enPassantTarget: ChessPos | null,
  variant: ChessVariant = 'classic',
): ResolvedChessMove[] {
  const size = board.length;
  const scratch = cloneBoard(board);
  const kingPos = findKingPos(scratch, color);
  const legal: ResolvedChessMove[] = [];
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const piece = board[row]?.[col];
      if (!piece || piece.color !== color) continue;
      const candidates = generatePseudoMovesForPiece(
        board,
        { row, col },
        piece,
        castlingRights,
        enPassantTarget,
        variant,
      );
      for (const candidate of candidates) {
        if (isMoveLegalOnScratchBoard(scratch, candidate, color, kingPos, variant)) {
          legal.push(candidate);
        }
      }
    }
  }
  return legal;
}

export function hasAnyLegalMove(
  board: ChessBoard,
  color: ChessColor,
  castlingRights: CastlingRights,
  enPassantTarget: ChessPos | null,
  variant: ChessVariant = 'classic',
): boolean {
  const size = board.length;
  const scratch = cloneBoard(board);
  const kingPos = findKingPos(scratch, color);
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const piece = board[row]?.[col];
      if (!piece || piece.color !== color) continue;
      const candidates = generatePseudoMovesForPiece(
        board,
        { row, col },
        piece,
        castlingRights,
        enPassantTarget,
        variant,
      );
      for (const candidate of candidates) {
        if (isMoveLegalOnScratchBoard(scratch, candidate, color, kingPos, variant)) {
          return true;
        }
      }
    }
  }
  return false;
}

export function getLegalMovesForState(state: ChessState): ResolvedChessMove[] {
  if (state.result !== null) return [];
  return getLegalMovesForColor(
    state.board,
    state.turnColor,
    state.castlingRights,
    state.enPassantTarget,
    state.variant ?? 'classic',
  );
}

export function toLegalMoveViews(moves: readonly ResolvedChessMove[]): ChessLegalMove[] {
  return moves.map((m) => ({
    from: { ...m.from },
    to: { ...m.to },
    isCapture: m.isCapture,
    ...(m.capturedPos ? { capturedPos: { ...m.capturedPos } } : {}),
    isCastle: m.isCastle,
    isEnPassant: m.isEnPassant,
    requiresPromotion: m.requiresPromotion,
  }));
}
