import { describe, expect, it } from 'vitest';
import type { GameId } from '@boardgame/shared';
import type { PlayerGameStat } from '@/components/auth/useProfileStats';
import { sortGameIdsByPlayFrequency } from './gamePlayStats';

const SAMPLE_ORDER: readonly GameId[] = ['checkers', 'chess', 'durak', 'uno', 'domino'];

describe('sortGameIdsByPlayFrequency', () => {
  it('зберігає базовий порядок, якщо історія ігор порожня', () => {
    expect(sortGameIdsByPlayFrequency(SAMPLE_ORDER, {}, [])).toEqual([...SAMPLE_ORDER]);
  });

  it('сортує ігри за спаданням локальних запусків і зберігає порядок для рівних', () => {
    const result = sortGameIdsByPlayFrequency(SAMPLE_ORDER, {
      uno: 5,
      chess: 2,
      domino: 5,
    });
    expect(result).toEqual(['uno', 'domino', 'chess', 'checkers', 'durak']);
  });

  it('об’єднує локальні запуски зі статистикою профілю через максимум', () => {
    const profileStats: PlayerGameStat[] = [
      {
        gameId: 'durak',
        gamesPlayed: 10,
        wins: 6,
        losses: 4,
        draws: 0,
        currentStreak: 2,
        bestStreak: 3,
      },
      {
        gameId: 'uno',
        gamesPlayed: 3,
        wins: 1,
        losses: 2,
        draws: 0,
        currentStreak: 0,
        bestStreak: 1,
      },
    ];

    const result = sortGameIdsByPlayFrequency(
      SAMPLE_ORDER,
      { uno: 7, checkers: 4 },
      profileStats,
    );
    expect(result).toEqual(['durak', 'uno', 'checkers', 'chess', 'domino']);
  });
});
