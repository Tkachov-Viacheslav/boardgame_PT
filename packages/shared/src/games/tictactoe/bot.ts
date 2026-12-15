import {
  botNoise,
  pickRandomBotItem,
  safeRngUnit,
  type BotDecisionContext,
  type BotDifficulty,
  type BotTurnAction,
} from '../../bot-types';
import type { RngFn, TimeoutOrSkipOutcome } from '../../types';
import { findGomokuVcfMove } from './bot-vcf';
import {
  applyTicTacToeMove,
  findTicTacToeWinningLine,
  getOpponentMark,
} from './rules';
import type {
  TicTacToeCell,
  TicTacToeCoord,
  TicTacToeMark,
  TicTacToeMove,
  TicTacToeState,
} from './types';

const AXES: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

const GOMOKU_WIN = 1_000_000;

function cloneBoard(board: readonly (readonly TicTacToeCell[])[]): TicTacToeCell[][] {
  return board.map((row) => [...row]);
}

function findImmediateWinCell(
  board: TicTacToeCell[][],
  boardSize: number,
  winLength: number,
  mark: TicTacToeMark,
): TicTacToeCoord | null {
  for (let row = 0; row < boardSize; row += 1) {
    for (let col = 0; col < boardSize; col += 1) {
      if (board[row]![col] !== null) continue;
      board[row]![col] = mark;
      const win = findTicTacToeWinningLine(board, row, col, mark, winLength);
      board[row]![col] = null;
      if (win.length >= winLength) {
        return { row, col };
      }
    }
  }
  return null;
}

// ---------- Класичний 3x3 Minimax ----------

function minimax3x3(
  board: TicTacToeCell[][],
  currentMark: TicTacToeMark,
  myMark: TicTacToeMark,
  depth: number,
): number {
  let emptyCount = 0;
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      if (board[r]![c] === null) emptyCount += 1;
    }
  }
  if (emptyCount === 0) {
    return 0;
  }

  const isMax = currentMark === myMark;
  let best = isMax ? -100 : 100;
  const nextMark = getOpponentMark(currentMark);

  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      if (board[r]![c] !== null) continue;
      board[r]![c] = currentMark;
      const won = findTicTacToeWinningLine(board, r, c, currentMark, 3).length >= 3;
      const score = won
        ? currentMark === myMark
          ? 20 - depth
          : depth - 20
        : minimax3x3(board, nextMark, myMark, depth + 1);
      board[r]![c] = null;

      if (isMax) {
        if (score > best) best = score;
      } else if (score < best) {
        best = score;
      }
    }
  }
  return best;
}

function chooseClassic3x3Move(
  state: TicTacToeState,
  difficulty: BotDifficulty,
  rng: RngFn,
): TicTacToeCoord | null {
  const board = cloneBoard(state.board);
  const myMark = state.turnMark;
  const oppMark = getOpponentMark(myMark);

  const immediateWin = findImmediateWinCell(board, 3, 3, myMark);
  if (immediateWin) return immediateWin;

  const emptyCells: TicTacToeCoord[] = [];
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      if (board[row]![col] === null) emptyCells.push({ row, col });
    }
  }
  if (emptyCells.length === 0) return null;

  if (difficulty === 'easy') {
    if (safeRngUnit(rng) < 0.4) {
      const block = findImmediateWinCell(board, 3, 3, oppMark);
      if (block) return block;
    }
    return pickRandomBotItem(emptyCells, rng) ?? emptyCells[0]!;
  }

  if (difficulty === 'medium') {
    const block = findImmediateWinCell(board, 3, 3, oppMark);
    if (block) return block;
    if (emptyCells.length === 9) {
      return { row: 1, col: 1 };
    }
    // На середньому рівні грає як звичайна людина: у 52% робить оптимальний Minimax, інакше — вільну клітинку
    if (safeRngUnit(rng) >= 0.52) {
      const nonLosing = emptyCells.filter((cell) => {
        board[cell.row]![cell.col] = myMark;
        const oppImmediate = findImmediateWinCell(board, 3, 3, oppMark);
        board[cell.row]![cell.col] = null;
        return oppImmediate === null;
      });
      return pickRandomBotItem(nonLosing.length > 0 ? nonLosing : emptyCells, rng) ?? emptyCells[0]!;
    }
  }

  if (emptyCells.length === 9) {
    return { row: 1, col: 1 };
  }

  const scored: Array<{ cell: TicTacToeCoord; score: number }> = [];
  for (const cell of emptyCells) {
    board[cell.row]![cell.col] = myMark;
    const score = minimax3x3(board, oppMark, myMark, 1);
    board[cell.row]![cell.col] = null;
    scored.push({ cell, score });
  }
  scored.sort((a, b) => b.score - a.score);

  const bestScore = scored[0]!.score;
  const tiedBest = scored.filter((item) => item.score === bestScore).map((item) => item.cell);
  return pickRandomBotItem(tiedBest, rng) ?? scored[0]!.cell;
}

