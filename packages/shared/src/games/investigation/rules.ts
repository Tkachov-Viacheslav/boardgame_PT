import type {
  GameResult,
  MoveValidation,
  PlayerInfo,
  PlayerRemovedOutcome,
  RngFn,
  TurnTimerOption,
} from '../../types';
import { resolveInvestigationDeckForConfig, shuffleInvestigationCards } from './deck';
import {
  INVESTIGATION_SOLVE_POINTS,
  INVESTIGATION_YES_POINTS,
  type InvestigationCard,
  type InvestigationConfig,
  type InvestigationMove,
  type InvestigationPlayerState,
  type InvestigationState,
} from './types';

function roundHalf(value: number): number {
  return Math.max(0, Math.round(value * 2) / 2);
}

export function getNextClockwisePlayerId(activeIds: readonly string[], currentId: string): string {
  if (activeIds.length === 0) return currentId;
  const idx = activeIds.indexOf(currentId);
  if (idx === -1) return activeIds[0]!;
  return activeIds[(idx + 1) % activeIds.length]!;
}

function drawNextCard(
  deckQueue: readonly InvestigationCard[],
  usedCards: readonly InvestigationCard[],
  currentCard: InvestigationCard,
  rng: RngFn = Math.random,
): { nextCard: InvestigationCard; nextQueue: InvestigationCard[]; nextUsed: InvestigationCard[] } {
  const nextUsed = [...usedCards, currentCard];
  if (deckQueue.length > 0) {
    const [nextCard, ...rest] = deckQueue;
    return { nextCard: nextCard!, nextQueue: rest, nextUsed };
  }
  const reshuffled = shuffleInvestigationCards(nextUsed, rng);
  const [nextCard, ...rest] = reshuffled;
  return { nextCard: nextCard ?? currentCard, nextQueue: rest, nextUsed: [] };
}

function buildFinalResult(state: InvestigationState, reasonPrefix?: string): GameResult {
  const ranked = state.playerOrder
    .map((id) => state.players[id])
    .filter((p): p is InvestigationPlayerState => Boolean(p))
    .sort((a, b) => b.score - a.score || b.solvedCount - a.solvedCount || b.yesCount - a.yesCount);

  const top = ranked[0];
  const second = ranked[1];
  if (!top) {
    return { status: 'draw', reasonUk: reasonPrefix ?? 'Партію завершено' };
  }
  if (second && top.score === second.score && top.solvedCount === second.solvedCount) {
    return {
      status: 'draw',
      reasonUk: reasonPrefix
        ? `${reasonPrefix} — нічия (${top.score} балів)`
        : `Нічия за очками (${top.score} балів)`,
    };
  }
  return {
    status: 'win',
    winnerId: top.id,
    reasonUk: reasonPrefix
      ? `${reasonPrefix} — перемагає ${top.nickname} (${top.score} б.)`
      : `${top.nickname} перемагає з результатом ${top.score} б.!`,
  };
}

function checkTargetScoreReached(state: InvestigationState): GameResult | null {
  const { targetScore } = state.config;
  if (targetScore <= 0) return null;
  const reached = state.activePlayerIds.some((id) => (state.players[id]?.score ?? 0) >= targetScore);
  return reached ? buildFinalResult(state, `Досягнуто ціль у ${targetScore} б.`) : null;
}

export function createInitialInvestigationState(
  players: PlayerInfo[],
  config: InvestigationConfig,
  rng: RngFn = Math.random,
): InvestigationState {
  const deck = shuffleInvestigationCards(resolveInvestigationDeckForConfig(config), rng);
  const [firstCard, ...restQueue] = deck;
  const playerMap: Record<string, InvestigationPlayerState> = {};
  const playerOrder: string[] = [];

  for (const player of players) {
    playerOrder.push(player.id);
    playerMap[player.id] = {
      id: player.id,
      nickname: player.nickname,
      avatarSeed: player.avatarSeed,
      score: 0,
      solvedCount: 0,
      yesCount: 0,
      active: true,
    };
  }

  const leaderId = playerOrder[0]!;
  return {
    config,
    players: playerMap,
    playerOrder,
    activePlayerIds: [...playerOrder],
    leaderId,
    nextLeaderId: getNextClockwisePlayerId(playerOrder, leaderId),
    phase: 'investigating',
    revealReason: null,
    solverId: null,
    caseNumber: 1,
    currentCard: firstCard!,
    deckQueue: restQueue,
    usedCards: [],
    questions: [],
    questionSeq: 0,
    result: null,
  };
}

