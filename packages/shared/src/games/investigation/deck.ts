import type { RngFn } from '../../types';
import type { InvestigationCard } from './types';

export const DEFAULT_INVESTIGATION_CARDS: readonly InvestigationCard[] = [
  {
    id: 'card-1',
    title: 'Міст і 3 яблука',
    question:
      'Хлопчику треба перенести бабусі 3 яблука через міст, а міст витримує тільки 1 хлопчика і 1 яблуко, і по мосту можна перейти тільки один раз. Питання — як хлопчикові перенести 3 яблука бабусі?',
    answer: 'Він повинен жонглювати яблуками.',
  },
];

type InvestigationDeckProvider = () => readonly InvestigationCard[];

let deckProvider: InvestigationDeckProvider | null = null;

export function setInvestigationDeckProvider(provider: InvestigationDeckProvider | null): void {
  deckProvider = provider;
}

export function getInvestigationDeck(): InvestigationCard[] {
  const source = deckProvider ? deckProvider() : DEFAULT_INVESTIGATION_CARDS;
  const normalized = source.length > 0 ? source : DEFAULT_INVESTIGATION_CARDS;
  return normalized.map((card) => ({ ...card }));
}

function normalizeText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function parseInvestigationDeckJson(raw: string): InvestigationCard[] {
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    return [];
  }

  const cards: InvestigationCard[] = [];
  const usedIds = new Set<string>();

  for (let i = 0; i < parsed.length; i += 1) {
    const entry = parsed[i];
    if (entry === null || typeof entry !== 'object') continue;

    const record = entry as Record<string, unknown>;
    const title = normalizeText(record.title);
    const question = normalizeText(record.question);
    const answer = normalizeText(record.answer);
    if (!title || !question || !answer) continue;

    const rawId = normalizeText(record.id);
    const baseId = rawId || `card-${i + 1}`;
    const id = usedIds.has(baseId) ? `${baseId}-${i + 1}` : baseId;
    usedIds.add(id);

    cards.push({ id, title, question, answer });
  }

  return cards;
}

export function shuffleInvestigationCards(
  cards: readonly InvestigationCard[],
  rng: RngFn = Math.random,
): InvestigationCard[] {
  const copy = cards.map((card) => ({ ...card }));
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}
