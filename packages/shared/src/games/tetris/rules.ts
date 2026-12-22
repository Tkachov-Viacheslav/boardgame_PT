import type {
  GameResult,
  PlayerInfo,
  PlayerRemovedOutcome,
  RngFn,
  TurnTimerOption,
} from '../../types';
import {
  canPlaceTetrisPiece,
  createEmptyTetrisBoard,
  generateTetrisSevenBag,
  getTetrisSpawnPos,
  lockTetrisPiece,
} from './pieces';
import {
  TETRIS_NEXT_PREVIEW_COUNT,
  TETRIS_SPRINT_TARGET_LINES,
  TETRIS_ULTRA_DURATION_SEC,
  type TetrisConfig,
  type TetrisMove,
  type TetrisPieceType,
  type TetrisPlayerState,
  type TetrisState,
} from './types';

const LINE_CLEAR_BASE_SCORES: readonly number[] = [0, 100, 300, 500, 800];
const MIN_QUEUE_BUFFER = 14;

function createInitialSeed(rng?: RngFn): number {
  const sample = rng ? rng() : Math.random();
  const normalized = Number.isFinite(sample) ? Math.abs(sample) % 1 : 0.42;
  return (Math.floor(normalized * 0xffffffff) ^ 0x9e3779b9) >>> 0;
}

export function ensureTetrisQueue(
  queue: readonly TetrisPieceType[],
  rngSeed: number,
  minLength: number,
): { pieceQueue: TetrisPieceType[]; rngSeed: number } {
  if (queue.length >= minLength) {
    return { pieceQueue: [...queue], rngSeed };
  }
  const nextQueue = [...queue];
  let seed = rngSeed;
  while (nextQueue.length < minLength) {
    const generated = generateTetrisSevenBag(seed);
    nextQueue.push(...generated.bag);
    seed = generated.nextSeed;
  }
  return { pieceQueue: nextQueue, rngSeed: seed };
}

export function resolveTetrisActivePiece(
  player: TetrisPlayerState,
  pieceQueue: readonly TetrisPieceType[],
  useHold: boolean,
): {
  activePiece: TetrisPieceType;
  nextHoldPiece: TetrisPieceType | null;
  nextPieceIndex: number;
} {
  const current = pieceQueue[player.pieceIndex]!;
  if (!useHold) {
    return {
      activePiece: current,
      nextHoldPiece: player.holdPiece,
      nextPieceIndex: player.pieceIndex + 1,
    };
  }
  if (player.holdPiece !== null) {
    return {
      activePiece: player.holdPiece,
      nextHoldPiece: current,
      nextPieceIndex: player.pieceIndex + 1,
    };
  }
  return {
    activePiece: pieceQueue[player.pieceIndex + 1]!,
    nextHoldPiece: current,
    nextPieceIndex: player.pieceIndex + 2,
  };
}

export function createInitialTetrisState(
  players: PlayerInfo[],
  config: TetrisConfig,
  rng?: RngFn,
  nowMs: number = Date.now(),
): TetrisState {
  const initialSeed = createInitialSeed(rng);
  const { pieceQueue, rngSeed } = ensureTetrisQueue([], initialSeed, MIN_QUEUE_BUFFER);
  const playerOrder = players.map((p) => p.id);
  const playerMap: Record<string, TetrisPlayerState> = {};

  for (const p of players) {
    playerMap[p.id] = {
      id: p.id,
      nickname: p.nickname,
      avatarSeed: p.avatarSeed,
      board: createEmptyTetrisBoard(),
      pieceIndex: 0,
      holdPiece: null,
      score: 0,
      lines: 0,
      level: config.startLevel,
      combo: 0,
      backToBack: false,
      piecesPlaced: 0,
      eliminated: false,
      finishedSprint: false,
      finishedAtMs: null,
      lastClearLines: 0,
    };
  }

  return {
    config,
    players: playerMap,
    playerOrder,
    pieceQueue,
    rngSeed,
    startedAtMs: nowMs,
    result: null,
  };
}

