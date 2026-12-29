'use client';

import dynamic from 'next/dynamic';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  AlertCircle,
  AlertTriangle,
  Eye,
  Info,
  Loader2,
  LogIn,
  Trophy,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { NicknameSchema, type ParticipantRole } from '@boardgame/shared';
import { useAuth } from '@/components/auth/AuthProvider';
import { useRegisterProfileParticipants } from '@/components/auth/PublicProfileModal';
import { ProfileNicknameField } from '@/components/auth/ProfileNicknameField';
import { StickerPlugin } from '@/components/stickers';
import { TournamentLobbyView } from '@/components/tournament/TournamentLobbyView';
import { TournamentTopBar } from '@/components/tournament/TournamentTopBar';
import { useRoomAudioCues } from '@/hooks/useRoomFeedback';
import { useSoundSettings } from '@/hooks/useSoundSettings';
import { useTournamentSocket } from '@/hooks/useTournamentSocket';
import { cn } from '@/lib/cn';
import { getStoredNickname } from '@/lib/session';

const GameRulesModal = dynamic(
  () => import('@/components/shared/GameRulesModal').then((m) => m.GameRulesModal),
  { ssr: false },
);

const TournamentBracketView = dynamic(
  () =>
    import('@/components/tournament/TournamentBracketView').then(
      (m) => m.TournamentBracketView,
    ),
  { ssr: false },
);

const TournamentMatchView = dynamic(
  () =>
    import('@/components/tournament/TournamentMatchView').then(
      (m) => m.TournamentMatchView,
    ),
  { ssr: false },
);

function JoinTournamentModal({
  code,
  isSubmitting,
  serverErrorUk,
  onSubmit,
}: {
  code: string;
  isSubmitting: boolean;
  serverErrorUk: string | null;
  onSubmit: (nickname: string, preferredRole: ParticipantRole) => Promise<void>;
}) {
  const { profile } = useAuth();
  const [nickname, setNickname] = useState<string>(
    () => profile?.displayName ?? getStoredNickname(),
  );
  const [preferredRole, setPreferredRole] = useState<ParticipantRole>('player');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    const parsed = NicknameSchema.safeParse(nickname);
    if (!parsed.success) {
      setLocalError(parsed.error.issues[0]?.message ?? 'Введіть нікнейм');
      return;
    }
    setLocalError(null);
    void onSubmit(parsed.data, preferredRole);
  };

  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-5 rounded-3xl border border-borderWarm bg-surface p-6 shadow-lg sm:p-7"
      >
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta/12 text-terracotta">
            <Trophy className="h-6 w-6" />
          </div>
          <h1 className="mt-3 font-serif text-2xl font-semibold text-textPrimary">
            Вхід у турнір {code}
          </h1>
          <p className="mt-1 text-sm text-textMuted">
            Вкажіть нікнейм та оберіть, чи хочете грати в сітці або спостерігати.
          </p>
        </div>

        <ProfileNicknameField
          id="join-tournament-nickname"
          label="Ваш нікнейм"
          placeholder="Введіть нікнейм"
          nickname={nickname}
          profile={profile}
          onChange={setNickname}
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPreferredRole('player')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-semibold transition',
              preferredRole === 'player'
                ? 'border-olive bg-olive text-onAccent'
                : 'border-borderWarm bg-canvas text-textPrimary hover:bg-table',
            )}
          >
            <UserCheck className="h-4 w-4" />
            Учасник
          </button>
          <button
            type="button"
            onClick={() => setPreferredRole('spectator')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-semibold transition',
              preferredRole === 'spectator'
                ? 'border-terracotta bg-terracotta text-onAccent'
                : 'border-borderWarm bg-canvas text-textPrimary hover:bg-table',
            )}
          >
            <Eye className="h-4 w-4" />
            Глядач
          </button>
        </div>

        {(localError || serverErrorUk) && (
          <p className="rounded-xl border border-terracotta/30 bg-terracotta/10 px-3 py-2 text-sm font-medium text-terracotta">
            {localError ?? serverErrorUk}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta py-3 text-sm font-semibold text-onAccent transition hover:bg-terracottaHover disabled:opacity-60"
        >
          <LogIn className="h-4 w-4" />
          {isSubmitting ? 'Приєднуємося…' : 'Увійти в турнір'}
        </button>
      </form>
    </div>
  );
}

