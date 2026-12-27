'use client';

import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Flame, HelpCircle, Send } from 'lucide-react';
import type { InvestigationQuestion, InvestigationVerdict, InvestigationView } from '@boardgame/shared';
import { cn } from '@/lib/cn';

export interface InvestigationClueBoardProps {
  view: InvestigationView;
  canAct: boolean;
  onAskQuestion: (text: string) => Promise<void>;
  onAnswerQuestion: (questionId: string, verdict: InvestigationVerdict) => Promise<void>;
}

const VERDICT_META: Record<
  InvestigationVerdict,
  { labelUk: string; activeClass: string; badgeClass: string }
> = {
  yes: {
    labelUk: 'Так (+0.5)',
    activeClass: 'border-olive bg-olive text-onAccent',
    badgeClass: 'border-olive/35 bg-olive/15 text-olive',
  },
  no: {
    labelUk: 'Ні',
    activeClass: 'border-terracotta bg-terracotta text-onAccent',
    badgeClass: 'border-terracotta/35 bg-terracotta/15 text-terracotta',
  },
  hot: {
    labelUk: 'Гаряче',
    activeClass: 'border-amber-600 bg-amber-600 text-white',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  irrelevant: {
    labelUk: 'Несуттєво',
    activeClass: 'border-textMuted bg-textMuted text-surface',
    badgeClass: 'border-borderWarm bg-table/70 text-textMuted',
  },
};

const VERDICT_ORDER: readonly InvestigationVerdict[] = ['yes', 'no', 'hot', 'irrelevant'];

function QuestionRow({
  question,
  isLeader,
  isInvestigating,
  onAnswer,
}: {
  question: InvestigationQuestion;
  isLeader: boolean;
  isInvestigating: boolean;
  onAnswer: (verdict: InvestigationVerdict) => void;
}): React.JSX.Element {
  const verdictInfo = question.verdict ? VERDICT_META[question.verdict] : null;

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22 }}
      className="rounded-2xl border border-borderWarm bg-surface px-3.5 py-2.5 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[11px] font-bold text-textMuted">{question.authorNickname}</span>
          <p className="mt-0.5 break-words text-sm text-textPrimary">{question.text}</p>
        </div>

        {verdictInfo && (
          <span
            className={cn(
              'shrink-0 rounded-lg border px-2 py-0.5 text-[11px] font-semibold',
              verdictInfo.badgeClass,
            )}
          >
            {question.verdict === 'hot' && <Flame className="mr-0.5 inline h-3 w-3" />}
            {verdictInfo.labelUk}
          </span>
        )}
      </div>

      {isLeader && isInvestigating && (
        <div className="mt-2 flex flex-wrap gap-1.5 border-t border-borderWarm/60 pt-2">
          {VERDICT_ORDER.map((verdict) => {
            const meta = VERDICT_META[verdict];
            const active = question.verdict === verdict;
            return (
              <button
                key={verdict}
                type="button"
                onClick={() => onAnswer(verdict)}
                className={cn(
                  'rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition',
                  active
                    ? meta.activeClass
                    : 'border-borderWarm bg-canvas/70 text-textPrimary hover:bg-table/80',
                )}
              >
                {meta.labelUk}
              </button>
            );
          })}
        </div>
      )}
    </motion.li>
  );
}

export function InvestigationClueBoard({
  view,
  canAct,
  onAskQuestion,
  onAnswerQuestion,
}: InvestigationClueBoardProps): React.JSX.Element {
  const [draft, setDraft] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);
  const isInvestigating = view.phase === 'investigating';
  const showInput = canAct && !view.isMeLeader && isInvestigating;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onAskQuestion(trimmed);
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="flex flex-col rounded-3xl border border-borderWarm bg-canvas/85 p-3.5 sm:p-4">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-textMuted">
          <HelpCircle className="h-3.5 w-3.5 text-terracotta" />
          Дошка доказів ({view.questions.length})
        </h3>
        <span className="text-[11px] text-textMuted">«Так» = +0.5 б.</span>
      </div>

      <ul className="max-h-[260px] flex-1 space-y-2 overflow-y-auto pr-1 sm:max-h-[320px]">
        <AnimatePresence initial={false}>
          {view.questions.length === 0 ? (
            <li className="rounded-2xl border border-dashed border-borderWarm bg-surface/60 px-4 py-6 text-center text-xs leading-relaxed text-textMuted">
              Поки немає запитань. Пишіть догадки тут або обговорюйте голосом — ведучий може
              нараховувати +0.5 б. за усні «Так» прямо на табло.
            </li>
          ) : (
            view.questions.map((q) => (
              <QuestionRow
                key={q.id}
                question={q}
                isLeader={view.isMeLeader}
                isInvestigating={isInvestigating}
                onAnswer={(verdict) => void onAnswerQuestion(q.id, verdict)}
              />
            ))
          )}
        </AnimatePresence>
      </ul>

      {showInput && (
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-3 flex gap-2">
          <input
            type="text"
            value={draft}
            maxLength={240}
            onChange={(e) => setDraft(e.currentTarget.value)}
            placeholder="Поставте запитання ведучому (так/ні)…"
            className="min-w-0 flex-1 rounded-xl border border-borderWarm bg-surface px-3 py-2 text-sm text-textPrimary placeholder:text-textMuted focus:border-terracotta focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || draft.trim().length === 0}
            aria-label="Надіслати запитання"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-terracotta px-3.5 py-2 text-xs font-semibold text-onAccent transition hover:bg-terracottaHover disabled:cursor-not-allowed disabled:opacity-55"
          >
            <Send className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Запитати</span>
          </button>
        </form>
      )}
    </section>
  );
}
