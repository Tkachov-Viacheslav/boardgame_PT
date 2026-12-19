import {
  botNoise,
  pickRandomBotItem,
  safeRngUnit,
  type BotDecisionContext,
  type BotDifficulty,
  type BotMatchMemory,
  type BotTurnAction,
} from '../../bot-types';
import type { RngFn, TimeoutOrSkipOutcome } from '../../types';
import {
  canJumpInUnoCard,
  canPlayUnoCard,
  getActiveUnoPlayers,
  getNextActiveUnoPlayerId,
  isWildUnoCard,
} from './deck';
import { applyUnoMove } from './rules';
import {
  UNO_COLORS,
  type UnoCard,
  type UnoColor,
  type UnoMove,
  type UnoState,
} from './types';
import { computeUnoLegalActions } from './view';

const UNO_MISSING_COLORS_KEY = 'unoMissingColors';

function getUnoMissingMap(memory: BotMatchMemory): Map<string, Set<UnoColor>> {
  let map = memory.custom[UNO_MISSING_COLORS_KEY] as Map<string, Set<UnoColor>> | undefined;
  if (!map) {
    map = new Map<string, Set<UnoColor>>();
    memory.custom[UNO_MISSING_COLORS_KEY] = map;
  }
  return map;
}

export function observeUnoStateForBot(
  previousState: UnoState | null,
  nextState: UnoState,
  memory: BotMatchMemory,
): void {
  if (!previousState) return;
  const map = getUnoMissingMap(memory);
  const prevActorId = previousState.activePlayerId;
  if (!prevActorId) return;

  // Якщо гравець тягнув карту (не штрафну +2/+4) — у нього не було activeColor
  if (
    previousState.pendingDrawCount === 0 &&
    nextState.discardPile.length === previousState.discardPile.length
  ) {
    const prevPlayer = previousState.players.find((p) => p.id === prevActorId);
    const nextPlayer = nextState.players.find((p) => p.id === prevActorId);
    if (prevPlayer && nextPlayer && nextPlayer.hand.length > prevPlayer.hand.length) {
      let missing = map.get(prevActorId);
      if (!missing) {
        missing = new Set<UnoColor>();
        map.set(prevActorId, missing);
      }
      missing.add(previousState.activeColor);
    }
    return;
  }

  // Якщо зіграна нова кольорова карта — прибираємо цей колір із «відсутніх»
  if (nextState.discardPile.length > previousState.discardPile.length) {
    const top = nextState.discardPile[nextState.discardPile.length - 1];
    if (top && top.color !== 'wild') {
      map.get(prevActorId)?.delete(top.color);
    }
  }
}

export function chooseWildColor(
  hand: readonly UnoCard[],
  nextOpponentMissing?: ReadonlySet<UnoColor>,
): UnoColor {
  const weights: Record<UnoColor, number> = {
    red: 0,
    yellow: 0,
    green: 0,
    blue: 0,
  };

  for (const card of hand) {
    if (card.color === 'wild') continue;
    const isAction =
      card.value === 'draw2' || card.value === 'skip' || card.value === 'reverse';
    weights[card.color] += isAction ? 1.35 : 1;
  }

  if (nextOpponentMissing) {
    for (const color of UNO_COLORS) {
      if (nextOpponentMissing.has(color) && weights[color] > 0) {
        weights[color] += 1.25;
      }
    }
  }

  let bestColor: UnoColor = UNO_COLORS[0];
  let bestWeight = -1;
  for (const color of UNO_COLORS) {
    if (weights[color] > bestWeight) {
      bestWeight = weights[color];
      bestColor = color;
    }
  }
  return bestColor;
}

function pickBestSwapTargetId(state: UnoState, botId: string): string | undefined {
  const opponents = getActiveUnoPlayers(state).filter((p) => p.id !== botId);
  if (opponents.length === 0) return undefined;
  opponents.sort((a, b) => a.hand.length - b.hand.length);
  return opponents[0]!.id;
}

