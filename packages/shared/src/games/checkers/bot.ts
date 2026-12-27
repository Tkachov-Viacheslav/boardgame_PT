import {
  botNoise,
  type BotDecisionContext,
  type BotDifficulty,
  type BotTurnAction,
} from '../../bot-types';
import type { RngFn, TimeoutOrSkipOutcome } from '../../types';
import type { CheckersColor, CheckersMove, CheckersState } from './types';
import { getLegalResolvedMoves } from './moves';
import { applyCheckersMove } from './turn';

export const BOT_TIMEOUT_NOTICE_UK =
  'Час вийшов або хід пропущено — зроблено автоматичний хід';

const MAX_TURN_SEQUENCES = 96;
const WIN_SCORE = 100_000;

interface TurnSequence {
  readonly firstMove: CheckersMove;
  readonly finalState: CheckersState;
  readonly captureCount: number;
}

interface SearchBudget {
  readonly deadlineMs: number;
  allowAbort: boolean;
  nodes: number;
  aborted: boolean;
}

function checkBudget(budget: SearchBudget): boolean {
  budget.nodes += 1;
  if (!budget.allowAbort) {
    return false;
  }
  if ((budget.nodes & 31) === 0 && Date.now() >= budget.deadlineMs) {
    budget.aborted = true;
  }
  return budget.aborted;
}

function collectTurnSequences(
  originColor: CheckersColor,
  currentState: CheckersState,
  playerId: string,
  firstMove: CheckersMove | null,
  acc: TurnSequence[],
  precomputed?: ReturnType<typeof getLegalResolvedMoves>,
): void {
  if (acc.length >= MAX_TURN_SEQUENCES) {
    return;
  }
  const { moves } = precomputed ?? getLegalResolvedMoves(currentState);
  for (const resolved of moves) {
    if (acc.length >= MAX_TURN_SEQUENCES) {
      break;
    }
    const stepMove: CheckersMove = { from: resolved.from, to: resolved.to };
    const rootMove = firstMove ?? stepMove;
    const nextState = applyCheckersMove(currentState, playerId, stepMove);

    if (nextState.result !== null || nextState.turnColor !== originColor) {
      acc.push({
        firstMove: rootMove,
        finalState: nextState,
        captureCount: nextState.lastMove?.captured.length ?? 0,
      });
    } else {
      collectTurnSequences(originColor, nextState, playerId, rootMove, acc);
    }
  }
}

export function evaluateCheckersState(
  state: CheckersState,
  perspective: CheckersColor,
): number {
  const myId = state.players[perspective].id;
  if (state.result !== null) {
    if (state.result.status === 'draw') return 0;
    return state.result.winnerId === myId ? WIN_SCORE : -WIN_SCORE;
  }

  let raw = 0;
  let myCount = 0;
  let oppCount = 0;
  let myMobility = 0;
  let oppMobility = 0;

  for (let row = 0; row < 8; row += 1) {
    const boardRow = state.board[row]!;
    for (let col = 0; col < 8; col += 1) {
      const piece = boardRow[col];
      if (!piece) continue;

      const isMine = piece.color === perspective;
      if (isMine) myCount += 1;
      else oppCount += 1;

      const advance = piece.color === 'white' ? 7 - row : row;
      const centerBonus =
        row >= 2 && row <= 5 && col >= 2 && col <= 5 ? 16 : col === 0 || col === 7 ? 3 : 8;
      const backGuard =
        !piece.isKing &&
        ((piece.color === 'white' && row === 7) || (piece.color === 'black' && row === 0))
          ? 15
          : 0;

      // Оцінка захищеності ззаду (звʼязка шашок) і локальної мобільності
      const fwdDir = piece.color === 'white' ? -1 : 1;
      let supportBonus = 0;
      let stepMob = 0;
      const backRow = row - fwdDir;
      if (!piece.isKing) {
        if (backRow >= 0 && backRow < 8) {
          if (col > 0 && state.board[backRow]?.[col - 1]?.color === piece.color) supportBonus += 6;
          if (col < 7 && state.board[backRow]?.[col + 1]?.color === piece.color) supportBonus += 6;
        }
        const nextRow = row + fwdDir;
        if (nextRow >= 0 && nextRow < 8) {
          if (col > 0 && state.board[nextRow]?.[col - 1] === null) stepMob += 1;
          if (col < 7 && state.board[nextRow]?.[col + 1] === null) stepMob += 1;
        }
      } else {
        for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
          const nr = row + dr;
          const nc = col + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && state.board[nr]?.[nc] === null) {
            stepMob += 1;
          }
        }
      }

      if (isMine) myMobility += stepMob;
      else oppMobility += stepMob;

      // Контроль головної діагоналі (row + col === 7) для дамок
      const mainDiagBonus = piece.isKing && row + col === 7 ? 20 : piece.isKing && Math.abs(row + col - 7) === 2 ? 9 : 0;

      const pieceVal = piece.isKing
        ? 345 + centerBonus * 1.4 + mainDiagBonus
        : 100 + advance * 9 + centerBonus + backGuard + supportBonus;

      raw += isMine ? pieceVal : -pieceVal;
    }
  }

  raw += (myMobility - oppMobility) * 6;

  if (state.giveaway) {
    // У піддавках перевага в того, хто має менше фігур і менше дамок
    return -raw + (oppCount - myCount) * 45;
  }

  return raw;
}

