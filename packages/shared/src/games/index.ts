import type { GameId, GameMeta, GamePlugin } from '../types';
import { backgammonPlugin } from './backgammon';
import { battleshipPlugin } from './battleship';
import { checkersPlugin } from './checkers';
import { chessPlugin } from './chess';
import { citiesPlugin } from './cities';
import { codenamesPlugin } from './codenames';
import { cornersPlugin } from './corners';
import { dominoPlugin } from './domino';
import { durakPlugin } from './durak';
import { investigationPlugin } from './investigation';
import { mathBlitzPlugin } from './mathblitz';
import { memoryPlugin } from './memory';
import { reversiPlugin } from './reversi';
import { roulettePlugin } from './roulette';
import { smishnoPlugin } from './smishno';
import { tetrisPlugin } from './tetris';
import { tictactoePlugin } from './tictactoe';
import { unoPlugin } from './uno';
import { yahtzeePlugin } from './yahtzee';

export const GAME_REGISTRY = new Map<GameId, GamePlugin>();

export function registerGamePlugin<TConfig, TState, TMove, TView>(
  plugin: GamePlugin<TConfig, TState, TMove, TView>,
): GamePlugin<TConfig, TState, TMove, TView> {
  GAME_REGISTRY.set(plugin.meta.id, plugin);
  return plugin;
}

export function getGamePlugin(gameId: GameId): GamePlugin | undefined {
  return GAME_REGISTRY.get(gameId);
}

export function hasGamePlugin(gameId: GameId): boolean {
  return GAME_REGISTRY.has(gameId);
}

export function requireGamePlugin(gameId: GameId): GamePlugin {
  const plugin = GAME_REGISTRY.get(gameId);
  if (!plugin) {
    throw new Error(`Плагін гри "${gameId}" не зареєстровано`);
  }
  return plugin;
}

export function listGameMetas(): GameMeta[] {
  return Array.from(GAME_REGISTRY.values(), (plugin) => plugin.meta);
}

registerGamePlugin(checkersPlugin);
registerGamePlugin(durakPlugin);
registerGamePlugin(battleshipPlugin);
registerGamePlugin(chessPlugin);
registerGamePlugin(unoPlugin);
registerGamePlugin(dominoPlugin);
registerGamePlugin(memoryPlugin);
registerGamePlugin(backgammonPlugin);
registerGamePlugin(roulettePlugin);
registerGamePlugin(smishnoPlugin);
registerGamePlugin(investigationPlugin);
registerGamePlugin(tictactoePlugin);
registerGamePlugin(mathBlitzPlugin);
registerGamePlugin(yahtzeePlugin);
registerGamePlugin(reversiPlugin);
registerGamePlugin(cornersPlugin);
registerGamePlugin(tetrisPlugin);
registerGamePlugin(citiesPlugin);
registerGamePlugin(codenamesPlugin);
