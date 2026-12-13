import type { ParticipantRole } from '../../types';
import { countVotesByEntry, getActivePlayers, getEligibleVoters } from './helpers';
import {
  SMISHNO_HOST_SUBMIT_MAX_PLAYERS,
  type SmishnoPlayerView,
  type SmishnoState,
  type SmishnoTableEntryView,
  type SmishnoView,
} from './types';

function buildPlayerViews(state: SmishnoState, eligibleVoters: Set<string>): SmishnoPlayerView[] {
  const contenders = new Set(state.diceContenders);
  const submittingSet = new Set(state.submittingPlayerIds);

  return state.players.map((player) => ({
    id: player.id,
    nickname: player.nickname,
    avatarSeed: player.avatarSeed,
    score: player.score,
    removed: player.removed,
    isHost: state.hostPlayerId === player.id,
    diceRoll: state.diceRolls[player.id] ?? null,
    isDiceContender: state.phase === 'dice_roll' && contenders.has(player.id),
    hasSubmitted: player.id in state.submissions,
    needsToSubmit: state.phase === 'submitting' && submittingSet.has(player.id),
    hasVoted: player.id in state.votes,
    needsToVote: state.phase === 'voting' && eligibleVoters.has(player.id),
  }));
}

function buildTableEntryViews(
  state: SmishnoState,
  viewerId: string,
  isPlayer: boolean,
): SmishnoTableEntryView[] {
  const revealAuthors = state.phase === 'round_result' || state.phase === 'finished';
  const candidateSet = new Set(state.votingCandidates);
  const counts = revealAuthors ? countVotesByEntry(state.votingCandidates, state.votes) : null;
  const winnerEntryId = state.lastRoundSummary?.winnerEntryId ?? null;

  return state.tableEntries.map((entry) => {
    const author = revealAuthors ? state.players.find((p) => p.id === entry.authorId) : undefined;
    return {
      entryId: entry.entryId,
      revealed: entry.revealed,
      card: entry.revealed ? entry.card : null,
      authorId: revealAuthors ? entry.authorId : null,
      authorNickname: author ? author.nickname : null,
      isMine: isPlayer && entry.authorId === viewerId,
      isCandidate: state.phase === 'voting' ? candidateSet.has(entry.entryId) : true,
      voteCount: counts ? (counts[entry.entryId] ?? 0) : null,
      isWinner: revealAuthors && winnerEntryId === entry.entryId,
    };
  });
}

export function getSmishnoView(
  state: SmishnoState,
  viewerId: string,
  role: ParticipantRole,
): SmishnoView {
  const isPlayer = role === 'player';
  const viewer = isPlayer ? state.players.find((p) => p.id === viewerId && !p.removed) : undefined;
  const canAct = Boolean(viewer) && state.result === null;
  const eligibleVoterIds =
    state.phase === 'voting' ? getEligibleVoters(state, state.votingCandidates) : [];
  const eligibleVoterSet = new Set(eligibleVoterIds);
  const activeCount = getActivePlayers(state.players).length;
  const isHost = canAct && state.hostPlayerId === viewerId;
  const isFortuneTurn = canAct && state.fortunePlayerId === viewerId;

  return {
    mode: state.config.mode,
    endMode: state.config.endMode,
    targetScore:
      state.config.mode === 'classic' && state.config.endMode === 'target_score'
        ? state.config.targetScore
        : null,
    phase: state.phase,
    roundNumber: state.roundNumber,
    hostPlayerId: state.hostPlayerId,
    hostParticipatesInSubmit: activeCount <= SMISHNO_HOST_SUBMIT_MAX_PLAYERS,
    players: buildPlayerViews(state, eligibleVoterSet),
    blackDeckRemaining: state.blackDeck.length,
    whiteDeckRemaining: state.whiteDeck.length,
    currentBlackCard: state.currentBlackCard,
    diceRound: state.diceRound,
    diceNoticeUk: state.diceNoticeUk,
    previousDiceRolls: state.previousDiceRolls,
    tableEntries: buildTableEntryViews(state, viewerId, isPlayer),
    focusedEntryId: state.focusedEntryId,
    voteRound: state.voteRound,
    voteNoticeUk: state.voteNoticeUk,
    previousVoteCounts: state.previousVoteCounts,
    lastRoundSummary: state.lastRoundSummary,
    myHand: viewer ? viewer.hand : [],
    mySubmittedCardId: isPlayer ? (state.submissions[viewerId]?.id ?? null) : null,
    myVotedEntryId: isPlayer ? (state.votes[viewerId] ?? null) : null,
    fortunePlayerId: state.fortunePlayerId,
    fortuneQuestion: state.fortuneQuestion,
    fortuneDrawnCards: state.fortuneDrawnCards,
    fortuneHistory: state.fortuneHistory,
    canRollDice:
      canAct &&
      state.phase === 'dice_roll' &&
      state.diceContenders.includes(viewerId) &&
      state.diceRolls[viewerId] === null,
    canDrawBlack: isHost && state.phase === 'draw_black' && state.blackDeck.length > 0,
    canSubmitWhite:
      canAct &&
      state.phase === 'submitting' &&
      state.submittingPlayerIds.includes(viewerId) &&
      !(viewerId in state.submissions),
    canRevealEntry:
      isHost && state.phase === 'revealing' && state.tableEntries.some((e) => !e.revealed),
    canCastVote:
      canAct &&
      state.phase === 'voting' &&
      eligibleVoterSet.has(viewerId) &&
      !(viewerId in state.votes),
    canNextRound: isHost && state.phase === 'round_result',
    canFortuneAsk: isFortuneTurn && state.phase === 'fortune_ask',
    canFortuneDraw: isFortuneTurn && state.phase === 'fortune_draw',
    canFortuneNext: isFortuneTurn && state.phase === 'fortune_revealed',
    canFortuneFinish:
      isFortuneTurn && (state.phase === 'fortune_ask' || state.phase === 'fortune_revealed'),
    result: state.result,
  };
}
