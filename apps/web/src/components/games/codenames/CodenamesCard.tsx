'use client';

import type { ClientCard, CodenamesPlayer } from '@boardgame/shared';
import { Check, Eye, Flag, Skull } from 'lucide-react';
import { cn } from '@/lib/cn';

interface CodenamesCardProps {
  card: ClientCard;
  playersById: Map<string, CodenamesPlayer>;
  isSpymasterView: boolean;
  canInteract: boolean;
  markMode: boolean;
  viewerId: string;
  onPrimaryAction: (cardId: number) => void;
  onToggleMark: (cardId: number) => void;
}

function getCardClasses(card: ClientCard, isSpymasterView: boolean): string {
  if (card.isRevealed) {
    if (card.role === 'red') {
      return 'bg-rose-700 text-rose-50 border-rose-800 dark:bg-rose-800 dark:border-rose-600 shadow-inner';
    }
    if (card.role === 'blue') {
      return 'bg-sky-700 text-sky-50 border-sky-800 dark:bg-sky-800 dark:border-sky-600 shadow-inner';
    }
    if (card.role === 'assassin') {
      return 'bg-zinc-950 text-zinc-100 border-zinc-700 shadow-inner ring-2 ring-rose-500/70';
    }
    return 'bg-stone-300/90 text-stone-700 border-stone-400 dark:bg-stone-700 dark:text-stone-200 dark:border-stone-600';
  }

  if (isSpymasterView) {
    if (card.role === 'red') {
      return 'bg-rose-100 text-rose-950 border-rose-500 dark:bg-rose-950/60 dark:text-rose-100 dark:border-rose-500/80';
    }
    if (card.role === 'blue') {
      return 'bg-sky-100 text-sky-950 border-sky-500 dark:bg-sky-950/60 dark:text-sky-100 dark:border-sky-500/80';
    }
    if (card.role === 'assassin') {
      return 'bg-zinc-900 text-zinc-100 border-zinc-600 ring-1 ring-amber-400/60';
    }
    return 'bg-amber-50/90 text-stone-800 border-amber-300/80 dark:bg-stone-800/80 dark:text-stone-200 dark:border-stone-600';
  }

  return 'bg-surface text-textPrimary border-borderWarm hover:border-terracotta/70 hover:-translate-y-0.5 shadow-sm';
}

function renderRoleBadge(card: ClientCard, isSpymasterView: boolean) {
  if (!card.isRevealed && !isSpymasterView) return null;
  if (card.role === 'assassin') {
    return <Skull className="h-3.5 w-3.5 shrink-0 opacity-90" />;
  }
  if (card.isRevealed) {
    return <Check className="h-3 w-3 shrink-0 opacity-80" />;
  }
  if (card.role === 'red' || card.role === 'blue') {
    return <Eye className="h-3 w-3 shrink-0 opacity-60" />;
  }
  return null;
}

export function CodenamesCard({
  card,
  playersById,
  isSpymasterView,
  canInteract,
  markMode,
  viewerId,
  onPrimaryAction,
  onToggleMark,
}: CodenamesCardProps) {
  const isMarkedByMe = card.markedByIds.includes(viewerId);
  const marks = card.markedByIds
    .map((id) => playersById.get(id)?.nickname)
    .filter((name): name is string => Boolean(name));

  const handleClick = () => {
    if (!canInteract || card.isRevealed) return;
    if (markMode) {
      onToggleMark(card.id);
    } else {
      onPrimaryAction(card.id);
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    if (!canInteract || card.isRevealed) return;
    e.preventDefault();
    onToggleMark(card.id);
  };

  const wordLen = card.word.length;
  const textSizeClass =
    wordLen >= 11
      ? 'text-[9px] sm:text-[11px] lg:text-xs'
      : wordLen >= 8
        ? 'text-[10px] sm:text-xs lg:text-sm'
        : 'text-[11px] sm:text-sm lg:text-[15px]';

  return (
    <button
      type="button"
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      disabled={!canInteract || card.isRevealed}
      className={cn(
        'group relative flex min-h-[54px] sm:min-h-[68px] lg:min-h-[78px] w-full flex-col items-center justify-center rounded-xl border-2 px-1 py-1.5 text-center transition-all select-none',
        getCardClasses(card, isSpymasterView),
        canInteract && !card.isRevealed ? 'cursor-pointer active:scale-[0.98]' : 'cursor-default',
        isMarkedByMe && !card.isRevealed && 'ring-2 ring-amber-500 ring-offset-1 ring-offset-table',
      )}
      aria-label={`${card.word}${card.isRevealed ? ' (відкрито)' : ''}`}
    >
      <span
        className={cn(
          'w-full break-words font-extrabold uppercase tracking-tight leading-tight',
          textSizeClass,
        )}
      >
        {card.word}
      </span>

      {(card.isRevealed || (isSpymasterView && card.role !== 'neutral')) && (
        <span className="absolute right-1 top-1">{renderRoleBadge(card, isSpymasterView)}</span>
      )}

      {!card.isRevealed && marks.length > 0 && (
        <span
          className="absolute bottom-0.5 left-1 right-1 flex flex-wrap items-center justify-center gap-0.5"
          title={`Мітки: ${marks.join(', ')}`}
        >
          {marks.slice(0, 3).map((name, idx) => (
            <span
              key={`${name}-${idx}`}
              className="inline-flex max-w-[44px] items-center gap-0.5 truncate rounded bg-amber-400/90 px-1 py-px text-[8px] font-bold text-zinc-950"
            >
              <Flag className="h-2 w-2 shrink-0" />
              {name.slice(0, 4)}
            </span>
          ))}
          {marks.length > 3 && (
            <span className="rounded bg-amber-400/90 px-1 py-px text-[8px] font-bold text-zinc-950">
              +{marks.length - 3}
            </span>
          )}
        </span>
      )}
    </button>
  );
}
