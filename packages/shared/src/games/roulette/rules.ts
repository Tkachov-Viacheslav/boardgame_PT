import type { GameResult, MoveValidation, PlayerInfo } from '../../types';
import {
  ROULETTE_ROUNDS,
  ROULETTE_STARTING_CHIPS,
  type RouletteConfig,
  type RouletteBet,
  type RouletteMove,
  type RoulettePlayer,
  type RouletteSpin,
  type RouletteState,
} from './types';

export const ROULETTE_RED_NUMBERS = new Set([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

export function getRouletteColor(number: number): RouletteSpin['color'] {
  if (number === 0) return 'green';
  return ROULETTE_RED_NUMBERS.has(number) ? 'red' : 'black';
}

export function createInitialRouletteState(players: PlayerInfo[], config?: RouletteConfig): RouletteState {
  if (players.length < 1 || players.length > 8) {
    throw new Error('Для рулетки потрібно від 1 до 8 гравців');
  }
  const roulettePlayers: RoulettePlayer[] = players.map((player) => ({
    ...player,
    chips: ROULETTE_STARTING_CHIPS,
    isRemoved: false,
  }));
  return {
    players: roulettePlayers,
    round: 1,
    totalRounds: config?.rounds ?? ROULETTE_ROUNDS,
    activePlayerId: roulettePlayers[0]?.id ?? null,
    bets: [],
    actedPlayerIds: [],
    history: [],
    result: null,
  };
}

function validateBetChoice(move: Extract<RouletteMove, { type: 'bet' }>): string | null {
  if (move.kind === 'number' && (typeof move.choice !== 'number' || move.choice < 0 || move.choice > 36 || !Number.isInteger(move.choice))) {
    return 'Оберіть число від 0 до 36';
  }
  if (move.kind === 'color' && move.choice !== 'red' && move.choice !== 'black') {
    return 'Оберіть червоне або чорне';
  }
  if (move.kind === 'parity' && !['odd', 'even', 'low', 'high'].includes(String(move.choice))) {
    return 'Оберіть парне, непарне, 1–18 або 19–36';
  }
  if (move.kind === 'dozen' && ![1, 2, 3].includes(Number(move.choice))) {
    return 'Оберіть один із трьох десятків';
  }
  if (move.kind === 'column' && ![1, 2, 3].includes(Number(move.choice))) {
    return 'Оберіть одну з трьох колонок';
  }
  return null;
}

export function validateRouletteMove(
  state: RouletteState,
  playerId: string,
  move: RouletteMove,
): MoveValidation {
  if (state.result) return { valid: false, reasonUk: 'Турнір уже завершено' };
  if (state.activePlayerId !== playerId) return { valid: false, reasonUk: 'Зараз хід іншого гравця' };
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player || player.isRemoved) return { valid: false, reasonUk: 'Гравець не бере участі в турнірі' };
  if (move.type === 'skip') return { valid: true };
  if (!Number.isInteger(move.stake) || move.stake < 10 || move.stake > 1000) {
    return { valid: false, reasonUk: 'Ставка має бути від 10 до 1 000 фішок' };
  }
  const choiceError = validateBetChoice(move);
  if (choiceError) return { valid: false, reasonUk: choiceError };
  if (move.stake > player.chips) return { valid: false, reasonUk: 'Недостатньо фішок для цієї ставки' };
  if (state.actedPlayerIds.includes(playerId)) return { valid: false, reasonUk: 'Ви вже зробили ставку цього раунду' };
  return { valid: true };
}

function isWinningBet(bet: RouletteBet, number: number): boolean {
  const color = getRouletteColor(number);
  if (bet.kind === 'number') return bet.choice === number;
  if (bet.kind === 'color') return bet.choice === color;
  if (bet.kind === 'parity') {
    if (bet.choice === 'low') return number >= 1 && number <= 18;
    if (bet.choice === 'high') return number >= 19 && number <= 36;
    return number !== 0 && bet.choice === (number % 2 === 0 ? 'even' : 'odd');
  }
  if (bet.kind === 'column') {
    const column = number % 3 === 0 ? 1 : number % 3 === 2 ? 2 : 3;
    return number > 0 && column === Number(bet.choice);
  }
  return number > 0 && Math.ceil(number / 12) === Number(bet.choice);
}

function payoutMultiplier(bet: RouletteBet): number {
  if (bet.kind === 'number') return 3;
  if (bet.kind === 'color' || bet.kind === 'parity') return 1.5;
  return 2;
}

function settleBets(
  players: readonly RoulettePlayer[],
  bets: readonly RouletteBet[],
  number: number,
): { players: RoulettePlayer[]; bets: RouletteBet[] } {
  const settledBets = bets.map((bet) => {
    const won = isWinningBet(bet, number);
    const payout = won ? Math.round(bet.stake * payoutMultiplier(bet)) : 0;
    return { ...bet, won, payout };
  });
  const settledPlayers = players.map((player) => ({
    ...player,
    chips: player.chips + settledBets
      .filter((bet) => bet.playerId === player.id)
      .reduce((total, bet) => total + bet.payout, 0),
  }));
  return { players: settledPlayers, bets: settledBets };
}

function buildTournamentResult(players: RoulettePlayer[]): GameResult {
  const contenders = players.filter((player) => !player.isRemoved);
  const pool = contenders.length > 0 ? contenders : players;
  const maxChips = Math.max(...pool.map((player) => player.chips));
  const leaders = pool.filter((player) => player.chips === maxChips);
  if (leaders.length > 1) return { status: 'draw', reasonUk: `Нічия: ${maxChips} фішок` };
  return {
    status: 'win',
    winnerId: leaders[0]?.id,
    reasonUk: `${leaders[0]?.nickname ?? 'Гравець'} переміг із ${maxChips} фішками`,
  };
}

function settleRound(state: RouletteState): RouletteState {
  const number = Math.floor(Math.random() * 37);
  const settled = settleBets(state.players, state.bets, number);
  const spin: RouletteSpin = { round: state.round, number, color: getRouletteColor(number), bets: settled.bets };
  const history = [...state.history, spin].slice(-state.totalRounds);
  const solventPlayers = settled.players.filter((player) => !player.isRemoved && player.chips > 0);
  const soloPlayerLost = state.players.length === 1 && solventPlayers.length === 0;
  const finished = state.round >= state.totalRounds || soloPlayerLost || (state.players.length > 1 && solventPlayers.length <= 1);
  const result = soloPlayerLost
    ? { status: 'win' as const, loserId: state.players[0]?.id, reasonUk: `${state.players[0]?.nickname ?? 'Гравець'} програв: фішки закінчилися` }
    : finished ? buildTournamentResult(settled.players) : null;
  const nextRound = state.round + 1;
  return {
    ...state,
    players: settled.players,
    round: finished ? state.round : nextRound,
    activePlayerId: finished ? null : solventPlayers[0]?.id ?? (state.players.length === 1 ? state.players[0]?.id ?? null : null),
    bets: [],
    actedPlayerIds: [],
    history,
    result,
  };
}

export function applyRouletteMove(state: RouletteState, playerId: string, move: RouletteMove): RouletteState {
  const validation = validateRouletteMove(state, playerId, move);
  if (!validation.valid) throw new Error(validation.reasonUk);
  const bets = move.type === 'bet'
    ? [...state.bets, { playerId, kind: move.kind, choice: move.choice, stake: move.stake, won: null, payout: 0 }]
    : state.bets;
  const players = move.type === 'bet'
    ? state.players.map((player) => player.id === playerId ? { ...player, chips: player.chips - move.stake } : player)
    : state.players;
  const actedPlayerIds = [...state.actedPlayerIds, playerId];
  const remaining = players.filter((entry) => !entry.isRemoved && entry.chips > 0 && !actedPlayerIds.includes(entry.id));
  const nextState = { ...state, players, bets, actedPlayerIds, activePlayerId: remaining[0]?.id ?? null };
  return remaining.length === 0 ? settleRound(nextState) : nextState;
}

export function applyRouletteTimeout(state: RouletteState, playerId: string): RouletteState {
  if (state.activePlayerId !== playerId || state.result) return state;
  return applyRouletteMove(state, playerId, { type: 'skip' });
}

export function handleRoulettePlayerRemoved(state: RouletteState, playerId: string): RouletteState {
  const target = state.players.find((entry) => entry.id === playerId);
  if (!target || target.isRemoved || state.result) return state;
  const players = state.players.map((player) => player.id === playerId ? { ...player, isRemoved: true } : player);
  const remaining = players.filter((player) => !player.isRemoved);
  if (remaining.length <= 1) {
    const result = remaining[0]
      ? { status: 'win' as const, winnerId: remaining[0].id, loserId: playerId, reasonUk: 'Технічна перемога: інші гравці залишили рулетку' }
      : { status: 'draw' as const, reasonUk: 'Усі гравці залишили рулетку' };
    return { ...state, players, activePlayerId: null, result };
  }
  const actedPlayerIds = state.activePlayerId === playerId ? [...state.actedPlayerIds, playerId] : state.actedPlayerIds;
  const activePlayerId = state.activePlayerId === playerId
    ? players.find((player) => !player.isRemoved && player.chips > 0 && !actedPlayerIds.includes(player.id))?.id ?? null
    : state.activePlayerId;
  const nextState = { ...state, players, actedPlayerIds, activePlayerId };
  return activePlayerId === null ? settleRound(nextState) : nextState;
}
