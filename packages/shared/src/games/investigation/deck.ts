import type { RngFn } from '../../types';
import {
  INVESTIGATION_MAX_CUSTOM_CARDS,
  type InvestigationCard,
  type InvestigationConfig,
  type InvestigationCustomCardInput,
} from './types';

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

export function resolveInvestigationDeckForConfig(
  config: InvestigationConfig,
): InvestigationCard[] {
  const customList = (config.customCards ?? [])
    .slice(0, INVESTIGATION_MAX_CUSTOM_CARDS)
    .map((card, idx) => ({
      id: `custom-${idx + 1}`,
      title: card.title.trim(),
      question: card.question.trim(),
      answer: card.answer.trim(),
    }))
    .filter((card) => card.title && card.question && card.answer);

  if (customList.length === 0 || config.deckMode === 'default') {
    return getInvestigationDeck();
  }
  if (config.deckMode === 'custom') {
    return customList;
  }
  return [...getInvestigationDeck(), ...customList];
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

type TextFieldKey = 'title' | 'question' | 'answer';

const FIELD_PREFIX_RE =
  /^\s*(назва|заголовок|title|питання|умова|question|відповідь|розгадка|answer)\s*:\s*(.*)$/i;

function mapFieldLabel(label: string): TextFieldKey {
  const lower = label.toLowerCase();
  if (lower === 'назва' || lower === 'заголовок' || lower === 'title') return 'title';
  if (lower === 'питання' || lower === 'умова' || lower === 'question') return 'question';
  return 'answer';
}

export function parseInvestigationDeckText(raw: string): InvestigationCustomCardInput[] {
  const blocks = raw
    .replace(/\r\n/g, '\n')
    .split(/^\s*-{3,}\s*$/m)
    .map((block) => block.trim())
    .filter((block) => block.length > 0);

  const cards: InvestigationCustomCardInput[] = [];

  for (const block of blocks) {
    const acc: Record<TextFieldKey, string[]> = { title: [], question: [], answer: [] };
    let activeField: TextFieldKey | null = null;

    for (const line of block.split('\n')) {
      if (line.trimStart().startsWith('#')) {
        continue;
      }
      const match = FIELD_PREFIX_RE.exec(line);
      if (match) {
        activeField = mapFieldLabel(match[1]!);
        const rest = match[2] ?? '';
        if (rest.trim().length > 0) {
          acc[activeField].push(rest.trimEnd());
        }
      } else if (activeField) {
        acc[activeField].push(line.trimEnd());
      }
    }

    const title = acc.title.join(' ').trim();
    const question = acc.question.join('\n').trim();
    const answer = acc.answer.join('\n').trim();
    if (title && question && answer) {
      cards.push({ title, question, answer });
    }
  }

  return cards;
}

export function parseInvestigationImport(raw: string): InvestigationCustomCardInput[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      return parseInvestigationDeckJson(trimmed).map(({ title, question, answer }) => ({
        title,
        question,
        answer,
      }));
    } catch {
      return [];
    }
  }
  return parseInvestigationDeckText(trimmed);
}

export function formatInvestigationDeckText(cards: readonly InvestigationCustomCardInput[]): string {
  return cards
    .map(
      (card) =>
        `Назва: ${card.title}\nПитання: ${card.question}\nВідповідь: ${card.answer}`,
    )
    .join('\n---\n');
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