function scoreUnoCard(
  state: UnoState,
  botId: string,
  hand: readonly UnoCard[],
  card: UnoCard,
  difficulty: BotDifficulty,
  memory?: BotMatchMemory,
): number {
  const activePlayers = getActiveUnoPlayers(state);
  const nextId = getNextActiveUnoPlayerId(state, botId);
  const nextPlayer = activePlayers.find((p) => p.id === nextId);
  const nextCards = nextPlayer?.hand.length ?? 7;
  const nextIsDanger = nextCards <= 2;
  const nextMissing =
    difficulty === 'hard' && memory && nextId
      ? getUnoMissingMap(memory).get(nextId)
      : undefined;

  const sameColorCount =
    card.color === 'wild'
      ? 0
      : hand.filter((c) => c.id !== card.id && c.color === card.color).length;
  const activeColorCount = hand.filter(
    (c) => c.id !== card.id && c.color === state.activeColor,
  ).length;
  const isHard = difficulty === 'hard';

  let score = 0;

  if (state.pendingDrawCount > 0) {
    return card.value === 'draw2' ? 120 : card.value === 'wild4' ? 100 : 10;
  }

  // На hard бережемо Wild/+4 як гарантований фінішер на останній хід (при 2 картах)
  if (isHard && hand.length === 2 && isWildUnoCard(card)) {
    const otherPlayable = hand.some(
      (c) => c.id !== card.id && !isWildUnoCard(c) && canPlayUnoCard(state, c),
    );
    if (otherPlayable) {
      return -80;
    }
  }

  if (card.value === 'wild4') {
    score = nextIsDanger ? 110 : hand.length <= 2 ? 75 : -28;
  } else if (card.value === 'wild') {
    score = nextIsDanger && nextMissing && nextMissing.size > 0 ? 60 : hand.length <= 2 ? 70 : -22;
  } else if (card.value === 'draw2') {
    score = nextIsDanger ? 125 : 46 + sameColorCount * 6;
  } else if (card.value === 'skip' || (card.value === 'reverse' && activePlayers.length === 2)) {
    score = nextIsDanger ? 115 : 52 + sameColorCount * 6;
  } else if (card.value === 'reverse') {
    score = nextIsDanger ? 84 : 36 + sameColorCount * 5;
  } else {
    const num = Number(card.value);
    score = 20 + (Number.isFinite(num) ? num * 1.4 : 0) + sameColorCount * 9;
  }

  // Контроль зміни кольору на hard: переходимо в колір, якого в нас більше, уникаємо спалити єдиний колір
  if (isHard && card.color !== 'wild') {
    if (card.color !== state.activeColor) {
      score += (sameColorCount - activeColorCount) * 8;
    } else if (sameColorCount === 0 && activeColorCount === 0) {
      score -= 8;
    }
  }

  // Режим 7-0: уникаємо віддавати малу руку, але охоче міняємо велику!
  if (state.sevenZero) {
    const minOppCards = Math.min(
      ...activePlayers.filter((p) => p.id !== botId).map((p) => p.hand.length),
      99,
    );
    if (card.value === '7') {
      if (hand.length - 1 > minOppCards + 1) {
        score += 55;
      } else if (hand.length <= minOppCards) {
        score -= 40;
      }
    } else if (card.value === '0') {
      if (hand.length >= 6) score += 20;
      else if (hand.length <= 2) score -= 45;
    }
  }

  if (nextMissing && card.color !== 'wild' && nextMissing.has(card.color)) {
    score += nextCards <= 3 ? 36 : 20;
  }

  if (difficulty === 'medium') {
    return score * 0.85;
  }
  return score;
}

