'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Crown, Dice5, Sparkles } from 'lucide-react';
import type { SmishnoPlayerView, SmishnoView } from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { DieFace } from './SmishnoCardViews';

const TIE_PREVIEW_MS = 1800;

function DiceStageHeader({
  view,
  winnerId,
  showingTiePreview,
}: {
  view: SmishnoView;
  winnerId: string | null;
  showingTiePreview: boolean;
}): React.JSX.Element {
  return (
    <div className="text-center">
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider',
          winnerId
            ? 'border-olive/40 bg-felt text-olive dark:text-[#A9C79F]'
            : 'border-borderWarm bg-surface text-terracotta',
        )}
      >
        {winnerId ? <Crown className="h-3.5 w-3.5" /> : <Dice5 className="h-3.5 w-3.5" />}
        {winnerId
          ? 'Першого ведучого визначено!'
          : `Жеребкування першого ведучого · Коло ${view.diceRound}`}
      </span>
      <h3 className="mt-2 font-serif text-xl font-semibold text-textPrimary sm:text-2xl">
        {winnerId
          ? 'Переможець жеребкування!'
          : showingTiePreview || view.diceRound > 1
            ? 'Нічия! Перекидають лише лідери'
            : 'Усі кидають по 2 кубики'}
      </h3>
      <p className="mt-1 text-xs text-textMuted sm:text-sm">
        {view.diceNoticeUk ?? 'Хто викине найбільшу суму, той тягне першу чорну картку.'}
      </p>
    </div>
  );
}

function DicePlayerCard({
  player,
  roll,
  isMe,
  isWinner,
  isTieContender,
  isCurrentLeader,
  hasWinner,
  dimmed,
  dieKeySuffix,
}: {
  player: SmishnoPlayerView;
  roll: [number, number] | null;
  isMe: boolean;
  isWinner: boolean;
  isTieContender: boolean;
  isCurrentLeader: boolean;
  hasWinner: boolean;
  dimmed: boolean;
  dieKeySuffix: string;
}): React.JSX.Element {
  const total = roll ? roll[0] + roll[1] : null;

  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-2.5 rounded-2xl border p-3.5 transition-all duration-300',
        isWinner
          ? 'animate-dice-winner border-2 border-olive bg-[#F4F9F0] ring-2 ring-olive/35 dark:bg-[#232F1F]'
          : isTieContender
            ? 'border-2 border-terracotta/70 bg-[#FFF7F3] shadow-sm dark:bg-[#33221C]'
            : dimmed
              ? 'scale-[0.98] border-borderWarm/60 bg-canvas/60 opacity-50'
              : 'border-borderWarm bg-surface shadow-sm',
        isMe && !hasWinner && !isTieContender && player.isDiceContender && 'ring-1 ring-terracotta/50',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <AvatarBadge
            nickname={player.nickname}
            avatarSeed={player.avatarSeed}
            isOnline={!player.removed}
            size="sm"
          />
          <span className="truncate text-sm font-semibold text-textPrimary">
            {player.nickname}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isWinner && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-olive px-2 py-0.5 text-[11px] font-bold text-onAccent">
              <Crown className="h-3 w-3" />
              Ведучий!
            </span>
          )}
          {isTieContender && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-terracotta/15 px-2 py-0.5 text-[11px] font-bold text-terracotta">
              <Sparkles className="h-3 w-3" />
              Перекидає
            </span>
          )}
          {total !== null && (
            <span
              className={cn(
                'rounded-lg px-2 py-0.5 text-xs font-extrabold',
                isWinner
                  ? 'bg-olive text-onAccent'
                  : isCurrentLeader || isTieContender
                    ? 'bg-terracotta/15 text-terracotta'
                    : 'bg-table text-textPrimary',
              )}
            >
              = {total}
            </span>
          )}
        </div>
      </div>

      <div className="flex min-h-[52px] items-center justify-center gap-2.5">
        {roll ? (
          <>
            <DieFace key={`${player.id}-0-${roll[0]}-${dieKeySuffix}`} value={roll[0]} rolling />
            <DieFace key={`${player.id}-1-${roll[1]}-${dieKeySuffix}`} value={roll[1]} rolling />
          </>
        ) : (
          <span className="text-xs font-medium text-textMuted">
            {player.isDiceContender ? 'Очікуємо кидок…' : 'Не бере участь'}
          </span>
        )}
      </div>
    </div>
  );
}

