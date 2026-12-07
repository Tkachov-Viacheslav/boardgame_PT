import type {
  BackgammonColor,
  BackgammonLegalMove,
  BackgammonPlayerState,
  BackgammonView,
} from '@boardgame/shared';

export const TOP_LEFT_POINTS = [12, 13, 14, 15, 16, 17] as const;
export const TOP_RIGHT_POINTS = [18, 19, 20, 21, 22, 23] as const;
export const BOTTOM_LEFT_POINTS = [11, 10, 9, 8, 7, 6] as const;
export const BOTTOM_RIGHT_POINTS = [5, 4, 3, 2, 1, 0] as const;

export function isBackgammonView(value: unknown): value is BackgammonView {
  if (value === null || typeof value !== 'object') return false;
  const candidate = value as Partial<BackgammonView>;
  return (
    Array.isArray(candidate.points) &&
    candidate.points.length === 24 &&
    Boolean(candidate.bar) &&
    Boolean(candidate.borneOff) &&
    Boolean(candidate.players)
  );
}

export function getBackgammonOpponent(
  view: BackgammonView,
): BackgammonPlayerState {
  const opponentColor: BackgammonColor = view.myColor === 'black' ? 'white' : 'black';
  return view.players[opponentColor];
}

export function getBackgammonStatusText(
  view: BackgammonView,
  isSpectator: boolean,
  isPaused: boolean,
): string {
  if (view.result) {
    return view.result.reasonUk;
  }
  if (isPaused) {
    return 'Гру поставлено на паузу';
  }
  const activePlayer = view.players[view.turnColor];
  if (isSpectator) {
    return `Хід гравця ${activePlayer.nickname}`;
  }
  if (view.myColor !== view.turnColor) {
    return view.phase === 'roll'
      ? `${activePlayer.nickname} кидає кубики…`
      : `${activePlayer.nickname} ходить…`;
  }
  if (view.phase === 'roll') {
    return 'Ваш хід — киньте кубики';
  }
  if (view.myColor && view.bar[view.myColor] > 0) {
    return 'Зніміть фішку з бару';
  }
  return 'Оберіть фішку та пункт призначення';
}

export function pickPreferredOffMove(
  moves: readonly BackgammonLegalMove[],
): BackgammonLegalMove | null {
  if (moves.length === 0) return null;
  return [...moves].sort((a, b) => a.die - b.die)[0] ?? null;
}
