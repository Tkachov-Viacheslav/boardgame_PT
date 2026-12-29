import { getActiveCitiesDictionary } from './dictionary';
import type { CitiesState, CitiesView } from './types';

export function getCitiesView(state: CitiesState, viewerId: string | null): CitiesView {
  const activePlayer = state.players[state.activePlayerIndex] ?? null;
  const activePlayerId = !state.result && activePlayer ? activePlayer.id : null;
  const me = viewerId ? state.players.find((p) => p.id === viewerId) ?? null : null;

  return {
    config: state.config,
    players: state.players,
    activePlayerId,
    requiredLetter: state.requiredLetter,
    history: state.history,
    totalCitiesNamed: state.history.length,
    isMyTurn: Boolean(activePlayerId && viewerId && activePlayerId === viewerId),
    myPlayerId: me?.id ?? null,
    myLivesLeft: me?.livesLeft ?? null,
    dictionarySize: getActiveCitiesDictionary().size,
    result: state.result,
  };
}