export function pickBestPlayableUnoCard(
  state: UnoState,
  hand: readonly UnoCard[],
  botId: string = state.activePlayerId,
  difficulty: BotDifficulty = 'medium',
  rng: RngFn = Math.random,
  memory?: BotMatchMemory,
): UnoCard | null {
  const playable = hand.filter((card) => canPlayUnoCard(state, card));
  if (playable.length === 0) {
    return null;
  }
  if (playable.length === 1) {
    return playable[0]!;
  }
  if (difficulty === 'easy') {
    return pickRandomBotItem(playable, rng) ?? playable[0]!;
  }

  const noiseAmp = difficulty === 'medium' ? 14 : 0;
  let best = playable[0]!;
  let bestScore = -Infinity;
  for (const card of playable) {
    const sc =
      scoreUnoCard(state, botId, hand, card, difficulty, memory) + botNoise(noiseAmp, rng);
    if (sc > bestScore) {
      bestScore = sc;
      best = card;
    }
  }
  return best;
}

export function getUnoBotActionablePlayerIds(state: UnoState): string[] {
  if (state.result !== null) {
    return [];
  }
  const ids = new Set<string>();
  if (state.activePlayerId) {
    ids.add(state.activePlayerId);
  }
  for (const player of state.players) {
    if (player.isRemoved) continue;
    const legal = computeUnoLegalActions(state, player.id, 'player');
    if (legal.catchablePlayerIds.length > 0 || legal.jumpInCardIds.length > 0) {
      ids.add(player.id);
    }
  }
  return Array.from(ids);
}

export function chooseUnoBotTurn(
  context: BotDecisionContext<UnoState>,
): BotTurnAction<UnoMove> | null {
  const { state, botId, difficulty, rng, memory } = context;
  if (state.result !== null) return null;

  const actor = state.players.find((p) => p.id === botId && !p.isRemoved);
  if (!actor) return null;

  const nextId = getNextActiveUnoPlayerId(state, botId);
  const nextMissing =
    difficulty === 'hard' && memory && nextId ? getUnoMissingMap(memory).get(nextId) : undefined;
  const legal = computeUnoLegalActions(state, botId, 'player');

  // 1. Ловимо суперника, який забув сказати UNO!
  if (legal.catchablePlayerIds.length > 0) {
    const catchChance = difficulty === 'hard' ? 0.95 : difficulty === 'medium' ? 0.6 : 0.2;
    if (safeRngUnit(rng) < catchChance) {
      return {
        move: { type: 'catch_uno', targetPlayerId: legal.catchablePlayerIds[0]! },
        delayMs: difficulty === 'hard' ? 850 : 1200,
      };
    }
  }

  // 2. Позачерговий Jump-In (якщо зараз хід іншого гравця)
  if (state.activePlayerId !== botId) {
    if (legal.jumpInCardIds.length > 0 && difficulty !== 'easy') {
      const jumpChance = difficulty === 'hard' ? 0.85 : 0.45;
      if (safeRngUnit(rng) < jumpChance) {
        const card = actor.hand.find((c) => c.id === legal.jumpInCardIds[0]);
        if (card) {
          const needsSwap = state.sevenZero && card.value === '7' && actor.hand.length > 1;
          return {
            move: {
              type: 'jump_in',
              cardId: card.id,
              ...(needsSwap ? { swapTargetId: pickBestSwapTargetId(state, botId) } : {}),
            },
            delayMs: 700,
          };
        }
      }
    }
    return null;
  }

  // 3. Якщо залишилась 1 карта після ходу або 2 карти перед ходом — кажемо UNO!
  if (legal.canCallUno) {
    const callChance = difficulty === 'easy' ? 0.65 : difficulty === 'medium' ? 0.92 : 1;
    const playableNow = actor.hand.some((c) => canPlayUnoCard(state, c));
    if (actor.hand.length === 1 || (actor.hand.length === 2 && playableNow)) {
      if (safeRngUnit(rng) < callChance) {
        return { move: { type: 'call_uno' }, delayMs: 360 };
      }
    }
  }

  // 4. Якщо щойно витягнули придатну карту
  if (state.drawnPlayableCardId !== null) {
    const drawnCard = actor.hand.find((c) => c.id === state.drawnPlayableCardId);
    if (drawnCard && canPlayUnoCard(state, drawnCard)) {
      const remaining = actor.hand.filter((c) => c.id !== drawnCard.id);
      const needsSwap = state.sevenZero && drawnCard.value === '7' && remaining.length > 0;
      return {
        move: {
          type: 'play',
          cardId: drawnCard.id,
          ...(isWildUnoCard(drawnCard)
            ? { chosenColor: chooseWildColor(remaining, nextMissing) }
            : {}),
          ...(needsSwap ? { swapTargetId: pickBestSwapTargetId(state, botId) } : {}),
        },
        delayMs: 600,
      };
    }
    return { move: { type: 'pass' }, delayMs: 520 };
  }

  // 5. Звичайний вибір карти або добір
  const chosenCard = pickBestPlayableUnoCard(state, actor.hand, botId, difficulty, rng, memory);
  if (chosenCard) {
    const remaining = actor.hand.filter((c) => c.id !== chosenCard.id);
    const needsSwap = state.sevenZero && chosenCard.value === '7' && remaining.length > 0;
    return {
      move: {
        type: 'play',
        cardId: chosenCard.id,
        ...(isWildUnoCard(chosenCard)
          ? { chosenColor: chooseWildColor(remaining, nextMissing) }
          : {}),
        ...(needsSwap ? { swapTargetId: pickBestSwapTargetId(state, botId) } : {}),
      },
      delayMs: difficulty === 'easy' ? 620 : 740,
    };
  }

  return { move: { type: 'draw' }, delayMs: 650 };
}

