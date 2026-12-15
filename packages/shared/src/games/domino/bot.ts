import {
  botNoise,
  pickRandomBotItem,
  type BotDecisionContext,
  type BotDifficulty,
  type BotMatchMemory,
  type BotTurnAction,
} from '../../bot-types';
import type { RngFn, TimeoutOrSkipOutcome } from '../../types';
import { getActivePlayers, getNextActivePlayerId, handPipSum, tilePipSum } from './deck';
import { applyDominoMove, getPlayableSides } from './rules';
import type { DominoMove, DominoSide, DominoState, DominoTile } from './types';

interface PlayableChoice {
  readonly tile: DominoTile;
  readonly side: DominoSide;
}

function compareTilePriority(a: DominoTile, b: DominoTile): number {
  const pipDiff = tilePipSum(b) - tilePipSum(a);
  if (pipDiff !== 0) {
    return pipDiff;
  }
  const doubleDiff = (b.a === b.b ? 1 : 0) - (a.a === a.b ? 1 : 0);
  if (doubleDiff !== 0) {
    return doubleDiff;
  }
  return b.b - a.b;
}

function computeNextEnds(
  tile: DominoTile,
  side: DominoSide,
  leftEnd: number | null,
  rightEnd: number | null,
): { newLeft: number; newRight: number } {
  if (leftEnd === null || rightEnd === null) {
    return { newLeft: tile.a, newRight: tile.b };
  }
  if (side === 'left') {
    const newLeft = tile.a === leftEnd ? tile.b : tile.a;
    return { newLeft, newRight: rightEnd };
  }
  const newRight = tile.a === rightEnd ? tile.b : tile.a;
  return { newLeft: leftEnd, newRight };
}

function countPipOnBoard(state: DominoState, pip: number): number {
  let count = 0;
  for (const placed of state.chain) {
    if (placed.left === pip || placed.right === pip) {
      count += 1;
    }
  }
  return count;
}

export function observeDominoStateForBot(
  previousState: DominoState | null,
  nextState: DominoState,
  memory: BotMatchMemory,
): void {
  if (!previousState || previousState.leftEnd === null || previousState.rightEnd === null) {
    return;
  }
  const prevActor = previousState.activePlayerId;
  if (!prevActor) return;

  const didDraw =
    nextState.chain.length === previousState.chain.length &&
    nextState.boneyard.length < previousState.boneyard.length;
  const didPass =
    nextState.chain.length === previousState.chain.length &&
    nextState.consecutivePasses > previousState.consecutivePasses;

  if (didDraw || didPass) {
    let missing = memory.dominoMissing.get(prevActor);
    if (!missing) {
      missing = new Set<number>();
      memory.dominoMissing.set(prevActor, missing);
    }
    missing.add(previousState.leftEnd);
    missing.add(previousState.rightEnd);
  } else if (nextState.chain.length > previousState.chain.length) {
    const prevIds = new Set(previousState.chain.map((t) => t.id));
    const added = nextState.chain.find((t) => !prevIds.has(t.id));
    const missing = memory.dominoMissing.get(prevActor);
    if (added && missing) {
      missing.delete(added.left);
      missing.delete(added.right);
    }
  }
}

function scoreDominoChoice(
  state: DominoState,
  botId: string,
  hand: readonly DominoTile[],
  choice: PlayableChoice,
  difficulty: BotDifficulty,
  memory?: BotMatchMemory,
): number {
  const { tile, side } = choice;
  const remaining = hand.filter((t) => t.id !== tile.id);
  if (remaining.length === 0) {
    return 100_000; // Миттєва перемога!
  }

  const { newLeft, newRight } = computeNextEnds(tile, side, state.leftEnd, state.rightEnd);
  let score = tilePipSum(tile) * 2.6;

  if (tile.a === tile.b) {
    score += 14;
  }

  // Підрахунок підтримки нових кінців у власній руці (повний аналіз на hard)
  let leftSupport = 0;
  let rightSupport = 0;
  const distinctPips = new Set<number>();
  for (const t of remaining) {
    distinctPips.add(t.a);
    distinctPips.add(t.b);
    if (t.a === newLeft || t.b === newLeft) leftSupport += 1;
    if (t.a === newRight || t.b === newRight) rightSupport += 1;
  }

  if (difficulty === 'medium') {
    return score + (leftSupport + rightSupport) * 2;
  }

  score += (leftSupport + rightSupport) * 9 + distinctPips.size * 4;

  if (newLeft === newRight && leftSupport > 0) {
    score += 7; // Контроль обох кінців однією цифрою
  }

  if (difficulty === 'hard') {
    const nextOppId = getNextActivePlayerId(state.players, botId);
    const oppMissing = nextOppId ? memory?.dominoMissing.get(nextOppId) : undefined;
    if (oppMissing) {
      if (oppMissing.has(newLeft)) score += 22;
      if (oppMissing.has(newRight)) score += 22;
    }

    // Оцінка блокування («риба»)
    const playedLeft =
      countPipOnBoard(state, newLeft) + (tile.a === newLeft || tile.b === newLeft ? 1 : 0);
    const playedRight =
      countPipOnBoard(state, newRight) + (tile.a === newRight || tile.b === newRight ? 1 : 0);
    const closesBoard =
      playedLeft + leftSupport >= 7 &&
      playedRight + rightSupport >= 7 &&
      leftSupport === 0 &&
      rightSupport === 0;

    if (closesBoard && state.boneyard.length === 0) {
      const myRemainingPips = handPipSum(remaining);
      const minOppCards = Math.min(
        ...getActivePlayers(state.players)
          .filter((p) => p.id !== botId)
          .map((p) => p.hand.length),
        7,
      );
      const estOppPips = minOppCards * 5.2;
      score += myRemainingPips < estOppPips ? 45 : -65;
    }
  }

  return score;
}

