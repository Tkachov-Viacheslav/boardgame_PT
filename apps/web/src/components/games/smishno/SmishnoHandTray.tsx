'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Send } from 'lucide-react';
import type { SmishnoCard } from '@boardgame/shared';
import { WhiteCardView } from './SmishnoCardViews';

function HandTrayHeader({
  cardsCount,
  canSubmit,
  hasSubmitted,
  hostSkipped,
  selectedCard,
  isBusy,
  isExpanded,
  onToggle,
  onSubmitSelected,
}: {
  cardsCount: number;
  canSubmit: boolean;
  hasSubmitted: boolean;
  hostSkipped: boolean;
  selectedCard: SmishnoCard | null;
  isBusy: boolean;
  isExpanded: boolean;
  onToggle: () => void;
  onSubmitSelected: () => void;
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs font-bold uppercase tracking-wider text-textMuted">
        Ваша рука ({cardsCount})
        {hasSubmitted && ' · Відповідь подано ✓'}
        {hostSkipped && ' · Ви ведучий (при 6+ гравцях пропускаєте подання)'}
      </span>

      <div className="flex items-center gap-2">
        {canSubmit && (
          <button
            type="button"
            disabled={!selectedCard || isBusy}
            onClick={onSubmitSelected}
            className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-4 py-1.5 text-xs font-bold text-onAccent shadow-sm transition hover:bg-terracottaHover disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            <Send className="h-3.5 w-3.5" />
            {selectedCard ? 'Подати обрану картку' : 'Оберіть картку нижче'}
          </button>
        )}

        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={onToggle}
          className="inline-flex items-center gap-1 rounded-xl border border-borderWarm bg-canvas px-2.5 py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table"
        >
          {isExpanded ? (
            <>
              <ChevronDown className="h-3.5 w-3.5 text-textMuted" />
              Сховати
            </>
          ) : (
            <>
              <ChevronUp className="h-3.5 w-3.5 text-textMuted" />
              Показати
            </>
          )}
        </button>
      </div>
    </div>
  );
}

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
}): React.JSX.Element | null {
  const [isExpanded, setIsExpanded] = useState<boolean>(canSubmit);

  useEffect(() => {
    setIsExpanded(canSubmit);
  }, [canSubmit]);

  if (cards.length === 0) return null;

  const selectedCard = cards.find((c) => c.id === selectedCardId) ?? null;

  return (
    <section className="shrink-0 border-t border-borderWarm bg-surface/95 pb-3 pl-16 pr-3 pt-2.5 shadow-[0_-8px_24px_-12px_rgba(58,44,32,0.16)] dark:shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.45)] sm:py-3 xl:px-5">
      <div className="mx-auto max-w-5xl">
        <HandTrayHeader
          cardsCount={cards.length}
          canSubmit={canSubmit}
          hasSubmitted={hasSubmitted}
          hostSkipped={hostSkipped}
          selectedCard={selectedCard}
          isBusy={isBusy}
          isExpanded={isExpanded}
          onToggle={() => setIsExpanded((prev) => !prev)}
          onSubmitSelected={() => selectedCard && onSubmitCard(selectedCard.id)}
        />

        {isExpanded && (
          <div className="mt-2 flex gap-2.5 overflow-x-auto pb-1 pt-1">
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
        )}
      </div>
    </section>
  );
}
