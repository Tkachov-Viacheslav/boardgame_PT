import {
  botNoise,
  safeRngUnit,
  type BotDecisionContext,
  type BotDifficulty,
  type BotMatchMemory,
  type BotTurnAction,
} from '../../bot-types';
import type { RngFn, TimeoutOrSkipOutcome } from '../../types';
import { cloneDurakState, completeTake, getPlayerById, isActivePlayer } from './bout';
import { getCatchableCheatsForPlayer } from './cheat';
import { canBeatCard, compareDurakCards, createDurakDeck, hasMatchingRankOnTable } from './deck';
import { applyDurakMove, getDurakTimerTargetPlayerId } from './rules';
import { getTransferTargetDefender } from './transfer';
import type { DurakCard, DurakMove, DurakState, DurakSuit } from './types';
import { computeDurakLegalActions } from './view';

const DURAK_MEMORY_KEY = 'durakKnownHands';

interface DurakBotMemoryData {
  lastObservedBoutId: number;
  knownByPlayer: Map<string, Map<string, DurakCard>>;
}

function getOrInitDurakMemory(memory: BotMatchMemory): DurakBotMemoryData {
  const existing = memory.custom[DURAK_MEMORY_KEY] as DurakBotMemoryData | undefined;
  if (existing) return existing;
  const created: DurakBotMemoryData = {
    lastObservedBoutId: -1,
    knownByPlayer: new Map(),
  };
  memory.custom[DURAK_MEMORY_KEY] = created;
  return created;
}

export function observeDurakStateForBot(
  _previousState: DurakState | null,
  nextState: DurakState,
  memory: BotMatchMemory,
): void {
  const data = getOrInitDurakMemory(memory);

  // 1. Якщо захисник щойно забрав карти зі столу — усі за столом це бачили
  if (
    nextState.lastBout &&
    nextState.lastBout.id !== data.lastObservedBoutId
  ) {
    data.lastObservedBoutId = nextState.lastBout.id;
    if (nextState.lastBout.outcome === 'take') {
      let known = data.knownByPlayer.get(nextState.lastBout.defenderId);
      if (!known) {
        known = new Map<string, DurakCard>();
        data.knownByPlayer.set(nextState.lastBout.defenderId, known);
      }
      for (const pair of nextState.lastBout.pairs) {
        known.set(pair.attack.id, pair.attack);
        if (pair.defense) {
          known.set(pair.defense.id, pair.defense);
        }
      }
    }
  }

  // 2. Видаляємо карти, які вже знову опинилися на столі або пішли у відбій
  const publicRemovedIds = new Set<string>();
  for (const card of nextState.discard) {
    publicRemovedIds.add(card.id);
  }
  for (const pair of nextState.tablePairs) {
    publicRemovedIds.add(pair.attack.id);
    if (pair.defense) {
      publicRemovedIds.add(pair.defense.id);
    }
  }
  for (const known of data.knownByPlayer.values()) {
    for (const cardId of publicRemovedIds) {
      known.delete(cardId);
    }
  }
}

function deduceOpponentCardsForEndgame(
  state: DurakState,
  botId: string,
  botHand: readonly DurakCard[],
): DurakCard[] | null {
  if (state.deck.length > 0) return null;
  const active = state.players.filter(isActivePlayer);
  if (active.length !== 2) return null;

  // 100% чесна дедукція: повна колода мінус відбій, стіл і власна рука бота
  const excluded = new Set<string>();
  for (const c of state.discard) excluded.add(c.id);
  for (const c of botHand) excluded.add(c.id);
  for (const pair of state.tablePairs) {
    excluded.add(pair.attack.id);
    if (pair.defense) excluded.add(pair.defense.id);
  }

  const fullDeck = createDurakDeck(state.deckSize, state.jokers);
  return fullDeck.filter((c) => !excluded.has(c.id));
}

function getKnownDefenderCards(
  state: DurakState,
  botId: string,
  botHand: readonly DurakCard[],
  memory?: BotMatchMemory,
): { cards: DurakCard[]; isExact: boolean } {
  const exactEndgame = deduceOpponentCardsForEndgame(state, botId, botHand);
  if (exactEndgame) {
    return { cards: exactEndgame, isExact: true };
  }
  if (!memory) return { cards: [], isExact: false };
  const data = memory.custom[DURAK_MEMORY_KEY] as DurakBotMemoryData | undefined;
  const known = data?.knownByPlayer.get(state.defenderId);
  return {
    cards: known ? Array.from(known.values()) : [],
    isExact: false,
  };
}

