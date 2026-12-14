import type { ParticipantRole } from '../../types';
import type { InvestigationPlayerView, InvestigationState, InvestigationView } from './types';

export function getInvestigationView(
  state: InvestigationState,
  viewerId: string,
  _role: ParticipantRole,
): InvestigationView {
  const isMeLeader = viewerId === state.leaderId;
  const isMeNextLeader = viewerId === state.nextLeaderId;
  const canSeeAnswer = isMeLeader || state.phase === 'revealed' || state.result !== null;

  const players: InvestigationPlayerView[] = state.playerOrder
    .map((id) => state.players[id])
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => ({
      id: p.id,
      nickname: p.nickname,
      avatarSeed: p.avatarSeed,
      score: p.score,
      solvedCount: p.solvedCount,
      yesCount: p.yesCount,
      active: p.active,
      isLeader: p.id === state.leaderId,
      isNextLeader: p.id === state.nextLeaderId,
    }));

  return {
    config: state.config,
    phase: state.phase,
    revealReason: state.revealReason,
    caseNumber: state.caseNumber,
    remainingCards: state.deckQueue.length,
    totalCards: state.deckQueue.length + state.usedCards.length + 1,
    leaderId: state.leaderId,
    nextLeaderId: state.nextLeaderId,
    solverId: state.solverId,
    isMeLeader,
    isMeNextLeader,
    card: {
      id: state.currentCard.id,
      title: state.currentCard.title,
      question: state.currentCard.question,
      answer: canSeeAnswer ? state.currentCard.answer : null,
    },
    questions: state.questions.map((q) => ({ ...q })),
    players,
    result: state.result,
  };
}
