import { pickRandomBotItem } from '../../bot-types';
import type { RngFn } from '../../types';
import { buildPositionKey } from './rules';
import type { ChessMove, ChessState, ResolvedChessMove } from './types';

interface OpeningBookMove {
  readonly fr: number;
  readonly fc: number;
  readonly tr: number;
  readonly tc: number;
}

// Координати: білі знизу (row 7 — 1-ша горизонталь, row 6 — 2-га), col 0 = a .. col 7 = h
const OPENING_MOVES_BY_PREFIX: Readonly<Record<string, readonly OpeningBookMove[]>> = {
  // Початкова позиція (хід білих): e4, d4, Nf3, c4
  start: [
    { fr: 6, fc: 4, tr: 4, tc: 4 }, // e2-e4
    { fr: 6, fc: 3, tr: 4, tc: 3 }, // d2-d4
    { fr: 7, fc: 6, tr: 5, tc: 5 }, // Ng1-f3
    { fr: 6, fc: 2, tr: 4, tc: 2 }, // c2-c4
  ],
  // Після 1. e4 -> e5, c5 (Сицилійський), e6 (Французький), c6 (Каро-Канн)
  '6,4-4,4': [
    { fr: 1, fc: 4, tr: 3, tc: 4 }, // e7-e5
    { fr: 1, fc: 2, tr: 3, tc: 2 }, // c7-c5
    { fr: 1, fc: 4, tr: 2, tc: 4 }, // e7-e6
    { fr: 1, fc: 2, tr: 2, tc: 2 }, // c7-c6
  ],
  // Після 1. d4 -> d5, Nf6
  '6,3-4,3': [
    { fr: 1, fc: 3, tr: 3, tc: 3 }, // d7-d5
    { fr: 0, fc: 6, tr: 2, tc: 5 }, // Ng8-f6
  ],
  // Після 1. Nf3 -> d5, Nf6, c5
  '7,6-5,5': [
    { fr: 1, fc: 3, tr: 3, tc: 3 }, // d7-d5
    { fr: 0, fc: 6, tr: 2, tc: 5 }, // Ng8-f6
    { fr: 1, fc: 2, tr: 3, tc: 2 }, // c7-c5
  ],
  // Після 1. c4 -> e5, Nf6, c5
  '6,2-4,2': [
    { fr: 1, fc: 4, tr: 3, tc: 4 }, // e7-e5
    { fr: 0, fc: 6, tr: 2, tc: 5 }, // Ng8-f6
    { fr: 1, fc: 2, tr: 3, tc: 2 }, // c7-c5
  ],
};

function matchesBookMove(legal: ResolvedChessMove, book: OpeningBookMove): boolean {
  return (
    legal.from.row === book.fr &&
    legal.from.col === book.fc &&
    legal.to.row === book.tr &&
    legal.to.col === book.tc
  );
}

export function pickOpeningBookMove(
  state: ChessState,
  legalMoves: readonly ResolvedChessMove[],
  rng: RngFn,
): ResolvedChessMove | null {
  if (state.variant !== 'classic' || state.moveCount > 2) {
    return null;
  }

  let key: string | null = null;
  if (state.moveCount === 0) {
    key = 'start';
  } else if (state.moveCount === 1 && state.lastMove) {
    key = `${state.lastMove.from.row},${state.lastMove.from.col}-${state.lastMove.to.row},${state.lastMove.to.col}`;
  } else if (state.moveCount === 2 && state.turnColor === 'white' && state.lastMove) {
    // На 2-му ході білих після 1. e4 e5 -> Nf3 або Bc4; після 1. d4 d5 -> c4 або Nf3
    const e4White = state.board[4]?.[4]?.type === 'pawn' && state.board[4]?.[4]?.color === 'white';
    const e5Black = state.board[3]?.[4]?.type === 'pawn' && state.board[3]?.[4]?.color === 'black';
    const c5Black = state.board[3]?.[2]?.type === 'pawn' && state.board[3]?.[2]?.color === 'black';
    const d4White = state.board[4]?.[3]?.type === 'pawn' && state.board[4]?.[3]?.color === 'white';
    const d5Black = state.board[3]?.[3]?.type === 'pawn' && state.board[3]?.[3]?.color === 'black';

    const followUps: OpeningBookMove[] = [];
    if (e4White && (e5Black || c5Black)) {
      followUps.push({ fr: 7, fc: 6, tr: 5, tc: 5 }); // Nf3
      if (e5Black) followUps.push({ fr: 7, fc: 5, tr: 4, tc: 2 }); // Bc4
    } else if (d4White && d5Black) {
      followUps.push({ fr: 6, fc: 2, tr: 4, tc: 2 }); // c4
      followUps.push({ fr: 7, fc: 6, tr: 5, tc: 5 }); // Nf3
    }
    const candidates = followUps
      .map((b) => legalMoves.find((m) => matchesBookMove(m, b)))
      .filter((m): m is ResolvedChessMove => Boolean(m));
    return pickRandomBotItem(candidates, rng) ?? null;
  }

  if (!key) return null;
  const bookList = OPENING_MOVES_BY_PREFIX[key];
  if (!bookList) return null;

  const candidates = bookList
    .map((b) => legalMoves.find((m) => matchesBookMove(m, b)))
    .filter((m): m is ResolvedChessMove => Boolean(m));
  return pickRandomBotItem(candidates, rng) ?? null;
}

export function buildCompactPosKey(state: ChessState): string {
  return buildPositionKey(
    state.board,
    state.turnColor,
    state.castlingRights,
    state.enPassantTarget,
    state.variant ?? 'classic',
  );
}

export function toChessMove(move: ResolvedChessMove): ChessMove {
  return {
    from: move.from,
    to: move.to,
    ...(move.requiresPromotion ? { promotion: 'queen' } : {}),
  };
}
