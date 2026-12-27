'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Clock, Eye, EyeOff, RotateCw, Sparkles } from 'lucide-react';
import type { InvestigationView, RoomTimerView } from '@boardgame/shared';
import { useTurnCountdown } from '@/hooks/useTurnCountdown';
import { cn } from '@/lib/cn';

export interface InvestigationCaseCardProps {
  view: InvestigationView;
  timer: RoomTimerView;
}

function FiligreeDivider(): React.JSX.Element {
  return (
    <div className="my-3 flex items-center justify-center gap-2 text-[#D9B878]/75" aria-hidden="true">
      <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#D9B878]/70" />
      <span className="text-xs leading-none">❖</span>
      <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#D9B878]/70" />
    </div>
  );
}

function CardParagraphs({
  text,
  className,
}: {
  text: string;
  className?: string;
}): React.JSX.Element {
  const paragraphs = text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  const isMultiParagraph = paragraphs.length > 1;

  return (
    <div
      className={cn(
        'mt-4 space-y-2.5 text-sm leading-relaxed sm:text-base sm:leading-relaxed',
        isMultiParagraph ? 'text-left' : 'text-center',
        className,
      )}
    >
      {paragraphs.map((paragraph, idx) => (
        <p key={idx} className="whitespace-pre-line">
          {paragraph}
        </p>
      ))}
    </div>
  );
}

function RevealReasonBadge({ view }: { view: InvestigationView }): React.JSX.Element | null {
  if (view.phase !== 'revealed') return null;

  if (view.revealReason === 'solved') {
    const solver = view.players.find((p) => p.id === view.solverId);
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
        <Sparkles className="h-3 w-3" />
        {solver ? `Розкрив(ла): ${solver.nickname} (+1 б.)` : 'Справу розкрито'}
      </span>
    );
  }
  if (view.revealReason === 'timeout') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
        <Clock className="h-3 w-3" />
        Час вийшов — розгадку відкрито
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#D9B878]/40 bg-[#D9B878]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#F2DCAA]">
      Розгадку відкрито ведучим
    </span>
  );
}

