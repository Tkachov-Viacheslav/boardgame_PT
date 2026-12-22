import type { MoveValidation } from '../../types';
import {
  buildClassicResult,
  countVotesByEntry,
  findPlayerById,
  getActivePlayers,
  getEligibleVoters,
  getNextActivePlayerId,
  refillHandsToSize,
} from './helpers';
import { nextRandomInt, rollDieWithSeed, shuffleWithSeed } from './rng';
import {
  SMISHNO_HAND_SIZE,
  SMISHNO_HOST_SUBMIT_MAX_PLAYERS,
  type SmishnoDicePair,
  type SmishnoMove,
  type SmishnoState,
  type SmishnoTableEntry,
} from './types';

function validateVoteMove(state: SmishnoState, playerId: string, entryId: string): MoveValidation {
  if (state.phase !== 'voting') {
    return { valid: false, reasonUk: 'Зараз не етап голосування' };
  }
  if (!state.votingCandidates.includes(entryId)) {
    return { valid: false, reasonUk: 'Ця картка не бере участь у поточному голосуванні' };
  }
  if (playerId in state.votes) {
    return { valid: false, reasonUk: 'Ви вже проголосували у цьому раунді' };
  }
  const entry = state.tableEntries.find((item) => item.entryId === entryId);
  if (!entry) {
    return { valid: false, reasonUk: 'Варіант не знайдено' };
  }
  if (entry.authorId === playerId) {
    return { valid: false, reasonUk: 'Не можна голосувати за власну картку' };
  }
  return { valid: true };
}

export function validateClassicMove(
  state: SmishnoState,
  playerId: string,
  move: SmishnoMove,
): MoveValidation {
  const player = findPlayerById(state.players, playerId);
  if (!player) {
    return { valid: false, reasonUk: 'Гравця не знайдено серед активних учасників' };
  }

  switch (move.type) {
    case 'roll_dice':
      if (state.phase !== 'dice_roll') return { valid: false, reasonUk: 'Жеребкування вже завершено' };
      if (!state.diceContenders.includes(playerId)) return { valid: false, reasonUk: 'Ви не берете участь у перекиданні' };
      if (state.diceRolls[playerId] !== null) return { valid: false, reasonUk: 'Ви вже кинули кубики' };
      return { valid: true };
    case 'draw_black':
      if (state.phase !== 'draw_black') return { valid: false, reasonUk: 'Зараз не черга тягнути чорну картку' };
      if (state.hostPlayerId !== playerId) return { valid: false, reasonUk: 'Лише ведучий тягне чорну картку' };
      if (state.blackDeck.length === 0) return { valid: false, reasonUk: 'У колоді не лишилося чорних карток' };
      return { valid: true };
    case 'submit_white':
      if (state.phase !== 'submitting') return { valid: false, reasonUk: 'Прийом відповідей вже закрито' };
      if (!state.submittingPlayerIds.includes(playerId)) return { valid: false, reasonUk: 'Ведучий пропускає подання при 6+ гравцях' };
      if (playerId in state.submissions) return { valid: false, reasonUk: 'Ви вже подали картку в цьому раунді' };
      if (!player.hand.some((c) => c.id === move.cardId)) return { valid: false, reasonUk: 'Цієї картки немає у вашій руці' };
      return { valid: true };
    case 'reveal_entry': {
      if (state.phase !== 'revealing') return { valid: false, reasonUk: 'Зараз не етап відкриття відповідей' };
      if (state.hostPlayerId !== playerId) return { valid: false, reasonUk: 'Відкривати картки може лише ведучий' };
      const target = state.tableEntries.find((e) => e.entryId === move.entryId);
      if (!target) return { valid: false, reasonUk: 'Картку на столі не знайдено' };
      if (target.revealed) return { valid: false, reasonUk: 'Цю картку вже відкрито' };
      return { valid: true };
    }
    case 'cast_vote':
      return validateVoteMove(state, playerId, move.entryId);
    case 'next_round':
      if (state.phase !== 'round_result') return { valid: false, reasonUk: 'Раунд ще не завершено' };
      if (state.hostPlayerId !== playerId) return { valid: false, reasonUk: 'Новий раунд починає ведучий' };
      return { valid: true };
    default:
      return { valid: false, reasonUk: 'Ця дія доступна лише у режимі «Гадання»' };
  }
}

