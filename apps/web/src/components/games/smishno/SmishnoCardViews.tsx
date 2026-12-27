'use client';

import type { ReactNode } from 'react';
import { Check, Crown, Heart } from 'lucide-react';
import type { SmishnoCard } from '@boardgame/shared';
import { cn } from '@/lib/cn';

const PIP_LAYOUTS: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export function DieFace({
  value,
  rolling = false,
  size = 'md',
}: {
  value: number;
  rolling?: boolean;
  size?: 'sm' | 'md';
}): React.JSX.Element {
  const pips = PIP_LAYOUTS[value] ?? [4];
  return (
    <div
      aria-label={`Кубик ${value}`}
      className={cn(
        'grid grid-cols-3 grid-rows-3 place-items-center rounded-xl border-2 border-[#3A2C20]/25 bg-[#FFFDF8] shadow-[0_4px_10px_rgba(58,44,32,0.16)] dark:border-[#CBBBA0] dark:bg-[#F5EFE2] dark:shadow-[0_6px_14px_rgba(0,0,0,0.45)]',
        size === 'sm' ? 'h-8 w-8 p-1.5' : 'h-12 w-12 p-2',
        rolling && 'animate-dice-tumble',
      )}
    >
      {Array.from({ length: 9 }).map((_, idx) => (
        <span
          key={idx}
          className={cn(
            'rounded-full transition-opacity',
            size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2',
            pips.includes(idx)
              ? value === 6
                ? 'bg-terracotta'
                : 'bg-[#3A2C20]'
              : 'opacity-0',
          )}
        />
      ))}
    </div>
  );
}

