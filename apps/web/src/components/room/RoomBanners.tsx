'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Eye,
  Handshake,
  Info,
  PauseCircle,
  Play,
  UserPlus,
  WifiOff,
  X,
} from 'lucide-react';
import type { RoomStateView } from '@boardgame/shared';
import type { RoomToastItem } from '@/hooks/useRoomFeedback';
import { cn } from '@/lib/cn';
import { CATALOG_GAMES } from '@/lib/gameCatalog';

export interface RoomBannersProps {
  roomState: RoomStateView | null;
  isConnected: boolean;
  isIdlePaused?: boolean;
  onReconnect?: () => void;
  toasts: RoomToastItem[];
  onDismissToast: (id: string) => void;
  onResumeGame: () => void;
  onRespondDraw?: (accept: boolean) => void;
  onJoinActiveGame?: () => void;
}

const TOAST_STYLES: Record<RoomToastItem['variant'], string> = {
  info: 'border-borderWarm bg-surface text-textPrimary',
  success: 'border-olive/40 bg-[#EFF4EC] text-textPrimary dark:bg-[#222F24]',
  warning: 'border-[#D9B88C] bg-[#FCF3E4] text-textPrimary dark:border-[#755A3B] dark:bg-[#33271B]',
  error: 'border-terracotta/40 bg-[#FBECE8] text-terracotta dark:bg-[#3A221C]',
};

export function RoomBanners({
  roomState,
  isConnected,
  isIdlePaused = false,
  onReconnect,
  toasts,
  onDismissToast,
  onResumeGame,
  onRespondDraw,
  onJoinActiveGame,
}: RoomBannersProps): React.JSX.Element {
  const showSpectatorRibbon =
    roomState !== null &&
    roomState.status !== 'lobby' &&
    roomState.me.role === 'spectator';
  const seatedCount = roomState
    ? roomState.participants.filter((p) => p.role === 'player').length
    : 0;
  const maxPlayers = roomState ? CATALOG_GAMES[roomState.gameId].maxPlayers : 0;
  const canJoinInProgress = Boolean(
    showSpectatorRibbon &&
      roomState &&
      roomState.status === 'playing' &&
      roomState.allowMidGameJoin &&
      seatedCount < maxPlayers &&
      onJoinActiveGame,
  );
  const incomingDrawOffer =
    roomState &&
    roomState.status === 'playing' &&
    roomState.me.role === 'player' &&
    roomState.drawOffer &&
    !roomState.drawOffer.acceptedByIds.includes(roomState.me.id)
      ? roomState.drawOffer
      : null;

  return (
    <>
      {isIdlePaused && roomState !== null ? (
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-2.5 border-b border-[#D9B88C] bg-[#FCF3E4] px-3 py-1.5 text-xs font-medium text-textPrimary dark:border-[#755A3B] dark:bg-[#33271B]">
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5 text-terracotta" />
            <span>З’єднання призупинено через 10 хв неактивності</span>
          </span>
          {onReconnect && (
            <button
              type="button"
              onClick={onReconnect}
              className="rounded-lg bg-terracotta px-2.5 py-1 text-xs font-semibold text-onAccent transition hover:bg-terracottaHover"
            >
              Підключитися
            </button>
          )}
        </div>
      ) : (
        !isConnected &&
        roomState !== null && (
          <div className="flex shrink-0 items-center justify-center gap-2 border-b border-[#D9B88C] bg-[#FCF3E4] px-3 py-1.5 text-xs font-medium text-textPrimary dark:border-[#755A3B] dark:bg-[#33271B]">
            <WifiOff className="h-3.5 w-3.5 text-terracotta" />
            <span>З’єднання перервано. Автоматичне перепідключення…</span>
          </div>
        )
      )}

      {roomState?.isPaused && (
        <div className="flex shrink-0 items-center justify-center gap-3 border-b border-[#D9B88C] bg-[#F9EEDB] px-3 py-1.5 text-xs font-semibold text-textPrimary dark:border-[#755A3B] dark:bg-[#33271B] sm:text-sm">
          <span className="inline-flex items-center gap-1.5">
            <PauseCircle className="h-4 w-4 text-terracotta" />
            Партію поставлено на паузу
          </span>
          {roomState.me.isHost && (
            <button
              type="button"
              onClick={onResumeGame}
              className="inline-flex items-center gap-1 rounded-lg bg-terracotta px-2.5 py-1 text-xs font-semibold text-onAccent transition hover:bg-terracottaHover"
            >
              <Play className="h-3 w-3" />
              Продовжити
            </button>
          )}
        </div>
      )}

      {showSpectatorRibbon && (
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-b border-borderWarm bg-felt/60 px-3 py-1 text-xs font-medium text-textPrimary">
          <span className="inline-flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5 text-olive" />
            <span>Режим глядача — ви спостерігаєте за партією</span>
          </span>
          {canJoinInProgress && onJoinActiveGame && (
            <button
              type="button"
              onClick={onJoinActiveGame}
              className="inline-flex items-center gap-1 rounded-lg bg-olive px-2.5 py-0.5 text-xs font-semibold text-onAccent shadow-sm transition hover:bg-oliveHover"
            >
              <UserPlus className="h-3 w-3" />
              Вступити в гру
            </button>
          )}
        </div>
      )}

      {incomingDrawOffer && onRespondDraw && (
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-2.5 border-b border-olive/30 bg-felt px-3 py-1.5 text-xs font-semibold text-textPrimary sm:text-sm">
          <span className="inline-flex items-center gap-1.5">
            <Handshake className="h-4 w-4 text-olive" />
            {incomingDrawOffer.fromNickname} пропонує нічию
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onRespondDraw(true)}
              className="rounded-lg bg-olive px-3 py-1 text-xs font-semibold text-onAccent transition hover:bg-oliveHover"
            >
              Прийняти
            </button>
            <button
              type="button"
              onClick={() => onRespondDraw(false)}
              className="rounded-lg border border-borderWarm bg-surface px-3 py-1 text-xs font-semibold text-textPrimary transition hover:bg-table"
            >
              Відхилити
            </button>
          </div>
        </div>
      )}

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-16 z-40 flex flex-col items-center gap-2 px-4 sm:top-20"
      >
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              className={cn(
                'pointer-events-auto flex max-w-md items-start gap-2.5 rounded-2xl border px-4 py-2.5 text-xs font-medium shadow-[0_10px_28px_rgba(58,44,32,0.14)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)] sm:text-sm',
                TOAST_STYLES[toast.variant],
                toast.fromAdmin && 'ring-1 ring-terracotta/30',
              )}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {toast.fromAdmin && (
                  <span
                    className={cn(
                      'inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                      toast.variant === 'warning'
                        ? 'bg-terracotta/15 text-terracotta'
                        : 'bg-olive/15 text-olive',
                    )}
                  >
                    {toast.variant === 'warning' ? (
                      <>
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        Увага
                      </>
                    ) : (
                      <>
                        <Info className="h-3 w-3 shrink-0" />
                        Інфо
                      </>
                    )}
                  </span>
                )}
                <span className="break-words">{toast.messageUk}</span>
              </div>
              <button
                type="button"
                onClick={() => onDismissToast(toast.id)}
                aria-label="Закрити сповіщення"
                className="shrink-0 rounded-lg p-0.5 opacity-70 transition hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </>
  );
}
