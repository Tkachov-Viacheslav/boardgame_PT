'use client';

import { Bot, Crown, Trophy, UserX } from 'lucide-react';
import {
  BOT_DIFFICULTIES,
  BOT_DIFFICULTY_LABELS_UK,
  type AckResponse,
  type BotDifficulty,
  type ParticipantView,
} from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { LobbyNicknameEditor } from './LobbyNicknameEditor';

export interface SeatedPlayerCardProps {
  player: ParticipantView;
  isMe: boolean;
  canKick: boolean;
  canManageBot?: boolean;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onKickParticipant: (targetPlayerId: string) => void;
  onUpdateBotDifficulty?: (targetPlayerId: string, difficulty: BotDifficulty) => void;
}

const BOT_BADGE_STYLE: Record<BotDifficulty, string> = {
  easy: 'bg-felt text-olive border-olive/30',
  medium:
    'bg-[#F5E8D0] text-[#8E652B] border-[#D6B47B]/45 dark:bg-[#3A2E1E] dark:text-[#DFB674] dark:border-[#DFB674]/30',
  hard: 'bg-terracotta/12 text-terracotta border-terracotta/30',
};

export function SeatedPlayerCard({
  player,
  isMe,
  canKick,
  canManageBot = false,
  onUpdateNickname,
  onKickParticipant,
  onUpdateBotDifficulty,
}: SeatedPlayerCardProps): React.JSX.Element {
  const botDifficulty: BotDifficulty = player.botDifficulty ?? 'medium';

  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-2xl border px-3.5 py-2.5 shadow-sm transition-colors',
        isMe
          ? 'border-terracotta/45 bg-terracotta/[0.04] ring-1 ring-terracotta/20 dark:bg-terracotta/[0.08]'
          : 'border-borderWarm bg-surface',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {player.isBot ? (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-olive/35 bg-felt text-olive">
              <Bot className="h-4.5 w-4.5" />
            </div>
          ) : (
            <AvatarBadge
              nickname={player.nickname}
              avatarSeed={player.avatarSeed}
              avatarUrl={player.avatarUrl}
              isOnline={player.isConnected}
              size="md"
            />
          )}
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
                {player.isBot && (
                  <span
                    className={cn(
                      'shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold',
                      BOT_BADGE_STYLE[botDifficulty],
                    )}
                  >
                    ШІ · {BOT_DIFFICULTY_LABELS_UK[botDifficulty]}
                  </span>
                )}
              </div>
            )}
            <span className="text-xs text-textMuted">
              {player.isBot
                ? botDifficulty === 'hard'
                  ? 'Перемога йде у профіль'
                  : 'Тренувальний суперник'
                : player.isConnected
                  ? 'Готовий до гри'
                  : 'Перепідключення…'}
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
              title={
                player.isBot
                  ? `Прибрати бота ${player.nickname}`
                  : `Виключити ${player.nickname} з кімнати`
              }
              aria-label={
                player.isBot
                  ? `Прибрати бота ${player.nickname}`
                  : `Виключити ${player.nickname}`
              }
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-textMuted transition hover:bg-terracotta/15 hover:text-terracotta"
            >
              <UserX className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {player.isBot && canManageBot && onUpdateBotDifficulty && (
        <div className="flex items-center gap-1 border-t border-borderWarm/60 pt-2">
          {BOT_DIFFICULTIES.map((level) => {
            const active = botDifficulty === level;
            return (
              <button
                key={level}
                type="button"
                onClick={() => {
                  if (!active) onUpdateBotDifficulty(player.id, level);
                }}
                className={cn(
                  'flex-1 rounded-lg py-1 text-[11px] font-semibold transition',
                  active
                    ? level === 'hard'
                      ? 'bg-terracotta text-onAccent shadow-sm'
                      : 'bg-olive text-onAccent shadow-sm'
                    : 'bg-canvas text-textMuted hover:bg-table hover:text-textPrimary',
                )}
              >
                {BOT_DIFFICULTY_LABELS_UK[level]}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
