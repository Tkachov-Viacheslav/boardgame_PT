'use client';

import { ArrowRight, Crown, Heart } from 'lucide-react';
import { formatSmishnoCombination, type SmishnoRoundSummary } from '@boardgame/shared';

export interface SmishnoWinnerShowcaseProps {
  summary: SmishnoRoundSummary;
  canNextRound: boolean;
  isFinished: boolean;
  isBusy: boolean;
  onNextRound: () => void;
}

export function SmishnoWinnerShowcase({
  summary,
  canNextRound,
  isFinished,
  isBusy,
  onNextRound,
}: SmishnoWinnerShowcaseProps): React.JSX.Element {
  const winnerEntry = summary.entries.find((e) => e.entryId === summary.winnerEntryId);
  const combination = formatSmishnoCombination(
    summary.blackCard.text,
    winnerEntry?.card.text ?? '',
  );

  return (
    <div className="mx-auto w-full max-w-2xl animate-spotlight-next">
      <div className="rounded-3xl border-2 border-terracotta/70 bg-[#1F1A17] p-5 text-[#FFFDF8] shadow-[0_22px_50px_-14px_rgba(24,18,14,0.68)] dark:border-terracotta/80 dark:ring-1 dark:ring-[#574B40]/60 dark:shadow-[0_22px_50px_-14px_rgba(0,0,0,0.8)] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-[#D3C4AC]">
          <span className="inline-flex items-center gap-1.5 text-terracotta">
            <Crown className="h-4 w-4 shrink-0" />
            Найкраща відповідь · Раунд №{summary.roundNumber}
          </span>
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-[#EFE3CE]">
              {winnerEntry?.voteCount ?? 0} гол.
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-olive/30 px-2.5 py-0.5 text-[11px] font-bold text-[#DCE8D6]">
              <Heart className="h-3 w-3 fill-terracotta text-terracotta" />
              {summary.winnerNickname}
            </span>
          </div>
        </div>

        <div className="mt-4">
          {combination.layout === 'inline' ? (
            <p className="font-serif text-lg font-semibold leading-[1.95] text-[#FFFDF8] sm:text-2xl sm:leading-[2]">
              {combination.segments.map((seg, idx) =>
                seg.isAnswer ? (
                  <span
                    key={idx}
                    className="rounded-md bg-[#FFFDF8] px-1.5 py-[1px] text-[#1F1A17] shadow-sm [-webkit-box-decoration-break:clone] [box-decoration-break:clone] dark:bg-[#F5EFE2]"
                  >
                    {seg.text}
                  </span>
                ) : (
                  <span key={idx}>{seg.text}</span>
                ),
              )}
            </p>
          ) : (
            <div>
              <p className="font-serif text-lg font-semibold leading-snug text-[#EFE3CE] sm:text-xl">
                {combination.question}
              </p>
              <div className="mt-4 rounded-2xl bg-[#FFFDF8] p-4 font-serif text-lg font-bold leading-snug text-[#1F1A17] shadow-sm dark:bg-[#F5EFE2] sm:text-xl">
                {combination.answer}
              </div>
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4">
          <p className="text-xs font-medium text-[#EFE3CE] sm:text-sm">
            {isFinished
              ? summary.resolutionUk
              : `${summary.winnerNickname} забирає чорну картку (+1 ★) і стає ведучим`}
          </p>

          {!isFinished &&
            (canNextRound ? (
              <button
                type="button"
                disabled={isBusy}
                onClick={onNextRound}
                className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-4 py-2 text-xs font-bold text-onAccent shadow-sm transition hover:bg-oliveHover disabled:opacity-60 sm:text-sm"
              >
                Наступний раунд
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <span className="text-xs font-medium text-[#D3C4AC]">
                Очікуємо, поки {summary.winnerNickname} почне наступний раунд…
              </span>
            ))}
        </div>
      </div>
    </div>
  );
}
