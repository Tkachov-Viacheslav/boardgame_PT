'use client';

import { useState } from 'react';
import {
  INVESTIGATION_CASE_TIMER_OPTIONS,
  INVESTIGATION_TARGET_SCORE_OPTIONS,
} from '@boardgame/shared';
import { Clock, FilePlus2, X } from 'lucide-react';
import { InvestigationCustomDeckModal } from '@/components/room/InvestigationCustomDeckModal';
import { cn } from '@/lib/cn';
import { OptionChip } from './OptionChip';

export function InvestigationModeChips({
  cfg,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}): React.JSX.Element {
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const targetScore = typeof cfg.targetScore === 'number' ? cfg.targetScore : 30;
  const caseTimerSec = typeof cfg.caseTimerSec === 'number' ? cfg.caseTimerSec : 0;
  const customCardsCount =
    typeof cfg.customCardsCount === 'number' ? cfg.customCardsCount : 0;
  const deckMode =
    cfg.deckMode === 'custom' || cfg.deckMode === 'mixed' ? cfg.deckMode : 'default';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-textMuted">Ціль:</span>
        {INVESTIGATION_TARGET_SCORE_OPTIONS.map((score) => (
          <OptionChip
            key={score}
            active={targetScore === score}
            tone="terracotta"
            label={score === 0 ? 'Вільна гра' : `До ${score} б.`}
            onClick={() => onPatchConfig({ targetScore: score })}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-textMuted">
          <Clock className="h-3.5 w-3.5" />
          На справу:
        </span>
        {INVESTIGATION_CASE_TIMER_OPTIONS.map((sec) => (
          <OptionChip
            key={sec}
            active={caseTimerSec === sec}
            label={sec === 0 ? 'Без таймера' : `${sec / 60} хв`}
            onClick={() => onPatchConfig({ caseTimerSec: sec })}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-textMuted">Колода:</span>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition',
            customCardsCount > 0
              ? 'border-olive bg-olive/15 text-olive hover:bg-olive hover:text-onAccent'
              : 'border-borderWarm bg-surface text-textPrimary hover:bg-table/70',
          )}
        >
          <FilePlus2 className="h-3.5 w-3.5" />
          {customCardsCount > 0 ? `Свої картки (${customCardsCount})` : 'Завантажити свої картки'}
        </button>

        {customCardsCount > 0 && (
          <>
            <OptionChip
              active={deckMode === 'custom'}
              label="Тільки свої"
              onClick={() => onPatchConfig({ deckMode: 'custom' })}
            />
            <OptionChip
              active={deckMode === 'mixed'}
              label="Базова + свої"
              onClick={() => onPatchConfig({ deckMode: 'mixed' })}
            />
            <button
              type="button"
              onClick={() => onPatchConfig({ deckMode: 'default', customCards: [] })}
              title="Очистити свої картки"
              className="inline-flex items-center gap-1 rounded-xl border border-borderWarm bg-surface px-2.5 py-1.5 text-xs font-semibold text-textMuted transition hover:text-terracotta"
            >
              <X className="h-3.5 w-3.5" />
              Скинути
            </button>
          </>
        )}
      </div>

      <InvestigationCustomDeckModal
        open={modalOpen}
        initialMode={deckMode}
        onClose={() => setModalOpen(false)}
        onApply={({ deckMode: nextMode, customCards }) =>
          onPatchConfig({ deckMode: nextMode, customCards })
        }
      />
    </div>
  );
}
