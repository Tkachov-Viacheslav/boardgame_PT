'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Eye,
  Flag,
  Handshake,
  Trophy,
  X,
} from 'lucide-react';
import type {
  AckResponse,
  RoomReactionEvent,
  RoomStateView,
  TournamentMatchView,
  TournamentStateView,
} from '@boardgame/shared';
import { formatTournamentBestOfUk } from '@/lib/gameCatalog';
import { GameTableSlot } from '@/components/games/GameTableSlot';
import {
  SpectatorMatchSwitcher,
  type ActiveTournamentMatchEntry,
} from './SpectatorMatchSwitcher';

export interface TournamentMatchViewProps {
  state: TournamentStateView;
  match: TournamentMatchView;
  roundTitleUk: string;
  roomState: RoomStateView;
  activeReactions: Record<string, RoomReactionEvent>;
  isMuted: boolean;
  onMove: (move: unknown) => Promise<AckResponse>;
  onResign: () => void;
  onOfferDraw: () => void;
  onRespondDraw: (accept: boolean) => void;
  onStopWatching: () => void;
  onSwitchMatch: (matchId: string) => void;
}

function ResignConfirmDialog({
  isSingleGameSeries,
  onCancel,
  onConfirm,
}: {
  isSingleGameSeries: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}): React.JSX.Element {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="resign-match-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1915]/55 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div className="w-full max-w-sm rounded-3xl border border-borderWarm bg-surface p-5 shadow-xl sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-terracotta/12 text-terracotta">
            <Flag className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2
              id="resign-match-title"
              className="font-serif text-lg font-semibold text-textPrimary"
            >
              Здатися в партії?
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-textMuted">
              {isSingleGameSeries
                ? 'Перемога в цьому матчі перейде супернику, і ви вибудете з турніру.'
                : 'Перемога в поточній партії перейде супернику.'}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-xl border border-borderWarm bg-canvas px-4 text-sm font-semibold text-textPrimary transition hover:bg-table active:scale-95"
          >
            Скасувати
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-10 rounded-xl bg-terracotta px-4 text-sm font-semibold text-onAccent shadow-sm transition hover:bg-terracottaHover active:scale-95"
          >
            Здатися
          </button>
        </div>
      </div>
    </div>
  );
}

export function TournamentMatchView({
  state,
  match,
  roundTitleUk,
  roomState,
  activeReactions,
  isMuted,
  onMove,
  onResign,
  onOfferDraw,
  onRespondDraw,
  onStopWatching,
  onSwitchMatch,
}: TournamentMatchViewProps): React.JSX.Element {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [resignConfirmOpen, setResignConfirmOpen] = useState<boolean>(false);
  const isPlayerInMatch = roomState.me.role === 'player';

  useEffect(() => {
    if (roomState.status !== 'playing') {
      setResignConfirmOpen(false);
    }
  }, [roomState.status]);

  const activeMatches: ActiveTournamentMatchEntry[] = isPlayerInMatch
    ? []
    : state.rounds.flatMap((round) =>
        round.matches
          .filter((item) => item.status === 'playing')
          .map((item) => ({ match: item, roundTitleUk: round.titleUk })),
      );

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
            ({formatTournamentBestOfUk(state.bestOf)} · партія {match.gameNumber})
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
                onClick={() => setResignConfirmOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-terracotta/30 bg-surface px-2.5 py-1 font-semibold text-terracotta transition hover:bg-terracotta/10 active:scale-95"
              >
                <Flag className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Здатися</span>
              </button>
            </>
          )}
        </div>
      </div>

      {!isPlayerInMatch && (
        <SpectatorMatchSwitcher
          activeMatches={activeMatches}
          currentMatchId={match.id}
          participants={state.participants}
          onSwitchMatch={onSwitchMatch}
        />
      )}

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
          activeReactions={activeReactions}
          isMuted={isMuted}
        />

        {roomState.status === 'finished' && roomState.result && (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-30 flex justify-center px-3 sm:bottom-6">
            <div className="flex max-w-md items-center gap-3 rounded-2xl border border-olive/40 bg-surface/95 px-4 py-3 shadow-xl backdrop-blur-sm">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-olive/15 text-olive">
                <Trophy className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-textPrimary">
                  {roomState.result.status === 'draw'
                    ? 'Нічия! Перегравання партії…'
                    : `Переміг ${
                        state.participants.find((p) => p.id === roomState.result?.winnerId)
                          ?.nickname ?? 'гравець'
                      }`}
                </p>
                <p className="text-xs text-textMuted">
                  {roomState.result.reasonUk} · перехід за кілька секунд…
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {resignConfirmOpen && (
        <ResignConfirmDialog
          isSingleGameSeries={state.bestOf === 1}
          onCancel={() => setResignConfirmOpen(false)}
          onConfirm={() => {
            setResignConfirmOpen(false);
            onResign();
          }}
        />
      )}
    </div>
  );
}