function playCardWithAutoUno(
  state: UnoState,
  playerId: string,
  card: UnoCard,
): UnoState {
  let working = state;
  const player = working.players.find((item) => item.id === playerId);

  if (player && player.hand.length === 2 && !player.calledUno) {
    working = applyUnoMove(working, playerId, { type: 'call_uno' });
  }

  const remainingHand = (player?.hand ?? []).filter((item) => item.id !== card.id);
  const chosenColor = isWildUnoCard(card) ? chooseWildColor(remainingHand) : undefined;
  const swapTargetId =
    working.sevenZero && card.value === '7' && remainingHand.length > 0
      ? pickBestSwapTargetId(working, playerId)
      : undefined;
  return applyUnoMove(working, playerId, {
    type: 'play',
    cardId: card.id,
    ...(chosenColor ? { chosenColor } : {}),
    ...(swapTargetId ? { swapTargetId } : {}),
  });
}

export function applyUnoTimeoutOrSkip(
  state: UnoState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<UnoState> {
  if (state.result) {
    return { nextState: state, noticeUk: 'Гра вже завершена' };
  }

  const actorId = state.activePlayerId || targetPlayerId;
  const actor = state.players.find((item) => item.id === actorId);
  const name = actor?.nickname ?? 'Гравець';

  if (state.drawnPlayableCardId !== null) {
    const nextState = applyUnoMove(state, actorId, { type: 'pass' });
    return { nextState, noticeUk: `${name} пропустив хід за таймером` };
  }

  if (state.pendingDrawCount > 0) {
    const nextState = applyUnoMove(state, actorId, { type: 'draw' });
    return { nextState, noticeUk: `${name} взяв штрафні карти за таймером` };
  }

  const playableCard = actor ? pickBestPlayableUnoCard(state, actor.hand, actorId, 'medium', () => 0.5) : null;
  if (playableCard) {
    const nextState = playCardWithAutoUno(state, actorId, playableCard);
    return { nextState, noticeUk: `${name} зробив автохід за таймером` };
  }

  let nextState = applyUnoMove(state, actorId, { type: 'draw' });
  if (nextState.drawnPlayableCardId !== null) {
    const updatedActor = nextState.players.find((item) => item.id === actorId);
    const drawnCard = updatedActor?.hand.find(
      (item) => item.id === nextState.drawnPlayableCardId,
    );
    nextState = drawnCard
      ? playCardWithAutoUno(nextState, actorId, drawnCard)
      : applyUnoMove(nextState, actorId, { type: 'pass' });
  }

  return { nextState, noticeUk: `${name} взяв карту за таймером` };
}
