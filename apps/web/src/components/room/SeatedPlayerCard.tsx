'use client';

import { Crown, Trophy, UserX } from 'lucide-react';
import type { AckResponse, ParticipantView } from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { LobbyNicknameEditor } from './LobbyNicknameEditor';

export interface SeatedPlayerCardProps {
  player: ParticipantView;
  isMe: boolean;
  canKick: boolean;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onKickParticipant: (targetPlayerId: string) => void;
}

export function SeatedPlayerCard({
  player,
  isMe,
  canKick,
  onUpdateNickname,
  onKickParticipant,
}: SeatedPlayerCardProps): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-borderWarm bg-surface px-3.5 py-2.5 shadow-sm">
      <div className="flex min-w-0 items-center gap-2.5">
        <AvatarBadge
          nickname={player.nickname}
          avatarSeed={player.avatarSeed}
          avatarUrl={player.avatarUrl}
          isOnline={player.isConnected}
          size="md"
        />
        <div className="min-w-0">
          {isMe ? (
            <LobbyNicknameEditor
              nickname={player.nickname}
              showSelfBadge
              onSave={onUpdateNickname}
            />
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-textPrimary">
                {player.nickname}
              </span>
            </div>
          )}
          <span className="text-xs text-textMuted">
            {player.isConnected ? 'Готовий до гри' : 'Перепідключення…'}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {(player.wins ?? 0) > 0 && (
          <span
            title={`Перемог у серії: ${player.wins}`}
            className="inline-flex items-center gap-1 rounded-lg bg-felt px-2 py-1 text-[11px] font-bold text-olive"
          >
            <Trophy className="h-3 w-3" />
            {player.wins}
          </span>
        )}
        {player.isHost && (
          <span
            title="Хост кімнати"
            className="inline-flex items-center gap-1 rounded-lg bg-[#F5E8D0] px-2 py-1 text-[11px] font-semibold text-[#8E652B] dark:bg-[#3A2E1E] dark:text-[#DFB674]"
          >
            <Crown className="h-3.5 w-3.5" />
            Хост
          </span>
        )}
        {canKick && (
          <button
            type="button"
            onClick={() => onKickParticipant(player.id)}
            title={`Виключити ${player.nickname} з кімнати`}
            aria-label={`Виключити ${player.nickname}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-textMuted transition hover:bg-terracotta/15 hover:text-terracotta"
          >
            <UserX className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
