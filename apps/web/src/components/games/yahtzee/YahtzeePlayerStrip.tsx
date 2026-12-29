'use client';

import type { ParticipantView, YahtzeePlayerState } from '@boardgame/shared';
import { Table2 } from 'lucide-react';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';

export interface YahtzeePlayerStripProps {
  players: readonly YahtzeePlayerState[];
  activePlayerId: string | null;
  selfPlayerId: string;
  inspectedPlayerId: string;
  mobileShowAllTable: boolean;
  round: number;
  totalRounds: number;
  isOrdered: boolean;
  participantsById: Readonly<Record<string, ParticipantView>>;
  onInspectPlayer: (playerId: string) => void;
  onToggleMobileAllTable: () => void;
}

function PlayerChip({
  player,
  isActive,
  isSelf,
  isInspected,
  selectableOnMobile,
  compact,
  participant,
  onSelect,
}: {
  player: YahtzeePlayerState;
  isActive: boolean;
  isSelf: boolean;
  isInspected: boolean;
  selectableOnMobile: boolean;
  compact: boolean;
  participant?: ParticipantView;
  onSelect: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
      className={cn(
        'flex shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl border px-2 py-1 text-left transition-all sm:gap-2 sm:px-3 sm:py-1.5',
        isActive && !player.isRemoved
          ? 'border-terracotta bg-surface shadow-xs ring-2 ring-terracotta/25'
          : 'border-borderWarm/90 bg-surface/85',
        selectableOnMobile && isInspected && !isActive && 'border-olive bg-felt/80',
        player.isRemoved && 'opacity-55',
      )}
    >
      <AvatarBadge
        nickname={player.nickname}
        avatarSeed={participant?.avatarSeed ?? player.avatarSeed}
        avatarUrl={participant?.avatarUrl}
        profileUserId={participant?.userId}
        isOnline={participant?.isConnected ?? true}
        size={compact ? 'sm' : 'md'}
      />
      <div className="flex min-w-0 flex-col">
        <div className="flex items-center gap-1">
          <span className="max-w-[68px] truncate text-[11px] font-semibold text-textPrimary sm:max-w-[104px] sm:text-xs">
            {player.nickname}
          </span>
          {isSelf && <span className="text-[10px] font-medium text-textMuted">(Ви)</span>}
        </div>
        <div className="mt-0.5 flex items-center gap-1">
          <span
            className={cn(
              'inline-flex items-center rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums',
              isActive && !player.isRemoved
                ? 'bg-terracotta text-onAccent'
                : 'bg-olive/15 text-[#3A4D35] dark:bg-olive/25 dark:text-[#B9D8AF]',
            )}
          >
            {player.totalScore}
          </span>
          <span className="font-mono text-[10px] font-medium tabular-nums text-textMuted">
            {player.filledCount}/13
          </span>
        </div>
      </div>
    </div>
  );
}

export function YahtzeePlayerStrip({
  players,
  activePlayerId,
  selfPlayerId,
  inspectedPlayerId,
  mobileShowAllTable,
  round,
  totalRounds,
  isOrdered,
  participantsById,
  onInspectPlayer,
  onToggleMobileAllTable,
}: YahtzeePlayerStripProps) {
  const compact = players.length >= 2;
  const hasMultiplePlayers = players.length >= 2;
  const orderedStripPlayers = [...players].sort((a, b) => {
    if (a.id === selfPlayerId) return -1;
    if (b.id === selfPlayerId) return 1;
    return 0;
  });

  return (
    <div className="flex w-full max-w-6xl shrink-0 items-center justify-between gap-1.5 px-1 pb-1 pt-0.5 sm:px-3 sm:pt-1.5">
      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 sm:gap-2">
        {orderedStripPlayers.map((player) => (
          <PlayerChip
            key={player.id}
            player={player}
            isActive={player.id === activePlayerId}
            isSelf={player.id === selfPlayerId}
            isInspected={!mobileShowAllTable && player.id === inspectedPlayerId}
            selectableOnMobile={hasMultiplePlayers}
            compact={compact}
            participant={participantsById[player.id]}
            onSelect={() => onInspectPlayer(player.id)}
          />
        ))}
      </div>

      {hasMultiplePlayers && (
        <button
          type="button"
          onClick={onToggleMobileAllTable}
          aria-pressed={mobileShowAllTable}
          className={cn(
            'inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition md:hidden',
            mobileShowAllTable
              ? 'border-olive bg-olive text-onAccent shadow-xs'
              : 'border-borderWarm bg-surface text-textPrimary',
          )}
        >
          <Table2 className="h-3.5 w-3.5" />
          <span>Усі</span>
        </button>
      )}

      <div className="hidden shrink-0 items-center gap-1.5 md:flex">
        <span className="rounded-xl border border-borderWarm bg-surface/90 px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-textPrimary">
          Раунд {round}/{totalRounds}
        </span>
        <span className="rounded-xl border border-olive/35 bg-felt px-2.5 py-1 text-xs font-semibold text-olive">
          {isOrdered ? 'По порядку' : 'Класичний'}
        </span>
      </div>
    </div>
  );
}
