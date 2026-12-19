'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, Flame, Lock, Sparkles, XCircle } from 'lucide-react';
import type { MathBlitzTier, MathBlitzView } from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { useTurnCountdown } from '@/hooks/useTurnCountdown';
import { cn } from '@/lib/cn';
import { playWoodCapture, playWoodMove } from '@/lib/sound';
import { MathBlitzNumpad } from './MathBlitzNumpad';
import { MathBlitzScoreboard } from './MathBlitzScoreboard';

const TIER_LABELS: Record<MathBlitzTier, string> = {
  easy: 'Легкий',
  medium: 'Середній',
  hard: 'Складний',
};

const TIER_STYLES: Record<MathBlitzTier, string> = {
  easy: 'bg-olive/15 text-olive border-olive/30',
  medium: 'bg-terracotta/12 text-terracotta border-terracotta/30',
  hard: 'bg-[#7A3E48]/15 text-[#9B3D4E] dark:text-[#E88A9A] border-[#9B3D4E]/30',
};

const MAX_INPUT_LEN = 7;

export function MathBlitzTable({
  roomState,
  onMove,
  activeReactions,
}: GameTableSlotProps): JSX.Element {
  const view = roomState.gameView as MathBlitzView | null;
  const countdown = useTurnCountdown(roomState.timer, roomState.turnTimerSec);

  const [draft, setDraft] = useState<{ problemKey: string; value: string }>({
    problemKey: '',
    value: '',
  });
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const clockOffsetRef = useRef<number>(0);
  const lastFeedbackTsRef = useRef<number>(0);

  useEffect(() => {
    if (!view) return;
    clockOffsetRef.current = Date.now() - view.serverNowMs;
  }, [view]);

  // Ключ поточного прикладу: при зміні прикладу поле вводу синхронно скидається в ''
  const problemKey = view?.myProblem
    ? `${view.myProblem.index}:${view.myProblem.expression}`
    : '';
  const inputValue = draft.problemKey === problemKey ? draft.value : '';

  // Звуковий фідбек на результат відповіді
  useEffect(() => {
    const fb = view?.myLastFeedback;
    if (!fb || fb.timestampMs === lastFeedbackTsRef.current) return;
    lastFeedbackTsRef.current = fb.timestampMs;
    if (fb.kind === 'correct') {
      playWoodMove();
    } else if (fb.kind === 'wrong') {
      playWoodCapture();
    }
  }, [view?.myLastFeedback]);

  // Тікаємо локально під час lockout після помилки
  const lockedUntilClientMs = view ? view.myLockedUntilMs + clockOffsetRef.current : 0;
  const lockRemainingMs = Math.max(0, lockedUntilClientMs - nowMs);
  const isLocked = lockRemainingMs > 0;

  useEffect(() => {
    if (lockedUntilClientMs <= Date.now()) return;
    setNowMs(Date.now());
    const id = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= lockedUntilClientMs) {
        clearInterval(id);
      }
    }, 100);
    return () => clearInterval(id);
  }, [lockedUntilClientMs]);

  const isPlayer = roomState.me.role === 'player';
  const isFinished = roomState.status === 'finished' || Boolean(view?.result);
  const isPaused = roomState.isPaused;
  const controlsDisabled =
    !view || !view.myProblem || !isPlayer || isFinished || isPaused || submitting || isLocked;

  const appendDigit = useCallback(
    (digit: string) => {
      if (!problemKey) return;
      setDraft((prev) => {
        const base = prev.problemKey === problemKey ? prev.value : '';
        if (base.length >= MAX_INPUT_LEN) return { problemKey, value: base };
        if (base === '0') return { problemKey, value: digit };
        if (base === '-0') return { problemKey, value: `-${digit}` };
        return { problemKey, value: base + digit };
      });
    },
    [problemKey],
  );

  const toggleSign = useCallback(() => {
    if (!problemKey) return;
    setDraft((prev) => {
      const base = prev.problemKey === problemKey ? prev.value : '';
      if (base.startsWith('-')) return { problemKey, value: base.slice(1) };
      if (base.length >= MAX_INPUT_LEN) return { problemKey, value: base };
      return { problemKey, value: `-${base}` };
    });
  }, [problemKey]);

  const handleBackspace = useCallback(() => {
    if (!problemKey) return;
    setDraft((prev) => {
      const base = prev.problemKey === problemKey ? prev.value : '';
      return { problemKey, value: base.slice(0, -1) };
    });
  }, [problemKey]);

  const clearInput = useCallback(() => {
    setDraft({ problemKey, value: '' });
  }, [problemKey]);

  const parsedNumber =
    inputValue.length > 0 && inputValue !== '-' ? Number.parseInt(inputValue, 10) : Number.NaN;
  const canSubmit = Number.isInteger(parsedNumber);

  const handleSubmit = useCallback(async () => {
    if (!view?.myProblem || controlsDisabled || !Number.isInteger(parsedNumber)) {
      return;
    }
    const submittedKey = problemKey;
    const submittedIndex = view.myProblem.index;
    setSubmitting(true);
    try {
      const res = await onMove({
        type: 'answer',
        problemIndex: submittedIndex,
        value: parsedNumber,
      });
      if (res.ok) {
        // Очищаємо лише якщо це ще той самий приклад (не стираємо ввід для нового)
        setDraft((prev) =>
          prev.problemKey === submittedKey ? { problemKey: submittedKey, value: '' } : prev,
        );
      }
    } finally {
      setSubmitting(false);
    }
  }, [controlsDisabled, onMove, parsedNumber, problemKey, view?.myProblem]);

  const handleSkip = useCallback(async () => {
    if (!view?.myProblem || !view.canSkip || controlsDisabled) {
      return;
    }
    const submittedKey = problemKey;
    const submittedIndex = view.myProblem.index;
    setSubmitting(true);
    try {
      await onMove({
        type: 'skip',
        problemIndex: submittedIndex,
      });
      setDraft((prev) =>
        prev.problemKey === submittedKey ? { problemKey: submittedKey, value: '' } : prev,
      );
    } finally {
      setSubmitting(false);
    }
  }, [controlsDisabled, onMove, problemKey, view?.canSkip, view?.myProblem]);

  // Підтримка фізичної клавіатури на ПК
  useEffect(() => {
    if (controlsDisabled) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key >= '0' && event.key <= '9') {
        event.preventDefault();
        appendDigit(event.key);
      } else if (event.key === '-') {
        event.preventDefault();
        toggleSign();
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        handleBackspace();
      } else if (event.key === 'Escape' || event.key === 'Delete') {
        event.preventDefault();
        clearInput();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        void handleSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendDigit, clearInput, controlsDisabled, handleBackspace, handleSubmit, toggleSign]);

  if (!view) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-sm text-textMuted">
        Очікуємо старт партії…
      </div>
    );
  }

  const meStats = view.players.find((p) => p.id === roomState.me.id) ?? null;
  const feedback = view.myLastFeedback;
  const timerProgressPct =
    roomState.timer.enabled && roomState.timer.durationMs > 0
      ? Math.max(0, Math.min(100, (countdown.remainingMs / roomState.timer.durationMs) * 100))
      : 100;

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-3 pb-16 sm:px-5 sm:py-4 sm:pb-5">
      <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 gap-4 lg:grid-cols-[1fr_270px] lg:items-start">
        {/* Основна ігрова зона */}
        <div className="flex flex-col gap-3">
          {/* Верхній статус-бар */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-borderWarm bg-surface/95 px-4 py-2.5 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-terracotta/12 px-2.5 py-1 text-xs font-bold text-terracotta">
                {view.mode === 'sprint'
                  ? `Спринт ${view.sprintDurationSec} с`
                  : view.mode === 'endless'
                    ? 'Безкінечний режим'
                    : `Раунд ${view.currentRoundNumber} / ${view.totalRounds}`}
              </span>
              {view.myProblem && (
                <span
                  className={cn(
                    'rounded-lg border px-2 py-0.5 text-xs font-semibold',
                    TIER_STYLES[view.myProblem.tier],
                  )}
                >
                  {TIER_LABELS[view.myProblem.tier]}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {meStats && meStats.streak >= 2 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-olive/15 px-2.5 py-0.5 text-xs font-bold text-olive">
                  <Flame className="h-3.5 w-3.5" />
                  Серія ×{meStats.streak}
                </span>
              )}
              {countdown.enabled && (
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums',
                    countdown.isLow ? 'animate-pulse text-terracotta' : 'text-textPrimary',
                  )}
                >
                  <Clock className="h-4 w-4" />
                  {countdown.formattedClock}
                </span>
              )}
            </div>
          </div>

          {/* Прогрес-бар таймера */}
          {countdown.enabled && (
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-table">
              <div
                className={cn(
                  'h-full rounded-full transition-[width] duration-150',
                  countdown.isLow ? 'bg-terracotta' : 'bg-olive',
                )}
                style={{ width: `${timerProgressPct}%` }}
              />
            </div>
          )}

          {/* Картка прикладу */}
          <div className="relative flex flex-col items-center justify-center rounded-3xl border border-borderWarm bg-surface px-4 py-6 text-center shadow-sm sm:py-8">
            {view.myProblem && !isFinished ? (
              <>
                <span className="mb-2 text-xs font-semibold uppercase tracking-wider text-textMuted">
                  {view.mode === 'sprint' || view.mode === 'endless'
                    ? `Приклад #${view.myProblem.index + 1}`
                    : 'Розв’яжіть першим'}
                </span>
                <div className="font-serif text-4xl font-bold tracking-tight text-textPrimary sm:text-5xl">
                  {view.myProblem.expression} = ?
                </div>

                {/* Відображення поточного вводу */}
                {isPlayer ? (
                  <div
                    className={cn(
                      'mt-5 flex h-14 min-w-[11rem] items-center justify-center rounded-2xl border-2 px-5 font-mono text-3xl font-bold tabular-nums transition',
                      isLocked
                        ? 'border-terracotta/60 bg-terracotta/10 text-terracotta'
                        : inputValue.length > 0
                          ? 'border-terracotta bg-canvas text-textPrimary'
                          : 'border-borderWarm bg-canvas/70 text-textMuted/60',
                    )}
                  >
                    {isLocked ? (
                      <span className="inline-flex items-center gap-2 text-base font-sans font-semibold">
                        <Lock className="h-4 w-4" />
                        Зачекайте {(lockRemainingMs / 1000).toFixed(1)} с
                      </span>
                    ) : inputValue.length > 0 ? (
                      inputValue
                    ) : (
                      '…'
                    )}
                  </div>
                ) : (
                  <p className="mt-4 text-xs font-medium text-textMuted">
                    Режим спостерігача — стежите за дуеллю наживо
                  </p>
                )}
              </>
            ) : (
              <div className="py-4">
                <Sparkles className="mx-auto mb-2 h-8 w-8 text-terracotta" />
                <p className="font-serif text-2xl font-bold text-textPrimary">
                  {view.result?.reasonUk ?? 'Партію завершено'}
                </p>
              </div>
            )}

            {/* Фідбек останньої дії або підсумок минулого раунду */}
            <div className="mt-4 min-h-[1.5rem] text-xs font-medium">
              {feedback && feedback.kind === 'wrong' && (
                <span className="inline-flex items-center gap-1 text-terracotta">
                  <XCircle className="h-3.5 w-3.5" />
                  Неправильно — спробуйте ще раз
                </span>
              )}
              {feedback && feedback.kind === 'correct' && (
                <span className="inline-flex items-center gap-1 text-olive">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Точно! {feedback.expression} = {feedback.correctAnswer} (+{feedback.pointsDelta})
                </span>
              )}
              {feedback && feedback.kind === 'skipped' && (
                <span className="text-textMuted">
                  Пропущено: {feedback.expression} = {feedback.correctAnswer}
                </span>
              )}
              {view.mode === 'rounds' &&
                view.lastRoundSummary &&
                feedback?.kind !== 'wrong' &&
                feedback?.kind !== 'correct' && (
                  <span className="text-textMuted">
                    Раунд {view.lastRoundSummary.roundNumber}: {view.lastRoundSummary.expression} ={' '}
                    <strong className="text-textPrimary">
                      {view.lastRoundSummary.correctAnswer}
                    </strong>
                    {view.lastRoundSummary.winnerNickname
                      ? ` · переміг ${view.lastRoundSummary.winnerNickname}`
                      : ' · ніхто не встиг'}
                  </span>
                )}
            </div>
          </div>

          {/* Екранний нумпад для гравців */}
          {isPlayer && !isFinished && (
            <div className="pl-10 sm:pl-0">
              <MathBlitzNumpad
                disabled={controlsDisabled}
                canSubmit={canSubmit}
                canSkip={view.canSkip}
                onDigit={appendDigit}
                onToggleSign={toggleSign}
                onBackspace={handleBackspace}
                onSubmit={() => void handleSubmit()}
                onSkip={() => void handleSkip()}
              />
              <p className="mt-2 hidden text-center text-[11px] text-textMuted sm:block">
                Підказка: можна вводити числа прямо з клавіатури та тиснути Enter
              </p>
            </div>
          )}
        </div>

        {/* Права колонка: табло гравців */}
        <MathBlitzScoreboard
          players={view.players}
          viewerId={roomState.me.id}
          mode={view.mode}
          activeReactions={activeReactions}
        />
      </div>
    </div>
  );
}
