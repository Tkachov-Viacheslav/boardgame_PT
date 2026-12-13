import {
  registerGamePlugin,
  type GameId,
  type GamePlugin,
  type GameResult,
  type ParticipantRole,
  type PlayerInfo,
} from '@boardgame/shared';
import { z } from 'zod';

export interface MockGameConfig {
  winAtTurn?: number;
  teamMode?: boolean;
}

export interface MockGameState {
  playerIds: string[];
  activeIndex: number;
  turnCount: number;
  winAtTurn: number;
  secretsByPlayer: Record<string, string>;
  removedPlayerIds: string[];
  result: GameResult | null;
}

export type MockGameMove =
  | { type: 'step'; keepTurn?: boolean }
  | { type: 'win' };

export interface MockGameView {
  viewerId: string;
  viewerRole: ParticipantRole;
  mySecret: string | null;
  activePlayerId: string | null;
  turnCount: number;
  playerIds: string[];
  result: GameResult | null;
}

const MockConfigSchema = z.object({
  winAtTurn: z.number().int().min(1).optional(),
  teamMode: z.boolean().optional(),
});

const MockMoveSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('step'), keepTurn: z.boolean().optional() }),
  z.object({ type: z.literal('win') }),
]);

export function createMockPlugin(
  id: GameId = 'checkers',
  minPlayers = 2,
  maxPlayers = 3,
): GamePlugin<MockGameConfig, MockGameState, MockGameMove, MockGameView> {
  return {
    meta: {
      id,
      titleUk: id === 'checkers' ? 'Тестові Шашки' : 'Тестовий Дурень',
      descriptionUk: 'Детермінований тестовий плагін гри',
      minPlayers,
      maxPlayers,
    },
    configSchema: MockConfigSchema,
    moveSchema: MockMoveSchema,
    createInitialState(players: PlayerInfo[], config: MockGameConfig): MockGameState {
      const secretsByPlayer: Record<string, string> = {};
      for (const player of players) {
        secretsByPlayer[player.id] = `SECRET_${player.nickname}_${player.id.slice(0, 6)}`;
      }
      return {
        playerIds: players.map((p) => p.id),
        activeIndex: 0,
        turnCount: 0,
        winAtTurn: config.winAtTurn ?? 10,
        secretsByPlayer,
        removedPlayerIds: [],
        result: null,
      };
    },
    getTimerTargetPlayerId(state: MockGameState): string | null {
      if (state.result !== null || state.playerIds.length === 0) {
        return null;
      }
      return state.playerIds[state.activeIndex] ?? null;
    },
    validateMove(state: MockGameState, playerId: string): { valid: true } | { valid: false; reasonUk: string } {
      const activeId = state.playerIds[state.activeIndex];
      if (activeId !== playerId) {
        return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
      }
      return { valid: true };
    },
    applyMove(state: MockGameState, playerId: string, move: MockGameMove): MockGameState {
      const nextTurnCount = state.turnCount + 1;
      if (move.type === 'win' || nextTurnCount >= state.winAtTurn) {
        return {
          ...state,
          turnCount: nextTurnCount,
          result: { status: 'win', winnerId: playerId, reasonUk: 'Перемога в тестовій партії' },
        };
      }
      const nextIndex = move.keepTurn
        ? state.activeIndex
        : (state.activeIndex + 1) % state.playerIds.length;
      return {
        ...state,
        turnCount: nextTurnCount,
        activeIndex: nextIndex,
      };
    },
    applyTimeoutOrSkip(state: MockGameState, targetPlayerId: string) {
      const nextIndex = (state.activeIndex + 1) % state.playerIds.length;
      return {
        nextState: {
          ...state,
          turnCount: state.turnCount + 1,
          activeIndex: nextIndex,
        },
        noticeUk: `Хід гравця ${targetPlayerId.slice(0, 6)} пропущено автоматично`,
      };
    },
    handlePlayerRemoved(state: MockGameState, playerId: string) {
      const remaining = state.playerIds.filter((id) => id !== playerId);
      const removedPlayerIds = [...state.removedPlayerIds, playerId];
      if (remaining.length <= 1) {
        return {
          nextState: {
            ...state,
            playerIds: remaining,
            activeIndex: 0,
            removedPlayerIds,
            result: {
              status: 'win' as const,
              winnerId: remaining[0],
              loserId: playerId,
              reasonUk: 'Технічна перемога після виходу гравця',
            },
          },
          noticeUk: 'Гравець залишив партію — зараховано технічну перемогу',
        };
      }
      return {
        nextState: {
          ...state,
          playerIds: remaining,
          activeIndex: state.activeIndex % remaining.length,
          removedPlayerIds,
        },
        noticeUk: 'Гравець перейшов у глядачі — партія триває',
      };
    },
    getView(state: MockGameState, viewerId: string, role: ParticipantRole): MockGameView {
      return {
        viewerId,
        viewerRole: role,
        mySecret: role === 'player' ? (state.secretsByPlayer[viewerId] ?? null) : null,
        activePlayerId: state.result === null ? (state.playerIds[state.activeIndex] ?? null) : null,
        turnCount: state.turnCount,
        playerIds: [...state.playerIds],
        result: state.result,
      };
    },
    getResult(state: MockGameState): GameResult | null {
      return state.result;
    },
  };
}

export function registerMockPlugins(): void {
  registerGamePlugin(createMockPlugin('checkers', 2, 2));
  registerGamePlugin(createMockPlugin('durak', 2, 4));
}