function negamaxCheckers(
  state: CheckersState,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  qDepth: number,
  budget: SearchBudget,
): number {
  if (state.result !== null) {
    const myId = state.players[state.turnColor].id;
    if (state.result.status === 'draw') return 0;
    return state.result.winnerId === myId ? WIN_SCORE - ply : -(WIN_SCORE - ply);
  }
  if (checkBudget(budget)) {
    return evaluateCheckersState(state, state.turnColor);
  }
  if (depth <= 0) {
    // Quiescence для обовʼязкових биттів (прибирає horizon effect на парних/непарних глибинах)
    if (qDepth > 0) {
      const legal = getLegalResolvedMoves(state);
      if (legal.hasCapture) {
        const activePlayer = state.players[state.turnColor];
        const capSeqs: TurnSequence[] = [];
        collectTurnSequences(state.turnColor, state, activePlayer.id, null, capSeqs, legal);
        if (capSeqs.length > 0) {
          let bestQ = alpha;
          for (const seq of capSeqs) {
            const score = -negamaxCheckers(
              seq.finalState,
              0,
              ply + 1,
              -beta,
              -bestQ,
              qDepth - 1,
              budget,
            );
            if (budget.aborted) return bestQ;
            if (score >= beta) return beta;
            if (score > bestQ) bestQ = score;
          }
          return bestQ;
        }
      }
    }
    return evaluateCheckersState(state, state.turnColor);
  }

  const activePlayer = state.players[state.turnColor];
  const sequences: TurnSequence[] = [];
  collectTurnSequences(state.turnColor, state, activePlayer.id, null, sequences);
  if (sequences.length === 0) {
    return state.giveaway ? WIN_SCORE - ply : -(WIN_SCORE - ply);
  }

  sequences.sort((a, b) =>
    state.giveaway ? a.captureCount - b.captureCount : b.captureCount - a.captureCount,
  );

  let bestAlpha = alpha;
  for (const seq of sequences) {
    const score = -negamaxCheckers(
      seq.finalState,
      depth - 1,
      ply + 1,
      -beta,
      -bestAlpha,
      qDepth,
      budget,
    );
    if (budget.aborted) {
      return bestAlpha;
    }
    if (score >= beta) {
      return beta;
    }
    if (score > bestAlpha) {
      bestAlpha = score;
    }
  }

  return bestAlpha;
}

function getCheckersSearchParams(difficulty: BotDifficulty): {
  maxDepth: number;
  qDepth: number;
  timeMs: number;
  noise: number;
} {
  if (difficulty === 'easy') return { maxDepth: 1, qDepth: 0, timeMs: 25, noise: 140 };
  if (difficulty === 'medium') return { maxDepth: 2, qDepth: 2, timeMs: 60, noise: 35 };
  return { maxDepth: 5, qDepth: 4, timeMs: 130, noise: 0 };
}