export function pickLowestAttackCard(
  hand: readonly DurakCard[],
  trumpSuit: DurakSuit,
): DurakCard | undefined {
  let lowest = hand[0];
  for (let i = 1; i < hand.length; i += 1) {
    const candidate = hand[i]!;
    if (!lowest || compareDurakCards(candidate, lowest, trumpSuit) < 0) {
      lowest = candidate;
    }
  }
  return lowest ? { ...lowest } : undefined;
}

function cardStrategicCost(
  card: DurakCard,
  trumpSuit: DurakSuit,
  deckCount: number,
): number {
  if (card.isJoker) {
    return 44 + (deckCount > 0 ? 12 : 0);
  }
  if (card.suit === trumpSuit) {
    const stageBonus = deckCount > 10 ? 14 : deckCount > 0 ? 8 : 3;
    return 18 + card.rank + stageBonus;
  }
  return card.rank;
}

interface DefenseAssignment {
  readonly cardId: string;
  readonly pairIndex: number;
}

interface OptimalDefensePlan {
  readonly assignments: DefenseAssignment[];
  readonly totalCost: number;
  readonly usesHighTrump: boolean;
}

function findOptimalDefensePlan(
  state: DurakState,
  hand: readonly DurakCard[],
  knownAttackerRanks?: ReadonlySet<number>,
): OptimalDefensePlan | null {
  const unbeatenIndices: number[] = [];
  state.tablePairs.forEach((pair, idx) => {
    if (pair.defense === null) {
      unbeatenIndices.push(idx);
    }
  });
  if (unbeatenIndices.length === 0) {
    return { assignments: [], totalCost: 0, usesHighTrump: false };
  }

  const existingTableRanks = new Set<number>();
  for (const pair of state.tablePairs) {
    existingTableRanks.add(pair.attack.rank);
    if (pair.defense) existingTableRanks.add(pair.defense.rank);
  }

  unbeatenIndices.sort((a, b) =>
    compareDurakCards(state.tablePairs[b]!.attack, state.tablePairs[a]!.attack, state.trumpSuit),
  );

  let bestPlan: OptimalDefensePlan | null = null;
  const used = new Set<string>();
  const current: DefenseAssignment[] = [];

  const cardDefCost = (card: DurakCard): number => {
    let cost = cardStrategicCost(card, state.trumpSuit, state.deck.length);
    // В ендшпілі уникаємо відкривати новий ранг на столі, який точно є в нападника для підкиду
    if (
      knownAttackerRanks &&
      !existingTableRanks.has(card.rank) &&
      knownAttackerRanks.has(card.rank)
    ) {
      cost += 12;
    }
    return cost;
  };

  const MAX_DEFENSE_NODES = 1_500;
  let visitedNodes = 0;

  const backtrack = (pos: number, costSoFar: number, highTrump: boolean): void => {
    visitedNodes += 1;
    if (visitedNodes > MAX_DEFENSE_NODES) {
      return;
    }
    if (bestPlan && costSoFar >= bestPlan.totalCost) {
      return;
    }
    if (pos >= unbeatenIndices.length) {
      bestPlan = {
        assignments: [...current],
        totalCost: costSoFar,
        usesHighTrump: highTrump,
      };
      return;
    }

    const pairIndex = unbeatenIndices[pos]!;
    const attackCard = state.tablePairs[pairIndex]!.attack;
    const candidates = hand
      .filter((c) => !used.has(c.id) && canBeatCard(attackCard, c, state.trumpSuit))
      .sort((a, b) => cardDefCost(a) - cardDefCost(b));

    for (const card of candidates) {
      const cost = cardDefCost(card);
      const isHighTrump =
        Boolean(card.isJoker) || (card.suit === state.trumpSuit && card.rank >= 12);
      used.add(card.id);
      current.push({ cardId: card.id, pairIndex });
      backtrack(pos + 1, costSoFar + cost, highTrump || isHighTrump);
      current.pop();
      used.delete(card.id);
    }
  };

  backtrack(0, 0, false);
  return bestPlan;
}

