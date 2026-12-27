'use client';

import { useEffect, useRef, useState } from 'react';
import type { SmishnoMove, SmishnoView } from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import {
  playCardFlip,
  playGameEndFanfare,
  playWoodMove,
  playYourTurnChime,
} from '@/lib/sound';
import { SmishnoClassicStage } from './SmishnoClassicStage';
import { SmishnoDiceStage } from './SmishnoDiceStage';
import { SmishnoFortuneStage } from './SmishnoFortuneStage';
import { SmishnoHandTray } from './SmishnoHandTray';
import { SmishnoScoreStrip } from './SmishnoScoreStrip';

const DICE_WINNER_HOLD_MS = 2800;

function isSmishnoView(value: unknown): value is SmishnoView {
  return value !== null && typeof value === 'object' && 'phase' in value && 'tableEntries' in value;
}

export function SmishnoTable({
  roomState,
  onMove,
  activeReactions,
  isMuted,
}: GameTableSlotProps): React.JSX.Element {
  const view = isSmishnoView(roomState.gameView) ? roomState.gameView : null;
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [selectedVoteId, setSelectedVoteId] = useState<string | null>(null);
  const [showingDiceWinner, setShowingDiceWinner] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);
  const prevTurnActiveRef = useRef(false);
  const prevPhaseRef = useRef<string | null>(null);
  const lastDicePhaseRef = useRef<string | null>(null);
  const prevScrollKeyRef = useRef<{ roundNumber: number; phase: string; voteRound: number } | null>(
    null,
  );
  const stageScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const currentPhase = view?.phase ?? null;
    const prevPhase = lastDicePhaseRef.current;
    lastDicePhaseRef.current = currentPhase;

    if (
      prevPhase === 'dice_roll' &&
      currentPhase === 'draw_black' &&
      view?.roundNumber === 0 &&
      Boolean(view.hostPlayerId)
    ) {
      setShowingDiceWinner(true);
      const timer = window.setTimeout(() => setShowingDiceWinner(false), DICE_WINNER_HOLD_MS);
      return () => window.clearTimeout(timer);
    }

    if (currentPhase !== 'draw_black') {
      setShowingDiceWinner(false);
    }
  }, [view?.phase, view?.roundNumber, view?.hostPlayerId]);

  useEffect(() => {
    setSelectedCardId(null);
    setSelectedVoteId(null);

    const prev = prevScrollKeyRef.current;
    const nextRound = view?.roundNumber ?? 0;
    const nextPhase = view?.phase ?? '';
    const nextVoteRound = view?.voteRound ?? 1;
    prevScrollKeyRef.current = {
      roundNumber: nextRound,
      phase: nextPhase,
      voteRound: nextVoteRound,
    };

    const isRevealToVoteSameRound =
      prev !== null &&
      prev.roundNumber === nextRound &&
      prev.phase === 'revealing' &&
      nextPhase === 'voting' &&
      nextVoteRound === 1;

    if (stageScrollRef.current && !isRevealToVoteSameRound) {
      stageScrollRef.current.scrollTop = 0;
    }
  }, [view?.roundNumber, view?.phase, view?.voteRound]);

  useEffect(() => {
    if (!errorUk) return;
    const id = window.setTimeout(() => setErrorUk(null), 3200);
    return () => window.clearTimeout(id);
  }, [errorUk]);

  const hasAction = Boolean(
    view &&
      (view.canRollDice ||
        view.canDrawBlack ||
        view.canSubmitWhite ||
        view.canRevealEntry ||
        view.canCastVote ||
        view.canNextRound ||
        view.canFortuneAsk ||
        view.canFortuneDraw),
  );

  useEffect(() => {
    if (!view || isMuted) {
      prevTurnActiveRef.current = hasAction;
      prevPhaseRef.current = view?.phase ?? null;
      return;
    }
    if (view.phase === 'finished' && prevPhaseRef.current !== 'finished') {
      playGameEndFanfare();
    } else if (hasAction && !prevTurnActiveRef.current) {
      playYourTurnChime();
    }
    prevTurnActiveRef.current = hasAction;
    prevPhaseRef.current = view.phase;
  }, [hasAction, isMuted, view]);

  if (!view) {
    return (
      <div className="flex flex-1 items-center justify-center bg-table p-4 text-sm font-medium text-textMuted">
        Завантаження столу «Смішно-грішно»…
      </div>
    );
  }

  const sendMove = async (move: SmishnoMove): Promise<void> => {
    if (isBusy) return;
    setIsBusy(true);
    setErrorUk(null);
    if (!isMuted) {
      if (move.type === 'draw_black' || move.type === 'reveal_entry' || move.type === 'fortune_draw') {
        playCardFlip();
      } else {
        playWoodMove();
      }
    }
    const res = await onMove(move);
    setIsBusy(false);
    if (!res.ok) {
      setErrorUk(res.errorUk);
    }
  };

  const isHost = view.hostPlayerId === roomState.me.id;
  const showDiceStage =
    view.phase === 'dice_roll' ||
    (showingDiceWinner && view.phase === 'draw_black' && Boolean(view.hostPlayerId));
  const hostSkipped =
    view.mode === 'classic' &&
    view.phase === 'submitting' &&
    isHost &&
    !view.hostParticipatesInSubmit;

  return (
    <div className="flex flex-1 min-h-0 flex-col bg-table">
      <div className="shrink-0 border-b border-borderWarm bg-canvas/85 px-3 py-2 sm:px-5">
        <div className="mx-auto max-w-5xl">
          <SmishnoScoreStrip
            players={view.players}
            myId={roomState.me.id}
            phase={view.phase}
            mode={view.mode}
            targetScore={view.targetScore}
            fortunePlayerId={view.fortunePlayerId}
            activeReactions={activeReactions}
          />
        </div>
      </div>

      {errorUk && (
        <div className="mx-auto mt-2 max-w-md rounded-xl border border-terracotta/40 bg-surface px-4 py-2 text-center text-xs font-semibold text-terracotta shadow-sm">
          {errorUk}
        </div>
      )}

      <div
        ref={stageScrollRef}
        className="flex-1 min-h-0 overflow-y-auto [overflow-anchor:none] px-3 py-2.5 sm:px-5 sm:py-5"
      >
        {view.mode === 'fortune' ? (
          <SmishnoFortuneStage
            view={view}
            isBusy={isBusy}
            onAction={(move) => void sendMove(move)}
          />
        ) : showDiceStage ? (
          <SmishnoDiceStage
            view={view}
            myId={roomState.me.id}
            isBusy={isBusy}
            winnerId={showingDiceWinner ? view.hostPlayerId : null}
            onRollDice={() => void sendMove({ type: 'roll_dice' })}
            onContinue={() => setShowingDiceWinner(false)}
          />
        ) : (
          <SmishnoClassicStage
            view={view}
            selectedVoteId={selectedVoteId}
            isBusy={isBusy}
            onSelectVote={(entryId) =>
              setSelectedVoteId((prev) => (prev === entryId ? null : entryId))
            }
            onAction={(move) => void sendMove(move)}
          />
        )}
      </div>

      {view.mode === 'classic' && !showDiceStage && (
        <SmishnoHandTray
          cards={view.myHand}
          selectedCardId={selectedCardId}
          canSubmit={view.canSubmitWhite}
          hasSubmitted={Boolean(view.mySubmittedCardId)}
          hostSkipped={hostSkipped}
          isBusy={isBusy}
          onSelectCard={(cardId) =>
            setSelectedCardId((prev) => (prev === cardId ? null : cardId))
          }
          onSubmitCard={(cardId) => void sendMove({ type: 'submit_white', cardId })}
        />
      )}
    </div>
  );
}
