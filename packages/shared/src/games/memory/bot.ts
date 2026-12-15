import {
  pickRandomBotItem,
  safeRngUnit,
  type BotDecisionContext,
  type BotDifficulty,
  type BotMatchMemory,
  type BotTurnAction,
} from '../../bot-types';
import type { TimeoutOrSkipOutcome } from '../../types';
import type { MemoryMove, MemoryState } from './types';
import { applyMemoryMove, getFlippableIndices } from './rules';

function pickDeterministicIndex(indices: readonly number[], seed: number): number {
  const safeSeed = Math.abs(Math.trunc(seed));
  return indices[safeSeed % indices.length]!;
}

export function observeMemoryStateForBot(
  _previousState: MemoryState | null,
  nextState: MemoryState,
  memory: BotMatchMemory,
): void {
  // Запам'ятовуємо ТІЛЬКИ реально відкриті картки (без підглядання в закриті!)
  for (const idx of nextState.currentFlips) {
    const card = nextState.cards[idx];
    if (card && card.matchedBy === null) {
      memory.memorySeen.set(idx, { owlId: card.owlId, seenAtSeq: nextState.turnSeq });
    }
  }

  if (nextState.lastMismatch) {
    for (const revealed of nextState.lastMismatch.cards) {
      const card = nextState.cards[revealed.index];
      if (card && card.matchedBy === null) {
        memory.memorySeen.set(revealed.index, {
          owlId: revealed.owlId,
          seenAtSeq: nextState.lastMismatch.turnSeq,
        });
      }
    }
  }

  // Прибираємо з пам'яті вже зібрані пари
  for (const idx of Array.from(memory.memorySeen.keys())) {
    const card = nextState.cards[idx];
    if (!card || card.matchedBy !== null) {
      memory.memorySeen.delete(idx);
    }
  }
}

function getRecalledCards(
  state: MemoryState,
  difficulty: BotDifficulty,
  memory: BotMatchMemory | undefined,
  rng: () => number,
): Map<number, number> {
  const recalled = new Map<number, number>();
  if (!memory) return recalled;

  const maxAge = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 10 : 1000;
  const baseRecall = difficulty === 'easy' ? 0.48 : difficulty === 'medium' ? 0.78 : 0.97;

  for (const [idx, entry] of memory.memorySeen.entries()) {
    const card = state.cards[idx];
    if (!card || card.matchedBy !== null) continue;
    const age = Math.max(0, state.turnSeq - entry.seenAtSeq);
    if (age > maxAge) continue;
    const decay = difficulty === 'hard' ? 0 : age * (difficulty === 'easy' ? 0.08 : 0.025);
    if (safeRngUnit(rng) <= Math.max(0.1, baseRecall - decay)) {
      recalled.set(idx, entry.owlId);
    }
  }

  return recalled;
}

export function chooseMemoryBotTurn(
  context: BotDecisionContext<MemoryState>,
): BotTurnAction<MemoryMove> | null {
  const { state, botId, difficulty, rng, memory } = context;
  if (state.result !== null || state.activePlayerId !== botId) {
    return null;
  }

  const flippable = getFlippableIndices(state);
  if (flippable.length === 0) {
    return null;
  }

  const recalled = getRecalledCards(state, difficulty, memory, rng);
  const flippableSet = new Set(flippable);
  const unseen = flippable.filter((idx) => !memory?.memorySeen.has(idx));

  // Друга картка ходу: шукаємо пару для вже відкритої першої картки
  if (state.currentFlips.length === 1) {
    const firstIdx = state.currentFlips[0]!;
    const firstCard = state.cards[firstIdx];
    if (firstCard) {
      for (const [idx, owlId] of recalled.entries()) {
        if (idx !== firstIdx && flippableSet.has(idx) && owlId === firstCard.owlId) {
          return {
            move: { type: 'flip', index: idx },
            delayMs: 650,
          };
        }
      }
    }

    // Не знаємо пару -> відкриваємо невідому картку для розвідки
    const targetPool = unseen.length > 0 ? unseen : flippable;
    const chosen = pickRandomBotItem(targetPool, rng) ?? flippable[0]!;
    return {
      move: { type: 'flip', index: chosen },
      delayMs: 680,
    };
  }

  // Перша картка ходу: чи знаємо ми вже готову пару серед відкритих раніше?
  const byOwl = new Map<number, number[]>();
  for (const [idx, owlId] of recalled.entries()) {
    if (!flippableSet.has(idx)) continue;
    const list = byOwl.get(owlId) ?? [];
    list.push(idx);
    byOwl.set(owlId, list);
  }

  for (const indices of byOwl.values()) {
    if (indices.length >= 2) {
      const hasRecentMismatch =
        state.lastMismatch !== null && state.lastMismatch.turnSeq === state.turnSeq;
      return {
        move: { type: 'flip', index: indices[0]! },
        delayMs: hasRecentMismatch ? 1150 : 720,
      };
    }
  }

  // Якщо готової пари не знаємо — відкриваємо невідому картку, щоб зібрати нову інформацію
  const targetPool = unseen.length > 0 ? unseen : flippable;
  const chosen = pickRandomBotItem(targetPool, rng) ?? flippable[0]!;
  const hasRecentMismatch =
    state.lastMismatch !== null && state.lastMismatch.turnSeq === state.turnSeq;

  return {
    move: { type: 'flip', index: chosen },
    delayMs: hasRecentMismatch ? 1200 : 750,
  };
}

export function applyMemoryTimeoutOrSkip(
  state: MemoryState,
  targetPlayerId: string,
): TimeoutOrSkipOutcome<MemoryState> {
  if (state.result !== null || state.activePlayerId !== targetPlayerId) {
    return {
      nextState: state,
      noticeUk: 'Хід не потребує автозавершення',
    };
  }

  const player = state.players.find((item) => item.id === targetPlayerId);
  const playerName = player?.nickname ?? 'Гравець';

  let nextState = state;
  if (nextState.currentFlips.length === 0) {
    const firstCandidates = getFlippableIndices(nextState);
    if (firstCandidates.length === 0) {
      return { nextState, noticeUk: 'Немає доступних карток для ходу' };
    }
    const firstIndex = pickDeterministicIndex(firstCandidates, nextState.turnSeq);
    nextState = applyMemoryMove(nextState, targetPlayerId, {
      type: 'flip',
      index: firstIndex,
    });
  }

  if (nextState.result === null && nextState.currentFlips.length === 1) {
    const secondCandidates = getFlippableIndices(nextState);
    if (secondCandidates.length > 0) {
      const stride = Math.floor(nextState.turnSeq / Math.max(secondCandidates.length, 1));
      const secondIndex = pickDeterministicIndex(
        secondCandidates,
        nextState.turnSeq + stride + 1,
      );
      nextState = applyMemoryMove(nextState, targetPlayerId, {
        type: 'flip',
        index: secondIndex,
      });
    }
  }

  return {
    nextState,
    noticeUk: `Час вийшов — бот зробив хід за ${playerName}`,
  };
}