export default function TournamentPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const rawCode = typeof params?.code === 'string' ? params.code : '';
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [bracketOverlayOpen, setBracketOverlayOpen] = useState<boolean>(false);

  const tournament = useTournamentSocket(rawCode);
  const { isMuted, toggleMute } = useSoundSettings();

  const handleLeave = (): void => {
    void tournament.leaveTournament().finally(() => {
      router.push('/');
    });
  };

  const state = tournament.state;
  useRegisterProfileParticipants(state?.participants);
  const activeMatchId = state?.activeMatchId ?? null;
  const activeMatchRoom = state?.activeMatchRoom ?? null;
  useRoomAudioCues(activeMatchRoom);
  const activeMatchMeta =
    state && activeMatchId
      ? state.rounds
          .flatMap((r) => r.matches.map((m) => ({ match: m, roundTitleUk: r.titleUk })))
          .find((entry) => entry.match.id === activeMatchId) ?? null
      : null;

  const isPlayingOrWatchingMatch = Boolean(activeMatchRoom && activeMatchMeta);

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-canvas">
      {state && (
        <TournamentTopBar
          state={state}
          activeMatchRoom={activeMatchRoom}
          isMuted={isMuted}
          showBracketToggle={isPlayingOrWatchingMatch}
          isBracketOverlayOpen={bracketOverlayOpen}
          onToggleBracketOverlay={() => setBracketOverlayOpen((v) => !v)}
          onToggleMute={toggleMute}
          onOpenRules={() => setRulesOpen(true)}
          onLeave={handleLeave}
          onCopied={(msg) => tournament.pushToast(msg, 'success')}
        />
      )}

      {tournament.toasts.length > 0 && (
        <div className="pointer-events-none fixed right-4 top-16 z-50 flex max-w-sm flex-col gap-2">
          {tournament.toasts.map((toast) => (
            <div
              key={toast.id}
              className={cn(
                'pointer-events-auto flex items-start justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold shadow-lg',
                toast.tone === 'error'
                  ? 'border-terracotta/40 bg-terracotta text-onAccent'
                  : toast.tone === 'warning'
                    ? 'border-terracotta/30 bg-surface text-terracotta'
                    : toast.tone === 'success'
                      ? 'border-olive/40 bg-olive text-onAccent'
                      : 'border-borderWarm bg-surface text-textPrimary',
                toast.fromAdmin && 'ring-1 ring-terracotta/30',
              )}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {toast.fromAdmin && (
                  <span
                    className={cn(
                      'inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                      toast.tone === 'warning'
                        ? 'bg-terracotta/15 text-terracotta'
                        : 'bg-olive/15 text-olive',
                    )}
                  >
                    {toast.tone === 'warning' ? (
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
                onClick={() => tournament.dismissToast(toast.id)}
                aria-label="Закрити сповіщення"
                className="shrink-0 opacity-70 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {tournament.kickedReasonUk ? (
        <div className="flex flex-1 items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl border border-borderWarm bg-surface p-7 text-center shadow-lg">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta/12 text-terracotta">
              <UserX className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-serif text-2xl font-semibold text-textPrimary">
              Вас виключено з турніру
            </h1>
            <p className="mt-2 text-sm text-textMuted">{tournament.kickedReasonUk}</p>
            <div className="mt-6 flex justify-center gap-2.5">
              <button
                type="button"
                onClick={tournament.retryJoinAfterKick}
                className="rounded-xl bg-olive px-5 py-2.5 text-sm font-semibold text-onAccent hover:bg-oliveHover"
              >
                Увійти знову
              </button>
              <Link
                href="/"
                className="rounded-xl border border-borderWarm bg-canvas px-5 py-2.5 text-sm font-semibold text-textPrimary hover:bg-table"
              >
                До каталогу
              </Link>
            </div>
          </div>
        </div>
      ) : tournament.fatalErrorUk ? (
        <div className="flex flex-1 items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl border border-borderWarm bg-surface p-7 text-center shadow-lg">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta/12 text-terracotta">
              <AlertCircle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 font-serif text-2xl font-semibold text-textPrimary">
              Не вдалося відкрити турнір
            </h1>
            <p className="mt-2 text-sm text-textMuted">{tournament.fatalErrorUk}</p>
            <Link
              href="/"
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-terracotta px-6 py-3 text-sm font-semibold text-onAccent hover:bg-terracottaHover"
            >
              Повернутися до каталогу
            </Link>
          </div>
        </div>
      ) : tournament.needsJoinDialog ? (
        <JoinTournamentModal
          code={tournament.code}
          isSubmitting={tournament.isJoining}
          serverErrorUk={tournament.joinErrorUk}
          onSubmit={tournament.submitJoin}
        />
      ) : !state ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-terracotta" />
          <p className="font-serif text-lg font-medium text-textPrimary">
            Підключаємося до турніру {tournament.code}…
          </p>
        </div>
      ) : (
        <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          {state.status === 'lobby' ? (
            <TournamentLobbyView
              state={state}
              onStart={tournament.startTournament}
              onSetRole={tournament.setRole}
              onKick={tournament.kickParticipant}
              onUpdateNickname={tournament.updateNickname}
              onUpdateSettings={tournament.updateSettings}
              onCopied={(msg) => tournament.pushToast(msg, 'success')}
            />
          ) : isPlayingOrWatchingMatch && activeMatchRoom && activeMatchMeta && !bracketOverlayOpen ? (
            <TournamentMatchView
              state={state}
              match={activeMatchMeta.match}
              roundTitleUk={activeMatchMeta.roundTitleUk}
              roomState={activeMatchRoom}
              activeReactions={tournament.activeReactions}
              isMuted={isMuted}
              onMove={tournament.sendMove}
              onResign={() => void tournament.resign()}
              onOfferDraw={() => void tournament.offerDraw()}
              onRespondDraw={(accept) => void tournament.respondDraw(accept)}
              onStopWatching={() => void tournament.watchMatch(null)}
              onSwitchMatch={(matchId) => void tournament.watchMatch(matchId)}
            />
          ) : (
            <TournamentBracketView
              state={state}
              canWatchMatches={state.me.activeMatchId === null}
              onWatchMatch={(matchId) => {
                setBracketOverlayOpen(false);
                void tournament.watchMatch(matchId);
              }}
              onHostForfeit={(matchId, winnerId) =>
                void tournament.hostForfeitMatch(matchId, winnerId)
              }
              onStartNextStage={() => void tournament.startNextStage()}
              onRestart={() => void tournament.restartTournament()}
              onShared={(msg) => tournament.pushToast(msg, 'success')}
            />
          )}

          <StickerPlugin
            reactionFeed={tournament.reactionFeed}
            onSendReaction={(emoji) => void tournament.sendReaction(emoji)}
          />

          {rulesOpen && (
            <GameRulesModal
              gameId={state.gameId}
              gameConfig={state.gameConfig}
              onClose={() => setRulesOpen(false)}
            />
          )}
        </main>
      )}
    </div>
  );
}
