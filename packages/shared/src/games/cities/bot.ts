import type { TimeoutOrSkipOutcome } from '../../types';
import {
  pickRandomBotItem,
  safeRngUnit,
  type BotDecisionContext,
  type BotTurnAction,
} from '../../bot-types';
import {
  extractNextCityLetter,
  getActiveCitiesDictionary,
} from './dictionary';
import { applyCitiesMove } from './rules';
import type { CitiesMove, CitiesState, CityEntry } from './types';

const TRICKY_END_LETTERS = new Set<string>(['Ч', 'Ш', 'Щ', 'Ю', 'Я', 'Ж', 'З', 'Ц', 'Ф', 'Х', 'Є', 'Ї']);
const STARTER_LETTERS = ['К', 'Л', 'О', 'Х', 'Д', 'В', 'П', 'М', 'Б', 'Р', 'С', 'Т'];

export function getCitiesTimerTargetPlayerId(state: CitiesState): string | null {
  if (state.result) {
    return null;
  }
  const active = state.players[state.activePlayerIndex];
  return active && !active.eliminated ? active.id : null;
}

export function applyCitiesTimeoutOrSkip(
  state: CitiesState,
  playerId: string,
): TimeoutOrSkipOutcome<CitiesState> {
  const player = state.players.find((p) => p.id === playerId);
  const nextState = applyCitiesMove(state, playerId, { type: 'pass' });
  const updated = nextState.players.find((p) => p.id === playerId);
  const name = player?.nickname ?? 'Гравець';
  const noticeUk =
    state.config.lives === 0
      ? `${name} пропустив хід`
      : updated?.eliminated
        ? `${name} не встиг назвати місто та вибув із гри`
        : `${name} пропустив хід і втратив 1 життя`;
  return { nextState, noticeUk };
}

export function getCitiesBotActionablePlayerIds(state: CitiesState): string[] {
  if (state.result) {
    return [];
  }
  const active = state.players[state.activePlayerIndex];
  return active && !active.eliminated ? [active.id] : [];
}

function pickCandidateForDifficulty(
  candidates: readonly CityEntry[],
  ctx: BotDecisionContext<CitiesState>,
  usedSet: ReadonlySet<string>,
): CityEntry | undefined {
  if (candidates.length === 0) {
    return undefined;
  }

  if (ctx.difficulty === 'easy') {
    const bigCities = candidates.filter((c) => c.population >= 100_000);
    const pool = bigCities.length > 0 ? bigCities.slice(0, 25) : candidates.slice(0, 15);
    return pickRandomBotItem(pool, ctx.rng);
  }

  if (ctx.difficulty === 'medium') {
    const mediumPool = candidates.filter((c) => c.population >= 15_000);
    const pool = mediumPool.length > 0 ? mediumPool.slice(0, 60) : candidates.slice(0, 40);
    return pickRandomBotItem(pool, ctx.rng);
  }

  // hard: віддає перевагу містам, що закінчуються на складні літери
  const dictionary = getActiveCitiesDictionary();
  const tricky = candidates.filter((c) => {
    const next = extractNextCityLetter(c.nameUk, dictionary, ctx.state.config, usedSet);
    return TRICKY_END_LETTERS.has(next);
  });
  if (tricky.length > 0 && safeRngUnit(ctx.rng) < 0.72) {
    return pickRandomBotItem(tricky.slice(0, 40), ctx.rng);
  }
  return pickRandomBotItem(candidates.slice(0, 120), ctx.rng);
}

export function chooseCitiesBotMove(
  ctx: BotDecisionContext<CitiesState>,
): BotTurnAction<CitiesMove> | null {
  const { state, botId, difficulty, rng } = ctx;
  if (state.result) {
    return null;
  }
  const active = state.players[state.activePlayerIndex];
  if (!active || active.id !== botId || active.eliminated) {
    return null;
  }

  const dictionary = getActiveCitiesDictionary();
  const usedSet = new Set(state.usedCityIds);
  const targetLetter =
    state.requiredLetter ??
    pickRandomBotItem(STARTER_LETTERS, rng) ??
    'К';

  const candidates = dictionary.getCandidatesByLetter(targetLetter, state.config, usedSet);
  const chosen = pickCandidateForDifficulty(candidates, ctx, usedSet);

  const delayMs =
    difficulty === 'easy'
      ? Math.round(1600 + safeRngUnit(rng) * 1400)
      : difficulty === 'medium'
        ? Math.round(1100 + safeRngUnit(rng) * 1000)
        : Math.round(800 + safeRngUnit(rng) * 800);

  if (!chosen) {
    return { move: { type: 'pass' }, delayMs };
  }

  return {
    move: { type: 'submit_city', name: chosen.nameUk },
    delayMs,
  };
}
