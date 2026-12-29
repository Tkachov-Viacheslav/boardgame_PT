import type {
  GameResult,
  MoveValidation,
  PlayerAddedOutcome,
  PlayerInfo,
  PlayerRemovedOutcome,
  RngFn,
  TimeoutOrSkipOutcome,
} from '../../types';
import { validateClueWord } from './clue-validation';
import { fisherYatesShuffle, selectBoardWords } from './dictionary';
import type {
  CardRole,
  CodenamesConfig,
  CodenamesMove,
  CodenamesPlayer,
  CodenamesState,
  CodenamesTeam,
  ServerCard,
} from './types';

function oppositeTeam(team: CodenamesTeam): CodenamesTeam {
  return team === 'red' ? 'blue' : 'red';
}

function teamLabelUk(team: CodenamesTeam): string {
  return team === 'red' ? 'Червоні' : 'Сині';
}

function buildKeyRoles(startingTeam: CodenamesTeam, rng: RngFn): CardRole[] {
  const secondTeam = oppositeTeam(startingTeam);
  const roles: CardRole[] = [
    ...Array<CardRole>(9).fill(startingTeam),
    ...Array<CardRole>(8).fill(secondTeam),
    ...Array<CardRole>(7).fill('neutral'),
    'assassin',
  ];
  return fisherYatesShuffle(roles, rng);
}

function assignPlayers(players: readonly PlayerInfo[]): CodenamesPlayer[] {
  const redCount: { n: number } = { n: 0 };
  const blueCount: { n: number } = { n: 0 };
  return players.map((player, index) => {
    const team: CodenamesTeam = index % 2 === 0 ? 'red' : 'blue';
    const counter = team === 'red' ? redCount : blueCount;
    const role = counter.n === 0 ? 'spymaster' : 'operative';
    counter.n += 1;
    return { ...player, team, role };
  });
}

function buildWinResult(
  players: readonly CodenamesPlayer[],
  winnerTeam: CodenamesTeam,
  reasonUk: string,
): GameResult {
  const winner =
    players.find((p) => p.team === winnerTeam && p.role === 'spymaster') ??
    players.find((p) => p.team === winnerTeam);
  return {
    status: 'win',
    winnerId: winner?.id,
    reasonUk,
  };
}

function findPlayer(
  state: CodenamesState,
  playerId: string,
): CodenamesPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function switchTurn(state: CodenamesState, nextTeam: CodenamesTeam): CodenamesState {
  return {
    ...state,
    phase: 'GIVING_CLUE',
    activeTeam: nextTeam,
    currentClue: null,
    remainingGuesses: null,
    guessesMadeThisTurn: 0,
    marks: {},
  };
}

export function createInitialCodenamesState(
  players: PlayerInfo[],
  config: CodenamesConfig,
  rng: RngFn = Math.random,
): CodenamesState {
  const startingTeam: CodenamesTeam = rng() < 0.5 ? 'red' : 'blue';
  const packs = config.packs.length > 0 ? [...config.packs] : ['base' as const];
  const { words, nextUsedWords } = selectBoardWords(packs, config.usedWords ?? [], rng);
  const roles = buildKeyRoles(startingTeam, rng);
  const cards: ServerCard[] = words.map((word, id) => ({
    id,
    word,
    role: roles[id]!,
    isRevealed: false,
  }));

  return {
    phase: 'GIVING_CLUE',
    startingTeam,
    activeTeam: startingTeam,
    cards,
    marks: {},
    players: assignPlayers(players),
    currentClue: null,
    remainingGuesses: null,
    guessesMadeThisTurn: 0,
    redRemaining: startingTeam === 'red' ? 9 : 8,
    blueRemaining: startingTeam === 'blue' ? 9 : 8,
    packs,
    usedWords: nextUsedWords,
    winnerTeam: null,
    history: [],
    result: null,
  };
}

