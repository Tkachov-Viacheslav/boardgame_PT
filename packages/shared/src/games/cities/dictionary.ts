import type { CitiesConfig, CitiesScope, CityEntry } from './types';
import { SMALL_SETTLEMENT_POPULATION_THRESHOLD } from './types';
import { DEFAULT_CITIES } from './default-cities';

export const CITIES_SKIP_LAST_LETTERS = new Set<string>(['Ь', 'И', 'Й']);

const UKRAINIAN_LETTER_RE = /^[А-ЯІЇЄҐ]$/;

export interface MissingCityReport {
  readonly rawInput: string;
  readonly normalized: string;
  readonly requiredLetter: string | null;
  readonly scope: CitiesScope;
}

export type CitiesMissingReporter = (report: MissingCityReport) => void;

export interface CitiesDictionary {
  readonly size: number;
  lookup(rawName: string): CityEntry | null;
  getCandidatesByLetter(
    letter: string,
    config: CitiesConfig,
    usedCityIds: ReadonlySet<string>,
  ): readonly CityEntry[];
  hasAvailableCity(
    letter: string,
    config: CitiesConfig,
    usedCityIds: ReadonlySet<string>,
  ): boolean;
}

export function normalizeCityName(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/[\u0300-\u036f\u00AD\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[‘’`ʼ']/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/ґ/g, 'г')
    .replace(/\s*-\s*/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^[^а-яіїєa-z0-9]+|[^а-яіїєa-z0-9]+$/g, '');
}

export function normalizeUkrainianLetter(char: string): string {
  const upper = char.toUpperCase();
  return upper === 'Ґ' ? 'Г' : upper;
}

export function extractFirstCityLetter(name: string): string | null {
  const normalized = normalizeCityName(name);
  for (const char of normalized) {
    const upper = normalizeUkrainianLetter(char);
    if (UKRAINIAN_LETTER_RE.test(upper)) {
      return upper;
    }
  }
  return null;
}

export function extractNextCityLetter(
  name: string,
  dictionary?: CitiesDictionary,
  config?: CitiesConfig,
  usedCityIds?: ReadonlySet<string>,
): string {
  const normalized = normalizeCityName(name);
  const letters: string[] = [];
  for (const char of normalized) {
    const upper = normalizeUkrainianLetter(char);
    if (UKRAINIAN_LETTER_RE.test(upper)) {
      letters.push(upper);
    }
  }

  let fallbackLetter: string | null = null;
  for (let i = letters.length - 1; i >= 0; i -= 1) {
    const candidate = letters[i];
    if (!candidate || CITIES_SKIP_LAST_LETTERS.has(candidate)) {
      continue;
    }
    if (!fallbackLetter) {
      fallbackLetter = candidate;
    }
    if (!dictionary || !config || !usedCityIds) {
      return candidate;
    }
    if (dictionary.hasAvailableCity(candidate, config, usedCityIds)) {
      return candidate;
    }
  }

  return fallbackLetter ?? letters[letters.length - 1] ?? 'А';
}

export function matchesCityConfig(entry: CityEntry, config: CitiesConfig): boolean {
  if (config.scope === 'ukraine' && entry.countryCode !== 'UA') {
    return false;
  }
  if (
    !config.allowSmallSettlements &&
    entry.population < SMALL_SETTLEMENT_POPULATION_THRESHOLD
  ) {
    return false;
  }
  return true;
}

function registerAlias(
  byNormalized: Map<string, CityEntry>,
  rawAlias: string,
  entry: CityEntry,
): void {
  const norm = normalizeCityName(rawAlias);
  if (!norm) {
    return;
  }
  const existing = byNormalized.get(norm);
  if (!existing || entry.population > existing.population) {
    byNormalized.set(norm, entry);
  }
  const noHyphen = norm.replace(/-/g, ' ');
  if (noHyphen !== norm) {
    const existingNoHyphen = byNormalized.get(noHyphen);
    if (!existingNoHyphen || entry.population > existingNoHyphen.population) {
      byNormalized.set(noHyphen, entry);
    }
  }
}

export function createCitiesDictionary(entries: readonly CityEntry[]): CitiesDictionary {
  const byNormalized = new Map<string, CityEntry>();
  const byFirstLetter = new Map<string, CityEntry[]>();
  const seenIds = new Set<string>();

  for (const entry of entries) {
    if (!entry.id || !entry.nameUk) {
      continue;
    }
    registerAlias(byNormalized, entry.nameUk, entry);
    if (entry.aliases) {
      for (const alias of entry.aliases) {
        registerAlias(byNormalized, alias, entry);
      }
    }

    if (!seenIds.has(entry.id)) {
      seenIds.add(entry.id);
      const first = extractFirstCityLetter(entry.nameUk);
      if (first) {
        let bucket = byFirstLetter.get(first);
        if (!bucket) {
          bucket = [];
          byFirstLetter.set(first, bucket);
        }
        bucket.push(entry);
      }
    }
  }

  for (const bucket of byFirstLetter.values()) {
    bucket.sort((a, b) => b.population - a.population);
  }

  return {
    size: seenIds.size,
    lookup(rawName: string): CityEntry | null {
      const norm = normalizeCityName(rawName);
      if (!norm) {
        return null;
      }
      return byNormalized.get(norm) ?? byNormalized.get(norm.replace(/-/g, ' ')) ?? null;
    },
    getCandidatesByLetter(
      letter: string,
      config: CitiesConfig,
      usedCityIds: ReadonlySet<string>,
    ): readonly CityEntry[] {
      const key = normalizeUkrainianLetter(letter);
      const bucket = byFirstLetter.get(key);
      if (!bucket) {
        return [];
      }
      return bucket.filter(
        (entry) => !usedCityIds.has(entry.id) && matchesCityConfig(entry, config),
      );
    },
    hasAvailableCity(
      letter: string,
      config: CitiesConfig,
      usedCityIds: ReadonlySet<string>,
    ): boolean {
      const key = normalizeUkrainianLetter(letter);
      const bucket = byFirstLetter.get(key);
      if (!bucket) {
        return false;
      }
      return bucket.some(
        (entry) => !usedCityIds.has(entry.id) && matchesCityConfig(entry, config),
      );
    },
  };
}

let cachedDefaultDictionary: CitiesDictionary | null = null;
let customDictionaryProvider: (() => CitiesDictionary) | null = null;
let missingReporter: CitiesMissingReporter | null = null;

export function setCitiesDictionaryProvider(
  provider: (() => CitiesDictionary) | null,
): void {
  customDictionaryProvider = provider;
}

export function getActiveCitiesDictionary(): CitiesDictionary {
  if (customDictionaryProvider) {
    return customDictionaryProvider();
  }
  if (!cachedDefaultDictionary) {
    cachedDefaultDictionary = createCitiesDictionary(DEFAULT_CITIES);
  }
  return cachedDefaultDictionary;
}

export function setCitiesMissingReporter(reporter: CitiesMissingReporter | null): void {
  missingReporter = reporter;
}

export function reportMissingCity(report: MissingCityReport): void {
  if (!missingReporter) {
    return;
  }
  try {
    missingReporter(report);
  } catch {
    // Не зриваємо ігровий хід через помилку запису логу
  }
}
