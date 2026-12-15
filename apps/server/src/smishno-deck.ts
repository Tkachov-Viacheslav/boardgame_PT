import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_SMISHNO_DECK,
  parseSmishnoDeckText,
  type SmishnoDeck,
} from '@boardgame/shared';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));

function getDeckDirCandidates(): string[] {
  const candidates: string[] = [];
  const envDir = process.env.SMISHNO_DECK_DIR?.trim();
  if (envDir) {
    candidates.push(path.resolve(envDir));
  }
  candidates.push(
    path.resolve(process.cwd(), 'data/smishno-hrishno'),
    path.resolve(process.cwd(), 'apps/server/data/smishno-hrishno'),
    path.resolve(MODULE_DIR, '../data/smishno-hrishno'),
    path.resolve(MODULE_DIR, '../../data/smishno-hrishno'),
  );
  return candidates;
}

export function resolveSmishnoDeckDir(): string | null {
  for (const candidate of getDeckDirCandidates()) {
    const blackPath = path.join(candidate, 'black.txt');
    const whitePath = path.join(candidate, 'white.txt');
    if (existsSync(blackPath) && existsSync(whitePath)) {
      return candidate;
    }
  }
  return null;
}

const deckCache = new Map<string, SmishnoDeck>();

export function clearSmishnoDeckCache(): void {
  deckCache.clear();
}

export function loadSmishnoDeckFromDisk(customDir?: string): SmishnoDeck {
  const dir = customDir ?? resolveSmishnoDeckDir();
  if (!dir) {
    return DEFAULT_SMISHNO_DECK;
  }

  const cached = deckCache.get(dir);
  if (cached) {
    return { black: [...cached.black], white: [...cached.white] };
  }

  try {
    const blackRaw = readFileSync(path.join(dir, 'black.txt'), 'utf8');
    const whiteRaw = readFileSync(path.join(dir, 'white.txt'), 'utf8');
    const black = parseSmishnoDeckText(blackRaw);
    const white = parseSmishnoDeckText(whiteRaw);

    if (black.length < 1 || white.length < 3) {
      console.warn(
        `[smishno-deck] Недостатньо карток у ${dir} (black=${black.length}, white=${white.length}), використано резервну колоду.`,
      );
      return DEFAULT_SMISHNO_DECK;
    }

    const loaded: SmishnoDeck = { black, white };
    deckCache.set(dir, loaded);
    return { black: [...loaded.black], white: [...loaded.white] };
  } catch (error) {
    console.warn('[smishno-deck] Помилка читання файлів колоди, використано резервну колоду:', error);
    return DEFAULT_SMISHNO_DECK;
  }
}