export function validateCodenamesMove(
  state: CodenamesState,
  playerId: string,
  move: CodenamesMove,
): MoveValidation {
  if (state.phase === 'GAME_OVER') {
    return { valid: false, reasonUk: 'Партія вже завершена' };
  }
  const player = findPlayer(state, playerId);
  if (!player) {
    return { valid: false, reasonUk: 'Ви не берете участі в цій партії' };
  }
  if (player.team !== state.activeTeam) {
    return { valid: false, reasonUk: 'Зараз хід іншої команди' };
  }

  if (move.type === 'give_clue') {
    if (state.phase !== 'GIVING_CLUE') {
      return { valid: false, reasonUk: 'Підказку можна дати лише у фазі загадування' };
    }
    if (player.role !== 'spymaster') {
      return { valid: false, reasonUk: 'Підказку може давати лише капітан команди' };
    }
    return validateClueWord(move.word, state.cards);
  }

  if (state.phase !== 'GUESSING') {
    return { valid: false, reasonUk: 'Очікується підказка від капітана' };
  }
  if (player.role !== 'operative') {
    return { valid: false, reasonUk: 'Дія доступна лише оперативникам команди' };
  }

  if (move.type === 'end_turn') {
    return { valid: true };
  }

  const card = state.cards[move.cardId];
  if (!card || card.isRevealed) {
    return { valid: false, reasonUk: 'Ця картка вже відкрита' };
  }
  return { valid: true };
}

function applyGiveClue(
  state: CodenamesState,
  playerId: string,
  word: string,
  count: number | 'infinity',
): CodenamesState {
  const normalized = word.trim().toUpperCase().replace(/\u2019/g, "'");
  const countLabel = count === 'infinity' ? '∞' : String(count);
  const remainingGuesses = count === 'infinity' || count === 0 ? null : count + 1;

  return {
    ...state,
    phase: 'GUESSING',
    currentClue: {
      word: normalized,
      count,
      team: state.activeTeam,
      givenById: playerId,
    },
    remainingGuesses,
    guessesMadeThisTurn: 0,
    marks: {},
    history: [
      ...state.history,
      {
        team: state.activeTeam,
        kind: 'clue',
        textUk: `${teamLabelUk(state.activeTeam)}: підказка «${normalized}» (${countLabel})`,
      },
    ],
  };
}

function applyToggleMark(
  state: CodenamesState,
  playerId: string,
  cardId: number,
): CodenamesState {
  const current = state.marks[cardId] ?? [];
  const exists = current.includes(playerId);
  const nextForCard = exists
    ? current.filter((id) => id !== playerId)
    : [...current, playerId];

  return {
    ...state,
    marks: {
      ...state.marks,
      [cardId]: nextForCard,
    },
  };
}

function finishGame(
  state: CodenamesState,
  cards: ServerCard[],
  winnerTeam: CodenamesTeam,
  reasonUk: string,
  redRemaining: number,
  blueRemaining: number,
  logKind: 'win' | 'loss',
): CodenamesState {
  return {
    ...state,
    phase: 'GAME_OVER',
    cards,
    redRemaining,
    blueRemaining,
    marks: {},
    winnerTeam,
    result: buildWinResult(state.players, winnerTeam, reasonUk),
    history: [
      ...state.history,
      { team: state.activeTeam, kind: logKind, textUk: reasonUk },
    ],
  };
}

function applyRevealCard(state: CodenamesState, cardId: number): CodenamesState {
  const target = state.cards[cardId]!;
  const cards = state.cards.map((card) =>
    card.id === cardId ? { ...card, isRevealed: true } : card,
  );
  const redRemaining =
    target.role === 'red' ? state.redRemaining - 1 : state.redRemaining;
  const blueRemaining =
    target.role === 'blue' ? state.blueRemaining - 1 : state.blueRemaining;
  const opponent = oppositeTeam(state.activeTeam);

  if (target.role === 'assassin') {
    const reasonUk = `${teamLabelUk(state.activeTeam)} відкрили вбивцю «${target.word}» — перемогли ${teamLabelUk(opponent)}!`;
    return finishGame(state, cards, opponent, reasonUk, redRemaining, blueRemaining, 'loss');
  }

  const nextHistory = [
    ...state.history,
    {
      team: state.activeTeam,
      kind: 'reveal' as const,
      textUk: `${teamLabelUk(state.activeTeam)} відкрили «${target.word}»`,
      cardRole: target.role,
    },
  ];

  if (redRemaining === 0) {
    const reasonUk = `${teamLabelUk('red')} відкрили всіх своїх агентів і перемогли!`;
    return finishGame({ ...state, history: nextHistory }, cards, 'red', reasonUk, 0, blueRemaining, 'win');
  }
  if (blueRemaining === 0) {
    const reasonUk = `${teamLabelUk('blue')} відкрили всіх своїх агентів і перемогли!`;
    return finishGame({ ...state, history: nextHistory }, cards, 'blue', reasonUk, redRemaining, 0, 'win');
  }

  if (target.role !== state.activeTeam) {
    return switchTurn(
      { ...state, cards, redRemaining, blueRemaining, history: nextHistory },
      opponent,
    );
  }

  const nextRemaining =
    state.remainingGuesses === null ? null : state.remainingGuesses - 1;
  const updated: CodenamesState = {
    ...state,
    cards,
    redRemaining,
    blueRemaining,
    guessesMadeThisTurn: state.guessesMadeThisTurn + 1,
    remainingGuesses: nextRemaining,
    marks: { ...state.marks, [cardId]: [] },
    history: nextHistory,
  };

  if (nextRemaining !== null && nextRemaining <= 0) {
    return switchTurn(updated, opponent);
  }
  return updated;
}

