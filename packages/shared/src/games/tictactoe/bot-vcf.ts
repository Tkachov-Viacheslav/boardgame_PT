import { findTicTacToeWinningLine, getOpponentMark } from './rules';
import type { TicTacToeCell, TicTacToeCoord, TicTacToeMark } from './types';

const AXES: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

interface FourAttack {
  readonly cell: TicTacToeCoord;
  readonly replies: TicTacToeCoord[];
}

function findThreatRepliesForCell(
  board: TicTacToeCell[][],
  boardSize: number,
  winLength: number,
  row: number,
  col: number,
  mark: TicTacToeMark,
): TicTacToeCoord[] {
  const replies: TicTacToeCoord[] = [];
  const seen = new Set<number>();

  board[row]![col] = mark;
  try {
    // Перевіряємо порожні клітинки в радіусі winLength-1 по 4 осях від поставленої фігури
    for (const [dr, dc] of AXES) {
      for (let step = -(winLength - 1); step <= winLength - 1; step += 1) {
        if (step === 0) continue;
        const r = row + dr * step;
        const c = col + dc * step;
        if (r < 0 || r >= boardSize || c < 0 || c >= boardSize) continue;
        if (board[r]![c] !== null) continue;
        const key = r * boardSize + c;
        if (seen.has(key)) continue;

        board[r]![c] = mark;
        const isWin = findTicTacToeWinningLine(board, r, c, mark, winLength).length >= winLength;
        board[r]![c] = null;

        if (isWin) {
          seen.add(key);
          replies.push({ row: r, col: c });
          if (replies.length >= 2) {
            return replies;
          }
        }
      }
    }
  } finally {
    board[row]![col] = null;
  }

  return replies;
}

function collectFourAttacks(
  board: TicTacToeCell[][],
  boardSize: number,
  winLength: number,
  mark: TicTacToeMark,
): FourAttack[] {
  const visited = new Uint8Array(boardSize * boardSize);
  const attacks: FourAttack[] = [];

  for (let r = 0; r < boardSize; r += 1) {
    for (let c = 0; c < boardSize; c += 1) {
      if (board[r]![c] !== mark) continue;
      for (const [dr, dc] of AXES) {
        for (let step = -2; step <= 2; step += 1) {
          if (step === 0) continue;
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (nr < 0 || nr >= boardSize || nc < 0 || nc >= boardSize) continue;
          if (board[nr]![nc] !== null) continue;
          const idx = nr * boardSize + nc;
          if (visited[idx] === 1) continue;
          visited[idx] = 1;

          const replies = findThreatRepliesForCell(board, boardSize, winLength, nr, nc, mark);
          if (replies.length > 0) {
            attacks.push({ cell: { row: nr, col: nc }, replies });
          }
        }
      }
    }
  }

  // Подвійні загрози (відкриті 4 або 4+4) йдуть першими
  attacks.sort((a, b) => b.replies.length - a.replies.length);
  return attacks;
}

function searchVcf(
  board: TicTacToeCell[][],
  boardSize: number,
  winLength: number,
  attacker: TicTacToeMark,
  depth: number,
  deadlineMs: number,
): TicTacToeCoord | null {
  if (depth <= 0 || Date.now() >= deadlineMs) {
    return null;
  }

  const defender = getOpponentMark(attacker);
  const attacks = collectFourAttacks(board, boardSize, winLength, attacker);

  for (const attack of attacks) {
    if (Date.now() >= deadlineMs) return null;

    // 2+ клітинок негайної перемоги (відкрита четвірка або 4+4) — форсований виграш!
    if (attack.replies.length >= 2) {
      return attack.cell;
    }

    const forcedReply = attack.replies[0]!;
    board[attack.cell.row]![attack.cell.col] = attacker;
    board[forcedReply.row]![forcedReply.col] = defender;

    // Якщо вимушена відповідь суперника сама дає йому 5 в ряд — цей шлях не працює
    const defenderWon =
      findTicTacToeWinningLine(board, forcedReply.row, forcedReply.col, defender, winLength)
        .length >= winLength;

    let won = false;
    if (!defenderWon) {
      won =
        searchVcf(board, boardSize, winLength, attacker, depth - 1, deadlineMs) !== null;
    }

    board[forcedReply.row]![forcedReply.col] = null;
    board[attack.cell.row]![attack.cell.col] = null;

    if (won) {
      return attack.cell;
    }
  }

  return null;
}

export function findGomokuVcfMove(
  board: TicTacToeCell[][],
  boardSize: number,
  winLength: number,
  mark: TicTacToeMark,
  maxDepth = 5,
  timeMs = 45,
): TicTacToeCoord | null {
  return searchVcf(board, boardSize, winLength, mark, maxDepth, Date.now() + timeMs);
}
