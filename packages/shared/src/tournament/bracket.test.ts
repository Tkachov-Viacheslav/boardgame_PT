import { describe, expect, it } from 'vitest';
import {
  completeBracketMatch,
  createSingleEliminationBracket,
  findBracketMatch,
  getReadyPendingMatches,
  getRoundTitleUk,
  nextPowerOfTwo,
  shufflePlayerIds,
} from './bracket';

function makeIds(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `p${i + 1}`);
}

describe('Single Elimination bracket', () => {
  it('computes nextPowerOfTwo correctly', () => {
    expect(nextPowerOfTwo(2)).toBe(2);
    expect(nextPowerOfTwo(3)).toBe(4);
    expect(nextPowerOfTwo(4)).toBe(4);
    expect(nextPowerOfTwo(5)).toBe(8);
    expect(nextPowerOfTwo(9)).toBe(16);
  });

  it('builds a clean 2-player final', () => {
    const bracket = createSingleEliminationBracket(makeIds(2));
    expect(bracket.bracketSize).toBe(2);
    expect(bracket.rounds).toHaveLength(1);
    expect(bracket.rounds[0]?.titleUk).toBe('Фінал');
    const ready = getReadyPendingMatches(bracket);
    expect(ready).toHaveLength(1);
    expect(ready[0]?.playerAId).toBe('p1');
    expect(ready[0]?.playerBId).toBe('p2');
  });

  it('handles 3 players with exactly 1 BYE advancing directly to the final', () => {
    const bracket = createSingleEliminationBracket(makeIds(3));
    expect(bracket.bracketSize).toBe(4);
    expect(bracket.rounds).toHaveLength(2);
    expect(bracket.rounds[0]?.titleUk).toBe('Півфінал');
    expect(bracket.rounds[1]?.titleUk).toBe('Фінал');

    const round0 = bracket.rounds[0]!;
    const byes = round0.matches.filter((m) => m.status === 'bye');
    expect(byes).toHaveLength(1);

    const ready = getReadyPendingMatches(bracket);
    expect(ready).toHaveLength(1);
    const semi = ready[0]!;

    completeBracketMatch(bracket, semi.id, {
      winnerId: semi.playerAId!,
      winReasonUk: 'Перемога',
    });

    const finalReady = getReadyPendingMatches(bracket);
    expect(finalReady).toHaveLength(1);
    expect(finalReady[0]?.id).toBe('r1-m0');
    expect(finalReady[0]?.playerAId).toBeTruthy();
    expect(finalReady[0]?.playerBId).toBeTruthy();
    expect(finalReady[0]?.playerAId).not.toBe(finalReady[0]?.playerBId);
  });

  it('guarantees every odd or non-power-of-two size completes cleanly to a single champion', () => {
    for (const count of [3, 5, 6, 7, 9, 11, 13, 16]) {
      const bracket = createSingleEliminationBracket(makeIds(count));
      const firstRoundByes = bracket.rounds[0]!.matches.filter((m) => m.status === 'bye').length;
      expect(firstRoundByes).toBe(bracket.bracketSize - count);

      let safety = 0;
      while (!bracket.isFinished && safety < 100) {
        safety += 1;
        const ready = getReadyPendingMatches(bracket);
        expect(ready.length).toBeGreaterThan(0);
        for (const match of ready) {
          completeBracketMatch(bracket, match.id, {
            winnerId: match.playerAId!,
            winReasonUk: 'Перемога',
          });
        }
      }

      expect(bracket.isFinished).toBe(true);
      expect(bracket.championId).toBeTruthy();
    }
  });

  it('auto-advances opponent via BYE if a sibling match ends in double forfeit (cancelled)', () => {
    const bracket = createSingleEliminationBracket(makeIds(4));
    const [m0, m1] = bracket.rounds[0]!.matches;

    completeBracketMatch(bracket, m0!.id, {
      winnerId: null,
      winReasonUk: 'Обидва гравці залишили турнір',
      isForfeit: true,
    });
    completeBracketMatch(bracket, m1!.id, {
      winnerId: m1!.playerBId!,
      winReasonUk: 'Перемога',
    });

    expect(bracket.isFinished).toBe(true);
    expect(bracket.championId).toBe(m1!.playerBId);
    expect(bracket.rounds[1]?.matches[0]?.status).toBe('bye');
  });

  it('generates Ukrainian round titles for all bracket depths', () => {
    expect(getRoundTitleUk(0, 1)).toBe('Фінал');
    expect(getRoundTitleUk(0, 2)).toBe('Півфінал');
    expect(getRoundTitleUk(0, 3)).toBe('Чвертьфінал');
    expect(getRoundTitleUk(0, 4)).toBe('1/8 фіналу');
    expect(getRoundTitleUk(0, 5)).toBe('1/16 фіналу');
    expect(getRoundTitleUk(0, 6)).toBe('Раунд 1');
  });

  it('shuffles player ids deterministically without mutating input', () => {
    const ids = makeIds(5);
    const shuffled = shufflePlayerIds(ids, () => 0);
    expect(ids).toEqual(['p1', 'p2', 'p3', 'p4', 'p5']);
    expect(shuffled).toHaveLength(5);
    expect(new Set(shuffled)).toEqual(new Set(ids));
    expect(shuffled).not.toEqual(ids);
  });

  it('validates player count bounds and invalid match completions', () => {
    expect(() => createSingleEliminationBracket(['p1'])).toThrow();
    expect(() => createSingleEliminationBracket(makeIds(33))).toThrow();

    const bracket = createSingleEliminationBracket(makeIds(4));
    expect(findBracketMatch(bracket, 'unknown')).toBeNull();
    expect(
      completeBracketMatch(bracket, 'unknown', { winnerId: 'p1', winReasonUk: 'x' }),
    ).toBeNull();

    const m0 = bracket.rounds[0]!.matches[0]!;
    expect(() =>
      completeBracketMatch(bracket, m0.id, { winnerId: 'outsider', winReasonUk: 'x' }),
    ).toThrow();

    completeBracketMatch(bracket, m0.id, { winnerId: m0.playerAId!, winReasonUk: 'Перемога' });
    expect(
      completeBracketMatch(bracket, m0.id, { winnerId: m0.playerBId!, winReasonUk: 'Повтор' }),
    ).toBeNull();
  });

  it('cancels downstream match when both sibling matches are cancelled', () => {
    const bracket = createSingleEliminationBracket(makeIds(4));
    const [m0, m1] = bracket.rounds[0]!.matches;

    completeBracketMatch(bracket, m0!.id, {
      winnerId: null,
      winReasonUk: 'Техпоразка обох',
      isForfeit: true,
    });
    completeBracketMatch(bracket, m1!.id, {
      winnerId: null,
      winReasonUk: 'Техпоразка обох',
      isForfeit: true,
    });

    expect(bracket.rounds[1]?.matches[0]?.status).toBe('cancelled');
    expect(bracket.isFinished).toBe(true);
    expect(bracket.championId).toBeNull();
  });

  it('builds a full 32-player bracket with 5 rounds', () => {
    const bracket = createSingleEliminationBracket(makeIds(32));
    expect(bracket.bracketSize).toBe(32);
    expect(bracket.rounds).toHaveLength(5);
    expect(bracket.rounds[0]?.titleUk).toBe('1/16 фіналу');
    expect(bracket.rounds[1]?.titleUk).toBe('1/8 фіналу');
    expect(getReadyPendingMatches(bracket)).toHaveLength(16);
  });
});
