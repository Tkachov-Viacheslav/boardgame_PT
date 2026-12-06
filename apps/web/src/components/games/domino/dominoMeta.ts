import type {
  DominoPlayableMove,
  DominoPlayerView,
  DominoSide,
  DominoView,
} from '@boardgame/shared';

export function isDominoView(value: unknown): value is DominoView {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<DominoView>;
  return (
    Array.isArray(candidate.myHand) &&
    Array.isArray(candidate.players) &&
    Array.isArray(candidate.chain) &&
    typeof candidate.boneyardCount === 'number' &&
    typeof candidate.activePlayerId === 'string' &&
    Boolean(candidate.legalActions && typeof candidate.legalActions === 'object')
  );
}

export function orderDominoOpponents(
  players: readonly DominoPlayerView[],
  myId: string,
): DominoPlayerView[] {
  const sorted = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
  const myIndex = sorted.findIndex((player) => player.id === myId);
  if (myIndex === -1) {
    return sorted;
  }
  const ordered: DominoPlayerView[] = [];
  for (let offset = 1; offset < sorted.length; offset += 1) {
    const next = sorted[(myIndex + offset) % sorted.length];
    if (next) {
      ordered.push(next);
    }
  }
  return ordered;
}

export function buildPlayableSidesMap(
  moves: readonly DominoPlayableMove[],
): Map<string, readonly DominoSide[]> {
  const map = new Map<string, readonly DominoSide[]>();
  moves.forEach((move) => {
    map.set(move.tileId, move.sides);
  });
  return map;
}

export function getDominoStatusText(
  view: DominoView,
  myId: string,
  isSpectator: boolean,
  isPaused: boolean,
): string {
  if (isPaused) {
    return 'Гру призупинено';
  }
  if (view.result) {
    return view.lastActionUk ?? 'Партію завершено';
  }
  if (view.lastActionUk) {
    return view.lastActionUk;
  }
  if (!isSpectator && view.activePlayerId === myId) {
    return 'Ваш хід — викладіть кістяшку';
  }
  const active = view.players.find((player) => player.id === view.activePlayerId);
  return active ? `Хід гравця ${active.nickname}` : 'Очікування ходу';
}

export function formatDominoAriaLabel(first: number, second: number): string {
  return `Кістяшка ${first} на ${second}`;
}
