import type { TimeoutOrSkipOutcome } from '../../types';
import { tilePipSum } from './deck';
import { applyDominoMove, getPlayableSides } from './rules';
import type { DominoSide, DominoState, DominoTile } from './types';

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

export function chooseBestBotPlay(
  hand: readonly DominoTile[],
  leftEnd: number | null,
  rightEnd: number | null,
): PlayableChoice | null {
  const candidates: PlayableChoice[] = [];
  for (const tile of hand) {
    const sides = getPlayableSides(tile, leftEnd, rightEnd);
    if (sides.length > 0) {
      candidates.push({ tile, side: sides[0] });
    }
  }
  if (candidates.length === 0) {
    return null;
  }
  candidates.sort((first, second) => compareTilePriority(first.tile, second.tile));
  return candidates[0];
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
