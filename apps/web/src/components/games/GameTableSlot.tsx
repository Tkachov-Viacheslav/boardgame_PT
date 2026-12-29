'use client';

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import { Loader2 } from 'lucide-react';
import type {
  AckResponse,
  RoomReactionEvent,
  RoomStateView,
} from '@boardgame/shared';
import { GameErrorBoundary } from '@/components/games/GameErrorBoundary';

export interface GameTableSlotProps {
  roomState: RoomStateView;
  onMove: (move: unknown) => Promise<AckResponse>;
  activeReactions: Record<string, RoomReactionEvent>;
  isMuted: boolean;
  onRouletteSpinComplete?: () => void;
}

function GameTableLoading() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2.5 p-4 text-center">
      <Loader2 className="h-6 w-6 animate-spin text-terracotta" />
      <p className="text-sm font-medium text-textMuted">Завантаження столу…</p>
    </div>
  );
}

function loadTable(
  loader: () => Promise<ComponentType<GameTableSlotProps>>,
): ComponentType<GameTableSlotProps> {
  return dynamic(loader, { ssr: false, loading: GameTableLoading });
}

const BattleshipTable = loadTable(() =>
  import('./battleship').then((m) => m.BattleshipTable),
);
const CheckersTable = loadTable(() =>
  import('./checkers').then((m) => m.CheckersTable),
);
const ChessTable = loadTable(() =>
  import('./chess').then((m) => m.ChessTable),
);
const DominoTable = loadTable(() =>
  import('./domino').then((m) => m.DominoTable),
);
const DurakTable = loadTable(() =>
  import('./durak').then((m) => m.DurakTable),
);
const MemoryTable = loadTable(() =>
  import('./memory').then((m) => m.MemoryTable),
);
const UnoTable = loadTable(() =>
  import('./uno').then((m) => m.UnoTable),
);
const BackgammonTable = loadTable(() =>
  import('./backgammon').then((m) => m.BackgammonTable),
);
const RouletteTable = loadTable(() =>
  import('./roulette').then((m) => m.RouletteTable),
);
const SmishnoTable = loadTable(() =>
  import('./smishno').then((m) => m.SmishnoTable),
);
const InvestigationTable = loadTable(() =>
  import('./investigation').then((m) => m.InvestigationTable),
);
const TicTacToeTable = loadTable(() =>
  import('./tictactoe').then((m) => m.TicTacToeTable),
);
const MathBlitzTable = loadTable(() =>
  import('./mathblitz').then((m) => m.MathBlitzTable),
);
const YahtzeeTable = loadTable(() =>
  import('./yahtzee').then((m) => m.YahtzeeTable),
);
const ReversiTable = loadTable(() =>
  import('./reversi').then((m) => m.ReversiTable),
);
const CornersTable = loadTable(() =>
  import('./corners').then((m) => m.CornersTable),
);
const TetrisTable = loadTable(() =>
  import('./tetris').then((m) => m.TetrisTable),
);
const CitiesTable = loadTable(() =>
  import('./cities').then((m) => m.CitiesTable),
);
const CodenamesTable = loadTable(() =>
  import('./codenames').then((m) => m.CodenamesTable),
);

function renderTable(props: GameTableSlotProps) {
  switch (props.roomState.gameId) {
    case 'checkers':
      return <CheckersTable {...props} />;
    case 'durak':
      return <DurakTable {...props} />;
    case 'battleship':
      return <BattleshipTable {...props} />;
    case 'chess':
      return <ChessTable {...props} />;
    case 'uno':
      return <UnoTable {...props} />;
    case 'domino':
      return <DominoTable {...props} />;
    case 'memory':
      return <MemoryTable {...props} />;
    case 'backgammon':
      return <BackgammonTable {...props} />;
    case 'roulette':
      return <RouletteTable {...props} />;
    case 'smishno':
      return <SmishnoTable {...props} />;
    case 'investigation':
      return <InvestigationTable {...props} />;
    case 'tictactoe':
      return <TicTacToeTable {...props} />;
    case 'mathblitz':
      return <MathBlitzTable {...props} />;
    case 'yahtzee':
      return <YahtzeeTable {...props} />;
    case 'reversi':
      return <ReversiTable {...props} />;
    case 'corners':
      return <CornersTable {...props} />;
    case 'tetris':
      return <TetrisTable {...props} />;
    case 'cities':
      return <CitiesTable {...props} />;
    case 'codenames':
      return <CodenamesTable {...props} />;
  }
}

export function GameTableSlot(props: GameTableSlotProps) {
  return (
    <GameErrorBoundary
      gameId={props.roomState.gameId}
      roomCode={props.roomState.code}
      roomStatus={props.roomState.status}
    >
      {renderTable(props)}
    </GameErrorBoundary>
  );
}