export function validateInvestigationMove(
  state: InvestigationState,
  playerId: string,
  move: InvestigationMove,
): MoveValidation {
  if (state.result !== null) {
    return { valid: false, reasonUk: 'Партія вже завершена' };
  }
  const actor = state.players[playerId];
  if (!actor || !actor.active) {
    return { valid: false, reasonUk: 'Ви не берете участь у поточній партії' };
  }

  const isLeader = playerId === state.leaderId;
  switch (move.type) {
    case 'ask_question':
      if (state.phase !== 'investigating') {
        return { valid: false, reasonUk: 'Запитання можна ставити лише під час розслідування' };
      }
      if (isLeader) {
        return { valid: false, reasonUk: 'Ведучий відповідає на запитання, а не ставить їх' };
      }
      return { valid: true };
    case 'answer_question':
      if (!isLeader || state.phase !== 'investigating') {
        return { valid: false, reasonUk: 'Лише ведучий може відповідати на запитання під час справи' };
      }
      if (!state.questions.some((q) => q.id === move.questionId)) {
        return { valid: false, reasonUk: 'Запитання не знайдено' };
      }
      return { valid: true };
    case 'award_clue':
      if (!isLeader || state.phase !== 'investigating') {
        return { valid: false, reasonUk: 'Лише ведучий може нараховувати бали за догадки' };
      }
      if (move.playerId === state.leaderId || !state.players[move.playerId]?.active) {
        return { valid: false, reasonUk: 'Оберіть активного детектива' };
      }
      return { valid: true };
    case 'mark_solved':
      if (!isLeader || state.phase !== 'investigating') {
        return { valid: false, reasonUk: 'Лише ведучий може зафіксувати розгадку' };
      }
      if (move.solverId === state.leaderId || !state.players[move.solverId]?.active) {
        return { valid: false, reasonUk: 'Оберіть детектива, який розкрив справу' };
      }
      return { valid: true };
    case 'give_up':
      if (!isLeader || state.phase !== 'investigating') {
        return { valid: false, reasonUk: 'Лише ведучий може відкрити розгадку' };
      }
      return { valid: true };
    case 'replace_card':
      if (!isLeader || state.phase !== 'investigating') {
        return { valid: false, reasonUk: 'Лише ведучий може замінити справу' };
      }
      if (state.deckQueue.length === 0 && state.usedCards.length === 0) {
        return { valid: false, reasonUk: 'У колоді зараз лише одна справа — додайте картки у cards.json' };
      }
      return { valid: true };
    case 'next_case':
      if (state.phase !== 'revealed') {
        return { valid: false, reasonUk: 'Спочатку завершіть поточну справу' };
      }
      if (!isLeader && playerId !== state.nextLeaderId) {
        return { valid: false, reasonUk: 'Перейти до наступної справи може ведучий або новий ведучий' };
      }
      return { valid: true };
    case 'finish_game':
      if (!isLeader) {
        return { valid: false, reasonUk: 'Завершити партію може лише ведучий' };
      }
      return { valid: true };
  }
}

function applyAnswerQuestion(
  state: InvestigationState,
  questionId: string,
  verdict: InvestigationMove & { type: 'answer_question' } extends { verdict: infer V } ? V : never,
): InvestigationState {
  const target = state.questions.find((q) => q.id === questionId);
  if (!target || target.verdict === verdict) return state;

  const wasYes = target.verdict === 'yes';
  const isYes = verdict === 'yes';
  const nextPlayers = { ...state.players };
  const author = nextPlayers[target.authorId];

  if (author && wasYes !== isYes) {
    const delta = isYes ? INVESTIGATION_YES_POINTS : -INVESTIGATION_YES_POINTS;
    nextPlayers[target.authorId] = {
      ...author,
      score: roundHalf(author.score + delta),
      yesCount: Math.max(0, author.yesCount + (isYes ? 1 : -1)),
    };
  }

  return {
    ...state,
    players: nextPlayers,
    questions: state.questions.map((q) => (q.id === questionId ? { ...q, verdict } : q)),
  };
}

function applyMarkSolved(state: InvestigationState, solverId: string): InvestigationState {
  const solver = state.players[solverId];
  if (!solver) return state;

  const nextPlayers: Record<string, InvestigationPlayerState> = {
    ...state.players,
    [solverId]: {
      ...solver,
      score: roundHalf(solver.score + INVESTIGATION_SOLVE_POINTS),
      solvedCount: solver.solvedCount + 1,
    },
  };

  const revealedState: InvestigationState = {
    ...state,
    players: nextPlayers,
    phase: 'revealed',
    revealReason: 'solved',
    solverId,
    nextLeaderId: solverId,
  };

  const result = checkTargetScoreReached(revealedState);
  return result ? { ...revealedState, result } : revealedState;
}

