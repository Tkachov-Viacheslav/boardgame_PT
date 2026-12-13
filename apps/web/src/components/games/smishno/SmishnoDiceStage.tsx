'use client';

import { Dice5 } from 'lucide-react';
import type { SmishnoView } from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { DieFace } from './SmishnoCardViews';

export function SmishnoDiceStage({
  view,
  myId,
  isBusy,
  onRollDice,
}: {
  view: SmishnoView;
  myId: string;
  isBusy: boolean;
  onRollDice: () => void;
}): JSX.Element {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-4 pb-16 sm:pb-4">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-borderWarm bg-surface px-3 py-1 text-xs font-bold uppercase tracking-wider text-terracotta">
          <Dice5 className="h-3.5 w-3.5" />
          Жеребкування першого ведучого · Коло {view.diceRound}
        </span>
        <h3 className="mt-2 font-serif text-xl font-semibold text-textPrimary sm:text-2xl">
          {view.diceRound > 1
            ? 'Нічия! Перекидають лише лідери'
            : 'Усі кидають по 2 кубики'}
        </h3>
        <p className="mt-1 text-xs text-textMuted sm:text-sm">
          {view.diceNoticeUk ?? 'Хто викине найбільшу суму, той тягне першу чорну картку.'}
        </p>
      </div>

      <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
        {view.players.map((player) => {
          const prevRoll = view.previousDiceRolls?.[player.id] ?? null;
          const roll = player.diceRoll ?? (player.isDiceContender ? null : prevRoll);
          const total = roll ? roll[0] + roll[1] : null;
          const isMe = player.id === myId;

          return (
            <div
              key={player.id}
              className={cn(
                'flex flex-col justify-between gap-2.5 rounded-2xl border p-3.5 transition',
                player.isDiceContender
                  ? 'border-borderWarm bg-surface shadow-sm'
                  : 'border-borderWarm/60 bg-canvas/60 opacity-60',
                isMe && player.isDiceContender && 'ring-1 ring-terracotta/50',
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
                {total !== null && (
                  <span className="rounded-lg bg-table px-2 py-0.5 text-xs font-extrabold text-textPrimary">
                    = {total}
                  </span>
                )}
              </div>

              <div className="flex min-h-[52px] items-center justify-center gap-2.5">
                {roll ? (
                  <>
                    <DieFace value={roll[0]} rolling />
                    <DieFace value={roll[1]} rolling />
                  </>
                ) : (
                  <span className="text-xs font-medium text-textMuted">
                    {player.isDiceContender ? 'Очікуємо кидок…' : 'Не бере участь'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {view.canRollDice && (
        <button
          type="button"
          disabled={isBusy}
          onClick={onRollDice}
          className="inline-flex items-center gap-2 rounded-2xl bg-terracotta px-6 py-3 text-sm font-bold text-surface shadow-[0_6px_18px_rgba(196,93,62,0.32)] transition hover:bg-[#B14F32] disabled:opacity-60 sm:text-base"
        >
          <Dice5 className="h-5 w-5" />
          Кинути 2 кубики
        </button>
      )}
    </div>
  );
}
