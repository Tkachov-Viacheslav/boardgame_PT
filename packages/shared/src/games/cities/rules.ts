import type {
  GameResult,
  MoveValidation,
  PlayerInfo,
  PlayerRemovedOutcome,
  RngFn,
} from '../../types';
import {
  extractFirstCityLetter,
  extractNextCityLetter,
  getActiveCitiesDictionary,
  matchesCityConfig,
  normalizeCityName,
  reportMissingCity,
} from './dictionary';
import {
  SMALL_SETTLEMENT_POPULATION_THRESHOLD,
  type CitiesConfig,
  type CitiesMove,
  type CitiesPlayerState,
  type CitiesState,
  type CityHistoryEntry,
} from './types';

function findNextAlivePlayerIndex(
  players: readonly CitiesPlayerState[],
  fromIndex: number,
): number {
  const count = players.length;
  if (count === 0) {
    return 0;
  }
  for (let offset = 1; offset <= count; offset += 1) {
    const idx = (fromIndex + offset) % count;
    if (!players[idx]?.eliminated) {
      return idx;
    }
  }
  return fromIndex;
}

function buildResultIfFinished(
  players: readonly CitiesPlayerState[],
  historyCount: number,
): GameResult | null {
  const alive = players.filter((p) => !p.eliminated);

  if (players.length === 1) {
    if (alive.length === 0) {
      const solo = players[0];
      return {
        status: solo && solo.score > 0 ? 'win' : 'draw',
        winnerId: solo && solo.score > 0 ? solo.id : undefined,
        reasonUk: `Соло-партію завершено: названо ${historyCount} міст`,
      };
    }
    return null;
  }

  if (alive.length === 1) {
    const winner = alive[0]!;
    return {
      status: 'win',
      winnerId: winner.id,
      reasonUk: `${winner.nickname} перемагає, залишившись останнім у грі (${winner.score} міст)`,
    };
  }

  if (alive.length === 0) {
    const bestScore = Math.max(...players.map((p) => p.score));
    const leaders = players.filter((p) => p.score === bestScore);
    return {
      status: leaders.length > 1 ? 'draw' : 'win',
      winnerId: leaders.length === 1 ? leaders[0]!.id : undefined,
      reasonUk:
        leaders.length > 1
          ? `Нічия: по ${bestScore} міст`
          : `${leaders[0]!.nickname} перемагає за кількістю міст (${bestScore})`,
    };
  }

  return null;
}

export function createInitialCitiesState(
  players: readonly PlayerInfo[],
  config: CitiesConfig,
  _rng?: RngFn,
): CitiesState {
  const playerStates: CitiesPlayerState[] = players.map((p) => ({
    id: p.id,
    nickname: p.nickname,
    score: 0,
    livesLeft: config.lives,
    eliminated: false,
  }));

  return {
    config,
    players: playerStates,
    activePlayerIndex: 0,
    requiredLetter: null,
    usedCityIds: [],
    history: [],
    turnNumber: 1,
    result: null,
  };
}

export function validateCitiesMove(
  state: CitiesState,
  playerId: string,
  move: CitiesMove,
): MoveValidation {
  if (state.result) {
    return { valid: false, reasonUk: 'Партію вже завершено' };
  }

  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId) {
    return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
  }
  if (activePlayer.eliminated) {
    return { valid: false, reasonUk: 'Ви вже вибули з партії' };
  }

  if (move.type === 'pass') {
    return { valid: true };
  }

  const normalized = normalizeCityName(move.name);
  if (normalized.length < 2) {
    return { valid: false, reasonUk: 'Введіть коректну назву міста (мінімум 2 літери)' };
  }

  const firstLetter = extractFirstCityLetter(normalized);
  if (!firstLetter) {
    return { valid: false, reasonUk: 'Назва має бути українськими літерами' };
  }

  if (state.requiredLetter && firstLetter !== state.requiredLetter) {
    return {
      valid: false,
      reasonUk: `Потрібно назвати місто на літеру «${state.requiredLetter}»`,
    };
  }

  const dictionary = getActiveCitiesDictionary();
  const entry = dictionary.lookup(normalized);
  if (!entry) {
    reportMissingCity({
      rawInput: move.name.trim(),
      normalized,
      requiredLetter: state.requiredLetter,
      scope: state.config.scope,
    });
    return {
      valid: false,
      reasonUk: `«${move.name.trim()}» не знайдено в базі — запит збережено для поповнення словника`,
    };
  }

  if (state.usedCityIds.includes(entry.id)) {
    return {
      valid: false,
      reasonUk: `Місто «${entry.nameUk}» вже називали в цій партії`,
    };
  }

  if (!matchesCityConfig(entry, state.config)) {
    if (state.config.scope === 'ukraine' && entry.countryCode !== 'UA') {
      return {
        valid: false,
        reasonUk: `«${entry.nameUk}» не входить у режим «Тільки Україна»`,
      };
    }
    if (
      !state.config.allowSmallSettlements &&
      entry.population < SMALL_SETTLEMENT_POPULATION_THRESHOLD
    ) {
      return {
        valid: false,
        reasonUk: `«${entry.nameUk}» замале для режиму «Лише великі міста»`,
      };
    }
  }

  return { valid: true };
}