export function applyCodenamesMove(
  state: CodenamesState,
  playerId: string,
  move: CodenamesMove,
): CodenamesState {
  switch (move.type) {
    case 'give_clue':
      return applyGiveClue(state, playerId, move.word, move.count);
    case 'toggle_mark':
      return applyToggleMark(state, playerId, move.cardId);
    case 'reveal_card':
      return applyRevealCard(state, move.cardId);
    case 'end_turn':
      return switchTurn(
        {
          ...state,
          history: [
            ...state.history,
            {
              team: state.activeTeam,
              kind: 'end_turn',
              textUk: `${teamLabelUk(state.activeTeam)} завершили хід`,
            },
          ],
        },
        oppositeTeam(state.activeTeam),
      );
  }
}

export function getCodenamesTimerTargetPlayerId(state: CodenamesState): string | null {
  if (state.phase === 'GAME_OVER') return null;
  if (state.phase === 'GIVING_CLUE') {
    const captain = state.players.find(
      (p) => p.team === state.activeTeam && p.role === 'spymaster',
    );
    return captain?.id ?? null;
  }
  const operative = state.players.find(
    (p) => p.team === state.activeTeam && p.role === 'operative',
  );
  return operative?.id ?? null;
}

export function applyCodenamesTimeoutOrSkip(
  state: CodenamesState,
): TimeoutOrSkipOutcome<CodenamesState> {
  if (state.phase === 'GAME_OVER') {
    return { nextState: state, noticeUk: 'Партію вже завершено' };
  }
  const nextTeam = oppositeTeam(state.activeTeam);
  return {
    nextState: switchTurn(state, nextTeam),
    noticeUk: `Час вийшов — хід переходить команді «${teamLabelUk(nextTeam)}»`,
  };
}

export function handleCodenamesPlayerRemoved(
  state: CodenamesState,
  playerId: string,
): PlayerRemovedOutcome<CodenamesState> {
  const removed = findPlayer(state, playerId);
  if (!removed) return { nextState: state };

  let players = state.players.filter((p) => p.id !== playerId);
  if (removed.role === 'spymaster') {
    const candidateIdx = players.findIndex((p) => p.team === removed.team);
    if (candidateIdx >= 0) {
      players = players.map((p, idx) =>
        idx === candidateIdx ? { ...p, role: 'spymaster' } : p,
      );
    }
  }

  const teamStillHasPlayers = players.some((p) => p.team === removed.team);
  if (!teamStillHasPlayers && state.phase !== 'GAME_OVER') {
    const winnerTeam = oppositeTeam(removed.team);
    const reasonUk = `У команді «${teamLabelUk(removed.team)}» не залишилося гравців — перемогли ${teamLabelUk(winnerTeam)}!`;
    return {
      nextState: finishGame(
        { ...state, players },
        state.cards,
        winnerTeam,
        reasonUk,
        state.redRemaining,
        state.blueRemaining,
        'loss',
      ),
      noticeUk: reasonUk,
    };
  }

  return { nextState: { ...state, players } };
}

export function handleCodenamesPlayerAdded(
  state: CodenamesState,
  player: PlayerInfo,
): PlayerAddedOutcome<CodenamesState> {
  if (state.players.some((p) => p.id === player.id)) {
    return { nextState: state };
  }
  const redCount = state.players.filter((p) => p.team === 'red').length;
  const blueCount = state.players.filter((p) => p.team === 'blue').length;
  const team: CodenamesTeam = redCount <= blueCount ? 'red' : 'blue';
  const hasSpymaster = state.players.some(
    (p) => p.team === team && p.role === 'spymaster',
  );
  const role = hasSpymaster ? 'operative' : 'spymaster';

  return {
    nextState: {
      ...state,
      players: [...state.players, { ...player, team, role }],
    },
    noticeUk: `${player.nickname} приєднується до команди «${teamLabelUk(team)}»`,
  };
}