export function resolveDiceRollRound(state: SmishnoState): SmishnoState {
  const allRolled = state.diceContenders.every((id) => state.diceRolls[id] !== null);
  if (!allRolled) return state;

  let maxSum = -1;
  const sums = new Map<string, number>();
  for (const id of state.diceContenders) {
    const roll = state.diceRolls[id];
    if (!roll) continue;
    const total = roll[0] + roll[1];
    sums.set(id, total);
    if (total > maxSum) maxSum = total;
  }

  const leaders = state.diceContenders.filter((id) => sums.get(id) === maxSum);
  if (leaders.length === 1) {
    const winnerId = leaders[0]!;
    const winnerName = findPlayerById(state.players, winnerId)?.nickname ?? 'Гравець';
    return {
      ...state,
      phase: 'draw_black',
      hostPlayerId: winnerId,
      previousDiceRolls: { ...state.diceRolls },
      diceNoticeUk: `${winnerName} викидає ${maxSum} і стає першим ведучим!`,
    };
  }

  const nextRolls: Record<string, SmishnoDicePair | null> = {};
  for (const id of leaders) {
    nextRolls[id] = null;
  }
  return {
    ...state,
    diceRound: state.diceRound + 1,
    diceContenders: leaders,
    previousDiceRolls: { ...state.diceRolls },
    diceRolls: nextRolls,
    diceNoticeUk: `Нічия (${maxSum})! Перекидають лише лідери.`,
  };
}

function applyRollDice(state: SmishnoState, playerId: string): SmishnoState {
  const first = rollDieWithSeed(state.rngSeed);
  const second = rollDieWithSeed(first.nextSeed);
  const nextState: SmishnoState = {
    ...state,
    rngSeed: second.nextSeed,
    diceRolls: {
      ...state.diceRolls,
      [playerId]: [first.die, second.die],
    },
  };
  return resolveDiceRollRound(nextState);
}

function applyDrawBlack(state: SmishnoState): SmishnoState {
  const blackCard = state.blackDeck[0]!;
  const active = getActivePlayers(state.players);
  const hostSubmits = active.length <= SMISHNO_HOST_SUBMIT_MAX_PLAYERS;
  const submittingPlayerIds = active
    .filter((p) => hostSubmits || p.id !== state.hostPlayerId)
    .map((p) => p.id);

  return {
    ...state,
    phase: 'submitting',
    roundNumber: state.roundNumber + 1,
    blackDeck: state.blackDeck.slice(1),
    currentBlackCard: blackCard,
    submittingPlayerIds,
    submissions: {},
    tableEntries: [],
    focusedEntryId: null,
    votes: {},
    votingCandidates: [],
    previousVoteCounts: null,
    voteNoticeUk: null,
  };
}

export function transitionSubmissionsToRevealing(state: SmishnoState): SmishnoState {
  const allSubmitted = state.submittingPlayerIds.every((id) => id in state.submissions);
  if (!allSubmitted) return state;

  const rawEntries = state.submittingPlayerIds.map((authorId) => ({
    authorId,
    card: state.submissions[authorId]!,
  }));
  const shuffled = shuffleWithSeed(rawEntries, state.rngSeed);
  const tableEntries: SmishnoTableEntry[] = shuffled.items.map((item, idx) => ({
    entryId: `r${state.roundNumber}-e${idx}`,
    authorId: item.authorId,
    card: item.card,
    revealed: false,
  }));

  return {
    ...state,
    rngSeed: shuffled.nextSeed,
    phase: 'revealing',
    submissions: {},
    tableEntries,
    focusedEntryId: null,
  };
}

function applySubmitWhite(state: SmishnoState, playerId: string, cardId: string): SmishnoState {
  const player = findPlayerById(state.players, playerId)!;
  const chosenCard = player.hand.find((c) => c.id === cardId)!;
  const nextPlayers = state.players.map((p) =>
    p.id === playerId ? { ...p, hand: p.hand.filter((c) => c.id !== cardId) } : p,
  );
  return transitionSubmissionsToRevealing({
    ...state,
    players: nextPlayers,
    submissions: { ...state.submissions, [playerId]: chosenCard },
  });
}

function applyRevealEntry(state: SmishnoState, entryId: string): SmishnoState {
  const tableEntries = state.tableEntries.map((entry) =>
    entry.entryId === entryId ? { ...entry, revealed: true } : entry,
  );
  const allRevealed = tableEntries.every((entry) => entry.revealed);

  return {
    ...state,
    phase: allRevealed ? 'voting' : 'revealing',
    tableEntries,
    focusedEntryId: allRevealed ? null : entryId,
    voteRound: allRevealed ? 1 : state.voteRound,
    votingCandidates: allRevealed ? tableEntries.map((e) => e.entryId) : state.votingCandidates,
    votes: allRevealed ? {} : state.votes,
    previousVoteCounts: null,
    voteNoticeUk: null,
  };
}