function renderBlackCardText(text: string): ReactNode {
  const parts = text.split(/(___+)/g);
  return parts.map((part, idx) =>
    /^___+$/.test(part) ? (
      <span
        key={idx}
        className="mx-1 inline-block min-w-[4.5rem] border-b-2 border-dashed border-terracotta/85 px-1.5 text-center text-terracotta"
      >
        &nbsp;
      </span>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

export function BlackCardView({
  text,
  roundNumber,
  remainingCount,
  labelUk = 'Чорна картка',
  compact = false,
}: {
  text: string;
  roundNumber?: number;
  remainingCount?: number;
  labelUk?: string;
  compact?: boolean;
}): React.JSX.Element {
  return (
    <div
      className={cn(
        'relative flex flex-col justify-between overflow-hidden rounded-3xl border border-[#4A3B2F] bg-[#1F1A17] text-[#FFFDF8] shadow-[0_18px_38px_-14px_rgba(24,18,14,0.62)] dark:border-[#635243] dark:shadow-[0_18px_38px_-12px_rgba(0,0,0,0.75)]',
        compact ? 'min-h-[130px] p-4 sm:p-5' : 'min-h-[148px] p-4 sm:min-h-[205px] sm:p-6',
      )}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#D3C4AC]">
        <span className="inline-flex items-center gap-1.5">
          <Heart className="h-3.5 w-3.5 fill-terracotta text-terracotta" />
          {labelUk}
          {roundNumber ? ` · №${roundNumber}` : ''}
        </span>
        {typeof remainingCount === 'number' && (
          <span className="rounded-lg bg-white/10 px-2 py-0.5 text-[10px] font-bold text-[#EFE3CE]">
            У колоді: {remainingCount}
          </span>
        )}
      </div>

      <p
        className={cn(
          'my-3 font-serif font-semibold leading-snug text-[#FFFDF8]',
          compact ? 'text-base sm:text-lg' : 'text-lg sm:text-xl',
        )}
      >
        {renderBlackCardText(text)}
      </p>

      <div className="flex items-center justify-between text-[10px] font-medium text-[#A99884]">
        <span>Смішно-грішно</span>
        <span className="inline-flex items-center gap-1">
          <Heart className="h-2.5 w-2.5 fill-current" />
          <Heart className="h-2.5 w-2.5 fill-terracotta text-terracotta" />
          <Heart className="h-2.5 w-2.5 fill-current" />
        </span>
      </div>
    </div>
  );
}

export interface WhiteCardViewProps {
  card: SmishnoCard | null;
  revealed?: boolean;
  selected?: boolean;
  focused?: boolean;
  isMine?: boolean;
  isWinner?: boolean;
  disabled?: boolean;
  dimmed?: boolean;
  authorNickname?: string | null;
  voteCount?: number | null;
  actionHintUk?: string | null;
  onClick?: () => void;
}

export function WhiteCardView({
  card,
  revealed = true,
  selected = false,
  focused = false,
  isMine = false,
  isWinner = false,
  disabled = false,
  dimmed = false,
  authorNickname = null,
  voteCount = null,
  actionHintUk = null,
  onClick,
}: WhiteCardViewProps): React.JSX.Element {
  const isInteractive = Boolean(onClick) && !disabled;

  if (!revealed || !card) {
    return (
      <button
        type="button"
        disabled={!isInteractive}
        onClick={(event) => {
          event.currentTarget.blur();
          onClick?.();
        }}
        className={cn(
          'group relative flex min-h-[132px] w-full flex-col items-center justify-center rounded-2xl border-2 border-[#D7C6AC] bg-[#EFE3CE] p-4 text-center shadow-sm transition dark:border-borderWarm dark:bg-table',
          isInteractive
            ? 'cursor-pointer border-terracotta/60 hover:-translate-y-1 hover:border-terracotta hover:shadow-md'
            : 'cursor-default opacity-90',
        )}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#C9B393] bg-[#FFFDF8] shadow-inner dark:border-borderWarm dark:bg-surface">
          <Heart className="h-5 w-5 fill-terracotta/85 text-terracotta" />
        </div>
        <span className="mt-2.5 text-xs font-bold uppercase tracking-wider text-textPrimary">
          {actionHintUk ?? 'Закрита відповідь'}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={!isInteractive}
      onClick={(event) => {
        event.currentTarget.blur();
        onClick?.();
      }}
      className={cn(
        'relative flex min-h-[132px] w-full flex-col justify-between rounded-2xl border-2 bg-[#FFFDF8] p-3.5 text-left transition dark:bg-[#F5EFE2]',
        isWinner
          ? 'border-olive bg-[#F5F9F2] shadow-[0_10px_24px_-8px_rgba(86,112,79,0.45)] dark:bg-[#E7F0E2] dark:shadow-[0_10px_24px_-8px_rgba(0,0,0,0.55)]'
          : selected
            ? 'border-terracotta bg-[#FFF7F3] shadow-[0_10px_22px_-8px_rgba(196,93,62,0.4)] -translate-y-0.5 dark:bg-[#F7E9E2] dark:shadow-[0_10px_22px_-8px_rgba(0,0,0,0.55)]'
            : focused && !dimmed
              ? 'border-terracotta/70 shadow-md animate-spotlight-next'
              : 'border-[#E2D6C1] shadow-sm dark:border-[#CBBBA0] dark:shadow-[0_6px_16px_rgba(0,0,0,0.38)]',
        isInteractive && !selected && 'cursor-pointer hover:-translate-y-0.5 hover:border-terracotta/70 hover:shadow-md',
        !isInteractive && 'cursor-default',
        dimmed && 'opacity-45 saturate-50 bg-[#EFE8DA] dark:bg-[#D8CFC0]',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {isWinner && (
            <span className="inline-flex items-center gap-1 rounded-md bg-olive px-1.5 py-0.5 text-[10px] font-bold text-onAccent">
              <Crown className="h-3 w-3" />
              Переможець
            </span>
          )}
          {isMine && (
            <span className="rounded-md border border-[#E2D6C1] bg-[#F6F1E7] px-1.5 py-0.5 text-[10px] font-bold text-[#6E5E4E]">
              Ваша
            </span>
          )}
        </div>
        {selected && (
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-terracotta text-onAccent">
            <Check className="h-3 w-3" />
          </span>
        )}
      </div>

      <p className="my-2 text-sm font-semibold leading-snug text-[#3A2C20]">
        {card.text}
      </p>

      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="truncate font-medium text-[#6E5E4E]">
          {authorNickname ?? (actionHintUk ?? 'Біла картка')}
        </span>
        {typeof voteCount === 'number' && (
          <span className="shrink-0 rounded-md bg-[#EAE0CE] px-1.5 py-0.5 font-bold text-[#3A2C20]">
            {voteCount} гол.
          </span>
        )}
      </div>
    </button>
  );
}
