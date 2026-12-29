'use client';

import { useMemo, useState } from 'react';
import type { CodenamesClueCount, CodenamesPlayer, CodenamesView } from '@boardgame/shared';
import type { GameTableSlotProps } from '../GameTableSlot';
import { CodenamesCard } from './CodenamesCard';
import { CodenamesClueBar } from './CodenamesClueBar';
import { CodenamesTeamsStrip } from './CodenamesTeamsStrip';

export function CodenamesTable({ roomState, onMove }: GameTableSlotProps) {
  const view = roomState.gameView as CodenamesView | null;
  const viewerId = roomState.me.id;
  const [markMode, setMarkMode] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  const playersById = useMemo(() => {
    const map = new Map<string, CodenamesPlayer>();
    if (!view) return map;
    for (const p of view.players) map.set(p.id, p);
    return map;
  }, [view]);

  if (!view) {
    return (
      <div className="flex flex-1 items-center justify-center p-4 text-sm text-textMuted">
        Завантаження поля «Кодові імена»…
      </div>
    );
  }

  const isSpymasterView = view.phase === 'GAME_OVER' || view.viewerRole === 'spymaster';
  const canGiveClue =
    view.phase === 'GIVING_CLUE' &&
    view.viewerTeam === view.activeTeam &&
    view.viewerRole === 'spymaster';
  const canGuess =
    view.phase === 'GUESSING' &&
    view.viewerTeam === view.activeTeam &&
    view.viewerRole === 'operative';

  const sendMove = async (move: unknown) => {
    setErrorUk(null);
    setIsBusy(true);
    try {
      const ack = await onMove(move);
      if (!ack.ok && ack.errorUk) {
        setErrorUk(ack.errorUk);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleGiveClue = (word: string, count: CodenamesClueCount) => {
    void sendMove({ type: 'give_clue', word, count });
  };

  const handleRevealCard = (cardId: number) => {
    void sendMove({ type: 'reveal_card', cardId });
  };

  const handleToggleMark = (cardId: number) => {
    void sendMove({ type: 'toggle_mark', cardId });
  };

  const handleEndTurn = () => {
    setMarkMode(false);
    void sendMove({ type: 'end_turn' });
  };

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-2.5 p-2 sm:p-3">
      <CodenamesTeamsStrip view={view} viewerId={viewerId} />

      <div className="grid grid-cols-5 gap-1.5 sm:gap-2 rounded-2xl border border-borderWarm bg-table p-2 sm:p-3 shadow-sm">
        {view.cards.map((card) => (
          <CodenamesCard
            key={card.id}
            card={card}
            playersById={playersById}
            isSpymasterView={isSpymasterView}
            canInteract={canGuess && !isBusy}
            markMode={markMode}
            viewerId={viewerId}
            onPrimaryAction={handleRevealCard}
            onToggleMark={handleToggleMark}
          />
        ))}
      </div>

      <CodenamesClueBar
        view={view}
        canGiveClue={canGiveClue}
        canGuess={canGuess}
        markMode={markMode}
        isBusy={isBusy}
        errorUk={errorUk}
        onToggleMarkMode={() => setMarkMode((prev) => !prev)}
        onGiveClue={handleGiveClue}
        onEndTurn={handleEndTurn}
      />

      {view.history.length > 0 && (
        <div className="max-h-24 overflow-y-auto rounded-xl border border-borderWarm bg-surface/60 px-2.5 py-1.5 text-[11px] text-textMuted">
          {view.history
            .slice(-6)
            .reverse()
            .map((entry, idx) => (
              <p key={idx} className="truncate py-0.5">
                {entry.textUk}
              </p>
            ))}
        </div>
      )}
    </div>
  );
}
