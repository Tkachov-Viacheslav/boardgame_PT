'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Eye, Hand, Loader2, RotateCcw, Share2, Trophy, Undo2, X } from 'lucide-react';
import type { RematchOfferView, RoomStateView } from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import {
  buildGameResultSharePayload,
  shareResultWithImage,
  type ShareResultOutcome,
} from '@/lib/shareResult';
import { renderGameResultCardBlob } from '@/lib/shareResultImage';
import {
  PixelConfettiBurst,
  ResultEmblem,
  type ViewerOutcome,
} from './GameResultVisuals';

const RESULT_REVEAL_DELAY_MS = 1_000;
const DURAK_RESULT_REVEAL_DELAY_MS = 1_450;

function resolveViewerOutcome(roomState: RoomStateView): ViewerOutcome {
  const result = roomState.result;
  if (!result || result.status === 'draw') {
    return 'draw';
  }
  if (roomState.gameId === 'durak') {
    if (result.loserId === roomState.me.id) {
      return 'durak_loser';
    }
    const cfg = roomState.gameConfig;
    const isTeamMode =
      cfg !== null &&
      typeof cfg === 'object' &&
      Boolean((cfg as Record<string, unknown>).teamMode);
    if (isTeamMode && roomState.me.role === 'player') {
      const me = roomState.participants.find((p) => p.id === roomState.me.id);
      const winner = result.winnerId
        ? roomState.participants.find((p) => p.id === result.winnerId)
        : undefined;
      if (
        me?.teamIndex !== null &&
        me?.teamIndex !== undefined &&
        me.teamIndex === winner?.teamIndex
      ) {
        return 'winner';
      }
      return 'durak_loser';
    }
    if (
      roomState.me.role === 'player' &&
      result.winnerId !== roomState.me.id &&
      result.loserId !== roomState.me.id
    ) {
      return 'durak_escaped';
    }
  }
  if (roomState.me.role === 'player' && result.winnerId !== roomState.me.id) {
    return 'loser';
  }
  return 'winner';
}

const OUTCOME_HEADINGS: Record<ViewerOutcome, string> = {
  winner: 'Перемога!',
  durak_loser: 'Ви залишились Дурнем!',
  durak_escaped: 'Ви вийшли з гри!',
  loser: 'Цього разу не пощастило',
  draw: 'Нічия!',
};