export function getTetrisTimerDurationMs(
  config: TetrisConfig,
  state: TetrisState,
  _defaultTurnTimerSec: TurnTimerOption,
): number {
  if (state.result !== null) {
    return 0;
  }
  if (config.mode === 'ultra') {
    return TETRIS_ULTRA_DURATION_SEC * 1000;
  }
  return 0;
}

export function shouldPreserveTetrisTimer(
  previousState: TetrisState,
  nextState: TetrisState,
): boolean {
  return (
    previousState.config.mode === 'ultra' &&
    nextState.config.mode === 'ultra' &&
    nextState.result === null
  );
}

export function getTetrisTimerTargetPlayerId(state: TetrisState): string | null {
  if (state.result !== null || state.config.mode !== 'ultra') {
    return null;
  }
  return state.playerOrder[0] ?? null;
}

export function validateTetrisMove(
  state: TetrisState,
  playerId: string,
  move: TetrisMove,
): { valid: true } | { valid: false; reasonUk: string } {
  if (state.result !== null) {
    return { valid: false, reasonUk: 'Партія вже завершена' };
  }
  const player = state.players[playerId];
  if (!player) {
    return { valid: false, reasonUk: 'Гравця не знайдено в партії' };
  }
  if (player.eliminated || player.finishedSprint) {
    return { valid: false, reasonUk: 'Ви вже завершили гру в цій партії' };
  }
  if (move.pieceIndex !== player.pieceIndex) {
    return { valid: false, reasonUk: 'Синхронізація фігури застаріла' };
  }
  if (move.type === 'topOut') {
    return { valid: true };
  }
  if (move.useHold) {
    return { valid: false, reasonUk: 'Функція Hold вимкнена' };
  }

  const { pieceQueue } = ensureTetrisQueue(
    state.pieceQueue,
    state.rngSeed,
    player.pieceIndex + 4,
  );
  const { activePiece } = resolveTetrisActivePiece(player, pieceQueue, move.useHold);

  if (!canPlaceTetrisPiece(player.board, activePiece, move.rotation, move.row, move.col)) {
    return { valid: false, reasonUk: 'Фігуру неможливо розмістити в цій позиції' };
  }
  if (canPlaceTetrisPiece(player.board, activePiece, move.rotation, move.row + 1, move.col)) {
    return { valid: false, reasonUk: 'Фігура має спиратися на дно або інший блок' };
  }
  return { valid: true };
}

function formatScore(score: number): string {
  return score.toLocaleString('uk-UA');
}

function resolveRankWinner(
  players: TetrisPlayerState[],
  primaryMetric: (p: TetrisPlayerState) => number,
  secondaryMetric: (p: TetrisPlayerState) => number,
  reasonFormatter: (winner: TetrisPlayerState) => string,
  drawReasonUk: string,
): GameResult {
  const sorted = [...players].sort((a, b) => {
    const diff = primaryMetric(b) - primaryMetric(a);
    if (diff !== 0) return diff;
    return secondaryMetric(b) - secondaryMetric(a);
  });
  const first = sorted[0]!;
  const second = sorted[1];
  if (
    second &&
    primaryMetric(first) === primaryMetric(second) &&
    secondaryMetric(first) === secondaryMetric(second)
  ) {
    return { status: 'draw', reasonUk: drawReasonUk };
  }
  return {
    status: 'win',
    winnerId: first.id,
    loserId: sorted.length === 2 ? second?.id : undefined,
    reasonUk: reasonFormatter(first),
  };
}

