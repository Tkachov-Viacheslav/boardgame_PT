import { describe, expect, it } from 'vitest';
import type { PlayerInfo } from '../../types';
import {
  BATTLESHIP_TOTAL_SHIP_CELLS,
  battleshipPlugin,
  createSeededRng,
  generateRandomFleet,
  getShipCells,
  getShipHaloCells,
  validateFleetPlacement,
  type BattleshipShipPlacement,
  type BattleshipState,
} from './index';

const PLAYERS: PlayerInfo[] = [
  { id: 'p1', nickname: 'Капітан Альфа', avatarSeed: 'alpha' },
  { id: 'p2', nickname: 'Адмірал Бета', avatarSeed: 'beta' },
];

const FLEET_A: BattleshipShipPlacement[] = [
  { id: 'a-4', row: 0, col: 0, size: 4, orientation: 'horizontal' },
  { id: 'a-3a', row: 0, col: 6, size: 3, orientation: 'vertical' },
  { id: 'a-3b', row: 2, col: 0, size: 3, orientation: 'horizontal' },
  { id: 'a-2a', row: 2, col: 4, size: 2, orientation: 'vertical' },
  { id: 'a-2b', row: 5, col: 0, size: 2, orientation: 'horizontal' },
  { id: 'a-2c', row: 5, col: 4, size: 2, orientation: 'horizontal' },
  { id: 'a-1a', row: 8, col: 0, size: 1, orientation: 'horizontal' },
  { id: 'a-1b', row: 8, col: 2, size: 1, orientation: 'horizontal' },
  { id: 'a-1c', row: 8, col: 4, size: 1, orientation: 'horizontal' },
  { id: 'a-1d', row: 8, col: 6, size: 1, orientation: 'horizontal' },
];

const FLEET_B: BattleshipShipPlacement[] = [
  { id: 'b-secret-4', row: 1, col: 1, size: 4, orientation: 'horizontal' },
  { id: 'b-secret-3a', row: 3, col: 1, size: 3, orientation: 'vertical' },
  { id: 'b-secret-3b', row: 3, col: 3, size: 3, orientation: 'horizontal' },
  { id: 'b-secret-2a', row: 5, col: 4, size: 2, orientation: 'horizontal' },
  { id: 'b-secret-2b', row: 5, col: 7, size: 2, orientation: 'vertical' },
  { id: 'b-secret-2c', row: 8, col: 1, size: 2, orientation: 'horizontal' },
  { id: 'b-secret-1a', row: 0, col: 9, size: 1, orientation: 'horizontal' },
  { id: 'b-secret-1b', row: 2, col: 9, size: 1, orientation: 'horizontal' },
  { id: 'b-secret-1c', row: 8, col: 5, size: 1, orientation: 'horizontal' },
  { id: 'b-secret-1d', row: 9, col: 9, size: 1, orientation: 'horizontal' },
];

function startPlayingState(
  fleet1: BattleshipShipPlacement[] = FLEET_A,
  fleet2: BattleshipShipPlacement[] = FLEET_B,
): BattleshipState {
  let state = battleshipPlugin.createInitialState(PLAYERS, {}, createSeededRng(42));
  state = battleshipPlugin.applyMove(state, 'p1', { type: 'place_fleet', ships: fleet1 });
  state = battleshipPlugin.applyMove(state, 'p2', { type: 'place_fleet', ships: fleet2 });
  state = battleshipPlugin.applyMove(state, 'p1', { type: 'ready' });
  state = battleshipPlugin.applyMove(state, 'p2', { type: 'ready' });
  return state;
}

