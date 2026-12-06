import type { RngFn, TimeoutOrSkipOutcome } from '../../types';
import {
  BATTLESHIP_BOARD_SIZE,
  type BattleshipCoord,
  type BattleshipPlayerBoardState,
  type BattleshipState,
} from './types';
import { coordKey, isInsideBoard, validateFleetPlacement } from './fleet';
import {
  advanceRngSeed,
  applyBattleshipMove,
  createSeededRng,
  getOpponentId,
} from './rules';

const ORTHOGONAL_DELTAS: readonly BattleshipCoord[] = [
  { row: -1, col: 0 },
  { row: 1, col: 0 },
  { row: 0, col: -1 },
  { row: 0, col: 1 },
];

function getUnsunkHitCells(enemyBoard: BattleshipPlayerBoardState): BattleshipCoord[] {
  const sunkKeys = new Set<string>();
  for (const ship of enemyBoard.ships) {
    if (ship.isSunk) {
      for (const cell of ship.cells) {
        sunkKeys.add(coordKey(cell.row, cell.col));
      }
    }
  }

  const hits: BattleshipCoord[] = [];
  for (let row = 0; row < BATTLESHIP_BOARD_SIZE; row += 1) {
    for (let col = 0; col < BATTLESHIP_BOARD_SIZE; col += 1) {
      if (enemyBoard.shots[row][col] === 'hit' && !sunkKeys.has(coordKey(row, col))) {
        hits.push({ row, col });
      }
    }
  }
  return hits;
}

function collectLineTargets(
  hits: readonly BattleshipCoord[],
  enemyBoard: BattleshipPlayerBoardState,
): BattleshipCoord[] {
  const targets = new Map<string, BattleshipCoord>();

  const addIfUnshot = (row: number, col: number): void => {
    if (isInsideBoard(row, col) && enemyBoard.shots[row][col] === 'none') {
      targets.set(coordKey(row, col), { row, col });
    }
  };

  const byRow = new Map<number, number[]>();
  const byCol = new Map<number, number[]>();

  for (const hit of hits) {
    const cols = byRow.get(hit.row) ?? [];
    cols.push(hit.col);
    byRow.set(hit.row, cols);

    const rows = byCol.get(hit.col) ?? [];
    rows.push(hit.row);
    byCol.set(hit.col, rows);
  }

  for (const [row, cols] of byRow.entries()) {
    if (cols.length < 2) continue;
    cols.sort((a, b) => a - b);
    addIfUnshot(row, cols[0] - 1);
    addIfUnshot(row, cols[cols.length - 1] + 1);
    for (let c = cols[0] + 1; c < cols[cols.length - 1]; c += 1) {
      addIfUnshot(row, c);
    }
  }

  for (const [col, rows] of byCol.entries()) {
    if (rows.length < 2) continue;
    rows.sort((a, b) => a - b);
    addIfUnshot(rows[0] - 1, col);
    addIfUnshot(rows[rows.length - 1] + 1, col);
    for (let r = rows[0] + 1; r < rows[rows.length - 1]; r += 1) {
      addIfUnshot(r, col);
    }
  }

  return Array.from(targets.values());
}

function collectAdjacentTargets(
  hits: readonly BattleshipCoord[],
  enemyBoard: BattleshipPlayerBoardState,
): BattleshipCoord[] {
  const targets = new Map<string, BattleshipCoord>();

  for (const hit of hits) {
    for (const delta of ORTHOGONAL_DELTAS) {
      const nr = hit.row + delta.row;
      const nc = hit.col + delta.col;
      if (isInsideBoard(nr, nc) && enemyBoard.shots[nr][nc] === 'none') {
        targets.set(coordKey(nr, nc), { row: nr, col: nc });
      }
    }
  }

  return Array.from(targets.values());
}

function pickRandom<T>(items: readonly T[], rng: RngFn): T {
  const raw = rng();
  const clamped = Math.max(0, Math.min(0.999999999, Number.isFinite(raw) ? raw : 0));
  return items[Math.floor(clamped * items.length)];
}

export function chooseBattleshipBotShot(
  enemyBoard: BattleshipPlayerBoardState,
  rng: RngFn = Math.random,
): BattleshipCoord | null {
  const activeHits = getUnsunkHitCells(enemyBoard);

  if (activeHits.length > 0) {
    const lineTargets = collectLineTargets(activeHits, enemyBoard);
    if (lineTargets.length > 0) {
      return pickRandom(lineTargets, rng);
    }
    const adjacentTargets = collectAdjacentTargets(activeHits, enemyBoard);
    if (adjacentTargets.length > 0) {
      return pickRandom(adjacentTargets, rng);
    }
  }

  const parityCells: BattleshipCoord[] = [];
  const otherCells: BattleshipCoord[] = [];

  for (let row = 0; row < BATTLESHIP_BOARD_SIZE; row += 1) {
    for (let col = 0; col < BATTLESHIP_BOARD_SIZE; col += 1) {
      if (enemyBoard.shots[row][col] !== 'none') continue;
      if ((row + col) % 2 === 0) {
        parityCells.push({ row, col });
      } else {
        otherCells.push({ row, col });
      }
    }
  }

  if (parityCells.length > 0) {
    return pickRandom(parityCells, rng);
  }
  if (otherCells.length > 0) {
    return pickRandom(otherCells, rng);
  }
  return null;
}

export function applyBattleshipTimeoutOrSkip(
  state: BattleshipState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<BattleshipState> {
  if (state.phase === 'finished' || state.result !== null) {
    return { nextState: state, noticeUk: '' };
  }

  const targetBoard = state.boards[targetPlayerId];
  if (!targetBoard) {
    return { nextState: state, noticeUk: '' };
  }

  if (state.phase === 'placement') {
    let nextState = state;
    if (!validateFleetPlacement(targetBoard.ships).valid) {
      nextState = applyBattleshipMove(nextState, targetPlayerId, { type: 'random_fleet' });
    }
    if (!nextState.boards[targetPlayerId].ready) {
      nextState = applyBattleshipMove(nextState, targetPlayerId, { type: 'ready' });
    }
    return {
      nextState,
      noticeUk: 'Час вийшов — флот розставлено автоматично',
    };
  }

  const shooterId = state.activePlayerId;
  if (!shooterId || shooterId !== targetPlayerId) {
    return { nextState: state, noticeUk: '' };
  }

  const opponentId = getOpponentId(state, shooterId);
  const nextSeed = advanceRngSeed(state.rngSeed);
  const shot = chooseBattleshipBotShot(state.boards[opponentId], createSeededRng(nextSeed));
  if (!shot) {
    return { nextState: state, noticeUk: '' };
  }

  const afterShot = applyBattleshipMove(
    { ...state, rngSeed: nextSeed },
    shooterId,
    { type: 'shoot', row: shot.row, col: shot.col },
  );

  return {
    nextState: afterShot,
    noticeUk: 'Час вийшов — зроблено автоматичний постріл',
  };
}
