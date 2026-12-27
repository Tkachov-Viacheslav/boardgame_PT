'use client';

import type {
  MemoryPlayerView,
  ParticipantView,
  RoomReactionEvent,
} from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';

export interface MemoryScoreStripProps {
  players: readonly MemoryPlayerView[];
  comboBonus: boolean;
  selfPlayerId: string;
  participantsById: Record<string, ParticipantView>;
  activeReactions: Record<string, RoomReactionEvent>;
}

interface PlayerScoreCardProps {
  player: MemoryPlayerView;
  comboBonus: boolean;
  isSelf: boolean;
  participant?: ParticipantView;
  compact: boolean;
}

function PlayerScoreCard({
  player,
  comboBonus,
  isSelf,
  participant,
  compact,
}: PlayerScoreCardProps): React.JSX.Element {
  const isActive = player.isActiveTurn && !player.isRemoved;
  return (
    <div
      className={cn(
        'relative flex shrink-0 items-center gap-1.5 rounded-2xl border px-2 py-1 transition-all sm:gap-2 sm:px-3 sm:py-1.5',
        isActive
          ? 'border-terracotta bg-surface ring-2 ring-terracotta/30 shadow-sm'
          : 'border-borderWarm/90 bg-surface/80',
        player.isRemoved && 'opacity-60',
      )}
    >
      <AvatarBadge
        nickname={player.nickname}
        avatarSeed={participant?.avatarSeed ?? player.avatarSeed ?? player.id}
        isOnline={participant?.isConnected ?? true}
        size={compact ? 'sm' : 'md'}
      />
      <div className="flex min-w-0 flex-col">
        <div className="flex items-center gap-1">
          <span className="max-w-[72px] truncate text-[11px] font-semibold text-textPrimary sm:max-w-[104px] sm:text-xs">
            {player.nickname}
          </span>
          {isSelf && <span className="text-[10px] font-medium text-textMuted">(Ви)</span>}
        </div>
        <div className="mt-0.5 flex items-center gap-1">
          <span
            aria-label={comboBonus ? `Бали: ${player.score}` : `Знайдено пар: ${player.score}`}
            className={cn(
              'inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none',
              isActive
                ? 'bg-terracotta text-onAccent'
                : 'bg-olive/15 text-[#3A4D35] dark:bg-olive/25 dark:text-[#B9D8AF]',
            )}
          >
            {comboBonus ? `Бали: ${player.score}` : `Пари: ${player.score}`}
          </span>
          {comboBonus && player.streak >= 2 && !player.isRemoved && (
            <span
              title={`Серія збігів: ${player.streak} (бонус +${Math.min(player.streak, 3)})`}
              className="inline-flex items-center rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-amber-800 dark:bg-amber-400/20 dark:text-amber-200"
            >
              Серія {player.streak} (+{Math.min(player.streak, 3)})
            </span>
          )}
          {player.isRemoved && (
            <span className="rounded-full bg-borderWarm px-1.5 py-0.5 text-[9px] font-bold leading-none text-textMuted">
              Вибув
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function MemoryScoreStrip({
  players,
  comboBonus,
  selfPlayerId,
  participantsById,
}: MemoryScoreStripProps): React.JSX.Element {
  const compact = players.length >= 3;

  return (
    <div
      aria-label="Рахунок гравців"
      className="flex w-full shrink-0 overflow-x-auto px-2 pb-1 pt-1.5 sm:px-4 sm:pt-2.5"
    >
      <div className="mx-auto flex items-center gap-1.5 sm:gap-2.5">
        {players.map((player) => (
          <PlayerScoreCard
            key={player.id}
            player={player}
            comboBonus={comboBonus}
            isSelf={player.id === selfPlayerId}
            participant={participantsById[player.id]}
            compact={compact}
          />
        ))}
      </div>
    </div>
  );
}
