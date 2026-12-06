import type { ParticipantRole } from '../../types';
import {
  BATTLESHIP_BOARD_SIZE,
  type BattleshipBoardView,
  type BattleshipCellView,
  type BattleshipPlayerBoardState,
  type BattleshipShipPlacement,
  type BattleshipShipView,
  type BattleshipState,
  type BattleshipView,
} from './types';

function toShipView(ship: BattleshipPlayerBoardState['ships'][number]): BattleshipShipView {
  return {
    id: ship.id,
    row: ship.row,
    col: ship.col,
    size: ship.size,
    orientation: ship.orientation,
  };
}

function buildBoardView(
  board: BattleshipPlayerBoardState,
  revealUnsunkShips: boolean,
): BattleshipBoardView {
  const cells: BattleshipCellView[][] = Array.from(
    { length: BATTLESHIP_BOARD_SIZE },
    (_, row) =>
      Array.from({ length: BATTLESHIP_BOARD_SIZE }, (__, col): BattleshipCellView => {
        const mark = board.shots[row][col];
        if (mark === 'miss') return 'miss';
        if (mark === 'hit') return 'hit';
        return 'empty';
      }),
  );

  for (const ship of board.ships) {
    if (ship.isSunk) {
      for (const cell of ship.cells) {
        cells[cell.row][cell.col] = 'sunk';
      }
    } else if (revealUnsunkShips) {
      for (const cell of ship.cells) {
        if (cells[cell.row][cell.col] === 'empty') {
          cells[cell.row][cell.col] = 'ship';
        }
      }
    }
  }

  const sunkShips = board.ships.filter((ship) => ship.isSunk).map(toShipView);
  const shipsRemaining = board.ships.filter((ship) => !ship.isSunk).length;

  return {
    playerId: board.player.id,
    nickname: board.player.nickname,
    avatarSeed: board.player.avatarSeed,
    ready: board.ready,
    cells,
    shipsRemaining,
    sunkShips,
  };
}

function toPlacements(board: BattleshipPlayerBoardState): BattleshipShipPlacement[] {
  return board.ships.map((ship) => ({
    id: ship.id,
    row: ship.row,
    col: ship.col,
    size: ship.size,
    orientation: ship.orientation,
  }));
}

export function getBattleshipView(
  state: BattleshipState,
  viewerId: string,
  role: ParticipantRole,
): BattleshipView {
  const [firstId, secondId] = state.playerOrder;
  const isFinished = state.phase === 'finished';
  const isPlayerViewer = role === 'player' && Boolean(state.boards[viewerId]);

  const firstView = buildBoardView(
    state.boards[firstId],
    isFinished || (isPlayerViewer && viewerId === firstId),
  );
  const secondView = buildBoardView(
    state.boards[secondId],
    isFinished || (isPlayerViewer && viewerId === secondId),
  );

  const myBoard = isPlayerViewer
    ? viewerId === firstId
      ? firstView
      : secondView
    : null;
  const enemyBoard = isPlayerViewer
    ? viewerId === firstId
      ? secondView
      : firstView
    : null;
  const myShips = isPlayerViewer ? toPlacements(state.boards[viewerId]) : null;

  return {
    phase: state.phase,
    viewerRole: role,
    activePlayerId: state.activePlayerId,
    myBoard,
    enemyBoard,
    myShips,
    boards: [firstView, secondView],
    lastShot: state.lastShot ? { ...state.lastShot } : null,
    result: state.result ? { ...state.result } : null,
  };
}
