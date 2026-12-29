import { afterEach, describe, expect, it } from 'vitest';
import {
  CitiesConfigSchema,
  citiesPlugin,
  extractNextCityLetter,
  normalizeCityName,
  setCitiesDictionaryProvider,
  setCitiesMissingReporter,
  type MissingCityReport,
} from './index';

const PLAYERS = [
  { id: 'p1', nickname: 'Олена', avatarSeed: 'olena' },
  { id: 'p2', nickname: 'Тарас', avatarSeed: 'taras' },
];

afterEach(() => {
  setCitiesDictionaryProvider(null);
  setCitiesMissingReporter(null);
});

describe('cities game plugin', () => {
  it('нормалізує назви з апострофами, дефісами та ґ', () => {
    expect(normalizeCityName("  Кам’янець — Подільський  ")).toBe("кам'янець-подільський");
    expect(normalizeCityName('Ґданськ')).toBe('гданськ');
  });

  it('пропускає м’який знак, и та й при визначенні наступної літери', () => {
    expect(extractNextCityLetter('Тернопіль')).toBe('Л');
    expect(extractNextCityLetter('Броди')).toBe('Д');
    expect(extractNextCityLetter('Хмельницький')).toBe('К');
    expect(extractNextCityLetter('Київ')).toBe('В');
  });

  it('виконує ланцюжок ходів і забороняє повтори та старі назви-аліаси', () => {
    const config = CitiesConfigSchema.parse({});
    let state = citiesPlugin.createInitialState(PLAYERS, config);

    expect(citiesPlugin.validateMove(state, 'p1', { type: 'submit_city', name: 'Дніпро' }).valid).toBe(
      true,
    );
    state = citiesPlugin.applyMove(state, 'p1', { type: 'submit_city', name: 'Дніпро' });
    expect(state.requiredLetter).toBe('О');
    expect(state.players[0]?.score).toBe(1);

    // Неправильна літера
    const wrongLetter = citiesPlugin.validateMove(state, 'p2', {
      type: 'submit_city',
      name: 'Київ',
    });
    expect(wrongLetter.valid).toBe(false);

    // Валідне місто на О
    state = citiesPlugin.applyMove(state, 'p2', { type: 'submit_city', name: 'Одеса' });
    expect(state.requiredLetter).toBe('А');

    // Спроба використати стару назву вже названого міста (Дніпропетровськ = Дніпро)
    const stateOnD = { ...state, requiredLetter: 'Д' };
    const dupAlias = citiesPlugin.validateMove(stateOnD, 'p1', {
      type: 'submit_city',
      name: 'Дніпропетровськ',
    });
    expect(dupAlias.valid).toBe(false);
    if (!dupAlias.valid) {
      expect(dupAlias.reasonUk).toContain('вже називали');
    }
  });

  it('репортує невідоме місто для поповнення бази', () => {
    const reported: MissingCityReport[] = [];
    setCitiesMissingReporter((report) => reported.push(report));

    const config = CitiesConfigSchema.parse({});
    const state = citiesPlugin.createInitialState(PLAYERS, config);

    const res = citiesPlugin.validateMove(state, 'p1', {
      type: 'submit_city',
      name: 'Космічний Хутір',
    });
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.reasonUk).toContain('збережено');
    }
    expect(reported).toHaveLength(1);
    expect(reported[0]?.normalized).toBe('космічний хутір');
  });

  it('фільтрує іноземні міста у режимі ukraine та малі села при allowSmallSettlements=false', () => {
    const uaOnly = CitiesConfigSchema.parse({ scope: 'ukraine', allowSmallSettlements: false });
    const state = citiesPlugin.createInitialState(PLAYERS, uaOnly);

    const foreign = citiesPlugin.validateMove(state, 'p1', {
      type: 'submit_city',
      name: 'Париж',
    });
    expect(foreign.valid).toBe(false);
    if (!foreign.valid) {
      expect(foreign.reasonUk).toContain('Тільки Україна');
    }

    const smallTown = citiesPlugin.validateMove(state, 'p1', {
      type: 'submit_city',
      name: 'Броди',
    });
    expect(smallTown.valid).toBe(false);
    if (!smallTown.valid) {
      expect(smallTown.reasonUk).toContain('великі міста');
    }
  });

  it('знімає життя при pass і визначає переможця', () => {
    const config = CitiesConfigSchema.parse({ lives: 1 });
    let state = citiesPlugin.createInitialState(PLAYERS, config);

    state = citiesPlugin.applyMove(state, 'p1', { type: 'pass' });
    expect(state.players[0]?.eliminated).toBe(true);
    expect(state.result?.status).toBe('win');
    expect(state.result?.winnerId).toBe('p2');
  });

  it('не вибиває гравця при pass у безкінечному режимі (lives: 0)', () => {
    const config = CitiesConfigSchema.parse({ lives: 0 });
    let state = citiesPlugin.createInitialState(PLAYERS, config);

    state = citiesPlugin.applyMove(state, 'p1', { type: 'pass' });
    expect(state.players[0]?.eliminated).toBe(false);
    expect(state.result).toBeNull();
    expect(state.activePlayerIndex).toBe(1);

    const outcome = citiesPlugin.applyTimeoutOrSkip(state, 'p2');
    expect(outcome.nextState.players[1]?.eliminated).toBe(false);
    expect(outcome.nextState.result).toBeNull();
    expect(outcome.nextState.activePlayerIndex).toBe(0);
    expect(outcome.noticeUk).toBe('Тарас пропустив хід');
  });

  it('підтримує AI-бота', () => {
    const config = CitiesConfigSchema.parse({});
    let state = citiesPlugin.createInitialState(PLAYERS, config);
    state = citiesPlugin.applyMove(state, 'p1', { type: 'submit_city', name: 'Київ' });

    const action = citiesPlugin.chooseBotMove?.({
      state,
      botId: 'p2',
      difficulty: 'medium',
      rng: () => 0.25,
    });
    expect(action).not.toBeNull();
    expect(action?.move.type).toBe('submit_city');
    if (action?.move.type === 'submit_city') {
      expect(citiesPlugin.validateMove(state, 'p2', action.move).valid).toBe(true);
    }
  });
});