export function chooseBestCheckersTurn(
  state: CheckersState,
  difficulty: BotDifficulty = 'medium',
  rng: RngFn = Math.random,
): TurnSequence | null {
  if (state.result !== null) {
    return null;
  }
  const activePlayer = state.players[state.turnColor];
  const sequences: TurnSequence[] = [];
  collectTurnSequences(state.turnColor, state, activePlayer.id, null, sequences);
  if (sequences.length === 0) {
    return null;
  }
  if (sequences.length === 1) {
    return sequences[0]!;
  }

  const params = getCheckersSearchParams(difficulty);
  const budget: SearchBudget = {
    deadlineMs: Date.now() + params.timeMs,
    allowAbort: false,
    nodes: 0,
    aborted: false,
  };

  let ordered = [...sequences].sort((a, b) =>
    state.giveaway ? a.captureCount - b.captureCount : b.captureCount - a.captureCount,
  );
  let bestSeq = ordered[0]!;

  for (let depth = 1; depth <= params.maxDepth; depth += 1) {
    budget.allowAbort = depth > 1;
    const scored: Array<{ seq: TurnSequence; score: number }> = [];
    let alpha = -WIN_SCORE * 2;
    const beta = WIN_SCORE * 2;
    const usePruning = params.noise === 0;

    for (const seq of ordered) {
      const score = -negamaxCheckers(
        seq.finalState,
        depth - 1,
        1,
        -beta,
        usePruning ? -alpha : beta,
        params.qDepth,
        budget,
      );
      if (budget.aborted) {
        break;
      }
      scored.push({ seq, score });
      if (usePruning && score > alpha) {
        alpha = score;
      }
    }

    if (budget.aborted) {
      break;
    }

    if (scored.length > 0) {
      scored.sort((a, b) => b.score - a.score);
      ordered = scored.map((item) => item.seq);
      if (params.noise > 0 && scored[0]!.score < WIN_SCORE - 50) {
        let pick = scored[0]!.seq;
        let pickVal = scored[0]!.score + botNoise(params.noise, rng);
        const cap = Math.min(scored.length, difficulty === 'easy' ? 6 : 3);
        for (let i = 1; i < cap; i += 1) {
          const val = scored[i]!.score + botNoise(params.noise, rng);
          if (val > pickVal) {
            pickVal = val;
            pick = scored[i]!.seq;
          }
        }
        bestSeq = pick;
      } else {
        bestSeq = scored[0]!.seq;
      }
      if (scored[0]!.score >= WIN_SCORE - 50) {
        break;
      }
    }
  }

  return bestSeq;
}

export function chooseCheckersBotTurn(
  context: BotDecisionContext<CheckersState>,
): BotTurnAction<CheckersMove> | null {
  const { state, botId, difficulty, rng } = context;
  if (state.result !== null || state.players[state.turnColor].id !== botId) {
    return null;
  }
  const best = chooseBestCheckersTurn(state, difficulty, rng);
  if (!best) {
    return null;
  }
  const isContinuingChain = state.mustContinueFrom !== null;
  return {
    move: best.firstMove,
    delayMs: isContinuingChain ? 380 : difficulty === 'easy' ? 580 : 750,
  };
}

export function evaluateCheckersDrawOffer(
  state: CheckersState,
  botId: string,
  difficulty: BotDifficulty,
): boolean {
  const color: CheckersColor | null =
    state.players.white.id === botId
      ? 'white'
      : state.players.black.id === botId
        ? 'black'
        : null;
  if (!color) return false;
  const evalScore = evaluateCheckersState(state, color);
  if (difficulty === 'easy') return evalScore <= 220;
  if (difficulty === 'medium') return evalScore <= 70;
  return evalScore <= -30;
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

  const best = chooseBestCheckersTurn(state, 'medium', () => 0.5);
  if (!best) {
    return { nextState: state, noticeUk: BOT_TIMEOUT_NOTICE_UK };
  }

  return {
    nextState: best.finalState,
    noticeUk: BOT_TIMEOUT_NOTICE_UK,
  };
}
