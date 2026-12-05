import type { GameId, GameMeta, GamePlugin } from '../types';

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