export function evaluateTetrisResult(
  state: TetrisState,
  timeExpired = false,
): GameResult | null {
  const allPlayers = state.playerOrder
    .map((id) => state.players[id])
    .filter((p): p is TetrisPlayerState => Boolean(p));

  if (allPlayers.length === 0) {
    return { status: 'draw', reasonUk: 'Усі гравці залишили партію' };
  }

  // Соло-режим (1 гравець)
  if (allPlayers.length === 1) {
    const solo = allPlayers[0]!;
    if (state.config.mode === 'sprint' && solo.finishedSprint) {
      return {
        status: 'win',
        winnerId: solo.id,
        reasonUk: `Спринт ${TETRIS_SPRINT_TARGET_LINES} ліній виконано! Рахунок: ${formatScore(solo.score)}`,
      };
    }
    if (timeExpired) {
      return {
        status: 'win',
        winnerId: solo.id,
        reasonUk: `Ультра завершено! Набрано ${formatScore(solo.score)} очок (${solo.lines} ліній)`,
      };
    }
    if (solo.eliminated) {
      return {
        status: 'win',
        winnerId: solo.id,
        reasonUk: `Гру завершено: ${formatScore(solo.score)} очок · ${solo.lines} ліній · Рівень ${solo.level}`,
      };
    }
    return null;
  }

  // Мультиплеєр: Спринт — перший на 40 лініях перемагає одразу
  if (state.config.mode === 'sprint') {
    const sprintWinner = allPlayers.find((p) => p.finishedSprint);
    if (sprintWinner) {
      const other = allPlayers.length === 2 ? allPlayers.find((p) => p.id !== sprintWinner.id) : undefined;
      return {
        status: 'win',
        winnerId: sprintWinner.id,
        loserId: other?.id,
        reasonUk: `${sprintWinner.nickname} першим зібрав ${TETRIS_SPRINT_TARGET_LINES} ліній (${formatScore(sprintWinner.score)} очок)`,
      };
    }
  }

  const alive = allPlayers.filter((p) => !p.eliminated);

  // Ультра: вийшов час або всі вибули
  if (state.config.mode === 'ultra' && (timeExpired || alive.length === 0)) {
    return resolveRankWinner(
      allPlayers,
      (p) => p.score,
      (p) => p.lines,
      (w) => `${w.nickname} переміг в Ультра з рахунком ${formatScore(w.score)} (${w.lines} ліній)`,
      'Нічия в режимі Ультра за очками й лініями',
    );
  }

  // Якщо всі вибули (Марафон або Спринт)
  if (alive.length === 0) {
    if (state.config.mode === 'sprint') {
      return resolveRankWinner(
        allPlayers,
        (p) => p.lines,
        (p) => p.score,
        (w) => `${w.nickname} переміг у Спринті: ${w.lines} ліній (${formatScore(w.score)} очок)`,
        'Нічия у Спринті за лініями й очками',
      );
    }
    return resolveRankWinner(
      allPlayers,
      (p) => p.score,
      (p) => p.lines,
      (w) => `${w.nickname} переміг з рахунком ${formatScore(w.score)} (${w.lines} ліній)`,
      'Нічия за очками й очищеними лініями',
    );
  }

  // Марафон: якщо лишився 1 живий і він вже випереджає всіх вибулих за очками — дострокова перемога
  if (state.config.mode === 'marathon' && alive.length === 1) {
    const survivor = alive[0]!;
    const eliminatedPlayers = allPlayers.filter((p) => p.eliminated);
    const maxEliminatedScore = Math.max(...eliminatedPlayers.map((p) => p.score), -1);
    if (survivor.score > maxEliminatedScore) {
      const other = allPlayers.length === 2 ? eliminatedPlayers[0] : undefined;
      return {
        status: 'win',
        winnerId: survivor.id,
        loserId: other?.id,
        reasonUk: `${survivor.nickname} переміг з рахунком ${formatScore(survivor.score)} (${survivor.lines} ліній)`,
      };
    }
  }

  return null;
}

function calculatePlacementPoints(
  clearedLines: number,
  level: number,
  prevCombo: number,
  prevBackToBack: boolean,
  dropBonus: number,
): { points: number; nextCombo: number; nextBackToBack: boolean } {
  const baseLineScore = (LINE_CLEAR_BASE_SCORES[clearedLines] ?? 0) * level;
  const isTetris = clearedLines === 4;
  const b2bMultiplier = isTetris && prevBackToBack ? 1.5 : 1;
  const linePoints = Math.round(baseLineScore * b2bMultiplier);

  const nextCombo = clearedLines > 0 ? prevCombo + 1 : 0;
  const comboPoints = nextCombo > 1 ? 50 * (nextCombo - 1) * level : 0;
  const nextBackToBack = isTetris ? true : clearedLines > 0 ? false : prevBackToBack;

  return {
    points: linePoints + comboPoints + dropBonus,
    nextCombo,
    nextBackToBack,
  };
}