function chooseAttackMove(
  state: DurakState,
  botId: string,
  hand: readonly DurakCard[],
  difficulty: BotDifficulty,
  rng: RngFn,
  memory?: BotMatchMemory,
): DurakMove | null {
  if (hand.length === 0) return null;

  if (difficulty === 'easy') {
    const sorted = [...hand].sort((a, b) => compareDurakCards(a, b, state.trumpSuit));
    const idx = Math.min(
      sorted.length - 1,
      Math.floor(safeRngUnit(rng) * Math.min(3, sorted.length)),
    );
    return { type: 'attack', cardId: sorted[idx]!.id };
  }

  const rankCounts = new Map<number, number>();
  for (const card of hand) {
    if (!card.isJoker) {
      rankCounts.set(card.rank, (rankCounts.get(card.rank) ?? 0) + 1);
    }
  }

  const defenderIntel =
    difficulty === 'hard'
      ? getKnownDefenderCards(state, botId, hand, memory)
      : { cards: [], isExact: false };

  const noiseAmp = difficulty === 'medium' ? 5.5 : 0;
  let bestCard = hand[0]!;
  let bestScore = Infinity;

  for (const card of hand) {
    const baseCost = cardStrategicCost(card, state.trumpSuit, state.deck.length);
    let score = baseCost;
    const sameRankCount = rankCounts.get(card.rank) ?? 1;
    if (sameRankCount >= 2 && card.suit !== state.trumpSuit && !card.isJoker) {
      score -= 3.5 * (sameRankCount - 1);
    }

    // Точний ендшпіль 1v1 (порожня колода): аналізуємо відповідь захисника!
    if (defenderIntel.isExact && defenderIntel.cards.length > 0) {
      const beaters = defenderIntel.cards
        .filter((oppCard) => canBeatCard(card, oppCard, state.trumpSuit))
        .sort(
          (a, b) =>
            cardStrategicCost(a, state.trumpSuit, 0) - cardStrategicCost(b, state.trumpSuit, 0),
        );

      if (beaters.length === 0) {
        score -= hand.length <= 2 ? 45 : 22;
      } else {
        const cheapestReply = beaters[0]!;
        const replyCost = cardStrategicCost(cheapestReply, state.trumpSuit, 0);
        score -= (replyCost - baseCost) * 0.45;
        if (hand.some((h) => h.id !== card.id && h.rank === cheapestReply.rank)) {
          score -= 5.5;
        }
      }
      if (state.transferable && defenderIntel.cards.some((c) => c.rank === card.rank)) {
        score += 7;
      }
    } else if (defenderIntel.cards.length > 0) {
      if (state.transferable && defenderIntel.cards.some((c) => c.rank === card.rank)) {
        score += 4.5;
      }
      const cheapKnownBeater = defenderIntel.cards.find(
        (c) => c.suit !== state.trumpSuit && !c.isJoker && canBeatCard(card, c, state.trumpSuit),
      );
      if (cheapKnownBeater) {
        score += 2.2;
      }
    }

    score += botNoise(noiseAmp, rng);
    if (score < bestScore) {
      bestScore = score;
      bestCard = card;
    }
  }

  return { type: 'attack', cardId: bestCard.id };
}