export function chooseBestBotPlay(
  hand: readonly DominoTile[],
  leftEnd: number | null,
  rightEnd: number | null,
): PlayableChoice | null {
  const candidates: PlayableChoice[] = [];
  for (const tile of hand) {
    const sides = getPlayableSides(tile, leftEnd, rightEnd);
    if (sides.length > 0) {
      candidates.push({ tile, side: sides[0]! });
    }
  }
  if (candidates.length === 0) {
    return null;
  }
  candidates.sort((first, second) => compareTilePriority(first.tile, second.tile));
  return candidates[0]!;
}

export function chooseDominoBotTurn(
  context: BotDecisionContext<DominoState>,
): BotTurnAction<DominoMove> | null {
  const { state, botId, difficulty, rng, memory } = context;
  if (state.result !== null || state.activePlayerId !== botId) {
    return null;
  }

  const player = state.players.find((p) => p.id === botId && !p.isRemoved);
  if (!player) return null;

  const choices: PlayableChoice[] = [];
  for (const tile of player.hand) {
    const sides = getPlayableSides(tile, state.leftEnd, state.rightEnd);
    for (const side of sides) {
      choices.push({ tile, side });
      if (state.leftEnd === null || state.rightEnd === null) {
        break;
      }
    }
  }

  if (choices.length === 0) {
    if (state.boneyard.length > 0) {
      return { move: { type: 'draw' }, delayMs: 560 };
    }
    return { move: { type: 'pass' }, delayMs: 620 };
  }

  if (difficulty === 'easy') {
    const picked = pickRandomBotItem(choices, rng) ?? choices[0]!;
    return {
      move: { type: 'play', tileId: picked.tile.id, side: picked.side },
      delayMs: 650,
    };
  }

  const noiseAmp = difficulty === 'medium' ? 16 : 0;
  let best = choices[0]!;
  let bestScore = -Infinity;

  for (const choice of choices) {
    const sc =
      scoreDominoChoice(state, botId, player.hand, choice, difficulty, memory) +
      botNoise(noiseAmp, rng);
    if (sc > bestScore) {
      bestScore = sc;
      best = choice;
    }
  }

  return {
    move: { type: 'play', tileId: best.tile.id, side: best.side },
    delayMs: difficulty === 'hard' ? 760 : 680,
  };
}

export function applyDominoTimeoutOrSkip(
  state: DominoState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<DominoState> {
  if (state.result !== null || state.activePlayerId !== targetPlayerId) {
    return { nextState: state, noticeUk: 'Автохід не потрібен' };
  }

  let current = state;
  let drawnCount = 0;

  while (current.result === null) {
    const player = current.players.find((p) => p.id === targetPlayerId && !p.isRemoved);
    if (!player) {
      return { nextState: current, noticeUk: 'Гравець не активний' };
    }

    const best = chooseBestBotPlay(player.hand, current.leftEnd, current.rightEnd);
    if (best) {
      const nextState = applyDominoMove(current, targetPlayerId, {
        type: 'play',
        tileId: best.tile.id,
        side: best.side,
      });
      const drawPrefix = drawnCount > 0 ? `взяв ${drawnCount} з базару та ` : '';
      return {
        nextState,
        noticeUk: `Час вийшов: ${player.nickname} ${drawPrefix}виклав ${best.tile.a}-${best.tile.b}`,
      };
    }

    if (current.boneyard.length > 0) {
      current = applyDominoMove(current, targetPlayerId, { type: 'draw' });
      drawnCount += 1;
      continue;
    }

    const nextState = applyDominoMove(current, targetPlayerId, { type: 'pass' });
    const drawPrefix = drawnCount > 0 ? `взяв ${drawnCount} з базару та ` : '';
    return {
      nextState,
      noticeUk: `Час вийшов: ${player.nickname} ${drawPrefix}пропустив хід`,
    };
  }

  return { nextState: current, noticeUk: 'Хід завершено автоматично' };
}
