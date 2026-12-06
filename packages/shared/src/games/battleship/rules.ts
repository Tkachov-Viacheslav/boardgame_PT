import type { GameResult, MoveValidation, RngFn } from '../../types';
import {
  BATTLESHIP_BOARD_SIZE,
  type BattleshipMove,
  type BattleshipPlayerBoardState,
  type BattleshipShip,
  type BattleshipShotMark,
  type BattleshipShotOutcome,
  type BattleshipState,
} from './types';
import {
  buildShipsFromPlacements,
  coordKey,
  generateRandomFleet,
  getShipHaloCells,
  isInsideBoard,
  validateFleetPlacement,
} from './fleet';

export function createEmptyShotsGrid(): BattleshipShotMark[][] {
  return Array.from({ length: BATTLESHIP_BOARD_SIZE }, () =>
    Array.from({ length: BATTLESHIP_BOARD_SIZE }, (): BattleshipShotMark => 'none'),
  );
}

export function cloneShotsGrid(shots: readonly (readonly BattleshipShotMark[])[]): BattleshipShotMark[][] {
  return shots.map((row) => [...row]);
}

export function advanceRngSeed(seed: number): number {
  return (Math.imul(seed, 1664525) + 1013904223) >>> 0;
}

export function createSeededRng(initialSeed: number): RngFn {
  let state = initialSeed >>> 0;
  return (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getOpponentId(state: BattleshipState, playerId: string): string {
  const [firstId, secondId] = state.playerOrder;
  return firstId === playerId ? secondId : firstId;
}

export function validateBattleshipMove(
  state: BattleshipState,
  playerId: string,
  move: BattleshipMove,
): MoveValidation {
  if (state.phase === 'finished' || state.result !== null) {
    return { valid: false, reasonUk: 'Гра вже завершена' };
  }

  const playerBoard = state.boards[playerId];
  if (!playerBoard) {
    return { valid: false, reasonUk: 'Ви не є учасником цієї партії' };
  }

  if (move.type === 'place_fleet') {
    if (state.phase !== 'placement') {
      return { valid: false, reasonUk: 'Розстановка флоту можлива лише на етапі підготовки' };
    }
    return validateFleetPlacement(move.ships);
  }

  if (move.type === 'random_fleet') {
    if (state.phase !== 'placement') {
      return { valid: false, reasonUk: 'Випадкова розстановка можлива лише на етапі підготовки' };
    }
    return { valid: true };
  }

  if (move.type === 'ready') {
    if (state.phase !== 'placement') {
      return { valid: false, reasonUk: 'Підтвердження готовності можливе лише на етапі підготовки' };
    }
    if (playerBoard.ready) {
      return { valid: false, reasonUk: 'Ви вже підтвердили готовність флоту' };
    }
    const fleetCheck = validateFleetPlacement(playerBoard.ships);
    if (!fleetCheck.valid) {
      return { valid: false, reasonUk: 'Спочатку розставте коректний флот із 10 кораблів' };
    }
    return { valid: true };
  }

  if (state.phase !== 'playing') {
    return { valid: false, reasonUk: 'Стріляти можна лише після готовності обох гравців' };
  }
  if (state.activePlayerId !== playerId) {
    return { valid: false, reasonUk: 'Зараз не ваш хід' };
  }
  if (!isInsideBoard(move.row, move.col)) {
    return { valid: false, reasonUk: 'Координати пострілу виходять за межі поля 10×10' };
  }

  const enemyBoard = state.boards[getOpponentId(state, playerId)];
  if (enemyBoard.shots[move.row][move.col] !== 'none') {
    return { valid: false, reasonUk: 'У цю клітинку вже стріляли' };
  }

  return { valid: true };
}

function updatePlayerBoard(
  state: BattleshipState,
  playerId: string,
  board: BattleshipPlayerBoardState,
): Record<string, BattleshipPlayerBoardState> {
  return { ...state.boards, [playerId]: board };
}

function applyShootMove(
  state: BattleshipState,
  shooterId: string,
  row: number,
  col: number,
): BattleshipState {
  const opponentId = getOpponentId(state, shooterId);
  const enemyBoard = state.boards[opponentId];
  const nextShots = cloneShotsGrid(enemyBoard.shots);
  const targetKey = coordKey(row, col);

  const hitShipIndex = enemyBoard.ships.findIndex((ship) =>
    ship.cells.some((c) => coordKey(c.row, c.col) === targetKey),
  );

  if (hitShipIndex === -1) {
    nextShots[row][col] = 'miss';
    const nextEnemyBoard: BattleshipPlayerBoardState = { ...enemyBoard, shots: nextShots };
    return {
      ...state,
      boards: updatePlayerBoard(state, opponentId, nextEnemyBoard),
      activePlayerId: opponentId,
      lastShot: { shooterId, row, col, outcome: 'miss' },
    };
  }

  nextShots[row][col] = 'hit';
  const hitShip = enemyBoard.ships[hitShipIndex];
  const isNowSunk = hitShip.cells.every((c) => nextShots[c.row][c.col] === 'hit');

  let nextShips: BattleshipShip[] = enemyBoard.ships;
  let outcome: BattleshipShotOutcome = 'hit';

  if (isNowSunk) {
    outcome = 'sunk';
    nextShips = enemyBoard.ships.map((ship, idx) =>
      idx === hitShipIndex ? { ...ship, isSunk: true } : ship,
    );
    for (const haloCell of getShipHaloCells(hitShip.cells)) {
      if (nextShots[haloCell.row][haloCell.col] === 'none') {
        nextShots[haloCell.row][haloCell.col] = 'miss';
      }
    }
  }

  const nextEnemyBoard: BattleshipPlayerBoardState = {
    ...enemyBoard,
    ships: nextShips,
    shots: nextShots,
  };
  const allSunk = nextShips.every((ship) => ship.isSunk);

  if (allSunk) {
    const result: GameResult = {
      status: 'win',
      winnerId: shooterId,
      loserId: opponentId,
      reasonUk: 'Весь ворожий флот потоплено!',
    };
    return {
      ...state,
      phase: 'finished',
      boards: updatePlayerBoard(state, opponentId, nextEnemyBoard),
      activePlayerId: null,
      lastShot: { shooterId, row, col, outcome },
      result,
    };
  }

  return {
    ...state,
    boards: updatePlayerBoard(state, opponentId, nextEnemyBoard),
    activePlayerId: shooterId,
    lastShot: { shooterId, row, col, outcome },
  };
}

export function applyBattleshipMove(
  state: BattleshipState,
  playerId: string,
  move: BattleshipMove,
): BattleshipState {
  const validation = validateBattleshipMove(state, playerId, move);
  if (!validation.valid) {
    throw new Error(validation.reasonUk);
  }

  const playerBoard = state.boards[playerId];

  if (move.type === 'place_fleet') {
    const nextBoard: BattleshipPlayerBoardState = {
      ...playerBoard,
      ships: buildShipsFromPlacements(move.ships),
      ready: false,
    };
    return {
      ...state,
      boards: updatePlayerBoard(state, playerId, nextBoard),
    };
  }

  if (move.type === 'random_fleet') {
    const nextSeed = advanceRngSeed(state.rngSeed);
    const placements = generateRandomFleet(createSeededRng(nextSeed));
    const nextBoard: BattleshipPlayerBoardState = {
      ...playerBoard,
      ships: buildShipsFromPlacements(placements),
      ready: false,
    };
    return {
      ...state,
      boards: updatePlayerBoard(state, playerId, nextBoard),
      rngSeed: nextSeed,
    };
  }

  if (move.type === 'ready') {
    const nextBoard: BattleshipPlayerBoardState = { ...playerBoard, ready: true };
    const nextBoards = updatePlayerBoard(state, playerId, nextBoard);
    const opponentId = getOpponentId(state, playerId);
    const bothReady = nextBoards[opponentId].ready;

    return {
      ...state,
      phase: bothReady ? 'playing' : 'placement',
      boards: nextBoards,
      activePlayerId: bothReady ? state.playerOrder[0] : null,
    };
  }

  return applyShootMove(state, playerId, move.row, move.col);
}
