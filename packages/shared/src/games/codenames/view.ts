import type { ParticipantRole } from '../../types';
import type {
  ClientCard,
  CodenamesConfig,
  CodenamesState,
  CodenamesView,
} from './types';

export function sanitizeCodenamesConfig(config: CodenamesConfig): { packs: string[] } {
  return {
    packs: config.packs.length > 0 ? [...config.packs] : ['base'],
  };
}

export function updateCodenamesConfigOnMatchEnd(
  config: CodenamesConfig,
  lastState?: CodenamesState | null,
): CodenamesConfig {
  if (!lastState) return config;
  return {
    ...config,
    usedWords: [...lastState.usedWords],
  };
}

export function getCodenamesView(
  state: CodenamesState,
  viewerId: string,
  role: ParticipantRole,
): CodenamesView {
  const viewer =
    role === 'player' ? state.players.find((p) => p.id === viewerId) : undefined;
  const canSeeAllRoles =
    state.phase === 'GAME_OVER' || viewer?.role === 'spymaster';

  const cards: ClientCard[] = state.cards.map((card) => ({
    id: card.id,
    word: card.word,
    role: card.isRevealed || canSeeAllRoles ? card.role : 'hidden',
    isRevealed: card.isRevealed,
    markedByIds: state.marks[card.id] ?? [],
  }));

  return {
    phase: state.phase,
    startingTeam: state.startingTeam,
    activeTeam: state.activeTeam,
    cards,
    players: state.players,
    viewerTeam: viewer?.team ?? null,
    viewerRole: viewer?.role ?? null,
    currentClue: state.currentClue,
    remainingGuesses: state.remainingGuesses,
    guessesMadeThisTurn: state.guessesMadeThisTurn,
    redRemaining: state.redRemaining,
    blueRemaining: state.blueRemaining,
    packs: state.packs,
    winnerTeam: state.winnerTeam,
    history: state.history,
    result: state.result,
  };
}
