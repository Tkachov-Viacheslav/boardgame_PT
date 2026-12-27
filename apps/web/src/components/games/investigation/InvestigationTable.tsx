'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Eye, Flag, Shuffle } from 'lucide-react';
import type { InvestigationVerdict, InvestigationView } from '@boardgame/shared';
import type { GameTableSlotProps } from '../GameTableSlot';
import { playCardFlip, playWoodMove, playYourTurnChime } from '@/lib/sound';
import { InvestigationCaseCard } from './InvestigationCaseCard';
import { InvestigationClueBoard } from './InvestigationClueBoard';
import { InvestigationScoreboard } from './InvestigationScoreboard';

export function InvestigationTable({
  roomState,
  isMuted,
  onMove,
}: GameTableSlotProps): React.JSX.Element {
  const view = roomState.gameView as InvestigationView | null;
  const lastAudioStateRef = useRef<{
    phase: string;
    cardId: string | null;
    questionCount: number;
    answeredCount: number;
  } | null>(null);

  useEffect(() => {
    if (!view) return;
    const cardId = view.card.id;
    const questionCount = view.questions.length;
    const answeredCount = view.questions.filter((q) => q.verdict !== null).length;
    const prev = lastAudioStateRef.current;

    if (prev && !isMuted) {
      if (prev.cardId !== cardId) {
        playCardFlip();
      } else if (prev.phase !== 'revealed' && view.phase === 'revealed') {
        if (view.solverId) {
          playYourTurnChime();
        } else {
          playCardFlip();
        }
      } else if (questionCount > prev.questionCount || answeredCount > prev.answeredCount) {
        playWoodMove();
      }
    }

    lastAudioStateRef.current = {
      phase: view.phase,
      cardId,
      questionCount,
      answeredCount,
    };
  }, [isMuted, view]);

  if (!view) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-sm text-textMuted">
        Підготовка справи…
      </div>
    );
  }

  const canAct = roomState.me.role === 'player' && !roomState.isPaused && view.result === null;
  const nextLeader = view.players.find((p) => p.id === view.nextLeaderId);
  const canAdvance =
    canAct && view.phase === 'revealed' && (view.isMeLeader || view.isMeNextLeader);

  const sendMove = async (move: unknown): Promise<void> => {
    await onMove(move);
  };

  return (
    <div className="min-h-0 w-full flex-1 overflow-y-auto overscroll-contain">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-2 py-2 pb-20 sm:px-4 sm:py-3 sm:pb-8">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <InvestigationCaseCard view={view} timer={roomState.timer} />

          {/* Smooth contextual action bar */}
          {view.phase === 'revealed' && view.result === null && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.15 }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-olive/35 bg-olive/10 px-4 py-3"
            >
              <div className="text-xs text-textPrimary sm:text-sm">
                <span className="font-semibold">Наступний ведучий: </span>
                <span className="font-bold text-olive">
                  {nextLeader?.nickname ?? 'Наступний гравець'}
                </span>
              </div>

              {canAdvance && (
                <button
                  type="button"
                  onClick={() => void sendMove({ type: 'next_case' })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-4 py-2 text-xs font-bold text-onAccent shadow-sm transition hover:opacity-90 sm:text-sm"
                >
                  Наступна справа
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </motion.div>
          )}

          {canAct && view.isMeLeader && view.phase === 'investigating' && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-borderWarm bg-surface/85 px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => void sendMove({ type: 'give_up' })}
                className="inline-flex items-center gap-1.5 rounded-xl border border-terracotta/40 bg-terracotta/10 px-3 py-1.5 text-xs font-semibold text-terracotta transition hover:bg-terracotta hover:text-onAccent"
              >
                <Eye className="h-3.5 w-3.5" />
                Відкрити розгадку
              </button>

              {view.totalCards > 1 && (
                <button
                  type="button"
                  onClick={() => void sendMove({ type: 'replace_card' })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-3 py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Замінити справу
                </button>
              )}

              <button
                type="button"
                onClick={() => void sendMove({ type: 'finish_game' })}
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-3 py-1.5 text-xs font-semibold text-textMuted transition hover:bg-table hover:text-textPrimary"
              >
                <Flag className="h-3.5 w-3.5" />
                Завершити партію
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <InvestigationClueBoard
            view={view}
            canAct={canAct}
            onAskQuestion={async (text) => sendMove({ type: 'ask_question', text })}
            onAnswerQuestion={async (questionId: string, verdict: InvestigationVerdict) =>
              sendMove({ type: 'answer_question', questionId, verdict })
            }
          />

          <InvestigationScoreboard
            view={view}
            meId={roomState.me.id}
            onAwardClue={async (playerId, delta) =>
              sendMove({ type: 'award_clue', playerId, delta })
            }
            onMarkSolved={async (solverId) => sendMove({ type: 'mark_solved', solverId })}
          />
        </div>
      </div>
      </div>
    </div>
  );
}
