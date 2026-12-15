import type { GameMeta, GamePlugin, PlayerInfo } from '../../types';
import {
  applyTicTacToeTimeoutOrSkip,
  chooseTicTacToeBotTurn,
  getTicTacToeTimerTargetPlayerId,
} from './bot';
import {
  applyTicTacToeMove,
  createInitialTicTacToeState,
  handleTicTacToePlayerRemoved,
  validateTicTacToeMove,
} from './rules';
import {
  TicTacToeConfigSchema,
  TicTacToeMoveSchema,
  type TicTacToeConfig,
  type TicTacToeMove,
  type TicTacToeState,
  type TicTacToeView,
} from './types';
import { getTicTacToeView } from './view';

export const TICTACTOE_META: GameMeta = {
  id: 'tictactoe',
  titleUk: 'Хрестики-нулики',
  descriptionUk: 'Класичні 3×3 або стратегічні «5 в ряд» (Гомоку) на полі 15×15',
  minPlayers: 2,
  maxPlayers: 2,
};

export const tictactoePlugin: GamePlugin<
  TicTacToeConfig,
  TicTacToeState,
  TicTacToeMove,
  TicTacToeView
> = {
  meta: TICTACTOE_META,
  configSchema: TicTacToeConfigSchema,
  moveSchema: TicTacToeMoveSchema,
  supportsBots: true,
  createInitialState(players: PlayerInfo[], config: TicTacToeConfig) {
    return createInitialTicTacToeState(players, config);
  },
  getTimerTargetPlayerId: getTicTacToeTimerTargetPlayerId,
  chooseBotMove: chooseTicTacToeBotTurn,
  validateMove: validateTicTacToeMove,
  applyMove: applyTicTacToeMove,
  applyTimeoutOrSkip: applyTicTacToeTimeoutOrSkip,
  handlePlayerRemoved: handleTicTacToePlayerRemoved,
  getView: getTicTacToeView,
  getResult(state) {
    return state.result;
  },
};

export * from './types';
export * from './rules';
export * from './bot';
export * from './view';
