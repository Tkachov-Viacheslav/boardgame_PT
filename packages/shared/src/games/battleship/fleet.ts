import type { MoveValidation, RngFn } from '../../types';
import {
  BATTLESHIP_BOARD_SIZE,
  BATTLESHIP_FLEET_SIZES,
  BATTLESHIP_ORIENTATIONS,
  type BattleshipCoord,
  type BattleshipOrientation,
  type BattleshipShip,
  type BattleshipShipPlacement,
} from './types';

const MAX_RANDOM_FLEET_ATTEMPTS = 50;

const FALLBACK_FLEET: readonly BattleshipShipPlacement[] = [
  { id: 'ship-1', row: 0, col: 0, size: 4, orientation: 'horizontal' },
  { id: 'ship-2', row: 0, col: 5, size: 3, orientation: 'horizontal' },
  { id: 'ship-3', row: 2, col: 0, size: 3, orientation: 'horizontal' },
  { id: 'ship-4', row: 2, col: 4, size: 2, orientation: 'horizontal' },
  { id: 'ship-5', row: 2, col: 7, size: 2, orientation: 'horizontal' },
  { id: 'ship-6', row: 4, col: 0, size: 2, orientation: 'horizontal' },
  { id: 'ship-7', row: 4, col: 3, size: 1, orientation: 'horizontal' },
  { id: 'ship-8', row: 4, col: 5, size: 1, orientation: 'horizontal' },
  { id: 'ship-9', row: 4, col: 7, size: 1, orientation: 'horizontal' },
  { id: 'ship-10', row: 4, col: 9, size: 1, orientation: 'horizontal' },
];

export function isInsideBoard(row: number, col: number): boolean {
  return (
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    row < BATTLESHIP_BOARD_SIZE &&
    col >= 0 &&
    col < BATTLESHIP_BOARD_SIZE
  );
}

export function coordKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function getShipCells(
  ship: Pick<BattleshipShipPlacement, 'row' | 'col' | 'size' | 'orientation'>,
): BattleshipCoord[] {
  const cells: BattleshipCoord[] = [];
  for (let i = 0; i < ship.size; i += 1) {
    const row = ship.orientation === 'vertical' ? ship.row + i : ship.row;
    const col = ship.orientation === 'horizontal' ? ship.col + i : ship.col;
    cells.push({ row, col });
  }
  return cells;
}

export function getShipHaloCells(cells: readonly BattleshipCoord[]): BattleshipCoord[] {
  const shipSet = new Set(cells.map((c) => coordKey(c.row, c.col)));
  const haloMap = new Map<string, BattleshipCoord>();

  for (const cell of cells) {
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = cell.row + dr;
        const nc = cell.col + dc;
        if (!isInsideBoard(nr, nc)) continue;
        const key = coordKey(nr, nc);
        if (!shipSet.has(key) && !haloMap.has(key)) {
          haloMap.set(key, { row: nr, col: nc });
        }
      }
    }
  }

  return Array.from(haloMap.values());
}

function hasExpectedFleetSizes(ships: readonly BattleshipShipPlacement[]): boolean {
  if (ships.length !== BATTLESHIP_FLEET_SIZES.length) {
    return false;
  }
  const actual = ships.map((s) => s.size).sort((a, b) => b - a);
  return BATTLESHIP_FLEET_SIZES.every((expected, idx) => actual[idx] === expected);
}

