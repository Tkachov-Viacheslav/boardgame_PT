import type { TimeoutOrSkipOutcome } from '../../types';
import type { CheckersColor, CheckersPos, CheckersState } from './types';
import { getCell } from './board';
import { getCapturesForPiece, getLegalResolvedMoves, simulateStepBoard } from './moves';
import { applyCheckersMove } from './turn';

export const BOT_TIMEOUT_NOTICE_UK =
  'Час вийшов або хід пропущено — зроблено автоматичний хід';

const MAX_CANDIDATE_SEQUENCES = 256;

interface CandidateTurn {
  readonly finalState: CheckersState;
  readonly firstFrom: CheckersPos;
  readonly finalTo: CheckersPos;
  readonly capturedCount: number;
  readonly promoted: boolean;
  readonly positionalScore: number;
}

function getMaxCaptureDepthFromPos(
  board: CheckersState['board'],
  pos: CheckersPos,
  pendingCaptured: readonly CheckersPos[],
): number {
  const piece = getCell(board, pos);
  if (!piece) {
    return 0;
  }
  const captures = getCapturesForPiece(board, pos, piece, pendingCaptured);
  if (captures.length === 0) {
    return 0;
  }
  let best = 0;
  for (const cap of captures) {
    if (!cap.capturedPos) {
      continue;
    }
    const willBeKing =
      piece.isKing || (piece.color === 'white' ? cap.to.row === 0 : cap.to.row === 7);
    const nextPiece = { color: piece.color, isKing: willBeKing };
    const nextBoard = simulateStepBoard(board, pos, cap.to, nextPiece);
    const nextPending = [...pendingCaptured, cap.capturedPos];
    const chainLen = 1 + getMaxCaptureDepthFromPos(nextBoard, cap.to, nextPending);
    if (chainLen > best) {
      best = chainLen;
    }
  }
  return best;
}

function getOpponentMaxCaptureCount(state: CheckersState): number {
  if (state.result !== null) {
    return 0;
  }
  const { moves, hasCapture } = getLegalResolvedMoves(state);
  if (!hasCapture) {
    return 0;
  }
  const uniqueStarts: CheckersPos[] = [];
  for (const m of moves) {
    if (!uniqueStarts.some((p) => p.row === m.from.row && p.col === m.from.col)) {
      uniqueStarts.push(m.from);
    }
  }
  let maxCaptures = 0;
  for (const start of uniqueStarts) {
    const count = getMaxCaptureDepthFromPos(state.board, start, []);
    if (count > maxCaptures) {
      maxCaptures = count;
    }
  }
  return maxCaptures;
}

function computePositionalScore(
  startState: CheckersState,
  finalState: CheckersState,
  firstFrom: CheckersPos,
  finalTo: CheckersPos,
): number {
  const myColor: CheckersColor = startState.turnColor;
  const myId = startState.players[myColor].id;
  if (finalState.result?.status === 'win') {
    if (finalState.result.winnerId === myId) {
      return 1_000_000;
    }
    if (finalState.result.loserId === myId) {
      return -1_000_000;
    }
  }

  const opponentCaptures = getOpponentMaxCaptureCount(finalState);
  const safetyScore = startState.giveaway
    ? opponentCaptures * 1_000
    : -opponentCaptures * 1_000;

  const startPiece = getCell(startState.board, firstFrom);
  const wasMan = Boolean(startPiece && !startPiece.isKing);
  const forwardRank = myColor === 'white' ? 7 - finalTo.row : finalTo.row;
  const forwardScore = wasMan ? forwardRank * 10 : 35;

  const centerDistance = Math.abs(finalTo.row - 3.5) + Math.abs(finalTo.col - 3.5);
  const centerScore = (7 - centerDistance) * 3;

  const leftBackRank =
    wasMan &&
    ((myColor === 'white' && firstFrom.row === 7) ||
      (myColor === 'black' && firstFrom.row === 0));
  const backRankAdjustment = leftBackRank ? -4 : 0;

  return safetyScore + forwardScore + centerScore + backRankAdjustment;
}

function collectTurnSequences(
  originState: CheckersState,
  currentState: CheckersState,
  playerId: string,
  firstFrom: CheckersPos | null,
  promotedSoFar: boolean,
  acc: CandidateTurn[],
): void {
  if (acc.length >= MAX_CANDIDATE_SEQUENCES) {
    return;
  }
  const { moves } = getLegalResolvedMoves(currentState);
  for (const resolved of moves) {
    if (acc.length >= MAX_CANDIDATE_SEQUENCES) {
      break;
    }
    const beforePiece = getCell(currentState.board, resolved.from);
    const nextState = applyCheckersMove(currentState, playerId, {
      from: resolved.from,
      to: resolved.to,
    });
    const afterPiece = getCell(nextState.board, resolved.to);
    const stepPromoted = Boolean(beforePiece && !beforePiece.isKing && afterPiece?.isKing);
    const promoted = promotedSoFar || stepPromoted;
    const rootFrom = firstFrom ?? resolved.from;

    if (nextState.result !== null || nextState.turnColor !== originState.turnColor) {
      const capturedCount = nextState.lastMove?.captured.length ?? 0;
      acc.push({
        finalState: nextState,
        firstFrom: rootFrom,
        finalTo: resolved.to,
        capturedCount,
        promoted,
        positionalScore: computePositionalScore(originState, nextState, rootFrom, resolved.to),
      });
    } else {
      collectTurnSequences(originState, nextState, playerId, rootFrom, promoted, acc);
    }
  }
}

function compareCandidates(a: CandidateTurn, b: CandidateTurn, giveaway: boolean): number {
  if (a.capturedCount !== b.capturedCount) {
    return giveaway ? a.capturedCount - b.capturedCount : b.capturedCount - a.capturedCount;
  }
  if (a.promoted !== b.promoted) {
    if (giveaway) {
      return a.promoted ? 1 : -1;
    }
    return a.promoted ? -1 : 1;
  }
  return b.positionalScore - a.positionalScore;
}

export function applyCheckersTimeoutOrSkip(
  state: CheckersState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<CheckersState> {
  if (state.result !== null) {
    return { nextState: state, noticeUk: BOT_TIMEOUT_NOTICE_UK };
  }
  const activePlayer = state.players[state.turnColor];
  if (activePlayer.id !== targetPlayerId) {
    return { nextState: state, noticeUk: BOT_TIMEOUT_NOTICE_UK };
  }

  const candidates: CandidateTurn[] = [];
  collectTurnSequences(state, state, activePlayer.id, null, false, candidates);
  if (candidates.length === 0) {
    return { nextState: state, noticeUk: BOT_TIMEOUT_NOTICE_UK };
  }

  candidates.sort((a, b) => compareCandidates(a, b, state.giveaway));
  return {
    nextState: candidates[0].finalState,
    noticeUk: BOT_TIMEOUT_NOTICE_UK,
  };
}
