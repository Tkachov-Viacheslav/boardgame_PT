import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import {
  DEFAULT_CITIES,
  createCitiesDictionary,
  normalizeCityName,
  type CitiesDictionary,
  type CitiesScope,
  type CityEntry,
  type MissingCityReport,
} from '@boardgame/shared';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const MAX_MISSING_CITIES = 5_000;
const VALID_CITY_CHARS_RE = /^[а-яіїєґ'\-\s]{2,60}$/i;

export interface MissingCityItem {
  normalized: string;
  rawExamples: string[];
  count: number;
  lastScope: CitiesScope;
  lastRequiredLetter: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface ApproveCityPayload {
  nameUk: string;
  countryCode: string;
  population?: number;
  aliases?: readonly string[];
}

function getCitiesDirCandidates(): string[] {
  const candidates: string[] = [];
  const envDir = process.env.CITIES_DATA_DIR?.trim();
  if (envDir) {
    candidates.push(path.resolve(envDir));
  }
  candidates.push(
    path.resolve(process.cwd(), 'data/cities'),
    path.resolve(process.cwd(), 'apps/server/data/cities'),
    path.resolve(MODULE_DIR, '../data/cities'),
    path.resolve(MODULE_DIR, '../../data/cities'),
  );
  return candidates;
}

export function resolveCitiesDataDir(): string {
  for (const candidate of getCitiesDirCandidates()) {
    if (
      existsSync(path.join(candidate, 'cities-uk.tsv.gz')) ||
      existsSync(path.join(candidate, 'cities-uk.tsv')) ||
      existsSync(path.join(candidate, 'custom-cities.tsv'))
    ) {
      return candidate;
    }
  }
  return path.resolve(MODULE_DIR, '../data/cities');
}

export function parseCitiesTsv(rawText: string, idPrefix = 'c'): CityEntry[] {
  const entries: CityEntry[] = [];
  const lines = rawText.split(/\r?\n/);
  let rowIndex = 0;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const parts = line.split('\t');
    const nameUk = parts[0]?.trim();
    const countryCode = (parts[1]?.trim() || 'UA').toUpperCase();
    const population = Number.parseInt(parts[2]?.trim() || '0', 10);
    const aliasesRaw = parts[3]?.trim();
    if (!nameUk) {
      continue;
    }
    const aliases = aliasesRaw
      ? aliasesRaw
          .split('|')
          .map((a) => a.trim())
          .filter(Boolean)
      : undefined;

    entries.push({
      id: `${idPrefix}-${rowIndex}`,
      nameUk,
      countryCode,
      population: Number.isFinite(population) && population >= 0 ? population : 0,
      ...(aliases && aliases.length > 0 ? { aliases } : {}),
    });
    rowIndex += 1;
  }
  return entries;
}

function readTsvFileIfExists(filePath: string, idPrefix: string): CityEntry[] {
  if (!existsSync(filePath)) {
    return [];
  }
  try {
    const content = filePath.endsWith('.gz')
      ? gunzipSync(readFileSync(filePath)).toString('utf8')
      : readFileSync(filePath, 'utf8');
    return parseCitiesTsv(content, idPrefix);
  } catch (error) {
    console.warn(`[cities-dictionary] Помилка читання ${filePath}:`, error);
    return [];
  }
}

const dictionaryCache = new Map<string, CitiesDictionary>();
let extraCustomCities: CityEntry[] = [];

export function setExtraCustomCities(entries: readonly CityEntry[]): void {
  extraCustomCities = [...entries];
  dictionaryCache.clear();
}

export function clearCitiesDictionaryCache(): void {
  dictionaryCache.clear();
}

export function loadCitiesDictionaryFromDisk(customDir?: string): CitiesDictionary {
  const dir = customDir ? path.resolve(customDir) : resolveCitiesDataDir();
  const cached = dictionaryCache.get(dir);
  if (cached) {
    return cached;
  }

  const baseGz = readTsvFileIfExists(path.join(dir, 'cities-uk.tsv.gz'), 'b');
  const basePlain =
    baseGz.length > 0 ? baseGz : readTsvFileIfExists(path.join(dir, 'cities-uk.tsv'), 'b');
  const customEntries = readTsvFileIfExists(path.join(dir, 'custom-cities.tsv'), 'u');

  const merged = [...DEFAULT_CITIES, ...basePlain, ...customEntries, ...extraCustomCities];
  const dictionary = createCitiesDictionary(merged);
  dictionaryCache.set(dir, dictionary);
  return dictionary;
}

export interface CitiesRemotePersistence {
  saveMissing(items: MissingCityItem[]): Promise<void>;
  saveCustom(entries: CityEntry[]): Promise<void>;
}

function isValidCityEntry(raw: unknown): raw is CityEntry {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.nameUk === 'string' &&
    r.nameUk.trim().length > 0 &&
    typeof r.countryCode === 'string' &&
    typeof r.population === 'number' &&
    Number.isFinite(r.population)
  );
}

export class MissingCitiesStore {
  private readonly dir: string;
  private readonly missingFilePath: string;
  private readonly customFilePath: string;
  private readonly items = new Map<string, MissingCityItem>();
  private readonly customMap = new Map<string, CityEntry>();
  private remote: CitiesRemotePersistence | null = null;
  private loaded = false;

  public constructor(customDir?: string) {
    this.dir = customDir ? path.resolve(customDir) : resolveCitiesDataDir();
    this.missingFilePath = path.join(this.dir, 'missing-cities.json');
    this.customFilePath = path.join(this.dir, 'custom-cities.tsv');
  }

  public setRemotePersistence(remote: CitiesRemotePersistence | null): void {
    this.remote = remote;
  }

