'use client';

import { Send } from 'lucide-react';
import type { SmishnoCard } from '@boardgame/shared';
import { WhiteCardView } from './SmishnoCardViews';

export function SmishnoHandTray({
  cards,
  selectedCardId,
  canSubmit,
  hasSubmitted,
  hostSkipped,
  isBusy,
  onSelectCard,
  onSubmitCard,
}: {
  cards: SmishnoCard[];
  selectedCardId: string | null;
  canSubmit: boolean;
  hasSubmitted: boolean;
  hostSkipped: boolean;
  isBusy: boolean;
  onSelectCard: (cardId: string) => void;
  onSubmitCard: (cardId: string) => void;
}): JSX.Element | null {
  if (cards.length === 0) return null;

  const selectedCard = cards.find((c) => c.id === selectedCardId) ?? null;

  return (
    <section className="shrink-0 border-t border-borderWarm bg-surface/95 pb-3 pl-14 pr-3 pt-2.5 shadow-[0_-8px_24px_-12px_rgba(58,44,32,0.16)] sm:px-5 sm:py-3">
      <div className="mx-auto max-w-5xl">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-textMuted">
            Ваша рука ({cards.length})
            {hasSubmitted && ' · Відповідь подано ✓'}
            {hostSkipped && ' · Ви ведучий (при 6+ гравцях пропускаєте подання)'}
          </span>

          {canSubmit && (
            <button
              type="button"
              disabled={!selectedCard || isBusy}
              onClick={() => selectedCard && onSubmitCard(selectedCard.id)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-4 py-1.5 text-xs font-bold text-surface shadow-sm transition hover:bg-[#B14F32] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
            >
              <Send className="h-3.5 w-3.5" />
              {selectedCard ? 'Подати обрану картку' : 'Оберіть картку нижче'}
            </button>
          )}
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {cards.map((card) => (
            <div key={card.id} className="w-[168px] shrink-0 sm:w-[185px]">
              <WhiteCardView
                card={card}
                revealed
                selected={canSubmit && selectedCardId === card.id}
                disabled={!canSubmit || isBusy}
                actionHintUk={canSubmit ? 'Натисніть, щоб обрати' : undefined}
                onClick={canSubmit ? () => onSelectCard(card.id) : undefined}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