export function applyInvestigationMove(
  state: InvestigationState,
  playerId: string,
  move: InvestigationMove,
): InvestigationState {
  switch (move.type) {
    case 'ask_question': {
      const seq = state.questionSeq + 1;
      const author = state.players[playerId]!;
      return {
        ...state,
        questionSeq: seq,
        questions: [
          ...state.questions,
          {
            id: `q-${state.caseNumber}-${seq}`,
            authorId: playerId,
            authorNickname: author.nickname,
            text: move.text,
            verdict: null,
            createdSeq: seq,
          },
        ],
      };
    }
    case 'answer_question':
      return applyAnswerQuestion(state, move.questionId, move.verdict);
    case 'award_clue': {
      const target = state.players[move.playerId]!;
      return {
        ...state,
        players: {
          ...state.players,
          [move.playerId]: {
            ...target,
            score: roundHalf(target.score + move.delta),
            yesCount: Math.max(0, target.yesCount + (move.delta > 0 ? 1 : -1)),
          },
        },
      };
    }
    case 'mark_solved':
      return applyMarkSolved(state, move.solverId);
    case 'give_up':
      return {
        ...state,
        phase: 'revealed',
        revealReason: 'gave_up',
        solverId: null,
        nextLeaderId: getNextClockwisePlayerId(state.activePlayerIds, state.leaderId),
      };
    case 'replace_card': {
      const { nextCard, nextQueue, nextUsed } = drawNextCard(
        state.deckQueue,
        state.usedCards,
        state.currentCard,
      );
      return {
        ...state,
        currentCard: nextCard,
        deckQueue: nextQueue,
        usedCards: nextUsed,
        questions: [],
      };
    }
    case 'next_case': {
      const targetResult = checkTargetScoreReached(state);
      if (targetResult) {
        return { ...state, result: targetResult };
      }
      const { nextCard, nextQueue, nextUsed } = drawNextCard(
        state.deckQueue,
        state.usedCards,
        state.currentCard,
      );
      const nextLeader = state.activePlayerIds.includes(state.nextLeaderId)
        ? state.nextLeaderId
        : getNextClockwisePlayerId(state.activePlayerIds, state.leaderId);
      return {
        ...state,
        leaderId: nextLeader,
        nextLeaderId: getNextClockwisePlayerId(state.activePlayerIds, nextLeader),
        phase: 'investigating',
        revealReason: null,
        solverId: null,
        caseNumber: state.caseNumber + 1,
        currentCard: nextCard,
        deckQueue: nextQueue,
        usedCards: nextUsed,
        questions: [],
      };
    }
    case 'finish_game':
      return {
        ...state,
        phase: 'revealed',
        result: buildFinalResult(state, 'Партію завершено'),
      };
  }
}

export function handleInvestigationPlayerRemoved(
  state: InvestigationState,
  playerId: string,
): PlayerRemovedOutcome<InvestigationState> {
  const existing = state.players[playerId];
  if (!existing || !existing.active) {
    return { nextState: state };
  }

  const nextActive = state.activePlayerIds.filter((id) => id !== playerId);
  const nextPlayers: Record<string, InvestigationPlayerState> = {
    ...state.players,
    [playerId]: { ...existing, active: false },
  };

  if (nextActive.length < 2) {
    const remainingId = nextActive[0];
    const remaining = remainingId ? nextPlayers[remainingId] : null;
    const result: GameResult = remaining
      ? {
          status: 'win',
          winnerId: remaining.id,
          loserId: playerId,
          reasonUk: `${existing.nickname} вийшов — перемагає ${remaining.nickname}`,
        }
      : { status: 'draw', reasonUk: 'Недостатньо активних гравців для продовження' };
    return {
      nextState: { ...state, players: nextPlayers, activePlayerIds: nextActive, result },
      noticeUk: result.reasonUk,
    };
  }

  const leaderId =
    state.leaderId === playerId
      ? getNextClockwisePlayerId(state.activePlayerIds, playerId)
      : state.leaderId;
  const resolvedLeader = nextActive.includes(leaderId) ? leaderId : nextActive[0]!;
  const nextLeaderId =
    state.nextLeaderId === playerId
      ? getNextClockwisePlayerId(nextActive, resolvedLeader)
      : state.nextLeaderId;

  return {
    nextState: {
      ...state,
      players: nextPlayers,
      activePlayerIds: nextActive,
      leaderId: resolvedLeader,
      nextLeaderId: nextActive.includes(nextLeaderId)
        ? nextLeaderId
        : getNextClockwisePlayerId(nextActive, resolvedLeader),
    },
    noticeUk:
      state.leaderId === playerId
        ? `${existing.nickname} вийшов — новим ведучим стає ${nextPlayers[resolvedLeader]?.nickname}`
        : `${existing.nickname} покинув розслідування`,
  };
}

export function getInvestigationTimerDurationMs(
  config: InvestigationConfig,
  state: InvestigationState,
  _defaultTurnTimerSec: TurnTimerOption,
): number {
  if (state.phase !== 'investigating' || config.caseTimerSec <= 0) {
    return 0;
  }
  return config.caseTimerSec * 1000;
}

export function shouldPreserveInvestigationTimer(
  previousState: InvestigationState,
  nextState: InvestigationState,
): boolean {
  return (
    previousState.phase === 'investigating' &&
    nextState.phase === 'investigating' &&
    previousState.caseNumber === nextState.caseNumber &&
    previousState.currentCard.id === nextState.currentCard.id
  );
}
