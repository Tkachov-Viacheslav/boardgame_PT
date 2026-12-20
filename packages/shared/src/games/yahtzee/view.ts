import type { ParticipantRole } from '../../types';
import {
  calculateYahtzeeCategoryScore,
  detectYahtzeeComboBadgeUk,
  doesRollEarnYahtzeeBonus,
  getAvailableYahtzeeCategories,
} from './scoring';
import {
  YAHTZEE_MAX_ROLLS,
  YAHTZEE_TOTAL_ROUNDS,
  type YahtzeeCategory,
  type YahtzeeState,
  type YahtzeeView,
} from './types';

export function getYahtzeeView(
  state: YahtzeeState,
  viewerId: string,
  role: ParticipantRole,
): YahtzeeView {
  const isPlaying = state.result === null;
  const isMyTurn = isPlaying && role === 'player' && state.activePlayerId === viewerId;
  const activePlayer = state.activePlayerId
    ? state.players.find((p) => p.id === state.activePlayerId && !p.isRemoved)
    : undefined;

  const rollsLeft = Math.max(0, YAHTZEE_MAX_ROLLS - state.rollsUsed);
  const hasRolled = state.rollsUsed > 0;
  const allHeld = state.held.every(Boolean);

  const availableCategories =
    activePlayer && isPlaying
      ? getAvailableYahtzeeCategories(activePlayer.scores, state.config)
      : [];

  const potentialScores: Partial<Record<YahtzeeCategory, number>> = {};
  if (activePlayer && isPlaying && hasRolled) {
    for (const cat of availableCategories) {
      potentialScores[cat] = calculateYahtzeeCategoryScore(
        cat,
        state.dice,
        activePlayer.scores,
        state.config,
      );
    }
  }

  const potentialYahtzeeBonus = Boolean(
    activePlayer &&
      isPlaying &&
      hasRolled &&
      doesRollEarnYahtzeeBonus(state.dice, activePlayer.scores, state.config),
  );

  return {
    config: state.config,
    players: state.players.map((p) => ({
      ...p,
      scores: { ...p.scores },
    })),
    activePlayerId: state.activePlayerId,
    round: state.round,
    totalRounds: YAHTZEE_TOTAL_ROUNDS,
    turnNumber: state.turnNumber,
    rollsUsed: state.rollsUsed,
    rollsLeft,
    rollSeq: state.rollSeq,
    rolledMask: [...state.rolledMask],
    dice: [...state.dice],
    held: [...state.held],
    canRoll: isMyTurn && rollsLeft > 0 && (!hasRolled || !allHeld),
    canToggleHold: isMyTurn && hasRolled && rollsLeft > 0,
    canScore: isMyTurn && hasRolled && availableCategories.length > 0,
    availableCategories,
    potentialScores,
    potentialYahtzeeBonus,
    comboBadgeUk: hasRolled ? detectYahtzeeComboBadgeUk(state.dice) : null,
    lastActionUk: state.lastActionUk,
    lastScored: state.lastScored ? { ...state.lastScored } : null,
    result: state.result ? { ...state.result } : null,
  };
}
