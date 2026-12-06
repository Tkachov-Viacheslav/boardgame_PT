'use client';

import type {
  AckResponse,
  RoomReactionEvent,
  RoomStateView,
} from '@boardgame/shared';
import { BattleshipTable } from './battleship';
import { CheckersTable } from './checkers';
import { ChessTable } from './chess';
import { DominoTable } from './domino';
import { DurakTable } from './durak';
import { MemoryTable } from './memory';
import { UnoTable } from './uno';

export interface GameTableSlotProps {
  roomState: RoomStateView;
  onMove: (move: unknown) => Promise<AckResponse>;
  activeReactions: Record<string, RoomReactionEvent>;
  isMuted: boolean;
}

export function GameTableSlot(props: GameTableSlotProps): JSX.Element {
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
  }
}
