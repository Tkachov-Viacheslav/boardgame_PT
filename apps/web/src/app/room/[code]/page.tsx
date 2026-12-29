'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AlertCircle, Loader2, LogIn, UserX } from 'lucide-react';
import { useRoomSocket } from '@/hooks/useRoomSocket';
import { useRegisterProfileParticipants } from '@/components/auth/PublicProfileModal';
import { useSoundSettings } from '@/hooks/useSoundSettings';
import { GameTableSlot } from '@/components/games/GameTableSlot';
import { RoomTopBar } from '@/components/room/RoomTopBar';
import { RoomBanners } from '@/components/room/RoomBanners';
import { JoinRoomModal } from '@/components/room/JoinRoomModal';
import { RoomLobbyView } from '@/components/room/RoomLobbyView';
import { StickerPlugin } from '@/components/stickers';
import { NewYearRoomDecorations } from '@/components/seasonal/NewYearRoomDecorations';

const HostDrawer = dynamic(
  () => import('@/components/room/HostDrawer').then((m) => m.HostDrawer),
  { ssr: false },
);

const GameResultModal = dynamic(
  () => import('@/components/room/GameResultModal').then((m) => m.GameResultModal),
  { ssr: false },
);

const GameRulesModal = dynamic(
  () => import('@/components/shared/GameRulesModal').then((m) => m.GameRulesModal),
  { ssr: false },
);

function RoomErrorScreen({ messageUk }: { messageUk: string }) {
  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-borderWarm bg-surface p-7 text-center shadow-[0_18px_46px_-18px_rgba(58,44,32,0.18)] dark:shadow-[0_18px_46px_-18px_rgba(0,0,0,0.55)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta/12 text-terracotta">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-serif text-2xl font-semibold text-textPrimary">
          Не вдалося відкрити кімнату
        </h1>
        <p className="mt-2 text-sm text-textMuted">{messageUk}</p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-terracotta px-6 py-3 text-sm font-semibold text-onAccent transition hover:bg-terracottaHover"
        >
          Повернутися до каталогу
        </Link>
      </div>
    </div>
  );
}

function RoomKickedScreen({
  messageUk,
  onRetryJoin,
}: {
  messageUk: string;
  onRetryJoin: () => void;
}) {
  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-borderWarm bg-surface p-7 text-center shadow-[0_18px_46px_-18px_rgba(58,44,32,0.18)] dark:shadow-[0_18px_46px_-18px_rgba(0,0,0,0.55)]">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta/12 text-terracotta">
          <UserX className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-serif text-2xl font-semibold text-textPrimary">
          Вас виключено з кімнати
        </h1>
        <p className="mt-2 text-sm text-textMuted">{messageUk}</p>
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={onRetryJoin}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-olive px-5 py-3 text-sm font-semibold text-onAccent transition hover:bg-oliveHover"
          >
            <LogIn className="h-4 w-4" />
            Увійти знову
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-borderWarm bg-canvas px-5 py-3 text-sm font-semibold text-textPrimary transition hover:bg-table"
          >
            До каталогу
          </Link>
        </div>
      </div>
    </div>
  );
}

