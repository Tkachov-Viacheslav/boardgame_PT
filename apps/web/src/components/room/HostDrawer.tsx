'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Crown,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  X,
} from 'lucide-react';
import type { ParticipantRole, ParticipantView, RoomStateView } from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';

export interface HostDrawerProps {
  isOpen: boolean;
  roomState: RoomStateView;
  onClose: () => void;
  onTogglePause: () => void;
  onForceSkip: () => void;
  onRestartGame: () => void;
  onSetRole: (targetPlayerId: string, role: ParticipantRole) => void;
  onTransferHost: (targetPlayerId: string) => void;
}

interface ParticipantRowProps {
  participant: ParticipantView;
  canManage: boolean;
  canPromoteToPlayer: boolean;
  isMe: boolean;
  onSetRole: (targetPlayerId: string, role: ParticipantRole) => void;
  onTransferHost: (targetPlayerId: string) => void;
}

function ParticipantRow({
  participant,
  canManage,
  canPromoteToPlayer,
  isMe,
  onSetRole,
  onTransferHost,
}: ParticipantRowProps): JSX.Element {
  const nextRole: ParticipantRole =
    participant.role === 'player' ? 'spectator' : 'player';
  const roleToggleDisabled = nextRole === 'player' && !canPromoteToPlayer;
  const canTransferHere =
    canManage && !participant.isHost && participant.isConnected;

  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl border border-transparent bg-canvas/60 px-2.5 py-2 transition hover:border-borderWarm">
      <div className="flex min-w-0 items-center gap-2.5">
        <AvatarBadge
          nickname={participant.nickname}
          avatarSeed={participant.avatarSeed}
          isOnline={participant.isConnected}
          size="sm"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-textPrimary">
              {participant.nickname}
            </span>
            {isMe && (
              <span className="text-[10px] font-bold uppercase text-textMuted">
                (ви)
              </span>
            )}
          </div>
          <span
            className={cn(
              'text-[11px] font-medium',
              participant.isConnected ? 'text-olive' : 'text-textMuted',
            )}
          >
            {participant.isConnected ? 'В мережі' : 'Офлайн'}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {canManage && (
          <button
            type="button"
            disabled={roleToggleDisabled}
            onClick={() => onSetRole(participant.id, nextRole)}
            title={
              nextRole === 'spectator'
                ? 'Перевести в глядачі'
                : 'Посадити гравцем за стіл'
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-textMuted transition hover:bg-table hover:text-textPrimary disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
        )}

        {participant.isHost ? (
          <span
            title="Поточний хост"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5E8D0] text-[#B48A4E]"
          >
            <Crown className="h-4 w-4 fill-current" />
          </span>
        ) : (
          canTransferHere && (
            <button
              type="button"
              onClick={() => onTransferHost(participant.id)}
              title={`Передати права хоста (${participant.nickname})`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-textMuted transition hover:bg-[#F5E8D0] hover:text-[#9A6F32]"
            >
              <Crown className="h-4 w-4" />
            </button>
          )
        )}
      </div>
    </div>
  );
}

export function HostDrawer({
  isOpen,
  roomState,
  onClose,
  onTogglePause,
  onForceSkip,
  onRestartGame,
  onSetRole,
  onTransferHost,
}: HostDrawerProps): JSX.Element {
  const players = roomState.participants
    .filter((p) => p.role === 'player')
    .sort((a, b) => (a.seatIndex ?? 99) - (b.seatIndex ?? 99));
  const spectators = roomState.participants.filter((p) => p.role === 'spectator');
  const isHost = roomState.me.isHost;
  const isPlaying = roomState.status === 'playing';
  const canRestart = roomState.status === 'playing' || roomState.status === 'finished';

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#2A1E14]/30 backdrop-blur-[1px]"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={isHost ? 'Панель хоста' : 'Учасники кімнати'}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex h-full w-[310px] max-w-[90vw] flex-col border-l border-borderWarm bg-surface shadow-[-16px_0_40px_rgba(58,44,32,0.18)] sm:m-3 sm:h-[calc(100%-24px)] sm:rounded-3xl sm:border"
          >
            <div className="flex items-center justify-between border-b border-borderWarm px-5 py-4">
              <h2 className="font-serif text-xl font-semibold text-textPrimary">
                {isHost ? 'Панель хоста' : 'Учасники кімнати'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрити панель"
                className="rounded-xl p-1.5 text-textMuted transition hover:bg-table hover:text-textPrimary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {isHost && (isPlaying || canRestart) && (
                <div className="space-y-2.5">
                  {isPlaying && (
                    <>
                      <button
                        type="button"
                        onClick={onTogglePause}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-borderWarm bg-surface py-2.5 text-sm font-semibold text-textPrimary shadow-sm transition hover:bg-table"
                      >
                        {roomState.isPaused ? (
                          <>
                            <Play className="h-4 w-4 text-olive" />
                            Продовжити
                          </>
                        ) : (
                          <>
                            <Pause className="h-4 w-4 text-terracotta" />
                            Пауза
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={onForceSkip}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-borderWarm bg-surface py-2.5 text-sm font-semibold text-textPrimary shadow-sm transition hover:bg-table"
                      >
                        <SkipForward className="h-4 w-4 text-terracotta" />
                        Пропустити хід
                      </button>
                    </>
                  )}

                  {canRestart && (
                    <button
                      type="button"
                      onClick={onRestartGame}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta py-2.5 text-sm font-semibold text-surface shadow-sm transition hover:bg-[#B14F32]"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Нова партія
                    </button>
                  )}
                </div>
              )}

              <section>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-textMuted">
                  Гравці ({players.length})
                </h3>
                <div className="space-y-1.5">
                  {players.map((p) => (
                    <ParticipantRow
                      key={p.id}
                      participant={p}
                      canManage={isHost}
                      canPromoteToPlayer={roomState.status === 'lobby'}
                      isMe={p.id === roomState.me.id}
                      onSetRole={onSetRole}
                      onTransferHost={onTransferHost}
                    />
                  ))}
                  {players.length === 0 && (
                    <p className="text-xs text-textMuted">Поки немає гравців</p>
                  )}
                </div>
              </section>

              <section>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-textMuted">
                  Глядачі ({spectators.length})
                </h3>
                <div className="space-y-1.5">
                  {spectators.map((p) => (
                    <ParticipantRow
                      key={p.id}
                      participant={p}
                      canManage={isHost}
                      canPromoteToPlayer={roomState.status === 'lobby'}
                      isMe={p.id === roomState.me.id}
                      onSetRole={onSetRole}
                      onTransferHost={onTransferHost}
                    />
                  ))}
                  {spectators.length === 0 && (
                    <p className="text-xs text-textMuted">Глядачів поки немає</p>
                  )}
                </div>
              </section>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
