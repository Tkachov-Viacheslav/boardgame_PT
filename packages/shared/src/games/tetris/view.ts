import type { ParticipantRole } from '../../types';
import { ensureTetrisQueue } from './rules';
import {
  TETRIS_NEXT_PREVIEW_COUNT,
  type TetrisPlayerView,
  type TetrisState,
  type TetrisView,
} from './types';

export function getTetrisView(
  state: TetrisState,
  viewerId: string,
  role: ParticipantRole,
): TetrisView {
  const maxPieceIndex = state.playerOrder.reduce((max, id) => {
    const idx = state.players[id]?.pieceIndex ?? 0;
    return Math.max(max, idx);
  }, 0);

  const { pieceQueue } = ensureTetrisQueue(
    state.pieceQueue,
    state.rngSeed,
    maxPieceIndex + TETRIS_NEXT_PREVIEW_COUNT + 2,
  );

  const players: TetrisPlayerView[] = state.playerOrder
    .map((id) => state.players[id])
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => {
      const currentPiece = pieceQueue[p.pieceIndex]!;
      const nextPieces = pieceQueue.slice(
        p.pieceIndex + 1,
        p.pieceIndex + 1 + TETRIS_NEXT_PREVIEW_COUNT,
      );
      return {
        id: p.id,
        nickname: p.nickname,
        avatarSeed: p.avatarSeed,
        board: p.board.map((row) => [...row]),
        pieceIndex: p.pieceIndex,
        currentPiece,
        nextPieces,
        holdPiece: p.holdPiece,
        score: p.score,
        lines: p.lines,
        level: p.level,
        combo: p.combo,
        backToBack: p.backToBack,
        piecesPlaced: p.piecesPlaced,
        eliminated: p.eliminated,
        finishedSprint: p.finishedSprint,
        lastClearLines: p.lastClearLines,
      };
    });

  return {
    config: state.config,
    startedAtMs: state.startedAtMs,
    meId: role === 'player' && state.players[viewerId] ? viewerId : null,
    players,
    result: state.result,
  };
}
