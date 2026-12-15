'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Eye,
  Flag,
  Handshake,
  X,
} from 'lucide-react';
import type {
  AckResponse,
  RoomReactionEvent,
  RoomStateView,
  TournamentMatchView,
  TournamentStateView,
} from '@boardgame/shared';
import { GameTableSlot } from '@/components/games/GameTableSlot';

const EMPTY_REACTIONS: Record<string, RoomReactionEvent> = {};

export interface TournamentMatchViewProps {
  state: TournamentStateView;
  match: TournamentMatchView;
  roundTitleUk: string;
  roomState: RoomStateView;
  isMuted: boolean;
  onMove: (move: unknown) => Promise<AckResponse>;
  onResign: () => void;
  onOfferDraw: () => void;
  onRespondDraw: (accept: boolean) => void;
  onStopWatching: () => void;
}

export function TournamentMatchView({
  state,
  match,
  roundTitleUk,
  roomState,
  isMuted,
  onMove,
  onResign,
  onOfferDraw,
  onRespondDraw,
  onStopWatching,
}: TournamentMatchViewProps): JSX.Element {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const isPlayerInMatch = roomState.me.role === 'player';

  const playerA = state.participants.find((p) => p.id === match.playerAId);
  const playerB = state.participants.find((p) => p.id === match.playerBId);

  useEffect(() => {
    if (match.disconnectDeadlineMs === null) return;
    const id = setInterval(() => setNowMs(Date.now()), 1_000);
    return () => clearInterval(id);
  }, [match.disconnectDeadlineMs]);

  const disconnectLeftSec =
    match.disconnectDeadlineMs !== null
      ? Math.max(0, Math.ceil((match.disconnectDeadlineMs - nowMs) / 1000))
      : null;

  const drawOffer = roomState.drawOffer;
  const canRespondDraw =
    isPlayerInMatch &&
    drawOffer &&
    drawOffer.fromPlayerId !== roomState.me.id &&
    !drawOffer.acceptedByIds.includes(roomState.me.id);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-borderWarm bg-table/70 px-3 py-2 text-xs sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          {!isPlayerInMatch && (
            <button
              type="button"
              onClick={onStopWatching}
              className="inline-flex items-center gap-1 rounded-lg border border-borderWarm bg-surface px-2.5 py-1 font-semibold text-textPrimary transition hover:bg-canvas"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              До сітки
            </button>
          )}
          <span className="rounded-lg bg-surface px-2 py-0.5 font-semibold text-textPrimary">
            {roundTitleUk}
          </span>
          <span className="font-semibold text-textPrimary">
            {playerA?.nickname ?? 'Гравець 1'}{' '}
            <span className="mx-1 rounded bg-terracotta/15 px-1.5 py-0.5 font-mono text-terracotta">
              {match.scoreA} : {match.scoreB}
            </span>{' '}
            {playerB?.nickname ?? 'Гравець 2'}
          </span>
          <span className="hidden text-textMuted sm:inline">
            (Bo{state.bestOf} · партія {match.gameNumber})
          </span>
          {!isPlayerInMatch && (
            <span className="inline-flex items-center gap-1 rounded-full bg-olive/15 px-2 py-0.5 font-semibold text-olive">
              <Eye className="h-3 w-3" />
              Перегляд
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {disconnectLeftSec !== null && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-terracotta/15 px-2 py-1 font-semibold text-terracotta">
              <AlertTriangle className="h-3.5 w-3.5" />
              Офлайн: {disconnectLeftSec} с
            </span>
          )}

          {isPlayerInMatch && roomState.status === 'playing' && (
            <>
              <button
                type="button"
                onClick={onOfferDraw}
                disabled={Boolean(drawOffer)}
                className="inline-flex items-center gap-1 rounded-lg border border-borderWarm bg-surface px-2.5 py-1 font-semibold text-textPrimary transition hover:bg-canvas disabled:opacity-50"
              >
                <Handshake className="h-3.5 w-3.5 text-olive" />
                <span className="hidden sm:inline">Нічия</span>
              </button>
              <button
                type="button"
                onClick={onResign}
                className="inline-flex items-center gap-1 rounded-lg border border-terracotta/30 bg-surface px-2.5 py-1 font-semibold text-terracotta transition hover:bg-terracotta/10"
              >
                <Flag className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Здатися</span>
              </button>
            </>
          )}
        </div>
      </div>

      {canRespondDraw && drawOffer && (
        <div className="flex shrink-0 items-center justify-center gap-3 border-b border-olive/30 bg-olive/12 px-4 py-2 text-xs font-semibold text-textPrimary">
          <span>{drawOffer.fromNickname} пропонує нічию (перегравання партії)</span>
          <button
            type="button"
            onClick={() => onRespondDraw(true)}
            className="inline-flex items-center gap-1 rounded-lg bg-olive px-2.5 py-1 text-onAccent hover:bg-oliveHover"
          >
            <Check className="h-3.5 w-3.5" />
            Прийняти
          </button>
          <button
            type="button"
            onClick={() => onRespondDraw(false)}
            className="inline-flex items-center gap-1 rounded-lg border border-borderWarm bg-surface px-2.5 py-1 text-textPrimary hover:bg-canvas"
          >
            <X className="h-3.5 w-3.5" />
            Відхилити
          </button>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <GameTableSlot
          roomState={roomState}
          onMove={onMove}
          activeReactions={EMPTY_REACTIONS}
          isMuted={isMuted}
        />
      </div>
    </div>
  );
}