// ---------- Гомоку 15x15 (5 в ряд) ----------

function scoreLinePattern(run: number, openEnds: number, hasGapExtension: boolean): number {
  if (run >= 5) return GOMOKU_WIN;
  if (run === 4) {
    if (openEnds === 2) return 120_000;
    if (openEnds === 1) return 16_000;
    return 0;
  }
  if (run === 3) {
    if (openEnds === 2) return hasGapExtension ? 22_000 : 12_000;
    if (openEnds === 1) return hasGapExtension ? 6_500 : 1_800;
    return 0;
  }
  if (run === 2) {
    if (openEnds === 2) return hasGapExtension ? 2_400 : 520;
    if (openEnds === 1) return 90;
    return 0;
  }
  if (run === 1 && openEnds === 2) {
    return 24;
  }
  return 0;
}

function evaluateCellForMark(
  board: readonly (readonly TicTacToeCell[])[],
  boardSize: number,
  row: number,
  col: number,
  mark: TicTacToeMark,
): number {
  let total = 0;
  let strongThreats = 0;

  for (const [dr, dc] of AXES) {
    let run = 1;
    let openEnds = 0;
    let hasGapExtension = false;

    for (const dir of [-1, 1]) {
      let r = row + dr * dir;
      let c = col + dc * dir;
      while (r >= 0 && r < boardSize && c >= 0 && c < boardSize && board[r]![c] === mark) {
        run += 1;
        r += dr * dir;
        c += dc * dir;
      }
      if (r >= 0 && r < boardSize && c >= 0 && c < boardSize && board[r]![c] === null) {
        openEnds += 1;
        const nr = r + dr * dir;
        const nc = c + dc * dir;
        if (nr >= 0 && nr < boardSize && nc >= 0 && nc < boardSize && board[nr]![nc] === mark) {
          hasGapExtension = true;
        }
      }
    }

    const lineScore = scoreLinePattern(run, openEnds, hasGapExtension);
    total += lineScore;
    if (lineScore >= 12_000) {
      strongThreats += 1;
    }
  }

  // Бонус за подвійну загрозу (вилку 4+3 або подвійну відкриту 3)
  if (strongThreats >= 2) {
    total += 65_000;
  }

  const center = (boardSize - 1) / 2;
  const dist = Math.abs(row - center) + Math.abs(col - center);
  total += Math.max(0, Math.round((boardSize - dist) * 2));
  return total;
}

function collectGomokuCandidates(
  board: readonly (readonly TicTacToeCell[])[],
  boardSize: number,
  myMark: TicTacToeMark,
  limit: number,
): Array<{ cell: TicTacToeCoord; heuristic: number }> {
  const oppMark = getOpponentMark(myMark);
  const visited = new Uint8Array(boardSize * boardSize);
  const rawCells: TicTacToeCoord[] = [];
  let hasAnyPiece = false;

  for (let r = 0; r < boardSize; r += 1) {
    for (let c = 0; c < boardSize; c += 1) {
      if (board[r]![c] === null) continue;
      hasAnyPiece = true;
      for (let dr = -2; dr <= 2; dr += 1) {
        for (let dc = -2; dc <= 2; dc += 1) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= boardSize || nc < 0 || nc >= boardSize) continue;
          if (board[nr]![nc] !== null) continue;
          const idx = nr * boardSize + nc;
          if (visited[idx] === 1) continue;
          visited[idx] = 1;
          rawCells.push({ row: nr, col: nc });
        }
      }
    }
  }

  if (!hasAnyPiece) {
    const mid = Math.floor(boardSize / 2);
    return [{ cell: { row: mid, col: mid }, heuristic: 100 }];
  }

  const scored = rawCells.map((cell) => {
    const attack = evaluateCellForMark(board, boardSize, cell.row, cell.col, myMark);
    const defense = evaluateCellForMark(board, boardSize, cell.row, cell.col, oppMark);
    return {
      cell,
      heuristic: Math.max(attack, Math.round(defense * 0.94)) + Math.round((attack + defense) * 0.25),
    };
  });

  scored.sort((a, b) => b.heuristic - a.heuristic);
  return scored.slice(0, limit);
}

