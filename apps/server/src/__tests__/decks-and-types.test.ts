import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_INVESTIGATION_CARDS, DEFAULT_SMISHNO_DECK } from '@boardgame/shared';
import {
  clearInvestigationDeckCache,
  loadInvestigationDeckFromDisk,
  resolveInvestigationDeckPath,
} from '../investigation-deck';
import { RoomDomainError } from '../room-types';
import {
  clearSmishnoDeckCache,
  loadSmishnoDeckFromDisk,
  resolveSmishnoDeckDir,
} from '../smishno-deck';

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'boardgame-pt-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  delete process.env.SMISHNO_DECK_DIR;
  delete process.env.INVESTIGATION_DECK_PATH;
  clearSmishnoDeckCache();
  clearInvestigationDeckCache();
  vi.restoreAllMocks();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    rmSync(dir, { recursive: true, force: true });
  }
});

describe('RoomDomainError', () => {
  it('sets code, errorUk, name, and message', () => {
    const err = new RoomDomainError('ROOM_FULL', 'Кімната заповнена');
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('RoomDomainError');
    expect(err.code).toBe('ROOM_FULL');
    expect(err.errorUk).toBe('Кімната заповнена');
    expect(err.message).toBe('Кімната заповнена');
  });
});

describe('smishno-deck edge cases & caching', () => {
  it('caches loaded deck, honors SMISHNO_DECK_DIR, and falls back on small or missing decks', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    // Valid temp dir via SMISHNO_DECK_DIR + cache hit
    const validDir = createTempDir();
    writeFileSync(path.join(validDir, 'black.txt'), 'Чорна картка ___ 1\nЧорна картка ___ 2\n', 'utf8');
    writeFileSync(path.join(validDir, 'white.txt'), 'Біла 1\nБіла 2\nБіла 3\n', 'utf8');
    process.env.SMISHNO_DECK_DIR = validDir;

    expect(resolveSmishnoDeckDir()).toBe(path.resolve(validDir));
    const first = loadSmishnoDeckFromDisk(validDir);
    const second = loadSmishnoDeckFromDisk(validDir);
    expect(first.black).toHaveLength(2);
    expect(second).toEqual(first);
    expect(second.black).not.toBe(first.black);

    // Too few white cards -> fallback to DEFAULT_SMISHNO_DECK
    const tinyDir = createTempDir();
    writeFileSync(path.join(tinyDir, 'black.txt'), 'Одна чорна\n', 'utf8');
    writeFileSync(path.join(tinyDir, 'white.txt'), 'Лише одна біла\n', 'utf8');
    expect(loadSmishnoDeckFromDisk(tinyDir)).toBe(DEFAULT_SMISHNO_DECK);

    // Non-existent dir -> catch fallback
    expect(loadSmishnoDeckFromDisk(path.join(validDir, 'missing'))).toBe(DEFAULT_SMISHNO_DECK);
  });
});

describe('investigation-deck edge cases & caching', () => {
  it('caches loaded cards, honors INVESTIGATION_DECK_PATH, and falls back on empty JSON', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const dir = createTempDir();
    const validFile = path.join(dir, 'cards.json');
    writeFileSync(
      validFile,
      JSON.stringify([{ title: 'Тайтл', question: 'Питання?', answer: 'Відповідь.' }]),
      'utf8',
    );
    process.env.INVESTIGATION_DECK_PATH = validFile;
    expect(resolveInvestigationDeckPath()).toBe(path.resolve(validFile));

    const first = loadInvestigationDeckFromDisk(validFile);
    const second = loadInvestigationDeckFromDisk(validFile);
    expect(first).toHaveLength(1);
    expect(second).toEqual(first);
    expect(second[0]).not.toBe(first[0]);

    // Empty array -> fallback
    const emptyFile = path.join(dir, 'empty.json');
    writeFileSync(emptyFile, '[]', 'utf8');
    expect(loadInvestigationDeckFromDisk(emptyFile)).toEqual(DEFAULT_INVESTIGATION_CARDS);
  });
});