function RematchOfferBox({
  offer,
  myId,
  isPlayer,
  onRespondRematch,
}: {
  offer: RematchOfferView;
  myId: string;
  isPlayer: boolean;
  onRespondRematch?: (accept: boolean) => void;
}): React.JSX.Element {
  const alreadyAccepted = offer.acceptedByIds.includes(myId);

  return (
    <div className="mt-4 rounded-2xl border border-olive/35 bg-felt/75 px-3.5 py-3 text-left">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-textPrimary">
          {offer.fromNickname} пропонує реванш
        </span>
        <span className="rounded-md bg-surface px-2 py-0.5 font-mono text-[11px] font-bold text-olive">
          {offer.acceptedByIds.length}/{offer.requiredCount}
        </span>
      </div>
      {isPlayer && onRespondRematch && (
        <div className="mt-2.5 flex gap-2">
          {!alreadyAccepted ? (
            <>
              <button
                type="button"
                onClick={() => onRespondRematch(true)}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-olive py-2 text-xs font-semibold text-onAccent transition hover:bg-oliveHover"
              >
                <Check className="h-3.5 w-3.5" />
                Прийняти
              </button>
              <button
                type="button"
                onClick={() => onRespondRematch(false)}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-borderWarm bg-surface py-2 text-xs font-semibold text-textPrimary transition hover:bg-table"
              >
                <X className="h-3.5 w-3.5" />
                Відхилити
              </button>
            </>
          ) : (
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-xs text-textMuted">Очікуємо згоди інших гравців…</span>
              <button
                type="button"
                onClick={() => onRespondRematch(false)}
                className="rounded-lg border border-borderWarm bg-surface px-2.5 py-1 text-[11px] font-semibold text-textPrimary transition hover:bg-table"
              >
                Скасувати
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface GameResultModalProps {
  roomState: RoomStateView;
  onRestartGame: () => void;
  onRematchGame?: () => void;
  onRespondRematch?: (accept: boolean) => void;
  onToggleNextGameQueue: () => void;
  onShared?: (messageUk: string) => void;
  delayRevealOnMount?: boolean;
}

export function GameResultModal({
  roomState,
  onRestartGame,
  onRematchGame,
  onRespondRematch,
  onToggleNextGameQueue,
  onShared,
  delayRevealOnMount = false,
}: GameResultModalProps): React.JSX.Element | null {
  const [inspectingTable, setInspectingTable] = useState<boolean>(false);
  const [isSharing, setIsSharing] = useState<boolean>(false);
  const [shareFeedback, setShareFeedback] = useState<ShareResultOutcome | 'idle'>('idle');
  const shareResetTimerRef = useRef<number | null>(null);
  const [isRevealReady, setIsRevealReady] = useState<boolean>(
    () => roomState.status === 'finished' && !delayRevealOnMount,
  );
  const prevStatusRef = useRef<RoomStateView['status']>(
    delayRevealOnMount ? 'playing' : roomState.status,
  );

  useEffect(() => {
    return () => {
      if (shareResetTimerRef.current !== null) {
        window.clearTimeout(shareResetTimerRef.current);
      }
    };
  }, []);

  const handleShareResult = async (): Promise<void> => {
    if (isSharing) return;
    setIsSharing(true);
    try {
      const payload = buildGameResultSharePayload(roomState);
      const imageBlob = await renderGameResultCardBlob(roomState);
      const shareOutcome = await shareResultWithImage({
        payload,
        imageBlob,
        fileName: `pixel-table-${roomState.gameId}-${roomState.code.toLowerCase()}.png`,
      });
      if (shareOutcome === 'cancelled' || shareOutcome === 'failed') {
        return;
      }
      setShareFeedback(shareOutcome);
      const toastText =
        shareOutcome === 'shared'
          ? 'Скрін перемоги поширено'
          : shareOutcome === 'copied_image'
            ? 'Скрін скопійовано! Вставте через Ctrl+V'
            : shareOutcome === 'downloaded'
              ? 'Скрін результату збережено (PNG)'
              : 'Результат скопійовано в буфер обміну';
      onShared?.(toastText);
      if (shareResetTimerRef.current !== null) {
        window.clearTimeout(shareResetTimerRef.current);
      }
      shareResetTimerRef.current = window.setTimeout(() => {
        setShareFeedback('idle');
        shareResetTimerRef.current = null;
      }, 2_400);
    } finally {
      setIsSharing(false);
    }
  };

  useEffect(() => {
    const prevStatus = prevStatusRef.current;
    prevStatusRef.current = roomState.status;

    if (roomState.status !== 'finished') {
      setInspectingTable(false);
      setIsRevealReady(false);
      return;
    }

    if (prevStatus === 'playing') {
      setIsRevealReady(false);
      const delayMs = roomState.gameId === 'durak'
        ? DURAK_RESULT_REVEAL_DELAY_MS
        : RESULT_REVEAL_DELAY_MS;
      const timer = window.setTimeout(() => setIsRevealReady(true), delayMs);
      return () => window.clearTimeout(timer);
    }

    setIsRevealReady(true);
    return undefined;
  }, [roomState.status, roomState.gameId]);

  if (roomState.status !== 'finished' || !roomState.result || !isRevealReady) {
    return null;
  }

  const { result } = roomState;
  const outcome = resolveViewerOutcome(roomState);
  const winner = result.winnerId
    ? roomState.participants.find((p) => p.id === result.winnerId)
    : undefined;
  const isSpectator = roomState.me.role === 'spectator';
  const isPlayer = roomState.me.role === 'player';
  const humanSeatedCount = roomState.participants.filter(
    (p) => p.role === 'player' && !p.isBot,
  ).length;
  const rematchOffer = roomState.rematchOffer ?? null;
  const canOfferRematch = isPlayer && !rematchOffer && Boolean(onRematchGame);
  const canAcceptRematch =
    isPlayer &&
    Boolean(rematchOffer) &&
    !rematchOffer?.acceptedByIds.includes(roomState.me.id) &&
    Boolean(onRespondRematch);
  const meWantsNextGame = Boolean(
    roomState.participants.find((p) => p.id === roomState.me.id)?.wantsNextGame,
  );
  const seriesLeaders = [...roomState.participants]
    .filter((p) => p.role === 'player' || (p.wins ?? 0) > 0)
    .sort((a, b) => (b.wins ?? 0) - (a.wins ?? 0));
  const hasSeriesWins = seriesLeaders.some((p) => (p.wins ?? 0) > 0);

  if (inspectingTable) {
    return (
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-2xl border border-borderWarm bg-surface/95 p-2 shadow-[0_12px_32px_rgba(58,44,32,0.2)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
        <button
          type="button"
          onClick={() => setInspectingTable(false)}
          className="rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-xs font-semibold text-textPrimary transition hover:bg-table"
        >
          Підсумки партії
        </button>
        {canAcceptRematch && (
          <button
            type="button"
            onClick={() => onRespondRematch?.(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-3.5 py-2 text-xs font-semibold text-onAccent transition hover:bg-oliveHover"
          >
            <Check className="h-3.5 w-3.5" />
            Прийняти реванш
          </button>
        )}
        {canOfferRematch && (
          <button
            type="button"
            onClick={onRematchGame}
            className="inline-flex items-center gap-1.5 rounded-xl bg-olive px-3.5 py-2 text-xs font-semibold text-onAccent transition hover:bg-oliveHover"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {humanSeatedCount <= 1 ? 'Реванш' : 'Запропонувати реванш'}
          </button>
        )}
        {roomState.me.isHost && (
          <button
            type="button"
            onClick={onRestartGame}
            className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-3.5 py-2 text-xs font-semibold text-onAccent transition hover:bg-terracottaHover"
          >
            <Undo2 className="h-3.5 w-3.5" />
            У лобі
          </button>
        )}
      </div>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#2A1E14]/45 p-4 backdrop-blur-[2px] dark:bg-black/65"
      >
        {outcome === 'winner' && <PixelConfettiBurst />}

        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="game-result-heading"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className={cn(
            'relative z-10 w-full max-w-md rounded-3xl border border-borderWarm p-6 text-center shadow-[0_24px_60px_-15px_rgba(58,44,32,0.32)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.65)] sm:p-8',
            outcome === 'loser' ? 'bg-[#F8F3EA] dark:bg-[#211C18]' : 'bg-surface',
          )}
        >
          <ResultEmblem outcome={outcome} />

          <h2
            id="game-result-heading"
            className="mt-3 font-serif text-3xl font-semibold text-textPrimary"
          >
            {OUTCOME_HEADINGS[outcome]}
          </h2>

          {outcome !== 'draw' && winner && (
            <div className="mt-4 inline-flex items-center gap-2.5 rounded-full border border-borderWarm bg-canvas px-4 py-1.5">
              <AvatarBadge
                nickname={winner.nickname}
                avatarSeed={winner.avatarSeed}
                isOnline={winner.isConnected}
                size="sm"
              />
              <span className="text-sm font-bold text-textPrimary">
                Переміг {winner.nickname}
              </span>
            </div>
          )}

          <p className="mt-3 text-sm leading-relaxed text-textMuted">
            {result.reasonUk}
          </p>

          {hasSeriesWins && (
            <div className="mt-4 rounded-2xl border border-borderWarm bg-canvas/75 px-3.5 py-2.5 text-left">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-textMuted">
                <Trophy className="h-3.5 w-3.5 text-[#C78D24] dark:text-[#DFB674]" />
                <span>Рахунок серії</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {seriesLeaders.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-2.5 py-1 text-xs font-semibold text-textPrimary"
                  >
                    <span className="max-w-[110px] truncate">{p.nickname}</span>
                    <span className="rounded-md bg-[#F5E8D0] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#8E652B] dark:bg-[#3A2E1E] dark:text-[#DFB674]">
                      {p.wins ?? 0}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {rematchOffer && (
            <RematchOfferBox
              offer={rematchOffer}
              myId={roomState.me.id}
              isPlayer={isPlayer}
              onRespondRematch={onRespondRematch}
            />
          )}

          {isSpectator && (
            <button
              type="button"
              aria-pressed={meWantsNextGame}
              onClick={onToggleNextGameQueue}
              className={cn(
                'mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition',
                meWantsNextGame
                  ? 'border-olive bg-olive text-onAccent shadow-sm hover:bg-oliveHover'
                  : 'border-borderWarm bg-canvas text-textPrimary hover:bg-table',
              )}
            >
              <Hand className="h-4 w-4" />
              {meWantsNextGame ? 'Ви у списку охочих ✓' : 'Хочу в наступну партію'}
            </button>
          )}

          <div className="mt-6 flex flex-col gap-2.5">
            {canOfferRematch && (
              <button
                type="button"
                onClick={onRematchGame}
                className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-olive py-3 text-sm font-semibold text-onAccent shadow-[0_4px_14px_rgba(86,112,79,0.28)] transition hover:bg-oliveHover"
              >
                <RotateCcw className="h-4 w-4 shrink-0" />
                {humanSeatedCount <= 1 ? 'Реванш' : 'Запропонувати реванш'}
              </button>
            )}

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setInspectingTable(true)}
                className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-borderWarm bg-canvas px-3 py-3 text-sm font-semibold text-textPrimary transition hover:bg-table"
              >
                <Eye className="h-4 w-4 shrink-0 text-textMuted" />
                Переглянути стіл
              </button>

              {roomState.me.isHost && (
                <button
                  type="button"
                  onClick={onRestartGame}
                  className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-terracotta px-3 py-3 text-sm font-semibold text-onAccent shadow-[0_4px_14px_rgba(196,93,62,0.28)] transition hover:bg-terracottaHover"
                >
                  <Undo2 className="h-4 w-4 shrink-0" />
                  У лобі
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={isSharing}
              onClick={() => void handleShareResult()}
              className={cn(
                'inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3 py-2.5 text-sm font-semibold transition disabled:opacity-65',
                shareFeedback !== 'idle'
                  ? 'border-olive/50 bg-olive/12 text-olive'
                  : 'border-borderWarm bg-canvas/75 text-textPrimary hover:bg-table',
              )}
            >
              {isSharing ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-textMuted" />
              ) : shareFeedback !== 'idle' ? (
                <Check className="h-4 w-4 shrink-0" />
              ) : (
                <Share2 className="h-4 w-4 shrink-0 text-textMuted" />
              )}
              {isSharing
                ? 'Готуємо скрін…'
                : shareFeedback === 'copied_image'
                  ? 'Скрін скопійовано!'
                  : shareFeedback === 'downloaded'
                    ? 'Скрін збережено (PNG)!'
                    : shareFeedback === 'shared'
                      ? 'Скрін поширено!'
                      : shareFeedback === 'copied'
                        ? 'Результат скопійовано!'
                        : 'Поділитися результатом'}
            </button>
          </div>

          {!roomState.me.isHost && (
            <p className="mt-3 text-xs text-textMuted">
              Очікуємо, поки хост поверне кімнату до лобі
            </p>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