function chooseDefenseMove(
  state: DurakState,
  botId: string,
  hand: readonly DurakCard[],
  difficulty: BotDifficulty,
  rng: RngFn,
): DurakMove {
  const actor = getPlayerById(state, botId);
  const legal = computeDurakLegalActions(state, botId, 'player');
  const exactOpp =
    difficulty === 'hard' ? deduceOpponentCardsForEndgame(state, botId, hand) : null;
  const knownAttackerRanks = exactOpp ? new Set(exactOpp.map((c) => c.rank)) : undefined;
  const plan =
    difficulty === 'easy'
      ? null
      : findOptimalDefensePlan(state, hand, knownAttackerRanks);

  // 1. Перевіряємо перевід із урахуванням командного режиму 2×2
  if (legal.transferableCardIds.length > 0 && actor) {
    const transferableIdSet = new Set(legal.transferableCardIds);
    const transferTarget = getTransferTargetDefender(state, actor);
    const transfersToTeammate =
      state.teamMode &&
      transferTarget !== null &&
      actor.teamIndex !== null &&
      transferTarget.teamIndex === actor.teamIndex;

    const transferCards = hand
      .filter((c) => transferableIdSet.has(c.id))
      .sort(
        (a, b) =>
          cardStrategicCost(a, state.trumpSuit, state.deck.length) -
          cardStrategicCost(b, state.trumpSuit, state.deck.length),
      );
    const cheapestTransfer = transferCards[0];

    if (cheapestTransfer) {
      // У 2×2 переводимо на напарника ТІЛЬКИ якщо самі не можемо відбитися
      const teammateBlocksTransfer =
        transfersToTeammate && plan !== null && !plan.usesHighTrump;

      const shouldTransfer =
        !teammateBlocksTransfer &&
        (difficulty === 'hard'
          ? !cheapestTransfer.isJoker &&
            (cheapestTransfer.suit !== state.trumpSuit ||
              state.tablePairs.length >= 2 ||
              plan === null ||
              plan.usesHighTrump ||
              state.deck.length <= 6)
          : difficulty === 'medium'
            ? cheapestTransfer.suit !== state.trumpSuit && !cheapestTransfer.isJoker
            : safeRngUnit(rng) < 0.45);

      if (shouldTransfer) {
        return { type: 'transfer', cardId: cheapestTransfer.id };
      }
    }
  }

  // 2. Простіший захист на easy (не оптимізує комбінацію і іноді витрачає зайвий козир)
  if (difficulty === 'easy') {
    const firstUnbeatenIdx = state.tablePairs.findIndex((p) => p.defense === null);
    if (firstUnbeatenIdx >= 0) {
      const targetAttack = state.tablePairs[firstUnbeatenIdx]!.attack;
      const beaters = hand.filter((c) => canBeatCard(targetAttack, c, state.trumpSuit));
      if (beaters.length > 0) {
        const pickIdx = Math.floor(safeRngUnit(rng) * Math.min(2, beaters.length));
        return { type: 'defend', cardId: beaters[pickIdx]!.id, pairIndex: firstUnbeatenIdx };
      }
    }
    return { type: 'take' };
  }

  // 3. Оптимальний захист на medium/hard
  if (!plan || plan.assignments.length === 0) {
    if (state.cheatMode && hand.length > 0 && safeRngUnit(rng) < 0.25) {
      const firstUnbeatenIdx = state.tablePairs.findIndex((p) => p.defense === null);
      const cheapest = pickLowestAttackCard(hand, state.trumpSuit);
      if (firstUnbeatenIdx >= 0 && cheapest) {
        return { type: 'defend', cardId: cheapest.id, pairIndex: firstUnbeatenIdx };
      }
    }
    return { type: 'take' };
  }

  // 4. На hard бережемо Туза-козиря / Джокера проти 1 дрібної карти на старті колоди
  if (
    difficulty === 'hard' &&
    state.deck.length >= 14 &&
    state.tablePairs.length === 1 &&
    hand.length <= 6
  ) {
    const attack = state.tablePairs[0]!.attack;
    const defCard = hand.find((c) => c.id === plan.assignments[0]!.cardId);
    const wastesAceTrumpOrJoker =
      attack.suit !== state.trumpSuit &&
      attack.rank <= 8 &&
      defCard !== undefined &&
      (Boolean(defCard.isJoker) || (defCard.suit === state.trumpSuit && defCard.rank === 14));
    if (wastesAceTrumpOrJoker) {
      return { type: 'take' };
    }
  }

  const first = plan.assignments[0]!;
  return {
    type: 'defend',
    cardId: first.cardId,
    pairIndex: first.pairIndex,
  };
}

function chooseThrowMove(
  state: DurakState,
  botId: string,
  hand: readonly DurakCard[],
  difficulty: BotDifficulty,
  rng: RngFn,
): DurakMove {
  const actor = getPlayerById(state, botId);
  const defender = getPlayerById(state, state.defenderId);
  const isThrowingAtTeammate =
    state.teamMode &&
    actor !== undefined &&
    defender !== undefined &&
    actor.teamIndex !== null &&
    actor.teamIndex === defender.teamIndex;

  // У командному режимі 2×2 не підкидаємо напарнику (на випадок нестандартного стану)
  if (isThrowingAtTeammate) {
    return { type: 'pass' };
  }

  const legal = computeDurakLegalActions(state, botId, 'player');
  if (legal.playableCardIds.length === 0) {
    return { type: 'pass' };
  }

  const candidates = hand
    .filter(
      (c) =>
        legal.playableCardIds.includes(c.id) &&
        hasMatchingRankOnTable(state.tablePairs, c.rank),
    )
    .sort(
      (a, b) =>
        cardStrategicCost(a, state.trumpSuit, state.deck.length) -
        cardStrategicCost(b, state.trumpSuit, state.deck.length),
    );
  // В ендшпілі 1v1 на hard: якщо суперник не зможе побити підкид — кидаємо саме цю карту!
  if (difficulty === 'hard' && state.phase === 'throwing') {
    const exactDef = deduceOpponentCardsForEndgame(state, botId, hand);
    if (exactDef && exactDef.length > 0) {
      const unbeatable = candidates.find(
        (c) => !exactDef.some((oppCard) => canBeatCard(c, oppCard, state.trumpSuit)),
      );
      if (unbeatable) {
        return { type: 'attack', cardId: unbeatable.id };
      }
    }
  }

  const cheapest = candidates[0];
  if (!cheapest) {
    return { type: 'pass' };
  }

  if (state.deck.length === 0 && hand.length <= 2) {
    return { type: 'attack', cardId: cheapest.id };
  }

  if (difficulty === 'easy') {
    if (cheapest.suit !== state.trumpSuit && !cheapest.isJoker && safeRngUnit(rng) < 0.75) {
      return { type: 'attack', cardId: cheapest.id };
    }
    return { type: 'pass' };
  }

  const isTaking = state.phase === 'taking';
  if (cheapest.isJoker) {
    return { type: 'pass' };
  }

  if (cheapest.suit === state.trumpSuit) {
    if (isTaking) {
      return { type: 'pass' };
    }
    const allowLowTrump =
      difficulty === 'hard' && state.deck.length === 0 && cheapest.rank <= 9 && hand.length <= 4;
    return allowLowTrump ? { type: 'attack', cardId: cheapest.id } : { type: 'pass' };
  }

  if (isTaking && cheapest.rank >= 13 && state.deck.length > 8 && difficulty === 'hard') {
    return { type: 'pass' };
  }

  return { type: 'attack', cardId: cheapest.id };
}

