import type { RngFn } from '../../types';
import { DOMINO_MAX_PIP, type DominoPlayerState, type DominoTile } from './types';

export function createFullDominoDeck(): DominoTile[] {
  const deck: DominoTile[] = [];
  for (let a = 0; a <= DOMINO_MAX_PIP; a += 1) {
    for (let b = a; b <= DOMINO_MAX_PIP; b += 1) {
      deck.push({ id: `${a}-${b}`, a, b });
    }
  }
  return deck;
}

export function shuffleDominoTiles(tiles: readonly DominoTile[], rng: RngFn): DominoTile[] {
  const copy = tiles.map((tile) => ({ ...tile }));
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const raw = rng();
    const clamped = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999) : 0;
    const j = Math.floor(clamped * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function createSeededRng(seed: number): { rng: RngFn; getSeed: () => number } {
  let current = (seed >>> 0) || 1;
  return {
    rng(): number {
      current = (Math.imul(current, 1664525) + 1013904223) >>> 0;
      return current / 0x100000000;
    },
    getSeed(): number {
      return current;
    },
  };
}

export function tilePipSum(tile: DominoTile): number {
  return tile.a + tile.b;
}

export function handPipSum(hand: readonly DominoTile[]): number {
  return hand.reduce((sum, tile) => sum + tilePipSum(tile), 0);
}

export function getActivePlayers(players: readonly DominoPlayerState[]): DominoPlayerState[] {
  return players.filter((player) => !player.isRemoved);
}

export function getNextActivePlayerId(
  players: readonly DominoPlayerState[],
  currentPlayerId: string,
): string {
  const startIndex = players.findIndex((player) => player.id === currentPlayerId);
  if (startIndex === -1) {
    return getActivePlayers(players)[0]?.id ?? currentPlayerId;
  }
  for (let offset = 1; offset <= players.length; offset += 1) {
    const candidate = players[(startIndex + offset) % players.length];
    if (!candidate.isRemoved) {
      return candidate.id;
    }
  }
  return currentPlayerId;
}

export function findStartingPlayerId(players: readonly DominoPlayerState[]): string {
  for (let pip = DOMINO_MAX_PIP; pip >= 0; pip -= 1) {
    const doubleId = `${pip}-${pip}`;
    const holder = players.find((player) => player.hand.some((tile) => tile.id === doubleId));
    if (holder) {
      return holder.id;
    }
  }

  let bestPlayerId = players[0].id;
  let bestSum = -1;
  let bestHighPip = -1;
  for (const player of players) {
    for (const tile of player.hand) {
      const sum = tilePipSum(tile);
      if (sum > bestSum || (sum === bestSum && tile.b > bestHighPip)) {
        bestSum = sum;
        bestHighPip = tile.b;
        bestPlayerId = player.id;
      }
    }
  }
  return bestPlayerId;
}