export function validateFleetPlacement(
  ships: readonly BattleshipShipPlacement[],
): MoveValidation {
  if (ships.length !== BATTLESHIP_FLEET_SIZES.length) {
    return {
      valid: false,
      reasonUk: `Флот має містити рівно ${BATTLESHIP_FLEET_SIZES.length} кораблів`,
    };
  }
  if (!hasExpectedFleetSizes(ships)) {
    return {
      valid: false,
      reasonUk: 'Невірний склад флоту: потрібно 1×4, 2×3, 3×2 та 4×1 палубних кораблів',
    };
  }

  const occupied = new Map<string, number>();

  for (let idx = 0; idx < ships.length; idx += 1) {
    const ship = ships[idx];
    if (ship.orientation !== 'horizontal' && ship.orientation !== 'vertical') {
      return { valid: false, reasonUk: 'Некоректна орієнтація корабля' };
    }
    const cells = getShipCells(ship);
    for (const cell of cells) {
      if (!isInsideBoard(cell.row, cell.col)) {
        return { valid: false, reasonUk: 'Корабель виходить за межі поля 10×10' };
      }
      const key = coordKey(cell.row, cell.col);
      if (occupied.has(key)) {
        return { valid: false, reasonUk: 'Кораблі не можуть перекриватися' };
      }
      occupied.set(key, idx);
    }
  }

  for (let idx = 0; idx < ships.length; idx += 1) {
    const halo = getShipHaloCells(getShipCells(ships[idx]));
    for (const neighbor of halo) {
      const owner = occupied.get(coordKey(neighbor.row, neighbor.col));
      if (owner !== undefined && owner !== idx) {
        return {
          valid: false,
          reasonUk: 'Кораблі не можуть торкатися один одного навіть по діагоналі',
        };
      }
    }
  }

  return { valid: true };
}

export function buildShipsFromPlacements(
  placements: readonly BattleshipShipPlacement[],
): BattleshipShip[] {
  return placements.map((ship, index) => ({
    id: ship.id ?? `ship-${index + 1}`,
    row: ship.row,
    col: ship.col,
    size: ship.size,
    orientation: ship.orientation,
    cells: getShipCells(ship),
    isSunk: false,
  }));
}

function collectValidCandidates(
  size: number,
  blocked: ReadonlySet<string>,
): Array<{ row: number; col: number; orientation: BattleshipOrientation }> {
  const candidates: Array<{ row: number; col: number; orientation: BattleshipOrientation }> = [];
  const orientations: readonly BattleshipOrientation[] =
    size === 1 ? ['horizontal'] : BATTLESHIP_ORIENTATIONS;

  for (const orientation of orientations) {
    const maxRow = orientation === 'vertical' ? BATTLESHIP_BOARD_SIZE - size : BATTLESHIP_BOARD_SIZE - 1;
    const maxCol = orientation === 'horizontal' ? BATTLESHIP_BOARD_SIZE - size : BATTLESHIP_BOARD_SIZE - 1;

    for (let row = 0; row <= maxRow; row += 1) {
      for (let col = 0; col <= maxCol; col += 1) {
        const cells = getShipCells({ row, col, size, orientation });
        if (cells.every((c) => !blocked.has(coordKey(c.row, c.col)))) {
          candidates.push({ row, col, orientation });
        }
      }
    }
  }

  return candidates;
}

function tryBuildRandomFleet(rng: RngFn): BattleshipShipPlacement[] | null {
  const blocked = new Set<string>();
  const placements: BattleshipShipPlacement[] = [];

  for (let i = 0; i < BATTLESHIP_FLEET_SIZES.length; i += 1) {
    const size = BATTLESHIP_FLEET_SIZES[i];
    const candidates = collectValidCandidates(size, blocked);
    if (candidates.length === 0) {
      return null;
    }
    const raw = rng();
    const clamped = Math.max(0, Math.min(0.999999999, Number.isFinite(raw) ? raw : 0));
    const pick = candidates[Math.floor(clamped * candidates.length)];
    const placement: BattleshipShipPlacement = {
      id: `ship-${i + 1}`,
      row: pick.row,
      col: pick.col,
      size,
      orientation: pick.orientation,
    };
    placements.push(placement);

    const cells = getShipCells(placement);
    for (const c of cells) {
      blocked.add(coordKey(c.row, c.col));
    }
    for (const h of getShipHaloCells(cells)) {
      blocked.add(coordKey(h.row, h.col));
    }
  }

  return placements;
}

export function generateRandomFleet(rng: RngFn = Math.random): BattleshipShipPlacement[] {
  for (let attempt = 0; attempt < MAX_RANDOM_FLEET_ATTEMPTS; attempt += 1) {
    const fleet = tryBuildRandomFleet(rng);
    if (fleet !== null) {
      return fleet;
    }
  }
  return FALLBACK_FLEET.map((ship) => ({ ...ship }));
}
