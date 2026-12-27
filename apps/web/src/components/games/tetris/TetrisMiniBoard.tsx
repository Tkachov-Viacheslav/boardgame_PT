'use client';

import type {
  RoomReactionEvent,
  TetrisPlayerView,
} from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { TETRIS_PIECE_STYLES } from './tetrisColors';

export interface TetrisMiniBoardProps {
  player: TetrisPlayerView;
  avatarUrl?: string | null;
  reaction?: RoomReactionEvent;
  isLeader?: boolean;
  compact?: boolean;
}

export function TetrisMiniBoard({
  player,
  avatarUrl,
  isLeader = false,
  compact = false,
}: TetrisMiniBoardProps): React.JSX.Element {
  return (
    <div
      className={cn(
        'flex flex-col rounded-xl border bg-surface/90 p-2 shadow-sm transition',
        isLeader
          ? 'border-terracotta/60 ring-1 ring-terracotta/25'
          : 'border-borderWarm',
        player.eliminated && 'opacity-65',
      )}
    >
      <div className="mb-1.5 flex items-center gap-1.5 min-w-0">
        <AvatarBadge
          avatarSeed={player.avatarSeed}
          avatarUrl={avatarUrl}
          nickname={player.nickname}
          size="sm"
        />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-textPrimary">
            {player.nickname}
          </p>
          <p className="text-[10px] font-medium text-textMuted">
            {player.score.toLocaleString('uk-UA')} · {player.lines} л.
          </p>
        </div>
        {player.finishedSprint && (
          <span className="rounded-md bg-olive/15 px-1.5 py-0.5 text-[10px] font-bold text-olive">
            40!
          </span>
        )}
        {player.eliminated && !player.finishedSprint && (
          <span className="rounded-md bg-terracotta/15 px-1.5 py-0.5 text-[10px] font-bold text-terracotta">
            Вибув
          </span>
        )}
      </div>

      <div
        className={cn(
          'relative mx-auto overflow-hidden rounded-lg border border-borderWarm/80 bg-[#18161a] p-[2px]',
          compact ? 'w-[76px]' : 'w-[104px] sm:w-[116px]',
        )}
      >
        <div
          className="grid gap-[0.5px]"
          style={{ gridTemplateColumns: 'repeat(10, minmax(0, 1fr))' }}
        >
          {player.board.map((row, r) =>
            row.map((cell, c) => (
              <div
                key={`${r}-${c}`}
                className={cn(
                  'aspect-square rounded-[1px]',
                  cell ? TETRIS_PIECE_STYLES[cell].mini : 'bg-white/[0.04]',
                )}
              />
            )),
          )}
        </div>

        {player.eliminated && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/45">
            <span className="rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
              Фініш
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