describe('Battleship fleet validation & random generator', () => {
  it('accepts valid 10-ship classic fleets', () => {
    expect(validateFleetPlacement(FLEET_A)).toEqual({ valid: true });
    expect(validateFleetPlacement(FLEET_B)).toEqual({ valid: true });
  });

  it('rejects overlapping ships', () => {
    const overlapping = FLEET_A.map((ship, i) =>
      i === 9 ? { ...ship, row: 0, col: 1 } : ship,
    );
    const res = validateFleetPlacement(overlapping);
    expect(res.valid).toBe(false);
  });

  it('rejects orthogonally touching ships', () => {
    const touching = FLEET_A.map((ship, i) =>
      i === 9 ? { ...ship, row: 1, col: 0 } : ship,
    );
    const res = validateFleetPlacement(touching);
    expect(res.valid).toBe(false);
  });

  it('rejects diagonally touching ships', () => {
    const diagonal = FLEET_A.map((ship, i) =>
      i === 9 ? { ...ship, row: 1, col: 4 } : ship,
    );
    const res = validateFleetPlacement(diagonal);
    expect(res.valid).toBe(false);
  });

  it('rejects ships out of bounds or wrong fleet sizes', () => {
    const outOfBounds = FLEET_A.map((ship, i) =>
      i === 0 ? { ...ship, row: 0, col: 8 } : ship,
    );
    expect(validateFleetPlacement(outOfBounds).valid).toBe(false);

    const wrongSizes = FLEET_A.map((ship, i) =>
      i === 1 ? { ...ship, size: 4 } : ship,
    );
    expect(validateFleetPlacement(wrongSizes).valid).toBe(false);
    expect(validateFleetPlacement(FLEET_A.slice(0, 9)).valid).toBe(false);
  });

  it('generates deterministic valid random fleets with seeded rng', () => {
    const first = generateRandomFleet(createSeededRng(1001));
    const second = generateRandomFleet(createSeededRng(1001));
    expect(first).toEqual(second);

    for (let seed = 1; seed <= 25; seed += 1) {
      const fleet = generateRandomFleet(createSeededRng(seed * 7919));
      expect(validateFleetPlacement(fleet)).toEqual({ valid: true });
      const totalCells = fleet.reduce((sum, ship) => sum + ship.size, 0);
      expect(totalCells).toBe(BATTLESHIP_TOTAL_SHIP_CELLS);
    }
  });
});

