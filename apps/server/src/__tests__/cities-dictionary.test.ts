import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  MissingCitiesStore,
  clearCitiesDictionaryCache,
  loadCitiesDictionaryFromDisk,
  parseCitiesTsv,
  setExtraCustomCities,
} from '../cities-dictionary';

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'cities-dict-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  setExtraCustomCities([]);
  clearCitiesDictionaryCache();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('cities-dictionary server module', () => {
  it('парсить компактний TSV із аліасами та ігнорує коментарі', () => {
    const entries = parseCitiesTsv([
      '# коментар',
      'Тестоград\tUA\t12000\tСтароград|Тест-Град',
      '',
    ].join('\n'), 'b');
    expect(entries).toHaveLength(1);
    expect(entries[0]).toEqual({
      id: 'b-0',
      nameUk: 'Тестоград',
      countryCode: 'UA',
      population: 12000,
      aliases: ['Староград', 'Тест-Град'],
    });
  });

  it('записує невідомі міста, агрегує лічильник і дозволяє схвалити у custom-cities.tsv', () => {
    const dir = createTempDir();
    writeFileSync(path.join(dir, 'cities-uk.tsv'), 'Київ\tUA\t2952301\n', 'utf8');

    const store = new MissingCitiesStore(dir);
    store.record({
      rawInput: 'Сонячне Село',
      normalized: 'сонячне село',
      requiredLetter: 'С',
      scope: 'ukraine',
    });
    store.record({
      rawInput: 'сонячне село',
      normalized: 'сонячне село',
      requiredLetter: 'С',
      scope: 'world',
    });

    const list = store.list();
    expect(list).toHaveLength(1);
    expect(list[0]?.count).toBe(2);

    const added = store.approve({
      nameUk: 'Сонячне Село',
      countryCode: 'UA',
      population: 1200,
    });
    expect(added.nameUk).toBe('Сонячне Село');
    expect(store.list()).toHaveLength(0);

    const dict = loadCitiesDictionaryFromDisk(dir);
    expect(dict.lookup('Сонячне Село')?.countryCode).toBe('UA');
  });

  it('відновлює ухвалені й невідомі міста з віддаленого сховища (Supabase) після рестарту', async () => {
    const dir = createTempDir();
    writeFileSync(path.join(dir, 'cities-uk.tsv'), 'Київ\tUA\t2952301\n', 'utf8');

    const savedCustom: unknown[] = [];
    const savedMissing: unknown[] = [];
    const store = new MissingCitiesStore(dir);
    store.setRemotePersistence({
      saveCustom: async (entries) => {
        savedCustom.splice(0, savedCustom.length, ...entries);
      },
      saveMissing: async (items) => {
        savedMissing.splice(0, savedMissing.length, ...items);
      },
    });

    store.record({
      rawInput: 'Нове Містечко',
      normalized: 'нове містечко',
      requiredLetter: 'Н',
      scope: 'ukraine',
    });
    store.approve({ nameUk: 'Нове Містечко', countryCode: 'UA', population: 3500 });
    await store.syncRemote();

    expect(savedCustom).toHaveLength(1);
    expect(savedMissing).toHaveLength(0);

    // Імітуємо чистий контейнер Render після редеплою (нова порожня папка без custom-cities.tsv)
    const freshDir = createTempDir();
    writeFileSync(path.join(freshDir, 'cities-uk.tsv'), 'Київ\tUA\t2952301\n', 'utf8');
    setExtraCustomCities([]);
    clearCitiesDictionaryCache();

    const freshStore = new MissingCitiesStore(freshDir);
    freshStore.hydrateFromRemote(savedMissing, savedCustom);

    const freshDict = loadCitiesDictionaryFromDisk(freshDir);
    expect(freshDict.lookup('Нове Містечко')?.countryCode).toBe('UA');
  });
});
