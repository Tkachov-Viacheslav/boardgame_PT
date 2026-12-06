import type { GameResult, MoveValidation } from '../../types';
import { getActivePlayers, getNextActivePlayerId, handPipSum } from './deck';
import type {
  DominoMove,
  DominoPlacedTile,
  DominoPlayableMove,
  DominoPlayerState,
  DominoSide,
  DominoState,
  DominoTile,
} from './types';

export function getPlayableSides(
  tile: DominoTile,
  leftEnd: number | null,
  rightEnd: number | null,
): DominoSide[] {
  if (leftEnd === null || rightEnd === null) {
    return ['left', 'right'];
  }
  const sides: DominoSide[] = [];
  if (tile.a === leftEnd || tile.b === leftEnd) {
    sides.push('left');
  }
  if (tile.a === rightEnd || tile.b === rightEnd) {
    sides.push('right');
  }
  return sides;
}

export function getPlayableMoves(
  hand: readonly DominoTile[],
  leftEnd: number | null,
  rightEnd: number | null,
): DominoPlayableMove[] {
  const moves: DominoPlayableMove[] = [];
  for (const tile of hand) {
    const sides = getPlayableSides(tile, leftEnd, rightEnd);
    if (sides.length > 0) {
      moves.push({ tileId: tile.id, sides });
    }
  }
  return moves;
}

function orientTileForSide(
  tile: DominoTile,
  side: DominoSide,
  leftEnd: number | null,
  rightEnd: number | null,
): DominoPlacedTile {
  const isDouble = tile.a === tile.b;
  if (leftEnd === null || rightEnd === null) {
    return { id: tile.id, left: tile.a, right: tile.b, isDouble };
  }
  if (side === 'left') {
    return tile.b === leftEnd
      ? { id: tile.id, left: tile.a, right: tile.b, isDouble }
      : { id: tile.id, left: tile.b, right: tile.a, isDouble };
  }
  return tile.a === rightEnd
    ? { id: tile.id, left: tile.a, right: tile.b, isDouble }
    : { id: tile.id, left: tile.b, right: tile.a, isDouble };
}

export function resolveFishResult(players: readonly DominoPlayerState[]): GameResult {
  const active = getActivePlayers(players);
  const scored = active.map((player) => ({
    playerId: player.id,
    pipSum: handPipSum(player.hand),
  }));
  const minPipSum = Math.min(...scored.map((entry) => entry.pipSum));
  const winners = scored.filter((entry) => entry.pipSum === minPipSum);
  if (winners.length === 1) {
    return {
      status: 'win',
      winnerId: winners[0].playerId,
      reasonUk: 'Риба! Перемога за найменшою сумою очок',
    };
  }
  return {
    status: 'draw',
    reasonUk: 'Риба! Нічия за однаковою найменшою сумою очок',
  };
}

export function validateDominoMove(
  state: DominoState,
  playerId: string,
  move: DominoMove,
): MoveValidation {
  if (state.result !== null) {
    return { valid: false, reasonUk: 'Гра вже завершена' };
  }
  const player = state.players.find((p) => p.id === playerId && !p.isRemoved);
  if (!player) {
    return { valid: false, reasonUk: 'Гравець не бере участі у грі' };
  }
  if (state.activePlayerId !== playerId) {
    return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
  }

  const playableMoves = getPlayableMoves(player.hand, state.leftEnd, state.rightEnd);
  if (move.type === 'play') {
    const tile = player.hand.find((t) => t.id === move.tileId);
    if (!tile) {
      return { valid: false, reasonUk: 'Цієї кістяшки немає у вас на руках' };
    }
    const sides = getPlayableSides(tile, state.leftEnd, state.rightEnd);
    if (!sides.includes(move.side)) {
      return { valid: false, reasonUk: 'Цю кістяшку не можна викласти на обраний край' };
    }
    return { valid: true };
  }
  if (playableMoves.length > 0) {
    return { valid: false, reasonUk: 'У вас є доступний хід — потрібно викласти кістяшку' };
  }
  if (move.type === 'draw') {
    return state.boneyard.length > 0
      ? { valid: true }
      : { valid: false, reasonUk: 'Базар порожній — потрібно пропустити хід' };
  }
  return state.boneyard.length === 0
    ? { valid: true }
    : { valid: false, reasonUk: 'У базарі ще є кістяшки — спочатку візьміть із базару' };
}

function applyPlayMove(
  state: DominoState,
  player: DominoPlayerState,
  tileId: string,
  side: DominoSide,
): DominoState {
  const tile = player.hand.find((t) => t.id === tileId)!;
  const placed = orientTileForSide(tile, side, state.leftEnd, state.rightEnd);
  const nextChain =
    state.chain.length === 0
      ? [placed]
      : side === 'left'
        ? [placed, ...state.chain]
        : [...state.chain, placed];
  const nextHand = player.hand.filter((t) => t.id !== tileId);
  const nextPlayers = state.players.map((p) =>
    p.id === player.id ? { ...p, hand: nextHand } : p,
  );
  const emptiedHand = nextHand.length === 0;
  const result: GameResult | null = emptiedHand
    ? { status: 'win', winnerId: player.id, reasonUk: 'Усі кістяшки викладено — перемога!' }
    : null;

  return {
    ...state,
    players: nextPlayers,
    chain: nextChain,
    leftEnd: nextChain[0].left,
    rightEnd: nextChain[nextChain.length - 1].right,
    activePlayerId: emptiedHand ? player.id : getNextActivePlayerId(nextPlayers, player.id),
    consecutivePasses: 0,
    lastActionUk: emptiedHand
      ? `${player.nickname} виклав ${tile.a}-${tile.b} і переміг!`
      : `${player.nickname} виклав ${tile.a}-${tile.b}`,
    result,
  };
}

function applyDrawMove(state: DominoState, player: DominoPlayerState): DominoState {
  const [drawn, ...restBoneyard] = state.boneyard;
  const nextPlayers = state.players.map((p) =>
    p.id === player.id ? { ...p, hand: [...p.hand, drawn] } : p,
  );
  return {
    ...state,
    players: nextPlayers,
    boneyard: restBoneyard,
    consecutivePasses: 0,
    lastActionUk: `${player.nickname} взяв кістяшку з базару`,
  };
}

function applyPassMove(state: DominoState, player: DominoPlayerState): DominoState {
  const nextPasses = state.consecutivePasses + 1;
  const activeCount = getActivePlayers(state.players).length;
  if (nextPasses >= activeCount) {
    return {
      ...state,
      consecutivePasses: nextPasses,
      lastActionUk: `${player.nickname} пропустив хід — оголошено «Рибу»!`,
      result: resolveFishResult(state.players),
    };
  }
  return {
    ...state,
    activePlayerId: getNextActivePlayerId(state.players, player.id),
    consecutivePasses: nextPasses,
    lastActionUk: `${player.nickname} пропустив хід`,
  };
}

export function applyDominoMove(
  state: DominoState,
  playerId: string,
  move: DominoMove,
): DominoState {
  const validation = validateDominoMove(state, playerId, move);
  if (!validation.valid) {
    throw new Error(validation.reasonUk);
  }
  const player = state.players.find((p) => p.id === playerId)!;
  if (move.type === 'play') {
    return applyPlayMove(state, player, move.tileId, move.side);
  }
  if (move.type === 'draw') {
    return applyDrawMove(state, player);
  }
  return applyPassMove(state, player);
}