describe('Battleship placement, shooting, auto-halo, and victory', () => {
  it('transitions from placement to playing only when both players are ready', () => {
    let state = battleshipPlugin.createInitialState(PLAYERS, {}, createSeededRng(7));
    expect(state.phase).toBe('placement');
    expect(battleshipPlugin.getTimerTargetPlayerId(state)).toBe('p1');
    expect(battleshipPlugin.validateMove(state, 'p1', { type: 'ready' }).valid).toBe(false);

    state = battleshipPlugin.applyMove(state, 'p1', { type: 'place_fleet', ships: FLEET_A });
    state = battleshipPlugin.applyMove(state, 'p1', { type: 'ready' });
    expect(state.phase).toBe('placement');
    expect(battleshipPlugin.getTimerTargetPlayerId(state)).toBe('p2');

    state = battleshipPlugin.applyMove(state, 'p2', { type: 'random_fleet' });
    expect(state.boards.p2.ready).toBe(false);
    state = battleshipPlugin.applyMove(state, 'p2', { type: 'ready' });

    expect(state.phase).toBe('playing');
    expect(state.activePlayerId).toBe('p1');
    expect(battleshipPlugin.getTimerTargetPlayerId(state)).toBe('p1');
  });

  it('switches turn on miss, keeps turn on hit, and rejects duplicate shots', () => {
    let state = startPlayingState();

    // Miss at (0, 0) on FLEET_B
    state = battleshipPlugin.applyMove(state, 'p1', { type: 'shoot', row: 0, col: 0 });
    expect(state.lastShot).toEqual({ shooterId: 'p1', row: 0, col: 0, outcome: 'miss' });
    expect(state.activePlayerId).toBe('p2');
    expect(battleshipPlugin.validateMove(state, 'p1', { type: 'shoot', row: 0, col: 1 }).valid).toBe(
      false,
    );

    // p2 hits p1 at (0, 0) -> keeps turn
    state = battleshipPlugin.applyMove(state, 'p2', { type: 'shoot', row: 0, col: 0 });
    expect(state.lastShot).toEqual({ shooterId: 'p2', row: 0, col: 0, outcome: 'hit' });
    expect(state.activePlayerId).toBe('p2');

    // Duplicate shot on (0, 0) rejected
    expect(battleshipPlugin.validateMove(state, 'p2', { type: 'shoot', row: 0, col: 0 }).valid).toBe(
      false,
    );
  });

  it('marks 8-neighbor auto-halo as miss when a ship is sunk and keeps turn', () => {
    let state = startPlayingState();
    const targetShip = FLEET_B[0]; // 4-cell horizontal at row 1, cols 1..4
    const cells = getShipCells(targetShip);

    for (let i = 0; i < cells.length; i += 1) {
      state = battleshipPlugin.applyMove(state, 'p1', {
        type: 'shoot',
        row: cells[i].row,
        col: cells[i].col,
      });
    }

    expect(state.lastShot?.outcome).toBe('sunk');
    expect(state.activePlayerId).toBe('p1');
    expect(state.boards.p2.ships[0].isSunk).toBe(true);

    const halo = getShipHaloCells(cells);
    expect(halo.length).toBeGreaterThan(0);
    for (const h of halo) {
      expect(state.boards.p2.shots[h.row][h.col]).toBe('miss');
      expect(
        battleshipPlugin.validateMove(state, 'p1', { type: 'shoot', row: h.row, col: h.col }).valid,
      ).toBe(false);
    }
  });

  it('ends the game on the 20th hit when all enemy ships are sunk', () => {
    let state = startPlayingState();
    const allEnemyCells = FLEET_B.flatMap((ship) => getShipCells(ship));
    expect(allEnemyCells).toHaveLength(BATTLESHIP_TOTAL_SHIP_CELLS);

    for (const cell of allEnemyCells) {
      state = battleshipPlugin.applyMove(state, 'p1', {
        type: 'shoot',
        row: cell.row,
        col: cell.col,
      });
    }

    expect(state.phase).toBe('finished');
    expect(state.activePlayerId).toBeNull();
    expect(battleshipPlugin.getTimerTargetPlayerId(state)).toBeNull();
    expect(battleshipPlugin.getResult(state)).toEqual({
      status: 'win',
      winnerId: 'p1',
      loserId: 'p2',
      reasonUk: 'Весь ворожий флот потоплено!',
    });
  });
});

describe('Battleship bot timeouts and player removal', () => {
  it('auto-places fleet and marks ready on placement timeout', () => {
    let state = battleshipPlugin.createInitialState(PLAYERS, {}, createSeededRng(123));

    const firstOut = battleshipPlugin.applyTimeoutOrSkip(state, 'p1');
    expect(firstOut.noticeUk).toBe('Час вийшов — флот розставлено автоматично');
    expect(firstOut.nextState.boards.p1.ready).toBe(true);
    expect(validateFleetPlacement(firstOut.nextState.boards.p1.ships)).toEqual({ valid: true });
    expect(firstOut.nextState.phase).toBe('placement');

    const secondOut = battleshipPlugin.applyTimeoutOrSkip(firstOut.nextState, 'p2');
    expect(secondOut.nextState.boards.p2.ready).toBe(true);
    expect(secondOut.nextState.phase).toBe('playing');
    expect(secondOut.nextState.activePlayerId).toBe('p1');
  });

  it('hunts orthogonally after 1 hit and along the line after 2+ hits', () => {
    let state = startPlayingState();
    // Hit FLEET_B[0] at (1, 2)
    state = battleshipPlugin.applyMove(state, 'p1', { type: 'shoot', row: 1, col: 2 });
    const hunt1 = battleshipPlugin.applyTimeoutOrSkip(state, 'p1');
    expect(hunt1.noticeUk).toBe('Час вийшов — зроблено автоматичний постріл');
    const shot1 = hunt1.nextState.lastShot!;
    const manhattan = Math.abs(shot1.row - 1) + Math.abs(shot1.col - 2);
    expect(manhattan).toBe(1);

    // Now test 2 horizontal hits at (1, 2) and (1, 3) -> bot must shoot (1, 1) or (1, 4)
    let lineState = startPlayingState();
    lineState = battleshipPlugin.applyMove(lineState, 'p1', { type: 'shoot', row: 1, col: 2 });
    lineState = battleshipPlugin.applyMove(lineState, 'p1', { type: 'shoot', row: 1, col: 3 });
    const hunt2 = battleshipPlugin.applyTimeoutOrSkip(lineState, 'p1');
    const shot2 = hunt2.nextState.lastShot!;
    expect(shot2.row).toBe(1);
    expect([1, 4]).toContain(shot2.col);
  });

  it('prefers checkerboard parity when searching without active hits', () => {
    const state = startPlayingState();
    const out = battleshipPlugin.applyTimeoutOrSkip(state, 'p1');
    const shot = out.nextState.lastShot!;
    expect((shot.row + shot.col) % 2).toBe(0);
  });

  it('awards technical win when a player is removed', () => {
    const state = startPlayingState();
    const removed = battleshipPlugin.handlePlayerRemoved(state, 'p2');
    expect(removed.nextState.phase).toBe('finished');
    expect(removed.nextState.activePlayerId).toBeNull();
    expect(removed.nextState.result).toEqual({
      status: 'win',
      winnerId: 'p1',
      loserId: 'p2',
      reasonUk: 'Технічна перемога: суперник залишив бій',
    });
  });
});

