import { describe, expect, it } from 'vitest';
import { loadInvestigationDeckFromDisk, resolveInvestigationDeckPath } from '../investigation-deck';

describe('investigation-deck loader', () => {
  it('resolves and loads cards.json from disk', () => {
    const resolved = resolveInvestigationDeckPath();
    expect(resolved).toBeTruthy();

    const cards = loadInvestigationDeckFromDisk(resolved ?? undefined);
    expect(cards.length).toBeGreaterThanOrEqual(1);
    expect(cards[0]!.title).toBe('Міст і 3 яблука');
    expect(cards[0]!.question.length).toBeGreaterThan(10);
    expect(cards[0]!.answer.length).toBeGreaterThan(5);
  });

  it('falls back to default card when path does not exist', () => {
    const cards = loadInvestigationDeckFromDisk('non-existent-path/cards.json');
    expect(cards.length).toBe(1);
    expect(cards[0]!.title).toBe('Міст і 3 яблука');
  });
});
