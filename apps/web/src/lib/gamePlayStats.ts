import type { GameId } from '@boardgame/shared';
import type { PlayerGameStat } from '@/components/auth/useProfileStats';

export const GAME_PLAY_COUNTS_KEY = 'boardgame_game_play_counts';
export const GAME_PLAY_COUNTS_EVENT = 'boardgame:play-counts-updated';

export type GamePlayCounts = Partial<Record<GameId, number>>;

export function getLocalGamePlayCounts(): GamePlayCounts {
  if (typeof window === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(GAME_PLAY_COUNTS_KEY);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: GamePlayCounts = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        result[key as GameId] = Math.floor(value);
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function incrementLocalGamePlayCount(gameId: GameId): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const current = getLocalGamePlayCounts();
    const next: GamePlayCounts = {
      ...current,
      [gameId]: (current[gameId] ?? 0) + 1,
    };
    window.localStorage.setItem(GAME_PLAY_COUNTS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(GAME_PLAY_COUNTS_EVENT));
  } catch {
    // Ігноруємо обмеження сховища
  }
}

export function sortGameIdsByPlayFrequency(
  baseOrder: readonly GameId[],
  localCounts: GamePlayCounts,
  profileStats: readonly PlayerGameStat[] = [],
): GameId[] {
  const scores = new Map<GameId, number>();

  for (const id of baseOrder) {
    const localCount = localCounts[id] ?? 0;
    if (localCount > 0) {
      scores.set(id, localCount);
    }
  }

  for (const stat of profileStats) {
    if (stat.gamesPlayed > 0) {
      const prev = scores.get(stat.gameId) ?? 0;
      scores.set(stat.gameId, Math.max(prev, stat.gamesPlayed));
    }
  }

  if (scores.size === 0) {
    return [...baseOrder];
  }

  const indexMap = new Map<GameId, number>();
  baseOrder.forEach((id, idx) => indexMap.set(id, idx));

  return [...baseOrder].sort((a, b) => {
    const diff = (scores.get(b) ?? 0) - (scores.get(a) ?? 0);
    if (diff !== 0) {
      return diff;
    }
    return (indexMap.get(a) ?? 0) - (indexMap.get(b) ?? 0);
  });
}