export function applyCitiesMove(
  state: CitiesState,
  playerId: string,
  move: CitiesMove,
): CitiesState {
  const activePlayer = state.players[state.activePlayerIndex];
  if (!activePlayer || activePlayer.id !== playerId || state.result) {
    return state;
  }

  if (move.type === 'pass') {
    if (state.config.lives === 0) {
      return {
        ...state,
        activePlayerIndex: findNextAlivePlayerIndex(state.players, state.activePlayerIndex),
        turnNumber: state.turnNumber + 1,
      };
    }

    const nextLives = Math.max(0, activePlayer.livesLeft - 1);
    const updatedPlayers = state.players.map((p, idx) =>
      idx === state.activePlayerIndex
        ? { ...p, livesLeft: nextLives, eliminated: nextLives <= 0 }
        : p,
    );
    const result = buildResultIfFinished(updatedPlayers, state.history.length);
    const nextIndex = result
      ? state.activePlayerIndex
      : findNextAlivePlayerIndex(updatedPlayers, state.activePlayerIndex);

    return {
      ...state,
      players: updatedPlayers,
      activePlayerIndex: nextIndex,
      turnNumber: state.turnNumber + 1,
      result,
    };
  }

  const dictionary = getActiveCitiesDictionary();
  const entry = dictionary.lookup(move.name);
  if (!entry) {
    return state;
  }

  const usedCityIds = [...state.usedCityIds, entry.id];
  const usedSet = new Set(usedCityIds);
  const letterUsed = extractFirstCityLetter(entry.nameUk) ?? state.requiredLetter ?? 'А';
  const nextLetter = extractNextCityLetter(entry.nameUk, dictionary, state.config, usedSet);

  const historyItem: CityHistoryEntry = {
    id: entry.id,
    nameUk: entry.nameUk,
    countryCode: entry.countryCode,
    population: entry.population,
    playerId: activePlayer.id,
    playerNickname: activePlayer.nickname,
    letterUsed,
    nextLetter,
    turnNumber: state.turnNumber,
  };

  const updatedPlayers = state.players.map((p, idx) =>
    idx === state.activePlayerIndex ? { ...p, score: p.score + 1 } : p,
  );

  const nextIndex = findNextAlivePlayerIndex(updatedPlayers, state.activePlayerIndex);

  return {
    ...state,
    players: updatedPlayers,
    activePlayerIndex: nextIndex,
    requiredLetter: nextLetter,
    usedCityIds,
    history: [...state.history, historyItem],
    turnNumber: state.turnNumber + 1,
  };
}

export function handleCitiesPlayerRemoved(
  state: CitiesState,
  playerId: string,
): PlayerRemovedOutcome<CitiesState> {
  if (state.result) {
    return { nextState: state };
  }
  const targetIndex = state.players.findIndex((p) => p.id === playerId);
  if (targetIndex < 0) {
    return { nextState: state };
  }

  const removed = state.players[targetIndex]!;
  const updatedPlayers = state.players.map((p, idx) =>
    idx === targetIndex ? { ...p, livesLeft: 0, eliminated: true } : p,
  );
  const result = buildResultIfFinished(updatedPlayers, state.history.length);
  const nextIndex =
    !result && targetIndex === state.activePlayerIndex
      ? findNextAlivePlayerIndex(updatedPlayers, targetIndex)
      : state.activePlayerIndex;

  return {
    nextState: {
      ...state,
      players: updatedPlayers,
      activePlayerIndex: nextIndex,
      result,
    },
    noticeUk: `${removed.nickname} покинув партію`,
  };
}
