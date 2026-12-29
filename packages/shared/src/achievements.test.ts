import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  evaluateAchievementProgress,
  getUnlockedAchievementIds,
} from './achievements';

describe('achievements', () => {
  it('returns empty unlocked list for a fresh profile', () => {
    const unlocked = getUnlockedAchievementIds({
      stats: [],
      trophiesCount: 0,
      hasHandle: false,
      hasPetCustomName: false,
    });
    expect(unlocked).toEqual([]);
  });

  it('unlocks activity, streak, chess, tournament, and profile achievements', () => {
    const unlocked = getUnlockedAchievementIds({
      stats: [
        { gameId: 'chess', gamesPlayed: 15, wins: 10, bestStreak: 5 },
        { gameId: 'durak', gamesPlayed: 5, wins: 2, bestStreak: 2 },
        { gameId: 'uno', gamesPlayed: 2, wins: 0, bestStreak: 0 },
        { gameId: 'domino', gamesPlayed: 2, wins: 0, bestStreak: 0 },
        { gameId: 'reversi', gamesPlayed: 1, wins: 0, bestStreak: 0 },
      ],
      trophiesCount: 1,
      friendsCount: 5,
      hasHandle: true,
      hasPetCustomName: true,
    });

    expect(unlocked).toContain('first_game');
    expect(unlocked).toContain('first_win');
    expect(unlocked).toContain('five_games_variety');
    expect(unlocked).toContain('games_25');
    expect(unlocked).toContain('wins_10');
    expect(unlocked).toContain('streak_3');
    expect(unlocked).toContain('streak_5');
    expect(unlocked).toContain('chess_master_10');
    expect(unlocked).toContain('tournament_champion');
    expect(unlocked).toContain('first_friend');
    expect(unlocked).toContain('club_5_friends');
    expect(unlocked).toContain('profile_handle');
    expect(unlocked).toContain('profile_pet');
    expect(unlocked).not.toContain('streak_10');
    expect(unlocked).not.toContain('tournament_dynasty_3');
  });

  it('caps progress current value at target', () => {
    const progress = evaluateAchievementProgress({
      stats: [{ gameId: 'chess', gamesPlayed: 200, wins: 120, bestStreak: 20 }],
      trophiesCount: 5,
    });
    expect(progress.length).toBe(ACHIEVEMENTS.length);
    for (const item of progress) {
      expect(item.current).toBeLessThanOrEqual(item.target);
    }
  });
});
