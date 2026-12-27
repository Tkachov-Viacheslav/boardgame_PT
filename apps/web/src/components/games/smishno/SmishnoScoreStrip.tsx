'use client';

import { Check, Crown, Dice5, Vote } from 'lucide-react';
import type { RoomReactionEvent, SmishnoPhase, SmishnoPlayerView } from '@boardgame/shared';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { getReactionSticker } from '@/lib/reactionStickers';

function getPlayerStatusBadge(player: SmishnoPlayerView, phase: SmishnoPhase): string | null {
  if (player.removed) return 'Вийшов';
  if (phase === 'dice_roll') {
    if (!player.isDiceContender) return 'Поза колом';
    return player.diceRoll ? `Сума ${player.diceRoll[0] + player.diceRoll[1]}` : 'Кидає…';
  }
  if (phase === 'submitting') {
    if (!player.needsToSubmit) return 'Ведучий';
    return player.hasSubmitted ? 'Здав' : 'Обирає…';
  }
  if (phase === 'voting') {
    if (!player.needsToVote) return 'Чекає';
    return player.hasVoted ? 'Голос ✓' : 'Голосує…';
  }
  return null;
}

export function SmishnoScoreStrip({
  players,
  myId,
  phase,
  mode,
  targetScore = null,
  fortunePlayerId,
  activeReactions,
}: {
  players: SmishnoPlayerView[];
  myId: string;
  phase: SmishnoPhase;
  mode: 'classic' | 'fortune';
  targetScore?: number | null;
  fortunePlayerId: string | null;
  activeReactions: Record<string, RoomReactionEvent>;
}): React.JSX.Element {
  return (
    <div className="flex w-full gap-2 overflow-x-auto px-0.5 pb-1 pt-2">
      {players.map((player) => {
        const isMe = player.id === myId;
        const isActiveFortune = mode === 'fortune' && fortunePlayerId === player.id;
        const badgeText = mode === 'classic' ? getPlayerStatusBadge(player, phase) : isActiveFortune ? 'Тягне' : null;
        const reaction = activeReactions[player.id];
        const sticker = reaction ? getReactionSticker(reaction.emoji) : null;

        return (
          <div
            key={player.id}
            className={cn(
              'relative flex min-w-[132px] shrink-0 items-center gap-2 rounded-2xl border px-2.5 py-2 transition',
              player.removed
                ? 'border-borderWarm/60 bg-canvas/40 opacity-50'
                : player.isHost || isActiveFortune
                  ? 'border-terracotta/55 bg-surface shadow-sm'
                  : 'border-borderWarm bg-surface/85',
              isMe && 'ring-1 ring-olive/40',
            )}
          >
            <AvatarBadge
              nickname={player.nickname}
              avatarSeed={player.avatarSeed}
              isOnline={!player.removed}
              size="sm"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span className="truncate text-xs font-bold text-textPrimary">
                  {player.nickname}
                </span>
                {player.isHost && (
                  <Crown className="h-3 w-3 shrink-0 text-terracotta" aria-label="Ведучий" />
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                {mode === 'classic' && (
                  <span className="font-bold text-textPrimary">
                    {targetScore ? `${player.score}/${targetScore} ★` : `${player.score} ★`}
                  </span>
                )}
                {badgeText && (
                  <span
                    className={cn(
                      'inline-flex items-center gap-0.5 rounded px-1 py-0.2 text-[10px] font-semibold',
                      player.hasSubmitted || player.hasVoted
                        ? 'bg-felt text-olive'
                        : 'bg-canvas text-textMuted',
                    )}
                  >
                    {phase === 'dice_roll' && <Dice5 className="h-2.5 w-2.5" />}
                    {phase === 'voting' && player.hasVoted && <Vote className="h-2.5 w-2.5" />}
                    {phase === 'submitting' && player.hasSubmitted && <Check className="h-2.5 w-2.5" />}
                    {badgeText}
                  </span>
                )}
              </div>
            </div>

            {reaction && (
              <span className="absolute -right-1.5 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-borderWarm bg-surface shadow">
                {sticker ? (
                  <AdaptiveImage
                    src={sticker.src}
                    alt={sticker.labelUk}
                    width={22}
                    height={22}
                    sizes="22px"
                    className="h-5 w-5 object-contain"
                  />
                ) : (
                  <span className="text-sm leading-none">{reaction.emoji}</span>
                )}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
