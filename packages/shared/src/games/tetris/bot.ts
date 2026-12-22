import {
  botNoise,
  safeRngUnit,
  type BotDecisionContext,
  type BotDifficulty,
  type BotTurnAction,
} from '../../bot-types';
import {
  findTetrisDropRow,
  lockTetrisPiece,
} from './pieces';
import { ensureTetrisQueue, resolveTetrisActivePiece } from './rules';
import {
  TETRIS_HEIGHT,
  TETRIS_WIDTH,
  type TetrisCell,
  type TetrisMove,
  type TetrisRotation,
  type TetrisState,
} from './types';

interface CandidatePlacement {
  readonly useHold: boolean;
  readonly rotation: TetrisRotation;
  readonly row: number;
  readonly col: number;
  readonly score: number;
}

function evaluateBoardHeuristic(
  board: readonly (readonly TetrisCell[])[],
  clearedLines: number,
  overflowedTop: boolean,
): number {
  if (overflowedTop) {
    return -100_000;
  }

  const heights = new Array<number>(TETRIS_WIDTH).fill(0);
  let holes = 0;

  for (let c = 0; c < TETRIS_WIDTH; c += 1) {
    let seenBlock = false;
    for (let r = 0; r < TETRIS_HEIGHT; r += 1) {
      if (board[r]![c] !== null) {
        if (!seenBlock) {
          heights[c] = TETRIS_HEIGHT - r;
          seenBlock = true;
        }
      } else if (seenBlock) {
        holes += 1;
      }
    }
  }

  let aggregateHeight = 0;
  let maxHeight = 0;
  let bumpiness = 0;
  for (let c = 0; c < TETRIS_WIDTH; c += 1) {
    const h = heights[c]!;
    aggregateHeight += h;
    if (h > maxHeight) maxHeight = h;
    if (c > 0) {
      bumpiness += Math.abs(h - heights[c - 1]!);
    }
  }

  const clearBonus =
    clearedLines === 4 ? 1.8 : clearedLines === 3 ? 1.1 : clearedLines === 2 ? 0.65 : clearedLines * 0.35;

  return (
    clearBonus * 10 -
    aggregateHeight * 0.52 -
    holes * 3.8 -
    bumpiness * 0.24 -
    (maxHeight > 14 ? (maxHeight - 14) * 1.6 : 0)
  );
}

function getBotDelayMs(difficulty: BotDifficulty, level: number, rng: () => number): number {
  const jitter = safeRngUnit(rng);
  const speedScale = Math.max(0.65, 1 - (level - 1) * 0.03);
  if (difficulty === 'easy') {
    return Math.round((1150 + jitter * 500) * speedScale);
  }
  if (difficulty === 'medium') {
    return Math.round((680 + jitter * 340) * speedScale);
  }
  return Math.round((360 + jitter * 200) * speedScale);
}

export function getTetrisBotActionablePlayerIds(state: TetrisState): string[] {
  if (state.result !== null) {
    return [];
  }
  return state.playerOrder.filter((id) => {
    const p = state.players[id];
    return Boolean(p && !p.eliminated && !p.finishedSprint);
  });
}

export function chooseTetrisBotMove(
  context: BotDecisionContext<TetrisState>,
): BotTurnAction<TetrisMove> | null {
  const { state, botId, difficulty, rng } = context;
  if (state.result !== null) {
    return null;
  }
  const player = state.players[botId];
  if (!player || player.eliminated || player.finishedSprint) {
    return null;
  }

  const ensured = ensureTetrisQueue(state.pieceQueue, state.rngSeed, player.pieceIndex + 4);
  const holdOptions: readonly boolean[] = [false];
  const noiseAmp = difficulty === 'easy' ? 7.5 : difficulty === 'medium' ? 2.2 : 0.25;
  const candidates: CandidatePlacement[] = [];

  for (const useHold of holdOptions) {
    const { activePiece } = resolveTetrisActivePiece(player, ensured.pieceQueue, useHold);
    const maxRotations = activePiece === 'O' ? 1 : 4;
    for (let rot = 0; rot < maxRotations; rot += 1) {
      const rotation = rot as TetrisRotation;
      for (let col = -2; col < TETRIS_WIDTH + 1; col += 1) {
        const dropRow = findTetrisDropRow(player.board, activePiece, rotation, col, -2);
        if (dropRow === null) {
          continue;
        }
        const locked = lockTetrisPiece(player.board, activePiece, rotation, dropRow, col);
        const rawScore = evaluateBoardHeuristic(
          locked.board,
          locked.clearedLines,
          locked.overflowedTop,
        );
        candidates.push({
          useHold,
          rotation,
          row: dropRow,
          col,
          score: rawScore + botNoise(noiseAmp, rng),
        });
      }
    }
  }

  const delayMs = getBotDelayMs(difficulty, player.level, rng);
  if (candidates.length === 0) {
    return {
      move: { type: 'topOut', pieceIndex: player.pieceIndex },
      delayMs,
    };
  }

  let best = candidates[0]!;
  for (let i = 1; i < candidates.length; i += 1) {
    if (candidates[i]!.score > best.score) {
      best = candidates[i]!;
    }
  }

  return {
    move: {
      type: 'place',
      pieceIndex: player.pieceIndex,
      useHold: best.useHold,
      rotation: best.rotation,
      row: best.row,
      col: best.col,
      dropBonus: Math.min(20, Math.max(0, best.row)),
    },
    delayMs,
  };
}
