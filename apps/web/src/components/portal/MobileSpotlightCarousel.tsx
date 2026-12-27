'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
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

const WHEEL_COOLDOWN_MS = 160;
const WHEEL_DELTA_THRESHOLD = 16;

function wrapIndex(index: number, total: number): number {
  return ((index % total) + total) % total;
}

function getCircularOffset(index: number, activeIndex: number, total: number): number {
  let offset = index - activeIndex;
  if (offset > total / 2) {
    offset -= total;
  } else if (offset < -total / 2) {
    offset += total;
  }
  return offset;
}

function getArcCardStyle(offset: number): CSSProperties {
  const abs = Math.abs(offset);
  const sign = offset < 0 ? -1 : 1;

  if (abs === 0) {
    return {
      transform: 'translate3d(0px, 0px, 0) rotate(0deg) scale(1)',
      opacity: 1,
      zIndex: 30,
    };
  }
  if (abs === 1) {
    return {
      transform: `translate3d(calc(${sign} * var(--arc-x1)), var(--arc-y1), 0) rotate(${sign * 13}deg) scale(0.74)`,
      opacity: 0.72,
      zIndex: 20,
    };
  }
  if (abs === 2) {
    return {
      transform: `translate3d(calc(${sign} * var(--arc-x2)), var(--arc-y2), 0) rotate(${sign * 25}deg) scale(0.54)`,
      opacity: 0.34,
      zIndex: 10,
    };
  }

  return {
    transform: `translate3d(calc(${sign} * var(--arc-x3)), var(--arc-y3), 0) rotate(${sign * 34}deg) scale(0.4)`,
    opacity: 0,
    zIndex: 0,
    pointerEvents: 'none',
  };
}

export function MobileSpotlightCarousel({
  gameIds,
  gameIconSrc,
  onSelectGame,
  onOpenRules,
  onOpenTournament,
}: MobileSpotlightCarouselProps): React.JSX.Element | null {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const touchStartX = useRef<number | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const lastWheelAtRef = useRef<number>(0);

  const total = gameIds.length;
  const idsKey = gameIds.join(',');

  useEffect(() => {
    setActiveIndex(0);
  }, [idsKey]);

  const safeIndex = total > 0 ? wrapIndex(activeIndex, total) : 0;
  const activeId = gameIds[safeIndex] ?? 'checkers';
  const activeGame = CATALOG_GAMES[activeId];

  const stepBy = useCallback(
    (delta: number): void => {
      if (total <= 1) {
        return;
      }
      setActiveIndex((prev) => wrapIndex(prev + delta, total));
    },
    [total],
  );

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
        stepBy(1);
      } else if (event.key === 'ArrowLeft') {
        stepBy(-1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [stepBy]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || total <= 1) {
      return;
    }

    const handleWheel = (event: WheelEvent): void => {
      if (document.querySelector('[role="dialog"]')) {
        return;
      }
      const primaryDelta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (Math.abs(primaryDelta) < WHEEL_DELTA_THRESHOLD) {
        return;
      }

      event.preventDefault();
      const now = performance.now();
      if (now - lastWheelAtRef.current < WHEEL_COOLDOWN_MS) {
        return;
      }
      lastWheelAtRef.current = now;
      stepBy(primaryDelta > 0 ? 1 : -1);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [stepBy, total]);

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
    stepBy(delta < 0 ? 1 : -1);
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
      <div
        ref={stageRef}
        className="relative flex h-[230px] w-full max-w-[820px] items-center justify-center overflow-x-clip overflow-y-visible [--arc-x1:118px] [--arc-x2:204px] [--arc-x3:265px] [--arc-y1:26px] [--arc-y2:74px] [--arc-y3:120px] sm:h-[296px] sm:[--arc-x1:168px] sm:[--arc-x2:292px] sm:[--arc-x3:375px] sm:[--arc-y1:32px] sm:[--arc-y2:88px] sm:[--arc-y3:142px]"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-40 w-40 rounded-full bg-terracotta/12 blur-2xl sm:h-52 sm:w-52"
        />

        {gameIds.map((id, idx) => {
          const offset = getCircularOffset(idx, safeIndex, total);
          const isCurrent = offset === 0;
          const isVisible = Math.abs(offset) <= 2;
          const game = CATALOG_GAMES[id];

          return (
            <button
              key={id}
              type="button"
              tabIndex={isVisible ? 0 : -1}
              aria-hidden={!isVisible}
              aria-label={isCurrent ? `Грати в ${game.titleUk}` : `Перемкнути на ${game.titleUk}`}
              onClick={() => {
                if (isCurrent) {
                  onSelectGame(id);
                } else {
                  setActiveIndex(idx);
                }
              }}
              style={getArcCardStyle(offset)}
              className={cn(
                'absolute left-1/2 top-1/2 -ml-[86px] -mt-[86px] h-[172px] w-[172px] rounded-[26px] border-2 border-borderWarm bg-surface p-2.5 will-change-transform transition-[transform,opacity,box-shadow,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:-ml-[106px] sm:-mt-[106px] sm:h-[212px] sm:w-[212px]',
                isCurrent
                  ? 'shadow-[0_18px_42px_-12px_rgba(58,44,32,0.24)] active:scale-[0.98] dark:shadow-[0_18px_42px_-12px_rgba(0,0,0,0.58)]'
                  : 'shadow-xs hover:border-textMuted/50',
              )}
            >
              <AdaptiveImage
                src={gameIconSrc[id]}
                alt={game.titleUk}
                width={212}
                height={212}
                sizes="(max-width: 640px) 172px, 212px"
                priority={isCurrent}
                className="h-full w-full rounded-[18px] object-contain"
              />
            </button>
          );
        })}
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
              className="inline-flex items-center gap-1.5 rounded-2xl border border-borderWarm bg-surface px-4 py-3 text-sm font-bold uppercase tracking-wider text-textPrimary shadow-xs transition hover:bg-table active:scale-[0.98]"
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
                  onClick={() => setActiveIndex(idx)}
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
