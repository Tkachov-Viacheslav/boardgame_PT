import { describe, expect, it } from 'vitest';
import { PET_CATALOG_ORDER } from '@/components/pet/petCatalog';
import { getPetSpeechOptions } from '@/components/pet/petSpeech';

describe('petSpeech', () => {
  it('uses updated snowy-owl phrases without Kyiv/Toronto greetings', () => {
    const sampleDate = new Date('2026-12-29T08:00:00Z');
    const options = getPetSpeechOptions('snowy-owl', 'click', sampleDate, false);

    expect(options).toContain('Пугу-у!');
    expect(options).toContain('Зіграймо в шашки?');
    expect(options).toContain('А може в шашки?');
    expect(options).not.toContain('Угу-у!');
    expect(options).not.toContain('Зіграємо в шахи?');
    expect(options).not.toContain('Доброго ранку по Києву!');
    expect(options).not.toContain('Доброго ранку по Торонті!');
  });

  it('switches Kyiv/Toronto greeting for royal-owl by Kyiv time', () => {
    // 10:00 за Києвом (UTC+2 взимку -> 08:00Z)
    const kyivDay = new Date('2026-12-29T08:00:00Z');
    const dayOptions = getPetSpeechOptions('royal-owl', 'click', kyivDay, false);

    expect(dayOptions).toContain('Доброго ранку по Києву!');
    expect(dayOptions).not.toContain('Доброго ранку по Торонті!');

    // 23:00 за Києвом (UTC+2 взимку -> 21:00Z)
    const kyivNight = new Date('2026-12-29T21:00:00Z');
    const nightOptions = getPetSpeechOptions('royal-owl', 'click', kyivNight, false);

    expect(nightOptions).toContain('Доброго ранку по Торонті!');
    expect(nightOptions).not.toContain('Доброго ранку по Києву!');
  });

  it('adds New Year phrases for every pet only when newYearEnabled is true', () => {
    const sampleDate = new Date('2026-12-29T10:00:00Z');

    for (const petId of PET_CATALOG_ORDER) {
      const withNewYear = getPetSpeechOptions(petId, 'click', sampleDate, true);
      const withoutNewYear = getPetSpeechOptions(petId, 'click', sampleDate, false);

      expect(withNewYear.length).toBeGreaterThan(withoutNewYear.length);
      expect(withNewYear.some((line) => line.includes('З Новим роком'))).toBe(true);
      expect(withoutNewYear.some((line) => line.includes('З Новим роком'))).toBe(false);
    }
  });
});