function finishClassicRound(
  state: SmishnoState,
  winnerEntryId: string,
  counts: Record<string, number>,
  resolutionUk: string,
): SmishnoState {
  const winnerEntry = state.tableEntries.find((e) => e.entryId === winnerEntryId)!;
  const blackCard = state.currentBlackCard!;
  const winnerPlayer = state.players.find((p) => p.id === winnerEntry.authorId);
  const winnerNickname = winnerPlayer?.nickname ?? 'Гравець';

  const updatedPlayers = state.players.map((player) =>
    player.id === winnerEntry.authorId
      ? {
          ...player,
          score: player.score + 1,
          wonBlackCards: [...player.wonBlackCards, blackCard],
        }
      : player,
  );

  const summary = {
    roundNumber: state.roundNumber,
    blackCard,
    winnerId: winnerEntry.authorId,
    winnerNickname,
    winnerEntryId,
    resolutionUk,
    entries: state.tableEntries.map((entry) => {
      const author = state.players.find((p) => p.id === entry.authorId);
      return {
        entryId: entry.entryId,
        authorId: entry.authorId,
        authorNickname: author?.nickname ?? 'Гравець',
        card: entry.card,
        voteCount: counts[entry.entryId] ?? 0,
      };
    }),
  };

  const withDiscard: SmishnoState = {
    ...state,
    players: updatedPlayers,
    whiteDiscard: [...state.whiteDiscard, ...state.tableEntries.map((e) => e.card)],
    lastRoundSummary: summary,
  };
  const winnerNewScore = (winnerPlayer?.score ?? 0) + 1;
  const refilled = refillHandsToSize(withDiscard, SMISHNO_HAND_SIZE);
  const nextHostPlayerId =
    winnerPlayer && !winnerPlayer.removed
      ? winnerEntry.authorId
      : (getNextActivePlayerId(refilled.players, winnerEntry.authorId) ?? winnerEntry.authorId);

  if (state.config.endMode === 'target_score' && winnerNewScore >= state.config.targetScore) {
    return {
      ...refilled,
      phase: 'finished',
      hostPlayerId: nextHostPlayerId,
      result: {
        status: 'win',
        winnerId: winnerEntry.authorId,
        reasonUk: `${winnerNickname} першим(ою) зібрав(ла) ${winnerNewScore} чорних карток!`,
      },
    };
  }

  if (refilled.blackDeck.length === 0) {
    return {
      ...refilled,
      phase: 'finished',
      hostPlayerId: nextHostPlayerId,
      result: buildClassicResult(refilled.players, 'Усі чорні картки зіграно'),
    };
  }

  return {
    ...refilled,
    phase: 'round_result',
    hostPlayerId: nextHostPlayerId,
  };
}

export function resolveVotingIfComplete(state: SmishnoState): SmishnoState {
  const eligibleVoters = getEligibleVoters(state, state.votingCandidates);
  if (eligibleVoters.length === 0 && state.tableEntries.length > 0) {
    const fallback = state.tableEntries[0]!;
    return finishClassicRound(state, fallback.entryId, { [fallback.entryId]: 0 }, 'Переможця визначено автоматично');
  }
  const allVoted = eligibleVoters.every((id) => id in state.votes);
  if (!allVoted) return state;

  const counts = countVotesByEntry(state.votingCandidates, state.votes);
  const maxVotes = Math.max(...state.votingCandidates.map((id) => counts[id] ?? 0));
  const topIds = state.votingCandidates.filter((id) => (counts[id] ?? 0) === maxVotes);

  if (topIds.length === 1) {
    const winnerId = topIds[0]!;
    const winnerAuthor = state.players.find(
      (p) => p.id === state.tableEntries.find((e) => e.entryId === winnerId)?.authorId,
    );
    return finishClassicRound(
      state,
      winnerId,
      counts,
      `${winnerAuthor?.nickname ?? 'Гравець'} перемагає за голосами (${maxVotes})`,
    );
  }

  if (state.voteRound === 1) {
    return {
      ...state,
      voteRound: 2,
      previousVoteCounts: counts,
      votingCandidates: topIds,
      votes: {},
      voteNoticeUk: `Нічия по ${maxVotes} гол.! Переголосування лише між лідерами.`,
    };
  }

  const pick = nextRandomInt(state.rngSeed, topIds.length);
  const luckyEntryId = topIds[pick.value]!;
  return finishClassicRound(
    { ...state, rngSeed: pick.nextSeed },
    luckyEntryId,
    counts,
    'Після повторної нічиєї переможця серед лідерів визначив жереб',
  );
}

function applyCastVote(state: SmishnoState, playerId: string, entryId: string): SmishnoState {
  return resolveVotingIfComplete({
    ...state,
    votes: { ...state.votes, [playerId]: entryId },
  });
}

function applyNextRound(state: SmishnoState): SmishnoState {
  return {
    ...state,
    phase: 'draw_black',
    currentBlackCard: null,
    submittingPlayerIds: [],
    submissions: {},
    tableEntries: [],
    focusedEntryId: null,
    voteRound: 1,
    votingCandidates: [],
    votes: {},
    previousVoteCounts: null,
    voteNoticeUk: null,
  };
}

export function applyClassicMove(
  state: SmishnoState,
  playerId: string,
  move: SmishnoMove,
): SmishnoState {
  switch (move.type) {
    case 'roll_dice':
      return applyRollDice(state, playerId);
    case 'draw_black':
      return applyDrawBlack(state);
    case 'submit_white':
      return applySubmitWhite(state, playerId, move.cardId);
    case 'reveal_entry':
      return applyRevealEntry(state, move.entryId);
    case 'cast_vote':
      return applyCastVote(state, playerId, move.entryId);
    case 'next_round':
      return applyNextRound(state);
    default:
      return state;
  }
}
