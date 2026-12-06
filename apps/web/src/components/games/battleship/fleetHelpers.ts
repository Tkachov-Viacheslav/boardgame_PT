import {
  BATTLESHIP_BOARD_SIZE,
  BATTLESHIP_FLEET_SIZES,
  coordKey,
  getShipCells,
  getShipHaloCells,
  isInsideBattleshipBoard,
  type BattleshipCellView,
  type BattleshipCoord,
  type BattleshipOrientation,
  type BattleshipShipPlacement,
} from '@boardgame/shared';

export const SHIP_SIZES = [4, 3, 2, 1] as const;
export type ShipSize = (typeof SHIP_SIZES)[number];

export const FLEET_QUOTAS: Record<ShipSize, number> = {
  4: 1,
  3: 2,
  2: 3,
  1: 4,
};

export function serializeFleet(ships: readonly BattleshipShipPlacement[]): string {
  return ships
    .map((s) => `${s.row},${s.col},${s.size},${s.orientation}`)
    .sort()
    .join('|');
}

export function getRemainingCounts(
  ships: readonly BattleshipShipPlacement[],
): Record<ShipSize, number> {
  const counts: Record<ShipSize, number> = { ...FLEET_QUOTAS };
  for (const ship of ships) {
    const size = ship.size as ShipSize;
    if (size in counts) {
      counts[size] = Math.max(0, counts[size] - 1);
    }
  }
  return counts;
}

export function pickNextAvailableSize(
  ships: readonly BattleshipShipPlacement[],
  preferred: ShipSize,
): ShipSize | null {
  const remaining = getRemainingCounts(ships);
  if (remaining[preferred] > 0) {
    return preferred;
  }
  for (const size of SHIP_SIZES) {
    if (remaining[size] > 0) {
      return size;
    }
  }
  return null;
}

export function findShipAtCell(
  ships: readonly BattleshipShipPlacement[],
  row: number,
  col: number,
): number {
  return ships.findIndex((ship) =>
    getShipCells(ship).some((cell) => cell.row === row && cell.col === col),
  );
}

export function canPlaceDraftShip(
  ships: readonly BattleshipShipPlacement[],
  candidate: BattleshipShipPlacement,
): { ok: boolean; reason?: string } {
  const remaining = getRemainingCounts(ships);
  const size = candidate.size as ShipSize;
  if (!(size in remaining) || remaining[size] <= 0) {
    return { ok: false, reason: `Усі ${size}-палубні кораблі вже розставлені` };
  }

  const candidateCells = getShipCells(candidate);
  for (const cell of candidateCells) {
    if (!isInsideBattleshipBoard(cell.row, cell.col)) {
      return { ok: false, reason: 'Корабель виходить за межі поля' };
    }
  }

  const blocked = new Set<string>();
  for (const ship of ships) {
    const cells = getShipCells(ship);
    for (const c of cells) {
      blocked.add(coordKey(c.row, c.col));
    }
    for (const h of getShipHaloCells(cells)) {
      blocked.add(coordKey(h.row, h.col));
    }
  }

  for (const cell of candidateCells) {
    if (blocked.has(coordKey(cell.row, cell.col))) {
      return { ok: false, reason: 'Кораблі не можуть торкатися один одного' };
    }
  }

  return { ok: true };
}

export function buildDraftCells(
  ships: readonly BattleshipShipPlacement[],
): BattleshipCellView[][] {
  const grid: BattleshipCellView[][] = Array.from(
    { length: BATTLESHIP_BOARD_SIZE },
    () => Array.from({ length: BATTLESHIP_BOARD_SIZE }, (): BattleshipCellView => 'empty'),
  );
  for (const ship of ships) {
    for (const cell of getShipCells(ship)) {
      if (isInsideBattleshipBoard(cell.row, cell.col)) {
        grid[cell.row][cell.col] = 'ship';
      }
    }
  }
  return grid;
}

export function buildPreviewMap(
  ships: readonly BattleshipShipPlacement[],
  hoverCell: BattleshipCoord | null,
  selectedSize: ShipSize | null,
  orientation: BattleshipOrientation,
): { keys: Set<string>; valid: boolean } {
  const keys = new Set<string>();
  if (!hoverCell || selectedSize === null) {
    return { keys, valid: false };
  }
  const candidate: BattleshipShipPlacement = {
    row: hoverCell.row,
    col: hoverCell.col,
    size: selectedSize,
    orientation,
  };
  const check = canPlaceDraftShip(ships, candidate);
  for (const cell of getShipCells(candidate)) {
    if (isInsideBattleshipBoard(cell.row, cell.col)) {
      keys.add(coordKey(cell.row, cell.col));
    }
  }
  return { keys, valid: check.ok };
}

export const TOTAL_FLEET_SHIPS = BATTLESHIP_FLEET_SIZES.length;