export function InvestigationCaseCard({ view, timer }: InvestigationCaseCardProps): React.JSX.Element {
  const prefersReducedMotion = useReducedMotion();
  const countdown = useTurnCountdown(timer, 0);
  const [showBack, setShowBack] = useState<boolean>(false);

  const canFlip = view.card.answer !== null;

  // Reset to front when a new case / card arrives
  useEffect(() => {
    setShowBack(false);
  }, [view.card.id, view.caseNumber]);

  // Smoothly auto-flip to the answer side when the round is revealed (solved / timeout / give_up)
  useEffect(() => {
    if (view.phase === 'revealed') {
      const delayMs = view.revealReason === 'timeout' ? 180 : 80;
      const id = window.setTimeout(() => setShowBack(true), delayMs);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [view.phase, view.revealReason]);

  const progressRatio =
    timer.enabled && timer.durationMs > 0
      ? Math.max(0, Math.min(1, countdown.remainingMs / timer.durationMs))
      : 0;
  const isUrgent = countdown.enabled && !countdown.isPaused && countdown.remainingSec <= 15;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-textMuted">
        <div className="flex items-center gap-2">
          <span className="rounded-lg border border-borderWarm bg-surface px-2.5 py-1 font-semibold text-textPrimary">
            Справа №{view.caseNumber}
          </span>
          <span className="hidden sm:inline">
            У колоді: {view.remainingCards + 1} з {view.totalCards}
          </span>
        </div>

        {countdown.enabled && view.phase === 'investigating' && (
          <div
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold transition-colors',
              isUrgent
                ? 'animate-pulse border-terracotta/60 bg-terracotta/15 text-terracotta'
                : 'border-borderWarm bg-surface text-textPrimary',
            )}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{countdown.formattedClock}</span>
          </div>
        )}
      </div>

      {countdown.enabled && view.phase === 'investigating' && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-borderWarm/60">
          <motion.div
            className={cn(
              'h-full rounded-full transition-colors duration-300',
              isUrgent ? 'bg-terracotta' : 'bg-olive',
            )}
            initial={false}
            animate={{ width: `${Math.round(progressRatio * 100)}%` }}
            transition={{ duration: 0.4, ease: 'linear' }}
          />
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={`${view.caseNumber}-${view.card.id}`}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="[perspective:1200px]"
        >
          <motion.div
            animate={{ rotateY: !prefersReducedMotion && showBack ? 180 : 0 }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative grid w-full"
          >
            {/* FRONT FACE: Case title & riddle */}
            <div
              style={{ backfaceVisibility: 'hidden' }}
              className={cn(
                'col-start-1 row-start-1 flex min-h-[240px] w-full flex-col justify-between rounded-3xl border border-[#D9B878]/35 bg-gradient-to-br from-[#161B29] via-[#121622] to-[#0D1018] p-5 text-[#F5EFE2] shadow-[0_18px_42px_-16px_rgba(10,14,24,0.65)] selection:bg-[#D9B878]/35 selection:text-[#FFF9EC] sm:min-h-[268px] sm:p-7',
                prefersReducedMotion && showBack && 'hidden',
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#D9B878]/85">
                    Умова справи
                  </span>
                  <RevealReasonBadge view={view} />
                </div>

                <FiligreeDivider />

                <h2 className="text-center font-serif text-xl font-semibold tracking-wide text-[#FFF9EC] sm:text-2xl">
                  {view.card.title}
                </h2>
                <CardParagraphs text={view.card.question} className="text-[#E7DFCE]" />

                <FiligreeDivider />
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#C8BDA7]">
                <span>
                  {view.isMeLeader
                    ? 'Ви ведучий — можете підглянути розгадку'
                    : view.phase === 'revealed'
                      ? 'Розгадку вже відкрито'
                      : 'Ставте запитання ведучому'}
                </span>

                {canFlip && (
                  <button
                    type="button"
                    onClick={() => setShowBack(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9B878]/45 bg-[#D9B878]/15 px-3 py-1.5 text-xs font-semibold text-[#F7E5BE] transition hover:bg-[#D9B878]/25"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Розгадка
                  </button>
                )}
              </div>
            </div>

            {/* BACK FACE: Secret / Revealed answer */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                transform: prefersReducedMotion ? 'none' : 'rotateY(180deg)',
              }}
              className={cn(
                'col-start-1 row-start-1 flex min-h-[240px] w-full flex-col justify-between rounded-3xl border border-[#D9B878]/55 bg-gradient-to-br from-[#1F1A17] via-[#191513] to-[#120F0E] p-5 text-[#F5EFE2] shadow-[0_18px_42px_-16px_rgba(10,14,24,0.7)] selection:bg-[#D9B878]/35 selection:text-[#FFF9EC] sm:min-h-[268px] sm:p-7',
                prefersReducedMotion && !showBack && 'hidden',
              )}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E5C17B]">
                    {view.phase === 'revealed' ? 'Розгадка справи' : 'Таємно: лише для ведучого'}
                  </span>
                  <RevealReasonBadge view={view} />
                </div>

                <FiligreeDivider />

                <h2 className="text-center font-serif text-xl font-semibold tracking-wide text-[#FFF9EC] sm:text-2xl">
                  {view.card.title}
                </h2>
                <motion.div
                  initial={false}
                  animate={{ opacity: showBack ? 1 : 0 }}
                  transition={{ duration: 0.4, delay: showBack ? 0.2 : 0 }}
                >
                  <CardParagraphs text={view.card.answer ?? ''} className="text-[#F5E7C8]" />
                </motion.div>

                <FiligreeDivider />
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[#C8BDA7]">
                <span>
                  {view.phase === 'revealed'
                    ? 'Усі учасники бачать розгадку'
                    : 'Детективи не бачать цю сторону картки'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowBack(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9B878]/40 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#F7E5BE] transition hover:bg-white/10"
                >
                  {view.isMeLeader && view.phase === 'investigating' ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <RotateCw className="h-3.5 w-3.5" />
                  )}
                  До умови
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
