'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeftRight,
  Bot,
  Check,
  Copy,
  Crown,
  Dices,
  Flag,
  Hand,
  Handshake,
  Link2,
  Pause,
  Play,
  Share2,
  SkipForward,
  Undo2,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import {
  BOT_DIFFICULTY_LABELS_UK,
  type ParticipantRole,
  type ParticipantView,
  type RoomStateView,
} from '@boardgame/shared';
import { ImageQualityControl } from '@/components/shared/ImageQualityControl';
import { ThemeControl } from '@/components/shared/ThemeControl';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { copyTextToClipboard, shareRoomInvite } from '@/lib/clipboard';
import { cn } from '@/lib/cn';
import { CATALOG_GAMES } from '@/lib/gameCatalog';

export interface HostDrawerProps {
  isOpen: boolean;
  roomState: RoomStateView;
  onClose: () => void;
  onTogglePause: () => void;
  onForceSkip: () => void;
  onRestartGame: () => void;
  onSetRole: (targetPlayerId: string, role: ParticipantRole) => void;
  onTransferHost: (targetPlayerId: string) => void;
  onKickParticipant: (targetPlayerId: string) => void;
  onToggleNextGameQueue: () => void;
  onJoinActiveGame?: () => void;
  onDraftNextPlayers: () => void;
  onOfferDraw: () => void;
  onRespondDraw: (accept: boolean) => void;
  onResign: () => void;
  onCopied?: (messageUk: string) => void;
}

function DrawerInviteCard({
  code,
  gameTitle,
  onCopied,
}: {
  code: string;
  gameTitle: string;
  onCopied?: (messageUk: string) => void;
}): React.JSX.Element {
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async (type: 'code' | 'link'): Promise<void> => {
    const value =
      type === 'code' ? code : typeof window !== 'undefined' ? window.location.href : code;
    const ok = await copyTextToClipboard(value);
    if (!ok) return;
    setCopiedType(type);
    onCopied?.(type === 'code' ? 'Код скопійовано' : 'Посилання скопійовано');
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedType(null), 1800);
  };

  const handleShare = async (): Promise<void> => {
    const url = typeof window !== 'undefined' ? window.location.href : code;
    const outcome = await shareRoomInvite({
      title: `PIXEL TABLE SPACE · ${gameTitle}`,
      text: `Приєднуйся до гри «${gameTitle}»! Код кімнати: ${code}`,
      url,
    });
    if (outcome === 'shared') {
      onCopied?.('Запрошення надіслано');
    } else if (outcome === 'copied') {
      onCopied?.('Посилання скопійовано');
    }
  };

  return (
    <div className="rounded-2xl border border-borderWarm bg-canvas/75 px-3.5 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-textMuted">
          Код кімнати
        </span>
        <span className="font-mono text-base font-bold tracking-widest text-textPrimary">
          {code}
        </span>
      </div>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={() => void handleCopy('code')}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-borderWarm bg-surface py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table"
        >
          {copiedType === 'code' ? (
            <Check className="h-3.5 w-3.5 text-olive" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-textMuted" />
          )}
          Код
        </button>
        <button
          type="button"
          onClick={() => void handleCopy('link')}
          className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-olive py-1.5 text-xs font-semibold text-onAccent transition hover:bg-oliveHover"
        >
          {copiedType === 'link' ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Link2 className="h-3.5 w-3.5" />
          )}
          Лінк
        </button>
        <button
          type="button"
          onClick={() => void handleShare()}
          aria-label="Поділитися"
          title="Поділитися"
          className="inline-flex items-center justify-center rounded-xl border border-terracotta/40 bg-terracotta/10 px-2.5 py-1.5 text-xs font-semibold text-terracotta transition hover:bg-terracotta/15"
        >
          <Share2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

