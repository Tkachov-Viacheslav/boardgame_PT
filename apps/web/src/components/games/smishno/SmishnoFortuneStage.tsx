'use client';

import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Heart, Sparkles } from 'lucide-react';
import {
  SMISHNO_FORTUNE_DRAW_COUNT,
  SMISHNO_MAX_QUESTION_LEN,
  type SmishnoMove,
  type SmishnoView,
} from '@boardgame/shared';
import { BlackCardView, WhiteCardView } from './SmishnoCardViews';

export function SmishnoFortuneStage({
  view,
  isBusy,
  onAction,
}: {
  view: SmishnoView;
  isBusy: boolean;
  onAction: (move: SmishnoMove) => void;
}): React.JSX.Element {
  const [questionDraft, setQuestionDraft] = useState('');
  const activePlayer = view.players.find((p) => p.id === view.fortunePlayerId);
  const drawnCount = view.fortuneDrawnCards.length;

  const handleSubmitQuestion = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const trimmed = questionDraft.trim();
    if (!trimmed || !view.canFortuneAsk || isBusy) return;
    onAction({ type: 'fortune_ask', question: trimmed });
    setQuestionDraft('');
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5 pb-16 sm:pb-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-borderWarm bg-surface/90 px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-textPrimary sm:text-sm">
          <Sparkles className="h-4 w-4 text-terracotta" />
          <span>
            Бонус Плюс: Гадання · Зараз запитує{' '}
            <strong className="text-terracotta">{activePlayer?.nickname ?? 'Гравець'}</strong>
          </span>
        </div>
        <span className="rounded-lg bg-canvas px-2.5 py-1 text-xs font-bold text-textMuted">
          Білих у колоді: {view.whiteDeckRemaining}
        </span>
      </div>

      {view.phase === 'fortune_ask' ? (
        <div className="mx-auto w-full max-w-xl rounded-3xl border border-[#4A3B2F] bg-[#1F1A17] p-5 text-[#FFFDF8] shadow-[0_18px_38px_-14px_rgba(24,18,14,0.62)] dark:border-[#635243] dark:shadow-[0_18px_38px_-12px_rgba(0,0,0,0.75)] sm:p-7">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D3C4AC]">
            <Heart className="h-3.5 w-3.5 fill-terracotta text-terracotta" />
            Введіть запитання для передбачення
          </div>

          {view.canFortuneAsk ? (
            <form onSubmit={handleSubmitQuestion} className="mt-4 space-y-3">
              <textarea
                rows={3}
                maxLength={SMISHNO_MAX_QUESTION_LEN}
                value={questionDraft}
                onChange={(e) => setQuestionDraft(e.target.value)}
                placeholder="Наприклад: Як я проведу свою відпустку?"
                className="w-full resize-none rounded-2xl border border-[#5D4B3D] bg-[#2B241F] px-4 py-3 text-sm font-medium text-[#FFFDF8] placeholder:text-[#A99884] focus:border-terracotta"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-[#A99884]">
                  {questionDraft.trim().length}/{SMISHNO_MAX_QUESTION_LEN}
                </span>
                <div className="flex flex-wrap gap-2">
                  {view.fortuneHistory.length > 0 && view.canFortuneFinish && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onAction({ type: 'fortune_finish' })}
                      className="rounded-xl border border-[#5D4B3D] px-4 py-2 text-xs font-semibold text-[#EFE3CE] transition hover:bg-white/10"
                    >
                      Завершити гадання
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={!questionDraft.trim() || isBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-5 py-2 text-xs font-bold text-onAccent transition hover:bg-terracottaHover disabled:opacity-50 sm:text-sm"
                  >
                    Поставити питання
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <p className="mt-4 text-sm text-[#D3C4AC]">
              Очікуємо, поки {activePlayer?.nickname ?? 'гравець'} сформулює запитання…
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="mx-auto max-w-xl">
            <BlackCardView
              text={view.fortuneQuestion ?? ''}
              labelUk="Запитання до колоди"
              compact
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {Array.from({ length: SMISHNO_FORTUNE_DRAW_COUNT }).map((_, idx) => {
              const card = view.fortuneDrawnCards[idx] ?? null;
              const isNextSlot = idx === drawnCount && view.phase === 'fortune_draw';
              return (
                <WhiteCardView
                  key={card ? card.id : `slot-${idx}`}
                  card={card}
                  revealed={Boolean(card)}
                  focused={Boolean(card) && idx === drawnCount - 1}
                  actionHintUk={
                    card
                      ? `Передбачення ${idx + 1}/3`
                      : isNextSlot && view.canFortuneDraw
                        ? `Тягнути картку ${idx + 1}/3`
                        : `Картка ${idx + 1}/3`
                  }
                  onClick={
                    isNextSlot && view.canFortuneDraw && !isBusy
                      ? () => onAction({ type: 'fortune_draw' })
                      : undefined
                  }
                />
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {view.canFortuneDraw && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onAction({ type: 'fortune_draw' })}
                className="inline-flex items-center gap-2 rounded-2xl bg-terracotta px-6 py-3 text-sm font-bold text-onAccent shadow-[0_6px_18px_rgba(196,93,62,0.3)] transition hover:bg-terracottaHover disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                Витягнути білу картку ({drawnCount + 1}/3)
              </button>
            )}

            {view.canFortuneNext && (
              <>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onAction({ type: 'fortune_next' })}
                  className="inline-flex items-center gap-2 rounded-2xl bg-olive px-5 py-2.5 text-sm font-bold text-onAccent shadow-sm transition hover:bg-oliveHover disabled:opacity-60"
                >
                  <ArrowRight className="h-4 w-4" />
                  Наступне питання
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => onAction({ type: 'fortune_finish' })}
                  className="inline-flex items-center gap-2 rounded-2xl border border-borderWarm bg-surface px-5 py-2.5 text-sm font-bold text-textPrimary transition hover:bg-table disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4 text-terracotta" />
                  Завершити гадання
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {view.fortuneHistory.length > 0 && (
        <div className="rounded-2xl border border-borderWarm bg-surface/80 p-4">
          <h4 className="text-xs font-bold uppercase tracking-wider text-textMuted">
            Попередні передбачення
          </h4>
          <div className="mt-2.5 space-y-2">
            {view.fortuneHistory.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-borderWarm/70 bg-canvas/70 px-3 py-2 text-xs"
              >
                <p className="font-bold text-textPrimary">
                  {item.nickname}: «{item.question}»
                </p>
                <p className="mt-1 text-textMuted">
                  {item.cards.map((c) => c.text).join(' • ')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
