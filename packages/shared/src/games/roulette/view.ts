import type { ParticipantRole } from '../../types';
import { ROULETTE_ROUNDS, type RouletteState, type RouletteView } from './types';

export function getRouletteView(state: RouletteState, viewerId: string, role: ParticipantRole): RouletteView {
  return {
    players: state.players.map((player) => ({
      ...player,
      isActiveTurn: state.result === null && state.activePlayerId === player.id,
      hasActed: state.actedPlayerIds.includes(player.id),
    })),
    round: state.round,
    totalRounds: ROULETTE_ROUNDS,
    activePlayerId: state.activePlayerId,
    bets: state.bets.map((bet) => ({ ...bet })),
    actedPlayerIds: [...state.actedPlayerIds],
    history: state.history.map((spin) => ({ ...spin, bets: spin.bets.map((bet) => ({ ...bet })) })),
    canBet: role === 'player' && state.result === null && state.activePlayerId === viewerId,
    result: state.result ? { ...state.result } : null,
  };
}