export function applyTetrisMove(
  state: TetrisState,
  playerId: string,
  move: TetrisMove,
  nowMs: number = Date.now(),
): TetrisState {
  const player = state.players[playerId];
  if (!player || state.result !== null) {
    return state;
  }

  if (move.type === 'topOut') {
    const nextPlayers: Record<string, TetrisPlayerState> = {
      ...state.players,
      [playerId]: {
        ...player,
        eliminated: true,
        finishedAtMs: nowMs,
        lastClearLines: 0,
      },
    };
    const nextState: TetrisState = { ...state, players: nextPlayers };
    return { ...nextState, result: evaluateTetrisResult(nextState) };
  }

  const ensured = ensureTetrisQueue(
    state.pieceQueue,
    state.rngSeed,
    player.pieceIndex + TETRIS_NEXT_PREVIEW_COUNT + MIN_QUEUE_BUFFER,
  );
  const { activePiece, nextHoldPiece, nextPieceIndex } = resolveTetrisActivePiece(
    player,
    ensured.pieceQueue,
    move.useHold,
  );

  const locked = lockTetrisPiece(
    player.board,
    activePiece,
    move.rotation,
    move.row,
    move.col,
  );
  const { points, nextCombo, nextBackToBack } = calculatePlacementPoints(
    locked.clearedLines,
    player.level,
    player.combo,
    player.backToBack,
    move.dropBonus,
  );

  const nextLines = player.lines + locked.clearedLines;
  const nextLevel = Math.min(
    20,
    Math.max(state.config.startLevel, state.config.startLevel + Math.floor(nextLines / 10)),
  );
  const finishedSprint =
    state.config.mode === 'sprint' && nextLines >= TETRIS_SPRINT_TARGET_LINES;

  const nextPiece = ensured.pieceQueue[nextPieceIndex]!;
  const spawnPos = getTetrisSpawnPos(nextPiece);
  const cannotSpawnNext = !canPlaceTetrisPiece(
    locked.board,
    nextPiece,
    0,
    spawnPos.row,
    spawnPos.col,
  );
  const eliminated = !finishedSprint && (locked.overflowedTop || cannotSpawnNext);

  const updatedPlayer: TetrisPlayerState = {
    ...player,
    board: locked.board,
    pieceIndex: nextPieceIndex,
    holdPiece: nextHoldPiece,
    score: player.score + points,
    lines: nextLines,
    level: nextLevel,
    combo: nextCombo,
    backToBack: nextBackToBack,
    piecesPlaced: player.piecesPlaced + 1,
    eliminated,
    finishedSprint,
    finishedAtMs: eliminated || finishedSprint ? nowMs : null,
    lastClearLines: locked.clearedLines,
  };

  const nextState: TetrisState = {
    ...state,
    pieceQueue: ensured.pieceQueue,
    rngSeed: ensured.rngSeed,
    players: {
      ...state.players,
      [playerId]: updatedPlayer,
    },
  };

  return {
    ...nextState,
    result: evaluateTetrisResult(nextState),
  };
}

export function applyTetrisTimeoutOrSkip(
  state: TetrisState,
  _targetPlayerId: string,
): { nextState: TetrisState; noticeUk: string } {
  if (state.result !== null) {
    return { nextState: state, noticeUk: 'Партія вже завершена' };
  }
  const result = evaluateTetrisResult(state, true);
  return {
    nextState: { ...state, result },
    noticeUk: 'Час режиму Ультра вичерпано!',
  };
}

export function handleTetrisPlayerRemoved(
  state: TetrisState,
  playerId: string,
): PlayerRemovedOutcome<TetrisState> {
  const player = state.players[playerId];
  if (!player || state.result !== null) {
    return { nextState: state };
  }

  const nextPlayers: Record<string, TetrisPlayerState> = {
    ...state.players,
    [playerId]: {
      ...player,
      eliminated: true,
      finishedAtMs: Date.now(),
    },
  };
  const nextState: TetrisState = { ...state, players: nextPlayers };
  return {
    nextState: { ...nextState, result: evaluateTetrisResult(nextState) },
    noticeUk: `${player.nickname} залишив партію`,
  };
}