function evaluateGomokuBoardFast(
  board: readonly (readonly TicTacToeCell[])[],
  boardSize: number,
  turnMark: TicTacToeMark,
): number {
  const oppMark = getOpponentMark(turnMark);
  let myScore = 0;
  let oppScore = 0;

  // Швидке сканування існуючих сегментів по 4 осях (у ~20x швидше за повний перебір кандидатів)
  for (let r = 0; r < boardSize; r += 1) {
    for (let c = 0; c < boardSize; c += 1) {
      const cell = board[r]![c];
      if (cell === null) continue;
      for (const [dr, dc] of AXES) {
        const pr = r - dr;
        const pc = c - dc;
        if (pr >= 0 && pr < boardSize && pc >= 0 && pc < boardSize && board[pr]![pc] === cell) {
          continue; // Цей відрізок уже порахований з його початку
        }
        let run = 0;
        let cr = r;
        let cc = c;
        while (cr >= 0 && cr < boardSize && cc >= 0 && cc < boardSize && board[cr]![cc] === cell) {
          run += 1;
          cr += dr;
          cc += dc;
        }
        let openEnds = 0;
        if (pr >= 0 && pr < boardSize && pc >= 0 && pc < boardSize && board[pr]![pc] === null) {
          openEnds += 1;
        }
        if (cr >= 0 && cr < boardSize && cc >= 0 && cc < boardSize && board[cr]![cc] === null) {
          openEnds += 1;
        }
        const val = scoreLinePattern(run, openEnds, false);
        if (cell === turnMark) myScore += val;
        else oppScore += val;
      }
    }
  }

  // Темп на боці turnMark: власні загрози цінніші, бо саме наш хід
  return myScore * 1.15 - oppScore;
}

interface GomokuBudget {
  readonly deadlineMs: number;
  allowAbort: boolean;
  nodes: number;
  aborted: boolean;
}

function gomokuNegamax(
  board: TicTacToeCell[][],
  boardSize: number,
  winLength: number,
  turnMark: TicTacToeMark,
  depth: number,
  alpha: number,
  beta: number,
  budget: GomokuBudget,
): number {
  budget.nodes += 1;
  if (budget.allowAbort && (budget.nodes & 15) === 0 && Date.now() >= budget.deadlineMs) {
    budget.aborted = true;
    return evaluateGomokuBoardFast(board, boardSize, turnMark);
  }
  if (depth <= 0) {
    return evaluateGomokuBoardFast(board, boardSize, turnMark);
  }

  const candidates = collectGomokuCandidates(board, boardSize, turnMark, 7);
  if (candidates.length === 0) return 0;

  let bestAlpha = alpha;
  const oppMark = getOpponentMark(turnMark);

  for (const { cell } of candidates) {
    board[cell.row]![cell.col] = turnMark;
    const isWin =
      findTicTacToeWinningLine(board, cell.row, cell.col, turnMark, winLength).length >= winLength;
    const score = isWin
      ? GOMOKU_WIN - (5 - depth) * 10
      : -gomokuNegamax(board, boardSize, winLength, oppMark, depth - 1, -beta, -bestAlpha, budget);
    board[cell.row]![cell.col] = null;

    if (budget.aborted) return bestAlpha;
    if (score >= beta) return beta;
    if (score > bestAlpha) bestAlpha = score;
  }

  return bestAlpha;
}

