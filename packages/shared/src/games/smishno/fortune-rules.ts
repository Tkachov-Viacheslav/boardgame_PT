import type { MoveValidation } from '../../types';
import {
  drawWhiteCard,
  findPlayerById,
  getNextActivePlayerId,
} from './helpers';
import {
  SMISHNO_FORTUNE_DRAW_COUNT,
  type SmishnoFortuneRecord,
  type SmishnoMove,
  type SmishnoState,
} from './types';

const MAX_FORTUNE_HISTORY = 10;

export function validateFortuneMove(
  state: SmishnoState,
  playerId: string,
  move: SmishnoMove,
): MoveValidation {
  const player = findPlayerById(state.players, playerId);
  if (!player) {
    return { valid: false, reasonUk: 'Гравця не знайдено серед активних учасників' };
  }
  if (state.fortunePlayerId !== playerId) {
    return { valid: false, reasonUk: 'Зараз черга іншого гравця' };
  }

  switch (move.type) {
    case 'fortune_ask':
      if (state.phase !== 'fortune_ask') return { valid: false, reasonUk: 'Питання вже поставлено' };
      return { valid: true };
    case 'fortune_draw':
      if (state.phase !== 'fortune_draw') return { valid: false, reasonUk: 'Спочатку введіть питання' };
      if (state.fortuneDrawnCards.length >= SMISHNO_FORTUNE_DRAW_COUNT) {
        return { valid: false, reasonUk: 'Усі 3 картки передбачення вже витягнуто' };
      }
      return { valid: true };
    case 'fortune_next':
      if (state.phase !== 'fortune_revealed') {
        return { valid: false, reasonUk: 'Спочатку витягніть усі 3 білі картки' };
      }
      return { valid: true };
    case 'fortune_finish':
      if (state.phase !== 'fortune_revealed' && state.phase !== 'fortune_ask') {
        return { valid: false, reasonUk: 'Завершіть поточне витягування карток' };
      }
      return { valid: true };
    default:
      return { valid: false, reasonUk: 'Ця дія доступна лише у класичній грі' };
  }
}

function appendFortuneHistory(state: SmishnoState): SmishnoFortuneRecord[] {
  if (!state.fortuneQuestion || state.fortuneDrawnCards.length === 0) {
    return state.fortuneHistory;
  }
  const player = state.players.find((p) => p.id === state.fortunePlayerId);
  const record: SmishnoFortuneRecord = {
    id: `f-${state.roundNumber + 1}-${state.fortuneHistory.length}`,
    playerId: state.fortunePlayerId ?? '',
    nickname: player?.nickname ?? 'Гравець',
    question: state.fortuneQuestion,
    cards: [...state.fortuneDrawnCards],
  };
  return [record, ...state.fortuneHistory].slice(0, MAX_FORTUNE_HISTORY);
}

function applyFortuneDraw(state: SmishnoState): SmishnoState {
  const drawn = drawWhiteCard(state);
  const nextDrawnCards = drawn.card
    ? [...state.fortuneDrawnCards, drawn.card]
    : [...state.fortuneDrawnCards];
  const isComplete = nextDrawnCards.length >= SMISHNO_FORTUNE_DRAW_COUNT || drawn.card === null;

  return {
    ...state,
    rngSeed: drawn.nextSeed,
    whiteDeck: drawn.whiteDeck,
    whiteDiscard: drawn.whiteDiscard,
    fortuneDrawnCards: nextDrawnCards,
    phase: isComplete ? 'fortune_revealed' : 'fortune_draw',
  };
}

function applyFortuneNext(state: SmishnoState): SmishnoState {
  const nextHistory = appendFortuneHistory(state);
  const nextPlayerId = getNextActivePlayerId(state.players, state.fortunePlayerId);
  return {
    ...state,
    phase: 'fortune_ask',
    roundNumber: state.roundNumber + 1,
    fortunePlayerId: nextPlayerId,
    fortuneQuestion: null,
    fortuneDrawnCards: [],
    whiteDiscard: [...state.whiteDiscard, ...state.fortuneDrawnCards],
    fortuneHistory: nextHistory,
  };
}

function applyFortuneFinish(state: SmishnoState): SmishnoState {
  const nextHistory =
    state.phase === 'fortune_revealed' ? appendFortuneHistory(state) : state.fortuneHistory;
  const totalCount = nextHistory.length;
  return {
    ...state,
    phase: 'finished',
    fortuneHistory: nextHistory,
    whiteDiscard: [...state.whiteDiscard, ...state.fortuneDrawnCards],
    result: {
      status: 'draw',
      reasonUk: `Гадання завершено! Отримано передбачень: ${totalCount}.`,
    },
  };
}

export function applyFortuneMove(
  state: SmishnoState,
  _playerId: string,
  move: SmishnoMove,
): SmishnoState {
  switch (move.type) {
    case 'fortune_ask':
      return {
        ...state,
        phase: 'fortune_draw',
        fortuneQuestion: move.question.trim(),
        fortuneDrawnCards: [],
      };
    case 'fortune_draw':
      return applyFortuneDraw(state);
    case 'fortune_next':
      return applyFortuneNext(state);
    case 'fortune_finish':
      return applyFortuneFinish(state);
    default:
      return state;
  }
}
