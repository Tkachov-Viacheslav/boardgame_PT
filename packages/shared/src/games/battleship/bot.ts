import {
  pickRandomBotItem,
  safeRngUnit,
  type BotDecisionContext,
  type BotDifficulty,
  type BotTurnAction,
} from '../../bot-types';
import type { RngFn, TimeoutOrSkipOutcome } from '../../types';
import {
  BATTLESHIP_BOARD_SIZE,
  BATTLESHIP_FLEET_SIZES,
  type BattleshipCoord,
  type BattleshipMove,
  type BattleshipPlayerBoardState,
  type BattleshipShipPlacement,
  type BattleshipState,
} from './types';
import {
  coordKey,
  generateRandomFleet,
  isInsideBoard,
  validateFleetPlacement,
} from './fleet';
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

function buildSunkAndHaloMask(enemyBoard: BattleshipPlayerBoardState): {
  sunkMask: Uint8Array;
  blockedMask: Uint8Array;
  remainingSizes: number[];
} {
  const sunkMask = new Uint8Array(BATTLESHIP_BOARD_SIZE * BATTLESHIP_BOARD_SIZE);
  const blockedMask = new Uint8Array(BATTLESHIP_BOARD_SIZE * BATTLESHIP_BOARD_SIZE);
  const remainingSizes: number[] = [...BATTLESHIP_FLEET_SIZES];

  for (const ship of enemyBoard.ships) {
    if (!ship.isSunk) continue;
    const idxToRemove = remainingSizes.indexOf(ship.size);
    if (idxToRemove >= 0) {
      remainingSizes.splice(idxToRemove, 1);
    }
    for (const cell of ship.cells) {
      sunkMask[cell.row * BATTLESHIP_BOARD_SIZE + cell.col] = 1;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          const nr = cell.row + dr;
          const nc = cell.col + dc;
          if (isInsideBoard(nr, nc)) {
            blockedMask[nr * BATTLESHIP_BOARD_SIZE + nc] = 1;
          }
        }
      }
    }
  }

  for (let r = 0; r < BATTLESHIP_BOARD_SIZE; r += 1) {
    for (let c = 0; c < BATTLESHIP_BOARD_SIZE; c += 1) {
      if (enemyBoard.shots[r]![c] === 'miss') {
        blockedMask[r * BATTLESHIP_BOARD_SIZE + c] = 1;
      }
    }
  }

  return { sunkMask, blockedMask, remainingSizes };
}

function getUnsunkHitCells(
  enemyBoard: BattleshipPlayerBoardState,
  sunkMask: Uint8Array,
): BattleshipCoord[] {
  const hits: BattleshipCoord[] = [];
  for (let row = 0; row < BATTLESHIP_BOARD_SIZE; row += 1) {
    for (let col = 0; col < BATTLESHIP_BOARD_SIZE; col += 1) {
      if (
        enemyBoard.shots[row]![col] === 'hit' &&
        sunkMask[row * BATTLESHIP_BOARD_SIZE + col] === 0
      ) {
        hits.push({ row, col });
      }
    }
  }
  return hits;
}