function chooseGomokuMove(
  state: TicTacToeState,
  difficulty: BotDifficulty,
  rng: RngFn,
): TicTacToeCoord | null {
  const board = cloneBoard(state.board);
  const myMark = state.turnMark;
  const oppMark = getOpponentMark(myMark);
  const { boardSize, winLength } = state;

  const myWin = findImmediateWinCell(board, boardSize, winLength, myMark);
  if (myWin) return myWin;

  const oppWin = findImmediateWinCell(board, boardSize, winLength, oppMark);
  if (oppWin && (difficulty !== 'easy' || safeRngUnit(rng) < 0.7)) {
    return oppWin;
  }

  if (difficulty === 'hard') {
    const myVcf = findGomokuVcfMove(board, boardSize, winLength, myMark, 5, 40);
    if (myVcf) {
      return myVcf;
    }
    const oppVcf = findGomokuVcfMove(board, boardSize, winLength, oppMark, 4, 30);
    if (oppVcf) {
      board[oppVcf.row]![oppVcf.col] = myMark;
      const stillHasVcf = findGomokuVcfMove(board, boardSize, winLength, oppMark, 4, 20);
      board[oppVcf.row]![oppVcf.col] = null;
      if (!stillHasVcf) {
        return oppVcf;
      }
      const defenseCandidates = collectGomokuCandidates(board, boardSize, myMark, 10);
      for (const { cell } of defenseCandidates) {
        board[cell.row]![cell.col] = myMark;
        const broken = findGomokuVcfMove(board, boardSize, winLength, oppMark, 3, 15) === null;
        board[cell.row]![cell.col] = null;
        if (broken) {
          return cell;
        }
      }
      return oppVcf;
    }
  }

  const candidates = collectGomokuCandidates(
    board,
    boardSize,
    myMark,
    difficulty === 'hard' ? 10 : 7,
  );
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0]!.cell;

  if (difficulty === 'easy') {
    const pool = candidates.slice(0, Math.min(5, candidates.length));
    let best = pool[0]!.cell;
    let bestVal = pool[0]!.heuristic + botNoise(4500, rng);
    for (let i = 1; i < pool.length; i += 1) {
      const val = pool[i]!.heuristic + botNoise(4500, rng);
      if (val > bestVal) {
        bestVal = val;
        best = pool[i]!.cell;
      }
    }
    return best;
  }

  const maxDepth = difficulty === 'hard' ? 3 : 2;
  const noiseAmp = difficulty === 'hard' ? 0 : 450;
  const budget: GomokuBudget = {
    deadlineMs: Date.now() + (difficulty === 'hard' ? 120 : 50),
    allowAbort: false,
    nodes: 0,
    aborted: false,
  };

  let ordered = candidates.map((c) => c.cell);
  let bestCell = ordered[0]!;

  for (let depth = 1; depth <= maxDepth; depth += 1) {
    budget.allowAbort = depth > 1;
    const scored: Array<{ cell: TicTacToeCoord; score: number }> = [];
    let alpha = -GOMOKU_WIN * 2;
    const beta = GOMOKU_WIN * 2;
    const usePruning = noiseAmp === 0;

    for (const cell of ordered) {
      board[cell.row]![cell.col] = myMark;
      const rawScore = -gomokuNegamax(
        board,
        boardSize,
        winLength,
        oppMark,
        depth - 1,
        -beta,
        usePruning ? -alpha : beta,
        budget,
      );
      board[cell.row]![cell.col] = null;

      if (budget.aborted) break;
      scored.push({ cell, score: rawScore });
      if (usePruning && rawScore > alpha) {
        alpha = rawScore;
      }
    }

    if (budget.aborted) break;

    if (scored.length > 0) {
      scored.sort((a, b) => b.score - a.score);
      ordered = scored.map((item) => item.cell);
      if (noiseAmp > 0 && scored[0]!.score < GOMOKU_WIN - 100) {
        let pick = scored[0]!.cell;
        let pickVal = scored[0]!.score + botNoise(noiseAmp, rng);
        for (let i = 1; i < Math.min(3, scored.length); i += 1) {
          const val = scored[i]!.score + botNoise(noiseAmp, rng);
          if (val > pickVal) {
            pickVal = val;
            pick = scored[i]!.cell;
          }
        }
        bestCell = pick;
      } else {
        bestCell = scored[0]!.cell;
      }
      if (scored[0]!.score >= GOMOKU_WIN - 100) break;
    }
  }

  return bestCell;
}

export function chooseTicTacToeBotMove(
  state: TicTacToeState,
  difficulty: BotDifficulty = 'medium',
  rng: RngFn = Math.random,
): TicTacToeMove | null {
  if (state.result) return null;
  const cell =
    state.boardSize === 3
      ? chooseClassic3x3Move(state, difficulty, rng)
      : chooseGomokuMove(state, difficulty, rng);
  return cell ? { type: 'place', ...cell } : null;
}

export function chooseTicTacToeBotTurn(
  context: BotDecisionContext<TicTacToeState>,
): BotTurnAction<TicTacToeMove> | null {
  const { state, botId, difficulty, rng } = context;
  if (state.result || state.players[state.turnMark].id !== botId) {
    return null;
  }
  const move = chooseTicTacToeBotMove(state, difficulty, rng);
  if (!move) return null;
  return {
    move,
    delayMs: state.boardSize === 3 ? 520 : difficulty === 'hard' ? 760 : 620,
  };
}

export function applyTicTacToeTimeoutOrSkip(
  state: TicTacToeState,
  playerId: string,
): TimeoutOrSkipOutcome<TicTacToeState> {
  if (state.result || state.players[state.turnMark].id !== playerId) {
    return { nextState: state, noticeUk: 'Хід не виконано' };
  }
  const move = chooseTicTacToeBotMove(state, 'medium', () => 0.5);
  if (!move) {
    return { nextState: state, noticeUk: 'Немає вільних клітинок для автоходу' };
  }
  const player = state.players[state.turnMark];
  return {
    nextState: applyTicTacToeMove(state, playerId, move),
    noticeUk: `Автохід за ${player.nickname} через завершення часу`,
  };
}

export function getTicTacToeTimerTargetPlayerId(state: TicTacToeState): string | null {
  if (state.result) {
    return null;
  }
  return state.players[state.turnMark].id;
}