  public hydrateFromRemote(missingRaw: unknown, customRaw: unknown): void {
    this.ensureLoaded();
    if (Array.isArray(missingRaw)) {
      for (const item of missingRaw) {
        if (
          item &&
          typeof item === 'object' &&
          typeof (item as MissingCityItem).normalized === 'string'
        ) {
          const rec = item as MissingCityItem;
          const prev = this.items.get(rec.normalized);
          if (!prev || rec.count > prev.count || rec.lastSeenAt > prev.lastSeenAt) {
            this.items.set(rec.normalized, rec);
          }
        }
      }
    }
    if (Array.isArray(customRaw)) {
      for (const entry of customRaw) {
        if (isValidCityEntry(entry)) {
          const key = normalizeCityName(entry.nameUk);
          this.customMap.set(key, entry);
          this.items.delete(key);
        }
      }
      setExtraCustomCities(this.listCustom());
    }
  }

  public listCustom(): CityEntry[] {
    return Array.from(this.customMap.values());
  }

  public async syncRemote(): Promise<void> {
    if (!this.remote) return;
    await Promise.all([
      this.remote.saveMissing(this.list(MAX_MISSING_CITIES)),
      this.remote.saveCustom(this.listCustom()),
    ]);
  }

  private ensureLoaded(): void {
    if (this.loaded) {
      return;
    }
    this.loaded = true;
    if (!existsSync(this.missingFilePath)) {
      return;
    }
    try {
      const parsed = JSON.parse(readFileSync(this.missingFilePath, 'utf8')) as unknown;
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (
            item &&
            typeof item === 'object' &&
            typeof (item as MissingCityItem).normalized === 'string'
          ) {
            const record = item as MissingCityItem;
            this.items.set(record.normalized, record);
          }
        }
      }
    } catch (error) {
      console.warn('[cities-dictionary] Помилка читання missing-cities.json:', error);
    }
  }

  private persist(): void {
    try {
      mkdirSync(this.dir, { recursive: true });
      const list = this.list(MAX_MISSING_CITIES);
      writeFileSync(this.missingFilePath, JSON.stringify(list, null, 2), 'utf8');
    } catch (error) {
      console.warn('[cities-dictionary] Помилка збереження missing-cities.json:', error);
    }
  }

  public record(report: MissingCityReport): void {
    const trimmedRaw = report.rawInput.trim();
    const normalized = report.normalized || normalizeCityName(trimmedRaw);
    if (!normalized || !VALID_CITY_CHARS_RE.test(normalized)) {
      return;
    }
    this.ensureLoaded();

    const now = new Date().toISOString();
    const existing = this.items.get(normalized);
    if (existing) {
      existing.count += 1;
      existing.lastSeenAt = now;
      existing.lastScope = report.scope;
      existing.lastRequiredLetter = report.requiredLetter;
      if (trimmedRaw && !existing.rawExamples.includes(trimmedRaw) && existing.rawExamples.length < 3) {
        existing.rawExamples.push(trimmedRaw);
      }
    } else {
      if (this.items.size >= MAX_MISSING_CITIES) {
        return;
      }
      this.items.set(normalized, {
        normalized,
        rawExamples: trimmedRaw ? [trimmedRaw] : [normalized],
        count: 1,
        lastScope: report.scope,
        lastRequiredLetter: report.requiredLetter,
        firstSeenAt: now,
        lastSeenAt: now,
      });
    }
    this.persist();
    if (this.remote) {
      void this.remote.saveMissing(this.list(MAX_MISSING_CITIES)).catch(() => {});
    }
  }

  public list(limit = 200): MissingCityItem[] {
    this.ensureLoaded();
    return Array.from(this.items.values())
      .sort((a, b) => b.count - a.count || b.lastSeenAt.localeCompare(a.lastSeenAt))
      .slice(0, Math.max(1, limit));
  }

  public dismiss(normalizedInput: string): boolean {
    this.ensureLoaded();
    const key = normalizeCityName(normalizedInput);
    if (!this.items.delete(key)) {
      return false;
    }
    this.persist();
    return true;
  }

  public approve(payload: ApproveCityPayload): CityEntry {
    this.ensureLoaded();
    const cleanName = payload.nameUk.trim();
    const normalized = normalizeCityName(cleanName);
    const countryCode = payload.countryCode.trim().toUpperCase().slice(0, 2) || 'UA';
    const population = Math.max(0, Math.round(payload.population ?? 5000));
    const aliases = (payload.aliases ?? []).map((a) => a.trim()).filter(Boolean);
    const id = `u-${countryCode.toLowerCase()}-${Buffer.from(normalized).toString('hex').slice(0, 16)}`;

    const cols = [cleanName, countryCode, String(population)];
    if (aliases.length > 0) {
      cols.push(aliases.join('|'));
    }
    const line = cols.join('\t');
    mkdirSync(this.dir, { recursive: true });
    const existingText = existsSync(this.customFilePath)
      ? readFileSync(this.customFilePath, 'utf8')
      : '# nameUk\tcountryCode\tpopulation\taliases\n';
    const separator = existingText.endsWith('\n') || existingText.length === 0 ? '' : '\n';
    writeFileSync(this.customFilePath, `${existingText}${separator}${line}\n`, 'utf8');

    const entry: CityEntry = {
      id,
      nameUk: cleanName,
      countryCode,
      population,
      ...(aliases.length > 0 ? { aliases } : {}),
    };
    this.customMap.set(normalized, entry);
    setExtraCustomCities(this.listCustom());

    this.items.delete(normalized);
    for (const alias of aliases) {
      this.items.delete(normalizeCityName(alias));
    }
    this.persist();
    clearCitiesDictionaryCache();

    return entry;
  }
}