describe('Battleship strict getView privacy', () => {
  it('never leaks unsunk enemy ships to opponent or spectator before game end', () => {
    let state = startPlayingState();
    // Hit one cell of b-secret-4 (unsunk) and sink b-secret-1a at (0, 9)
    state = battleshipPlugin.applyMove(state, 'p1', { type: 'shoot', row: 1, col: 1 });
    state = battleshipPlugin.applyMove(state, 'p1', { type: 'shoot', row: 0, col: 9 });

    const p1View = battleshipPlugin.getView(state, 'p1', 'player');
    expect(p1View.myBoard?.cells[0][0]).toBe('ship');
    expect(p1View.myShips).toHaveLength(10);

    // Enemy board must NEVER contain 'ship' during playing
    const enemyCellsFlat = p1View.enemyBoard!.cells.flat();
    expect(enemyCellsFlat).not.toContain('ship');
    expect(p1View.enemyBoard!.cells[1][1]).toBe('hit');
    expect(p1View.enemyBoard!.cells[0][9]).toBe('sunk');
    expect(p1View.enemyBoard!.sunkShips.map((s) => s.id)).toEqual(['b-secret-1a']);

    const enemyJson = JSON.stringify(p1View.enemyBoard);
    expect(enemyJson).not.toContain('b-secret-4');
    expect(enemyJson).not.toContain('b-secret-3a');
    expect(enemyJson).not.toContain('"ship"');

    // Spectator view must hide unsunk ships on BOTH boards
    const specView = battleshipPlugin.getView(state, 'spec-1', 'spectator');
    expect(specView.myBoard).toBeNull();
    expect(specView.enemyBoard).toBeNull();
    expect(specView.myShips).toBeNull();
    const specJson = JSON.stringify(specView);
    expect(specJson).not.toContain('"ship"');
    expect(specJson).not.toContain('b-secret-4');
    expect(specJson).not.toContain('a-4');
  });

  it('reveals surviving ships to players and spectators once phase is finished', () => {
    const state = startPlayingState();
    const finished = battleshipPlugin.handlePlayerRemoved(state, 'p2').nextState;

    const p1View = battleshipPlugin.getView(finished, 'p1', 'player');
    expect(p1View.enemyBoard!.cells[1][1]).toBe('ship');

    const specView = battleshipPlugin.getView(finished, 'spec-1', 'spectator');
    expect(specView.boards[0].cells[0][0]).toBe('ship');
    expect(specView.boards[1].cells[1][1]).toBe('ship');
  });
});