function collectLineTargets(
  hits: readonly BattleshipCoord[],
  enemyBoard: BattleshipPlayerBoardState,
  blockedMask: Uint8Array,
): BattleshipCoord[] {
  const targets = new Map<string, BattleshipCoord>();

  const addIfUnshot = (row: number, col: number): void => {
    if (
      isInsideBoard(row, col) &&
      enemyBoard.shots[row]![col] === 'none' &&
      blockedMask[row * BATTLESHIP_BOARD_SIZE + col] === 0
    ) {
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
    addIfUnshot(row, cols[0]! - 1);
    addIfUnshot(row, cols[cols.length - 1]! + 1);
    for (let c = cols[0]! + 1; c < cols[cols.length - 1]!; c += 1) {
      addIfUnshot(row, c);
    }
  }

  for (const [col, rows] of byCol.entries()) {
    if (rows.length < 2) continue;
    rows.sort((a, b) => a - b);
    addIfUnshot(rows[0]! - 1, col);
    addIfUnshot(rows[rows.length - 1]! + 1, col);
    for (let r = rows[0]! + 1; r < rows[rows.length - 1]!; r += 1) {
      addIfUnshot(r, col);
    }
  }

  return Array.from(targets.values());
}

function collectAdjacentTargets(
  hits: readonly BattleshipCoord[],
  enemyBoard: BattleshipPlayerBoardState,
  blockedMask: Uint8Array | null,
): BattleshipCoord[] {
  const targets = new Map<string, BattleshipCoord>();

  for (const hit of hits) {
    for (const delta of ORTHOGONAL_DELTAS) {
      const nr = hit.row + delta.row;
      const nc = hit.col + delta.col;
      if (
        isInsideBoard(nr, nc) &&
        enemyBoard.shots[nr]![nc] === 'none' &&
        (blockedMask === null || blockedMask[nr * BATTLESHIP_BOARD_SIZE + nc] === 0)
      ) {
        targets.set(coordKey(nr, nc), { row: nr, col: nc });
      }
    }
  }

  return Array.from(targets.values());
}

function chooseProbabilityDensityShot(
  enemyBoard: BattleshipPlayerBoardState,
  rng: RngFn,
): BattleshipCoord | null {
  const { sunkMask, blockedMask, remainingSizes } = buildSunkAndHaloMask(enemyBoard);
  const activeHits = getUnsunkHitCells(enemyBoard, sunkMask);
  const hitMask = new Uint8Array(BATTLESHIP_BOARD_SIZE * BATTLESHIP_BOARD_SIZE);
  for (const hit of activeHits) {
    hitMask[hit.row * BATTLESHIP_BOARD_SIZE + hit.col] = 1;
  }

  const heat = new Float64Array(BATTLESHIP_BOARD_SIZE * BATTLESHIP_BOARD_SIZE);
  const targetMode = activeHits.length > 0;
  const uniqueSizes = new Map<number, number>();
  for (const size of remainingSizes) {
    uniqueSizes.set(size, (uniqueSizes.get(size) ?? 0) + 1);
  }

  const scanOrientation = (size: number, multiplicity: number, horizontal: boolean): void => {
    const maxRow = horizontal ? BATTLESHIP_BOARD_SIZE : BATTLESHIP_BOARD_SIZE - size + 1;
    const maxCol = horizontal ? BATTLESHIP_BOARD_SIZE - size + 1 : BATTLESHIP_BOARD_SIZE;

    for (let r = 0; r < maxRow; r += 1) {
      for (let c = 0; c < maxCol; c += 1) {
        let valid = true;
        let hitOverlap = 0;

        for (let k = 0; k < size; k += 1) {
          const cr = horizontal ? r : r + k;
          const cc = horizontal ? c + k : c;
          const idx = cr * BATTLESHIP_BOARD_SIZE + cc;
          if (blockedMask[idx] === 1) {
            valid = false;
            break;
          }
          if (hitMask[idx] === 1) {
            hitOverlap += 1;
          }
        }
        if (!valid) continue;
        if (targetMode && hitOverlap === 0) continue;

        const weight = targetMode
          ? multiplicity * (hitOverlap * hitOverlap * 40 + size * 2)
          : multiplicity * (size >= 3 ? 1.35 : 1);

        for (let k = 0; k < size; k += 1) {
          const cr = horizontal ? r : r + k;
          const cc = horizontal ? c + k : c;
          if (enemyBoard.shots[cr]![cc] === 'none') {
            heat[cr * BATTLESHIP_BOARD_SIZE + cc] += weight;
          }
        }
      }
    }
  };

  for (const [size, count] of uniqueSizes.entries()) {
    if (targetMode && size === 1) continue;
    scanOrientation(size, count, true);
    if (size > 1) {
      scanOrientation(size, count, false);
    }
  }

  let bestHeat = 0;
  let bestCells: BattleshipCoord[] = [];
  for (let r = 0; r < BATTLESHIP_BOARD_SIZE; r += 1) {
    for (let c = 0; c < BATTLESHIP_BOARD_SIZE; c += 1) {
      if (enemyBoard.shots[r]![c] !== 'none') continue;
      const val = heat[r * BATTLESHIP_BOARD_SIZE + c]!;
      if (val > bestHeat + 1e-6) {
        bestHeat = val;
        bestCells = [{ row: r, col: c }];
      } else if (Math.abs(val - bestHeat) <= 1e-6 && val > 0) {
        bestCells.push({ row: r, col: c });
      }
    }
  }

  if (bestCells.length > 0) {
    return pickRandomBotItem(bestCells, rng) ?? bestCells[0]!;
  }

  // Fallback на будь-яку вільну клітинку
  const fallback: BattleshipCoord[] = [];
  for (let r = 0; r < BATTLESHIP_BOARD_SIZE; r += 1) {
    for (let c = 0; c < BATTLESHIP_BOARD_SIZE; c += 1) {
      if (enemyBoard.shots[r]![c] === 'none') {
        fallback.push({ row: r, col: c });
      }
    }
  }
  return pickRandomBotItem(fallback, rng) ?? null;
}

export function chooseBattleshipBotShot(
  enemyBoard: BattleshipPlayerBoardState,
  rng: RngFn = Math.random,
  difficulty: BotDifficulty = 'medium',
): BattleshipCoord | null {
  if (difficulty === 'hard') {
    return chooseProbabilityDensityShot(enemyBoard, rng);
  }

  const { sunkMask, blockedMask } = buildSunkAndHaloMask(enemyBoard);
  const activeHits = getUnsunkHitCells(enemyBoard, sunkMask);

  if (activeHits.length > 0) {
    const lineTargets = collectLineTargets(activeHits, enemyBoard, blockedMask);
    if (lineTargets.length > 0 && (difficulty === 'medium' || safeRngUnit(rng) < 0.35)) {
      return pickRandomBotItem(lineTargets, rng) ?? lineTargets[0]!;
    }
    const adjacentTargets = collectAdjacentTargets(
      activeHits,
      enemyBoard,
      difficulty === 'medium' ? blockedMask : null,
    );
    if (adjacentTargets.length > 0 && (difficulty === 'medium' || safeRngUnit(rng) < 0.65)) {
      return pickRandomBotItem(adjacentTargets, rng) ?? adjacentTargets[0]!;
    }
  }

  const parityCells: BattleshipCoord[] = [];
  const otherCells: BattleshipCoord[] = [];

  for (let row = 0; row < BATTLESHIP_BOARD_SIZE; row += 1) {
    for (let col = 0; col < BATTLESHIP_BOARD_SIZE; col += 1) {
      if (enemyBoard.shots[row]![col] !== 'none') continue;
      if (difficulty === 'medium' && blockedMask[row * BATTLESHIP_BOARD_SIZE + col] === 1) {
        continue;
      }
      if ((row + col) % 2 === 0) {
        parityCells.push({ row, col });
      } else {
        otherCells.push({ row, col });
      }
    }
  }

  if (difficulty === 'easy') {
    const all = [...parityCells, ...otherCells];
    return pickRandomBotItem(all, rng) ?? null;
  }

  if (parityCells.length > 0) {
    return pickRandomBotItem(parityCells, rng) ?? parityCells[0]!;
  }
  if (otherCells.length > 0) {
    return pickRandomBotItem(otherCells, rng) ?? otherCells[0]!;
  }
  // Якщо всі неблоковані клітинки скінчились (крайній випадок)
  for (let row = 0; row < BATTLESHIP_BOARD_SIZE; row += 1) {
    for (let col = 0; col < BATTLESHIP_BOARD_SIZE; col += 1) {
      if (enemyBoard.shots[row]![col] === 'none') {
        return { row, col };
      }
    }
  }
  return null;
}

function scoreFleetPlacement(ships: readonly BattleshipShipPlacement[]): number {
  let score = 0;
  let edgeLargeShips = 0;
  const bigCenters: Array<{ r: number; c: number }> = [];

  for (const s of ships) {
    const centerR = s.orientation === 'vertical' ? s.row + (s.size - 1) / 2 : s.row;
    const centerC = s.orientation === 'horizontal' ? s.col + (s.size - 1) / 2 : s.col;
    const isEdge =
      s.row === 0 ||
      s.col === 0 ||
      (s.orientation === 'vertical' ? s.row + s.size - 1 === 9 : s.row === 9) ||
      (s.orientation === 'horizontal' ? s.col + s.size - 1 === 9 : s.col === 9);

    if (s.size >= 3) {
      bigCenters.push({ r: centerR, c: centerC });
      if (isEdge) edgeLargeShips += 1;
    }
    if (s.size === 1 && !isEdge) {
      score += 4;
    }
  }

  // Заохочуємо рознесення великих кораблів (4 і 3) подалі один від одного
  for (let i = 0; i < bigCenters.length; i += 1) {
    for (let j = i + 1; j < bigCenters.length; j += 1) {
      const dr = bigCenters[i]!.r - bigCenters[j]!.r;
      const dc = bigCenters[i]!.c - bigCenters[j]!.c;
      score += Math.hypot(dr, dc) * 3;
    }
  }
  // Помірна кількість великих кораблів на краях (1-2 ідеально)
  score += edgeLargeShips === 1 || edgeLargeShips === 2 ? 12 : -4;
  return score;
}

function chooseSmartFleetPlacement(rng: RngFn): BattleshipShipPlacement[] {
  let best = generateRandomFleet(rng);
  let bestScore = scoreFleetPlacement(best);
  for (let i = 0; i < 10; i += 1) {
    const candidate = generateRandomFleet(rng);
    const sc = scoreFleetPlacement(candidate);
    if (sc > bestScore) {
      bestScore = sc;
      best = candidate;
    }
  }
  return best;
}

export function getBattleshipBotActionablePlayerIds(state: BattleshipState): string[] {
  if (state.phase === 'finished' || state.result !== null) {
    return [];
  }
  if (state.phase === 'placement') {
    return state.playerOrder.filter((id) => !state.boards[id]?.ready);
  }
  return state.activePlayerId ? [state.activePlayerId] : [];
}

export function chooseBattleshipBotTurn(
  context: BotDecisionContext<BattleshipState>,
): BotTurnAction<BattleshipMove> | null {
  const { state, botId, difficulty, rng } = context;
  if (state.phase === 'finished' || state.result !== null) {
    return null;
  }
  const myBoard = state.boards[botId];
  if (!myBoard) return null;

  if (state.phase === 'placement') {
    if (myBoard.ready) return null;
    if (!validateFleetPlacement(myBoard.ships).valid) {
      if (difficulty === 'hard') {
        return {
          move: { type: 'place_fleet', ships: chooseSmartFleetPlacement(rng) },
          delayMs: 420,
        };
      }
      return { move: { type: 'random_fleet' }, delayMs: 420 };
    }
    return { move: { type: 'ready' }, delayMs: 320 };
  }

  if (state.activePlayerId !== botId) {
    return null;
  }
  const opponentId = getOpponentId(state, botId);
  const shot = chooseBattleshipBotShot(state.boards[opponentId]!, rng, difficulty);
  if (!shot) return null;
  return {
    move: { type: 'shoot', row: shot.row, col: shot.col },
    delayMs: difficulty === 'easy' ? 680 : 760,
  };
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
    if (!nextState.boards[targetPlayerId]!.ready) {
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
  const shot = chooseBattleshipBotShot(
    state.boards[opponentId]!,
    createSeededRng(nextSeed),
    'medium',
  );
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
