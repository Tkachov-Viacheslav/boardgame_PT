import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_INVESTIGATION_CARDS,
  parseInvestigationDeckJson,
  type InvestigationCard,
} from '@boardgame/shared';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));

function getDeckFileCandidates(): string[] {
  const candidates: string[] = [];
  const envPath = process.env.INVESTIGATION_DECK_PATH?.trim();
  if (envPath) {
    candidates.push(path.resolve(envPath));
  }
  candidates.push(
    path.resolve(process.cwd(), 'data/investigation/cards.json'),
    path.resolve(process.cwd(), 'apps/server/data/investigation/cards.json'),
    path.resolve(MODULE_DIR, '../data/investigation/cards.json'),
    path.resolve(MODULE_DIR, '../../data/investigation/cards.json'),
  );
  return candidates;
}

export function resolveInvestigationDeckPath(): string | null {
  for (const candidate of getDeckFileCandidates()) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

const deckCache = new Map<string, InvestigationCard[]>();

export function clearInvestigationDeckCache(): void {
  deckCache.clear();
}

export function loadInvestigationDeckFromDisk(customPath?: string): InvestigationCard[] {
  const filePath = customPath ?? resolveInvestigationDeckPath();
  if (!filePath) {
    return DEFAULT_INVESTIGATION_CARDS.map((card) => ({ ...card }));
  }

  const cached = deckCache.get(filePath);
  if (cached) {
    return cached.map((card) => ({ ...card }));
  }

  try {
    const raw = readFileSync(filePath, 'utf8');
    const cards = parseInvestigationDeckJson(raw);
    if (cards.length < 1) {
      console.warn(
        `[investigation-deck] У файлі ${filePath} не знайдено жодної валідної картки, використано шаблонну колоду.`,
      );
      return DEFAULT_INVESTIGATION_CARDS.map((card) => ({ ...card }));
    }
    deckCache.set(filePath, cards);
    return cards.map((card) => ({ ...card }));
  } catch (error) {
    console.warn(
      '[investigation-deck] Помилка читання cards.json, використано шаблонну колоду:',
      error,
    );
    return DEFAULT_INVESTIGATION_CARDS.map((card) => ({ ...card }));
  }
}
