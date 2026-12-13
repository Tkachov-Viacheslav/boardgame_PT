import type { DominoPlacedTile } from '@boardgame/shared';

export interface SnakeTilePlacement {
  id: string;
  first: number;
  second: number;
  orientation: 'horizontal' | 'vertical';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnakeEndCap {
  x: number;
  y: number;
  anchor: 'left' | 'right' | 'bottom';
}

export interface DominoSnakeLayout {
  items: SnakeTilePlacement[];
  leftCap: SnakeEndCap | null;
  rightCap: SnakeEndCap | null;
  width: number;
  height: number;
}

interface CursorState {
  dir: 'right' | 'left';
  rowCenterY: number;
  rowTileCount: number;
  justTurned: boolean;
  turnBottom: number;
  turnX: number;
  items: SnakeTilePlacement[];
}

function getTileDimensions(
  isDouble: boolean,
  u: number,
): { orientation: 'horizontal' | 'vertical'; width: number; height: number } {
  return isDouble
    ? { orientation: 'vertical', width: u, height: u * 2 }
    : { orientation: 'horizontal', width: u * 2, height: u };
}

function shouldTurnRow(
  cursor: CursorState,
  nextWidth: number,
  maxRowWidth: number,
  gap: number,
): boolean {
  if (cursor.rowTileCount === 0 || cursor.justTurned) {
    return false;
  }
  const prev = cursor.items[cursor.items.length - 1]!;
  if (cursor.dir === 'right') {
    return prev.x + prev.width + gap + nextWidth > maxRowWidth;
  }
  return prev.x - gap - nextWidth < 0;
}

function placeTurnTile(cursor: CursorState, tile: DominoPlacedTile, u: number, gap: number): void {
  const prev = cursor.items[cursor.items.length - 1]!;
  const x = cursor.dir === 'right' ? prev.x + prev.width - u : prev.x;
  const y = prev.y + prev.height + gap;
  cursor.items.push({
    id: tile.id,
    first: tile.left,
    second: tile.right,
    orientation: 'vertical',
    x,
    y,
    width: u,
    height: u * 2,
  });
  cursor.dir = cursor.dir === 'right' ? 'left' : 'right';
  cursor.rowTileCount = 0;
  cursor.justTurned = true;
  cursor.turnBottom = y + u * 2;
  cursor.turnX = x;
}

function placeRowTile(cursor: CursorState, tile: DominoPlacedTile, u: number, gap: number): void {
  const { orientation, width, height } = getTileDimensions(tile.isDouble, u);
  let x = 0;

  if (cursor.justTurned) {
    cursor.rowCenterY = tile.isDouble
      ? cursor.turnBottom + gap + u
      : cursor.turnBottom + gap + u / 2;
    x =
      cursor.dir === 'right'
        ? cursor.turnX
        : tile.isDouble
          ? cursor.turnX
          : cursor.turnX + u - width;
    cursor.justTurned = false;
  } else if (cursor.items.length === 0) {
    x = 0;
  } else {
    const prev = cursor.items[cursor.items.length - 1]!;
    x = cursor.dir === 'right' ? prev.x + prev.width + gap : prev.x - gap - width;
  }

  const y = cursor.rowCenterY - height / 2;
  const flip = !tile.isDouble && cursor.dir === 'left';
  cursor.items.push({
    id: tile.id,
    first: flip ? tile.right : tile.left,
    second: flip ? tile.left : tile.right,
    orientation,
    x,
    y,
    width,
    height,
  });
  cursor.rowTileCount += 1;
}

function normalizeAndComputeCaps(
  items: SnakeTilePlacement[],
  lastDir: 'right' | 'left',
  lastWasTurn: boolean,
  gap: number,
): DominoSnakeLayout {
  const padX = 36;
  const padY = 18;
  const minX = Math.min(...items.map((item) => item.x));
  const minY = Math.min(...items.map((item) => item.y));
  const shifted = items.map((item) => ({
    ...item,
    x: Math.round(item.x - minX + padX),
    y: Math.round(item.y - minY + padY),
  }));

  const maxX = Math.max(...shifted.map((item) => item.x + item.width));
  const maxY = Math.max(...shifted.map((item) => item.y + item.height));
  const first = shifted[0]!;
  const last = shifted[shifted.length - 1]!;

  const leftCap: SnakeEndCap = {
    x: first.x - gap,
    y: Math.round(first.y + first.height / 2),
    anchor: 'left',
  };
  const rightCap: SnakeEndCap = lastWasTurn
    ? { x: Math.round(last.x + last.width / 2), y: last.y + last.height + gap, anchor: 'bottom' }
    : lastDir === 'right'
      ? { x: last.x + last.width + gap, y: Math.round(last.y + last.height / 2), anchor: 'right' }
      : { x: last.x - gap, y: Math.round(last.y + last.height / 2), anchor: 'left' };

  return {
    items: shifted,
    leftCap,
    rightCap,
    width: Math.round(maxX + padX),
    height: Math.round(maxY + padY + (lastWasTurn ? 22 : 0)),
  };
}

export function computeDominoSnakeLayout(
  chain: readonly DominoPlacedTile[],
  maxRowWidth: number,
  unitPx: number,
  gapPx: number,
): DominoSnakeLayout {
  if (chain.length === 0) {
    return { items: [], leftCap: null, rightCap: null, width: 0, height: 0 };
  }

  const cursor: CursorState = {
    dir: 'right',
    rowCenterY: unitPx,
    rowTileCount: 0,
    justTurned: false,
    turnBottom: 0,
    turnX: 0,
    items: [],
  };

  for (const tile of chain) {
    const { width } = getTileDimensions(tile.isDouble, unitPx);
    if (shouldTurnRow(cursor, width, maxRowWidth, gapPx)) {
      placeTurnTile(cursor, tile, unitPx, gapPx);
    } else {
      placeRowTile(cursor, tile, unitPx, gapPx);
    }
  }

  return normalizeAndComputeCaps(cursor.items, cursor.dir, cursor.justTurned, gapPx);
}