function RoomLoadingScreen({ code }: { code: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
      <p className="font-serif text-lg font-medium text-textPrimary">
        Підключаємося до кімнати {code}…
      </p>
    </div>
  );
}

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const rawCode = typeof params?.code === 'string' ? params.code : '';
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [rouletteSpinComplete, setRouletteSpinComplete] = useState<boolean>(false);

  const room = useRoomSocket(rawCode);
  useRegisterProfileParticipants(room.roomState?.participants);
  const { isMuted, toggleMute } = useSoundSettings();
  const prevRoomStatusRef = useRef<string | null>(null);
  const currentRoomStatus = room.roomState?.status ?? null;
  const justFinishedFromPlaying =
    currentRoomStatus === 'finished' && prevRoomStatusRef.current === 'playing';

  useEffect(() => {
    if (currentRoomStatus) {
      prevRoomStatusRef.current = currentRoomStatus;
    }
  }, [currentRoomStatus]);

  useEffect(() => {
    if (currentRoomStatus !== 'finished') {
      setRouletteSpinComplete(false);
    }
  }, [currentRoomStatus]);

  const handleRouletteSpinComplete = useCallback(() => setRouletteSpinComplete(true), []);

  const handleLeaveRoom = (): void => {
    void room.leaveRoom().finally(() => {
      router.push('/');
    });
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-canvas">
      {room.roomState && (
        <RoomTopBar
          roomState={room.roomState}
          isMuted={isMuted}
          onToggleMute={toggleMute}
          onToggleNextGameQueue={() => void room.toggleNextGameQueue()}
          onOpenRules={() => setRulesOpen(true)}
          onOpenDrawer={() => setDrawerOpen(true)}
          onLeaveRoom={handleLeaveRoom}
          onCopiedCode={() => room.pushToast('Скопійовано', 'success')}
          onTogglePause={() => void room.togglePause()}
        />
      )}

      <RoomBanners
        roomState={room.roomState}
        isConnected={room.isConnected}
        isIdlePaused={room.isIdlePaused}
        onReconnect={room.reconnectFromIdle}
        toasts={room.toasts}
        onDismissToast={room.dismissToast}
        onResumeGame={() => void room.togglePause()}
        onRespondDraw={(accept) => void room.respondDraw(accept)}
        onJoinActiveGame={() => void room.joinActiveGame()}
      />

      {room.kickedReasonUk ? (
        <RoomKickedScreen
          messageUk={room.kickedReasonUk}
          onRetryJoin={room.retryJoinAfterKick}
        />
      ) : room.fatalErrorUk ? (
        <RoomErrorScreen messageUk={room.fatalErrorUk} />
      ) : room.needsJoinDialog ? (
        <JoinRoomModal
          code={room.code}
          isSubmitting={room.isJoining}
          serverErrorUk={room.joinErrorUk}
          onSubmit={room.submitJoin}
        />
      ) : !room.roomState ? (
        <RoomLoadingScreen code={room.code} />
      ) : (
        <main className="relative flex flex-1 min-h-0 flex-col overflow-hidden">
          {room.roomState.status === 'lobby' ? (
            <RoomLobbyView
              roomState={room.roomState}
              onStartGame={room.startGame}
              onSwitchOwnRole={room.switchOwnLobbyRole}
              onSelectTeam={room.selectTeam}
              onToggleNextGameQueue={room.toggleNextGameQueue}
              onDraftNextPlayers={room.draftNextPlayers}
              onUpdateNickname={room.updateNickname}
              onKickParticipant={room.kickParticipant}
              onAddBot={room.addBot}
              onUpdateBot={room.updateBot}
              onUpdateSettings={room.updateSettings}
              onCopied={(msg) => room.pushToast(msg, 'success')}
            />
          ) : (
            <GameTableSlot
              roomState={room.roomState}
              onMove={room.sendMove}
              activeReactions={room.activeReactions}
              isMuted={isMuted}
              onRouletteSpinComplete={handleRouletteSpinComplete}
            />
          )}

          <NewYearRoomDecorations showSnow={room.roomState.status === 'lobby'} />

          <StickerPlugin
            reactionFeed={room.reactionFeed}
            onSendReaction={(emoji) => void room.sendReaction(emoji)}
          />

          {drawerOpen && (
            <HostDrawer
              isOpen
              roomState={room.roomState}
              onClose={() => setDrawerOpen(false)}
              onTogglePause={() => void room.togglePause()}
              onForceSkip={() => void room.forceSkip()}
              onRestartGame={() => {
                void room.restartGame();
                setDrawerOpen(false);
              }}
              onSetRole={(id, role) => void room.setParticipantRole(id, role)}
              onTransferHost={(id) => void room.transferHost(id)}
              onKickParticipant={(id) => void room.kickParticipant(id)}
              onToggleNextGameQueue={() => void room.toggleNextGameQueue()}
              onJoinActiveGame={() => void room.joinActiveGame()}
              onDraftNextPlayers={() => void room.draftNextPlayers()}
              onOfferDraw={() => void room.offerDraw()}
              onRespondDraw={(accept) => void room.respondDraw(accept)}
              onResign={() => void room.resignGame()}
              onCopied={(msg) => room.pushToast(msg, 'success')}
            />
          )}

          {room.roomState.status === 'finished' && room.roomState.result &&
            (room.roomState.gameId !== 'roulette' || rouletteSpinComplete) && (
            <GameResultModal
              roomState={room.roomState}
              delayRevealOnMount={justFinishedFromPlaying && room.roomState.gameId !== 'roulette'}
              onRestartGame={() => void room.restartGame()}
              onRematchGame={() => void room.rematchGame()}
              onRespondRematch={(accept) => void room.respondRematch(accept)}
              onToggleNextGameQueue={() => void room.toggleNextGameQueue()}
              onShared={(msg) => room.pushToast(msg, 'success')}
            />
          )}
        </main>
      )}

      {rulesOpen && room.roomState && (
        <GameRulesModal
          gameId={room.roomState.gameId}
          gameConfig={room.roomState.gameConfig}
          onClose={() => setRulesOpen(false)}
        />
      )}
    </div>
  );
}