export function SmishnoDiceStage({
  view,
  myId,
  isBusy,
  winnerId = null,
  onRollDice,
  onContinue,
}: {
  view: SmishnoView;
  myId: string;
  isBusy: boolean;
  winnerId?: string | null;
  onRollDice: () => void;
  onContinue?: () => void;
}): React.JSX.Element {
  const [showingTiePreview, setShowingTiePreview] = useState(false);
  const prevRoundRef = useRef<number>(view.diceRound);

  useEffect(() => {
    if (winnerId) {
      setShowingTiePreview(false);
      return;
    }
    if (view.diceRound > prevRoundRef.current && view.previousDiceRolls) {
      prevRoundRef.current = view.diceRound;
      setShowingTiePreview(true);
      const timer = window.setTimeout(() => setShowingTiePreview(false), TIE_PREVIEW_MS);
      return () => window.clearTimeout(timer);
    }
    prevRoundRef.current = view.diceRound;
  }, [view.diceRound, view.previousDiceRolls, winnerId]);

  const currentLeaderTotal =
    !winnerId && !showingTiePreview
      ? view.players.reduce((max, p) => {
          if (!p.isDiceContender || !p.diceRoll) return max;
          return Math.max(max, p.diceRoll[0] + p.diceRoll[1]);
        }, -1)
      : -1;

  const dieKeySuffix = winnerId ? 'win' : showingTiePreview ? `tie-${view.diceRound}` : `r${view.diceRound}`;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 pb-16 sm:pb-4">
      <DiceStageHeader view={view} winnerId={winnerId} showingTiePreview={showingTiePreview} />

      <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
        {view.players.map((player) => {
          const prevRoll = view.previousDiceRolls?.[player.id] ?? null;
          const roll =
            winnerId || showingTiePreview
              ? (prevRoll ?? player.diceRoll)
              : (player.diceRoll ?? (player.isDiceContender ? null : prevRoll));
          const total = roll ? roll[0] + roll[1] : null;
          const isWinner = Boolean(winnerId && player.id === winnerId);
          const isTieContender = !winnerId && showingTiePreview && player.isDiceContender;
          const isCurrentLeader =
            !winnerId &&
            !showingTiePreview &&
            currentLeaderTotal > 0 &&
            player.isDiceContender &&
            total === currentLeaderTotal;
          const dimmed = Boolean(winnerId && !isWinner) || (!winnerId && !player.isDiceContender);

          return (
            <DicePlayerCard
              key={player.id}
              player={player}
              roll={roll}
              isMe={player.id === myId}
              isWinner={isWinner}
              isTieContender={isTieContender}
              isCurrentLeader={isCurrentLeader}
              hasWinner={Boolean(winnerId)}
              dimmed={dimmed}
              dieKeySuffix={dieKeySuffix}
            />
          );
        })}
      </div>

      {winnerId ? (
        onContinue && (
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex items-center gap-2 rounded-2xl bg-olive px-6 py-3 text-sm font-bold text-onAccent shadow-[0_6px_18px_rgba(86,112,79,0.3)] transition hover:bg-oliveHover sm:text-base"
          >
            До чорної колоди
            <ArrowRight className="h-5 w-5" />
          </button>
        )
      ) : (
        !showingTiePreview &&
        view.canRollDice && (
          <button
            type="button"
            disabled={isBusy}
            onClick={onRollDice}
            className="inline-flex items-center gap-2 rounded-2xl bg-terracotta px-6 py-3 text-sm font-bold text-onAccent shadow-[0_6px_18px_rgba(196,93,62,0.32)] transition hover:bg-terracottaHover disabled:opacity-60 sm:text-base"
          >
            <Dice5 className="h-5 w-5" />
            Кинути 2 кубики
          </button>
        )
      )}
    </div>
  );
}
