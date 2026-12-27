'use client';

import { useEffect, useRef, useState } from 'react';
import type { GameId } from '@boardgame/shared';
import { BookOpen, Trophy } from 'lucide-react';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { cn } from '@/lib/cn';
import { CATALOG_GAMES } from '@/lib/gameCatalog';

export interface MobileSpotlightCarouselProps {
  gameIds: readonly GameId[];
  gameIconSrc: Record<GameId, string>;
  onSelectGame: (gameId: GameId) => void;
  onOpenRules: (gameId: GameId) => void;
  onOpenTournament: () => void;
}

function wrapIndex(index: number, total: number): number {
  return ((index % total) + total) % total;
}

function PeekCardButton({
  src,
  title,
  side,
  onClick,
}: {
  src: string;
  title: string;
  side: 'left' | 'right';
  onClick: () => void;
}): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Перемкнути на ${title}`}
      className={cn(
        'absolute top-1/2 z-10 h-[116px] w-[116px] -translate-y-1/2 scale-75 rounded-2xl border border-borderWarm bg-surface p-2 opacity-45 shadow-sm transition hover:opacity-70 active:scale-90 sm:h-[144px] sm:w-[144px]',
        side === 'left' ? '-left-8 sm:left-5' : '-right-8 sm:right-5',
      )}
    >
      <AdaptiveImage
        src={src}
        alt={title}
        width={144}
        height={144}
        sizes="(max-width: 640px) 116px, 144px"
        className="h-full w-full rounded-xl object-contain"
      />
    </button>
  );
}

export function MobileSpotlightCarousel({
  gameIds,
  gameIconSrc,
  onSelectGame,
  onOpenRules,
  onOpenTournament,
}: MobileSpotlightCarouselProps): React.JSX.Element | null {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [direction, setDirection] = useState<number>(1);
  const [hasInteracted, setHasInteracted] = useState<boolean>(false);
  const touchStartX = useRef<number | null>(null);

  const total = gameIds.length;
  const idsKey = gameIds.join(',');

  useEffect(() => {
    setActiveIndex(0);
    setHasInteracted(false);
  }, [idsKey]);

  const safeIndex = total > 0 ? wrapIndex(activeIndex, total) : 0;
  const activeId = gameIds[safeIndex] ?? 'checkers';
  const prevId = total > 1 ? (gameIds[wrapIndex(safeIndex - 1, total)] ?? activeId) : activeId;
  const nextId = total > 1 ? (gameIds[wrapIndex(safeIndex + 1, total)] ?? activeId) : activeId;

  const activeGame = CATALOG_GAMES[activeId];
  const prevGame = CATALOG_GAMES[prevId];
  const nextGame = CATALOG_GAMES[nextId];

  const goTo = (nextIdx: number, dir: number): void => {
    setHasInteracted(true);
    setDirection(dir);
    setActiveIndex(wrapIndex(nextIdx, total));
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) {
        return;
      }
      if (event.key === 'ArrowRight') {
        setHasInteracted(true);
        setDirection(1);
        setActiveIndex((prev) => wrapIndex(prev + 1, total));
      } else if (event.key === 'ArrowLeft') {
        setHasInteracted(true);
        setDirection(-1);
        setActiveIndex((prev) => wrapIndex(prev - 1, total));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [total]);

  const handleTouchStart = (x: number): void => {
    touchStartX.current = x;
  };

  const handleTouchEnd = (endX: number): void => {
    if (touchStartX.current === null) {
      return;
    }
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 40) {
      return;
    }
    if (delta < 0) {
      goTo(activeIndex + 1, 1);
    } else {
      goTo(activeIndex - 1, -1);
    }
  };

  const scrollToList = (): void => {
    const el = document.getElementById('mobile-all-games');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (total === 0) {
    return null;
  }

  return (
    <div
      onTouchStart={(e) => handleTouchStart(e.touches[0]?.clientX ?? 0)}
      onTouchEnd={(e) => handleTouchEnd(e.changedTouches[0]?.clientX ?? 0)}
      className="flex flex-col items-center pb-3 pt-1 select-none"
    >
      <div className="relative flex h-[210px] w-full max-w-[560px] items-center justify-center overflow-x-clip overflow-y-visible sm:h-[260px]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-40 w-40 rounded-full bg-terracotta/12 blur-2xl sm:h-52 sm:w-52"
        />

        {total > 1 && (
          <PeekCardButton
            src={gameIconSrc[prevId]}
            title={prevGame.titleUk}
            side="left"
            onClick={() => goTo(safeIndex - 1, -1)}
          />
        )}

        <button
          key={activeGame.id}
          type="button"
          onClick={() => onSelectGame(activeGame.id)}
          className={cn(
            'relative z-20 h-[176px] w-[176px] rounded-[26px] border-2 border-borderWarm bg-surface p-2.5 shadow-[0_18px_42px_-12px_rgba(58,44,32,0.22)] active:scale-[0.98] dark:shadow-[0_18px_42px_-12px_rgba(0,0,0,0.55)] sm:h-[216px] sm:w-[216px]',
            hasInteracted &&
              (direction >= 0 ? 'animate-spotlight-next' : 'animate-spotlight-prev'),
          )}
        >
          <AdaptiveImage
            src={gameIconSrc[activeGame.id]}
            alt={activeGame.titleUk}
            width={216}
            height={216}
            sizes="(max-width: 640px) 176px, 216px"
            priority
            className="h-full w-full rounded-[18px] object-contain"
          />
        </button>

        {total > 1 && (
          <PeekCardButton
            src={gameIconSrc[nextId]}
            title={nextGame.titleUk}
            side="right"
            onClick={() => goTo(safeIndex + 1, 1)}
          />
        )}
      </div>

      <div className="mt-3 flex flex-col items-center px-3 text-center">
        <div className="flex items-center justify-center gap-2">
          <h2 className="font-serif text-2xl font-bold uppercase tracking-wide text-textPrimary sm:text-3xl">
            {activeGame.titleUk}
          </h2>
          <span className="rounded-lg border border-[#C9B99F] bg-[#F5EFE2] px-2 py-0.5 text-[11px] font-semibold text-textPrimary dark:border-borderWarm dark:bg-table sm:text-xs">
            {activeGame.playersPillUk}
          </span>
        </div>

        <p className="mt-1.5 line-clamp-2 max-w-[300px] text-center text-sm leading-relaxed text-textMuted sm:max-w-[440px] sm:text-base">
          {activeGame.summaryUk}
        </p>

        <div className="mt-4 flex flex-col items-center gap-2.5">
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectGame(activeGame.id)}
              className="rounded-2xl bg-terracotta px-7 py-3 text-sm font-bold uppercase tracking-wider text-onAccent shadow-[0_6px_18px_rgba(196,93,62,0.3)] transition hover:bg-terracottaHover active:scale-[0.98]"
            >
              ГРАТИ →
            </button>

            <button
              type="button"
              onClick={() => onOpenRules(activeGame.id)}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-borderWarm bg-surface px-4 py-3 text-sm font-bold uppercase tracking-wider text-textPrimary shadow-sm transition hover:bg-table active:scale-[0.98]"
            >
              <BookOpen className="h-4 w-4 text-textMuted" />
              <span>ПРАВИЛА</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={scrollToList}
              className="rounded-2xl border border-borderWarm bg-surface/90 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-textMuted transition hover:bg-table/60 active:scale-[0.98]"
            >
              УСІ ІГРИ ↓
            </button>
            <button
              type="button"
              onClick={onOpenTournament}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-terracotta/35 bg-terracotta/10 px-4 py-2 text-xs font-semibold text-terracotta transition hover:bg-terracotta hover:text-onAccent active:scale-[0.98]"
            >
              <Trophy className="h-3.5 w-3.5" />
              Провести турнір (сітка 1 на 1)
            </button>
          </div>
        </div>

        {total > 1 && (
          <div className="mt-4 flex items-center justify-center gap-1.5" aria-label="Вибір гри">
            {gameIds.map((id, idx) => {
              const isCurrent = idx === safeIndex;
              return (
                <button
                  key={id}
                  type="button"
                  aria-label={CATALOG_GAMES[id].titleUk}
                  onClick={() => goTo(idx, idx >= safeIndex ? 1 : -1)}
                  className={cn(
                    'h-2 rounded-full transition-all duration-200',
                    isCurrent ? 'w-7 bg-terracotta' : 'w-2 bg-borderWarm hover:bg-textMuted/50',
                  )}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