interface ParticipantRowProps {
  participant: ParticipantView;
  canManage: boolean;
  canPromoteToPlayer: boolean;
  isMe: boolean;
  onSetRole: (targetPlayerId: string, role: ParticipantRole) => void;
  onTransferHost: (targetPlayerId: string) => void;
  onKickParticipant: (targetPlayerId: string) => void;
}

function ParticipantRow({
  participant,
  canManage,
  canPromoteToPlayer,
  isMe,
  onSetRole,
  onTransferHost,
  onKickParticipant,
}: ParticipantRowProps): React.JSX.Element {
  const [confirmKick, setConfirmKick] = useState<boolean>(false);
  const nextRole: ParticipantRole =
    participant.role === 'player' ? 'spectator' : 'player';
  const roleToggleDisabled = nextRole === 'player' && !canPromoteToPlayer;
  const canTransferHere =
    canManage && !participant.isHost && !participant.isBot && participant.isConnected;
  const canKickHere = canManage && !isMe && !participant.isHost;

  useEffect(() => {
    if (!confirmKick) return;
    const timer = window.setTimeout(() => setConfirmKick(false), 3_500);
    return () => window.clearTimeout(timer);
  }, [confirmKick]);

  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl border border-transparent bg-canvas/60 px-2.5 py-2 transition hover:border-borderWarm">
      <div className="flex min-w-0 items-center gap-2.5">
        {participant.isBot ? (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-olive/35 bg-felt text-olive">
            <Bot className="h-4 w-4" />
          </div>
        ) : (
          <AvatarBadge
            nickname={participant.nickname}
            avatarSeed={participant.avatarSeed}
            avatarUrl={participant.avatarUrl}
            isOnline={participant.isConnected}
            size="sm"
          />
        )}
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
            {participant.isBot && (
              <span className="rounded-md bg-felt px-1.5 py-0.5 text-[10px] font-bold text-olive">
                ШІ · {BOT_DIFFICULTY_LABELS_UK[participant.botDifficulty ?? 'medium']}
              </span>
            )}
            {participant.role === 'spectator' && participant.wantsNextGame && (
              <span className="rounded-md bg-felt px-1.5 py-0.5 text-[10px] font-semibold text-olive">
                Хоче грати
              </span>
            )}
          </div>
          <span
            className={cn(
              'text-[11px] font-medium',
              participant.isConnected ? 'text-olive' : 'text-textMuted',
            )}
          >
            {participant.isBot ? 'Бот активний' : participant.isConnected ? 'В мережі' : 'Офлайн'}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {canManage && !participant.isBot && (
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F5E8D0] text-[#B48A4E] dark:bg-[#3A2E1E] dark:text-[#DFB674]"
          >
            <Crown className="h-4 w-4 fill-current" />
          </span>
        ) : (
          canTransferHere && (
            <button
              type="button"
              onClick={() => onTransferHost(participant.id)}
              title={`Передати права хоста (${participant.nickname})`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-textMuted transition hover:bg-[#F5E8D0] hover:text-[#9A6F32] dark:hover:bg-[#3A2E1E] dark:hover:text-[#DFB674]"
            >
              <Crown className="h-4 w-4" />
            </button>
          )
        )}

        {canKickHere && (
          <button
            type="button"
            onClick={() => {
              if (!confirmKick) {
                setConfirmKick(true);
                return;
              }
              setConfirmKick(false);
              onKickParticipant(participant.id);
            }}
            title={
              confirmKick
                ? `Натисніть ще раз, щоб виключити ${participant.nickname}`
                : `Виключити з кімнати (${participant.nickname})`
            }
            aria-label={
              confirmKick
                ? `Підтвердити виключення ${participant.nickname}`
                : `Виключити ${participant.nickname}`
            }
            className={cn(
              'inline-flex h-8 items-center justify-center rounded-xl transition',
              confirmKick
                ? 'bg-terracotta px-2 text-[11px] font-semibold text-onAccent'
                : 'w-8 text-textMuted hover:bg-terracotta/15 hover:text-terracotta',
            )}
          >
            {confirmKick ? 'Кік?' : <UserX className="h-4 w-4" />}
          </button>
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
  onKickParticipant,
  onToggleNextGameQueue,
  onJoinActiveGame,
  onDraftNextPlayers,
  onOfferDraw,
  onRespondDraw,
  onResign,
  onCopied,
}: HostDrawerProps): React.JSX.Element {
  const [confirmResign, setConfirmResign] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) setConfirmResign(false);
  }, [isOpen]);

  const players = roomState.participants
    .filter((p) => p.role === 'player')
    .sort((a, b) => (a.seatIndex ?? 99) - (b.seatIndex ?? 99));
  const spectators = roomState.participants.filter((p) => p.role === 'spectator');
  const isHost = roomState.me.isHost;
  const isPlayer = roomState.me.role === 'player';
  const meWantsNextGame = Boolean(
    roomState.participants.find((p) => p.id === roomState.me.id)?.wantsNextGame,
  );
  const connectedQueuedCount = spectators.filter(
    (p) => p.wantsNextGame && p.isConnected,
  ).length;
  const isPlaying = roomState.status === 'playing';
  const maxPlayers = CATALOG_GAMES[roomState.gameId].maxPlayers;
  const hasFreeSeat = players.length < maxPlayers;
  const canJoinMidGame = Boolean(
    isPlaying && !isPlayer && roomState.allowMidGameJoin && hasFreeSeat && onJoinActiveGame,
  );
  const canPromoteInDrawer =
    roomState.status === 'lobby' ||
    (isPlaying && Boolean(roomState.allowMidGameJoin) && hasFreeSeat);
  const canRestart = roomState.status === 'playing' || roomState.status === 'finished';
  const drawOffer = roomState.drawOffer ?? null;
  const alreadyAcceptedDraw = Boolean(
    drawOffer && drawOffer.acceptedByIds.includes(roomState.me.id),
  );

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
            className="fixed inset-0 bg-[#2A1E14]/30 backdrop-blur-[1px] dark:bg-black/60"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Меню кімнати"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex h-full w-[310px] max-w-[90vw] flex-col border-l border-borderWarm bg-surface shadow-[-16px_0_40px_rgba(58,44,32,0.18)] dark:shadow-[-16px_0_40px_rgba(0,0,0,0.55)] sm:m-3 sm:h-[calc(100%-24px)] sm:rounded-3xl sm:border"
          >
            <div className="flex items-center justify-between border-b border-borderWarm px-5 py-4">
              <h2 className="font-serif text-xl font-semibold text-textPrimary">
                Меню кімнати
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
              <DrawerInviteCard
                code={roomState.code}
                gameTitle={CATALOG_GAMES[roomState.gameId].titleUk}
                onCopied={onCopied}
              />

              {canJoinMidGame && onJoinActiveGame && (
                <button
                  type="button"
                  onClick={() => {
                    onJoinActiveGame();
                    onClose();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-olive py-2.5 text-sm font-semibold text-onAccent shadow-sm transition hover:bg-oliveHover"
                >
                  <UserPlus className="h-4 w-4" />
                  Вступити в гру
                </button>
              )}

              {!isPlayer && (
                <button
                  type="button"
                  aria-pressed={meWantsNextGame}
                  onClick={onToggleNextGameQueue}
                  className={cn(
                    'flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold shadow-sm transition',
                    meWantsNextGame
                      ? 'border-olive bg-olive text-onAccent hover:bg-oliveHover'
                      : 'border-borderWarm bg-surface text-textPrimary hover:bg-table',
                  )}
                >
                  <Hand className="h-4 w-4" />
                  {meWantsNextGame ? 'Ви у списку охочих ✓' : 'Хочу в наступну партію'}
                </button>
              )}

              {isPlaying && isPlayer && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted">
                    Дії у партії
                  </h3>
                  {drawOffer ? (
                    alreadyAcceptedDraw ? (
                      <div className="rounded-xl border border-olive/35 bg-felt px-3 py-2 text-center text-xs font-semibold text-olive">
                        Нічию запропоновано ({drawOffer.acceptedByIds.length}/{drawOffer.requiredCount})
                      </div>
                    ) : (
                      <div className="space-y-2 rounded-xl border border-olive/35 bg-felt/80 p-3">
                        <p className="text-xs font-semibold text-textPrimary">
                          {drawOffer.fromNickname} пропонує нічию
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onRespondDraw(true);
                              onClose();
                            }}
                            className="flex-1 rounded-lg bg-olive py-1.5 text-xs font-semibold text-onAccent transition hover:bg-oliveHover"
                          >
                            Прийняти
                          </button>
                          <button
                            type="button"
                            onClick={() => onRespondDraw(false)}
                            className="flex-1 rounded-lg border border-borderWarm bg-surface py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table"
                          >
                            Відхилити
                          </button>
                        </div>
                      </div>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOfferDraw()}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-borderWarm bg-surface py-2.5 text-sm font-semibold text-textPrimary shadow-sm transition hover:bg-table"
                    >
                      <Handshake className="h-4 w-4 text-olive" />
                      Запропонувати нічию
                    </button>
                  )}

                  {confirmResign ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onResign();
                          setConfirmResign(false);
                          onClose();
                        }}
                        className="flex-1 rounded-xl bg-terracotta py-2.5 text-xs font-bold text-onAccent shadow-sm transition hover:bg-terracottaHover"
                      >
                        Підтвердити здачу
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResign(false)}
                        className="rounded-xl border border-borderWarm bg-surface px-3 py-2.5 text-xs font-semibold text-textMuted transition hover:bg-table"
                      >
                        Скасувати
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmResign(true)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-terracotta/35 bg-terracotta/10 py-2.5 text-sm font-semibold text-terracotta transition hover:bg-terracotta/15"
                    >
                      <Flag className="h-4 w-4" />
                      Здатися
                    </button>
                  )}
                </div>
              )}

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
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta py-2.5 text-sm font-semibold text-onAccent shadow-sm transition hover:bg-terracottaHover"
                    >
                      <Undo2 className="h-4 w-4" />
                      Повернутися в лобі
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
                      canPromoteToPlayer={canPromoteInDrawer}
                      isMe={p.id === roomState.me.id}
                      onSetRole={onSetRole}
                      onTransferHost={onTransferHost}
                      onKickParticipant={onKickParticipant}
                    />
                  ))}
                  {players.length === 0 && (
                    <p className="text-xs text-textMuted">Поки немає гравців</p>
                  )}
                </div>
              </section>

              <section>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted">
                    Глядачі ({spectators.length})
                  </h3>
                  {isHost && roomState.status === 'lobby' && connectedQueuedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onDraftNextPlayers();
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-terracotta px-2.5 py-1 text-[11px] font-semibold text-onAccent transition hover:bg-terracottaHover"
                    >
                      <Dices className="h-3.5 w-3.5" />
                      Випадковий вибір ({connectedQueuedCount})
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {spectators.map((p) => (
                    <ParticipantRow
                      key={p.id}
                      participant={p}
                      canManage={isHost}
                      canPromoteToPlayer={canPromoteInDrawer}
                      isMe={p.id === roomState.me.id}
                      onSetRole={onSetRole}
                      onTransferHost={onTransferHost}
                      onKickParticipant={onKickParticipant}
                    />
                  ))}
                  {spectators.length === 0 && (
                    <p className="text-xs text-textMuted">Глядачів поки немає</p>
                  )}
                </div>
              </section>

              <section aria-label="Налаштування відображення" className="space-y-3">
                <ThemeControl />
                <ImageQualityControl />
              </section>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