export function chooseDurakBotTurn(
  context: BotDecisionContext<DurakState>,
): BotTurnAction<DurakMove> | null {
  const { state, botId, difficulty, rng, memory } = context;
  if (state.phase === 'finished' || state.result !== null) {
    return null;
  }
  const activeTargetId = getDurakTimerTargetPlayerId(state);
  if (!activeTargetId || activeTargetId !== botId) {
    return null;
  }
  const actor = getPlayerById(state, botId);
  if (!actor) return null;

  if (state.cheatMode) {
    const catchable = getCatchableCheatsForPlayer(state, botId);
    if (catchable.length > 0) {
      const catchChance = difficulty === 'hard' ? 0.9 : difficulty === 'medium' ? 0.65 : 0.35;
      if (safeRngUnit(rng) < catchChance) {
        const target = catchable[0]!;
        return {
          move: { type: 'catch_cheat', pairIndex: target.pairIndex, slot: target.slot },
          delayMs: 650,
        };
      }
    }
  }

  if (state.phase === 'attacking') {
    const move = chooseAttackMove(state, botId, actor.hand, difficulty, rng, memory);
    return move ? { move, delayMs: 700 } : null;
  }
  if (state.phase === 'defending') {
    const move = chooseDefenseMove(state, botId, actor.hand, difficulty, rng);
    return { move, delayMs: move.type === 'take' ? 800 : 650 };
  }
  const move = chooseThrowMove(state, botId, actor.hand, difficulty, rng);
  return { move, delayMs: move.type === 'pass' ? 620 : 580 };
}

export function applyDurakTimeoutOrSkip(
  state: DurakState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<DurakState> {
  if (state.phase === 'finished') {
    return {
      nextState: state,
      noticeUk: 'Партію вже завершено',
    };
  }

  const activeTargetId = getDurakTimerTargetPlayerId(state);
  if (!activeTargetId || targetPlayerId !== activeTargetId) {
    return {
      nextState: state,
      noticeUk: 'Зараз хід іншого гравця',
    };
  }

  if (state.phase === 'defending') {
    const next = cloneDurakState(state);
    completeTake(next);
    return {
      nextState: next,
      noticeUk: 'Час вийшов — захисник забрав карти зі столу',
    };
  }

  if (state.phase === 'attacking') {
    const attacker = getPlayerById(state, activeTargetId);
    const chosenCard = attacker ? pickLowestAttackCard(attacker.hand, state.trumpSuit) : undefined;
    if (!chosenCard) {
      return {
        nextState: state,
        noticeUk: 'Немає доступних карт для автоматичного ходу',
      };
    }
    const nextState = applyDurakMove(state, activeTargetId, {
      type: 'attack',
      cardId: chosenCard.id,
    });
    return {
      nextState,
      noticeUk: 'Час вийшов — зроблено автоматичний хід з найменшої карти',
    };
  }

  const nextState = applyDurakMove(state, activeTargetId, { type: 'pass' });
  return {
    nextState,
    noticeUk: 'Час вийшов — автоматично обрано «Бито / Пас»',
  };
}
