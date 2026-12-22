'use client';

import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Crown,
  Eye,
  Gavel,
  Loader2,
  Play,
  RotateCcw,
  Share2,
  Trophy,
} from 'lucide-react';
import type {
  TournamentMatchView,
  TournamentParticipantView,
  TournamentStateView,
} from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import {
  buildTournamentResultSharePayload,
  shareResultWithImage,
  type ShareResultOutcome,
} from '@/lib/shareResult';
import { renderTournamentResultCardBlob } from '@/lib/shareResultImage';

export interface TournamentBracketViewProps {
  state: TournamentStateView;
  canWatchMatches: boolean;
  onWatchMatch: (matchId: string) => void;
  onHostForfeit: (matchId: string, winnerId: string) => void;
  onStartNextStage: () => void;
  onRestart: () => void;
  onShared?: (messageUk: string) => void;
}

function getParticipantMap(
  participants: TournamentParticipantView[],
): Map<string, TournamentParticipantView> {
  return new Map(participants.map((p) => [p.id, p]));
}

function MatchPlayerRow({
  player,
  score,
  isWinner,
  isByeSlot,
  isMe,
}: {
  player: TournamentParticipantView | null;
  score: number;
  isWinner: boolean;
  isByeSlot: boolean;
  isMe: boolean;
}): JSX.Element {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-sm transition',
        isWinner
          ? 'bg-olive/15 font-semibold text-textPrimary'
          : isMe
            ? 'bg-terracotta/10 text-textPrimary'
            : 'bg-canvas/70 text-textPrimary',
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        {player ? (
          <>
            <AvatarBadge
              nickname={player.nickname}
              avatarSeed={player.avatarSeed}
              avatarUrl={player.avatarUrl}
              size="sm"
            />
            <span className="truncate">{player.nickname}</span>
            {!player.isConnected && (
              <span className="h-2 w-2 shrink-0 rounded-full bg-terracotta" title="Офлайн" />
            )}
          </>
        ) : (
          <span className="text-xs italic text-textMuted">
            {isByeSlot ? 'Без суперника (автопрохід)' : 'Очікується переможець…'}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {isWinner && <Crown className="h-3.5 w-3.5 text-olive" />}
        {player && (
          <span className="min-w-[1.25rem] text-right font-mono text-xs font-bold text-textPrimary">
            {score}
          </span>
        )}
      </div>
    </div>
  );
}

function BracketMatchCard({
  match,
  participantsMap,
  meId,
  isHost,
  canWatch,
  nowMs,
  onWatch,
  onForfeit,
}: {
  match: TournamentMatchView;
  participantsMap: Map<string, TournamentParticipantView>;
  meId: string;
  isHost: boolean;
  canWatch: boolean;
  nowMs: number;
  onWatch: () => void;
  onForfeit: (winnerId: string) => void;
}): JSX.Element {
  const [showForfeitMenu, setShowForfeitMenu] = useState<boolean>(false);
  const playerA = match.playerAId ? participantsMap.get(match.playerAId) ?? null : null;
  const playerB = match.playerBId ? participantsMap.get(match.playerBId) ?? null : null;
  const isPlaying = match.status === 'playing';

  const disconnectLeftSec =
    match.disconnectDeadlineMs !== null
      ? Math.max(0, Math.ceil((match.disconnectDeadlineMs - nowMs) / 1000))
      : null;

  return (
    <div
      className={cn(
        'w-64 shrink-0 rounded-2xl border bg-surface p-3 shadow-sm transition',
        isPlaying ? 'border-olive shadow-md' : 'border-borderWarm',
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-semibold">
        <span className="text-textMuted">Матч #{match.matchIndex + 1}</span>
        {isPlaying && (
          <span className="inline-flex items-center gap-1 rounded-full bg-olive/15 px-2 py-0.5 text-olive">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-olive" />
            Триває · гра {match.gameNumber}
          </span>
        )}
        {match.status === 'bye' && (
          <span className="rounded-full bg-table px-2 py-0.5 text-textMuted">Автопрохід</span>
        )}
        {match.status === 'finished' && (
          <span className="rounded-full bg-terracotta/12 px-2 py-0.5 text-terracotta">
            {match.isForfeit ? 'Тех. перемога' : 'Завершено'}
          </span>
        )}
        {match.status === 'pending' && (
          playerA && playerB ? (
            <span className="rounded-full bg-olive/12 px-2 py-0.5 text-olive">
              Готовий · чекає ведучого
            </span>
          ) : (
            <span className="text-textMuted">Очікування</span>
          )
        )}
        {match.status === 'cancelled' && (
          <span className="text-textMuted">Скасовано</span>
        )}
      </div>

      <div className="space-y-1.5">
        <MatchPlayerRow
          player={playerA}
          score={match.scoreA}
          isWinner={match.winnerId !== null && match.winnerId === match.playerAId}
          isByeSlot={match.isBye && !playerA}
          isMe={match.playerAId === meId}
        />
        <MatchPlayerRow
          player={playerB}
          score={match.scoreB}
          isWinner={match.winnerId !== null && match.winnerId === match.playerBId}
          isByeSlot={match.isBye && !playerB}
          isMe={match.playerBId === meId}
        />
      </div>

      {isPlaying && disconnectLeftSec !== null && (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-terracotta/10 px-2 py-1 text-[11px] font-medium text-terracotta">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>Офлайн: автопоразка через {disconnectLeftSec} с</span>
        </div>
      )}

      {isPlaying && (canWatch || isHost) && (
        <div className="mt-2.5 flex items-center justify-between gap-1.5 border-t border-borderWarm/60 pt-2">
          {canWatch ? (
            <button
              type="button"
              onClick={onWatch}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-olive/12 px-2.5 py-1.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-onAccent"
            >
              <Eye className="h-3.5 w-3.5" />
              Дивитись
              {match.spectatorCount > 0 && ` (${match.spectatorCount})`}
            </button>
          ) : (
            <span className="text-[11px] text-textMuted">Ваш активний матч</span>
          )}

          {isHost && playerA && playerB && (
            <button
              type="button"
              onClick={() => setShowForfeitMenu((v) => !v)}
              title="Призначити технічну перемогу"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-borderWarm bg-canvas text-textMuted hover:bg-table hover:text-terracotta"
            >
              <Gavel className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {showForfeitMenu && isHost && isPlaying && playerA && playerB && (
        <div className="mt-2 space-y-1 rounded-xl border border-borderWarm bg-canvas p-2 text-xs">
          <div className="font-semibold text-textMuted">Технічна перемога для:</div>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => {
                onForfeit(playerA.id);
                setShowForfeitMenu(false);
              }}
              className="truncate rounded-lg bg-surface px-2 py-1 text-left font-medium text-textPrimary hover:bg-terracotta hover:text-onAccent"
            >
              {playerA.nickname}
            </button>
            <button
              type="button"
              onClick={() => {
                onForfeit(playerB.id);
                setShowForfeitMenu(false);
              }}
              className="truncate rounded-lg bg-surface px-2 py-1 text-left font-medium text-textPrimary hover:bg-terracotta hover:text-onAccent"
            >
              {playerB.nickname}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function TournamentBracketView({
  state,
  canWatchMatches,
  onWatchMatch,
  onHostForfeit,
  onStartNextStage,
  onRestart,
  onShared,
}: TournamentBracketViewProps): JSX.Element {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isSharing, setIsSharing] = useState<boolean>(false);
  const [shareFeedback, setShareFeedback] = useState<ShareResultOutcome | 'idle'>('idle');
  const shareResetTimerRef = useRef<number | null>(null);
  const participantsMap = getParticipantMap(state.participants);
  const champion = state.championId ? participantsMap.get(state.championId) ?? null : null;

  const readyMatches = state.rounds.flatMap((round) =>
    round.matches
      .filter((m) => m.status === 'pending' && m.playerAId !== null && m.playerBId !== null)
      .map((match) => ({ match, roundTitleUk: round.titleUk })),
  );
  const activeMatchesCount = state.rounds.reduce(
    (sum, round) => sum + round.matches.filter((m) => m.status === 'playing').length,
    0,
  );
  const readyRoundTitles = Array.from(new Set(readyMatches.map((item) => item.roundTitleUk)));
  const nextStageTitleUk =
    readyRoundTitles.length === 1 ? readyRoundTitles[0]! : 'Наступний етап';

  useEffect(() => {
    return () => {
      if (shareResetTimerRef.current !== null) {
        window.clearTimeout(shareResetTimerRef.current);
      }
    };
  }, []);

  const handleShareTournamentResult = async (): Promise<void> => {
    if (isSharing) return;
    setIsSharing(true);
    try {
      const payload = buildTournamentResultSharePayload(state);
      const imageBlob = await renderTournamentResultCardBlob(state);
      const shareOutcome = await shareResultWithImage({
        payload,
        imageBlob,
        fileName: `pixel-table-tournament-${state.gameId}-${state.code.toLowerCase()}.png`,
      });
      if (shareOutcome === 'cancelled' || shareOutcome === 'failed') {
        return;
      }
      setShareFeedback(shareOutcome);
      const toastText =
        shareOutcome === 'shared'
          ? 'Скрін турніру поширено'
          : shareOutcome === 'copied_image'
            ? 'Скрін скопійовано! Вставте через Ctrl+V'
            : shareOutcome === 'downloaded'
              ? 'Скрін турніру збережено (PNG)'
              : 'Результат турніру скопійовано';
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
    const hasTimer = state.rounds.some((r) =>
      r.matches.some((m) => m.disconnectDeadlineMs !== null),
    );
    if (!hasTimer) return;
    const id = setInterval(() => setNowMs(Date.now()), 1_000);
    return () => clearInterval(id);
  }, [state.rounds]);

  return (
    <div className="flex-1 overflow-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {state.status === 'running' && readyMatches.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-olive/40 bg-olive/10 p-4 shadow-sm sm:p-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-olive text-onAccent shadow-sm">
                {state.me.isHost ? <Play className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-olive">
                  {activeMatchesCount === 0
                    ? 'Етап готовий до старту'
                    : `Сформовано ${readyMatches.length} ${readyMatches.length === 1 ? 'стіл' : readyMatches.length < 5 ? 'столи' : 'столів'}`}
                </div>
                <h2 className="font-serif text-lg font-semibold text-textPrimary sm:text-xl">
                  {nextStageTitleUk}
                </h2>
                <p className="mt-0.5 text-xs text-textMuted">
                  {state.me.isHost
                    ? activeMatchesCount > 0
                      ? `Ще триває активних матчів: ${activeMatchesCount}. Можна дочекатися їх або запустити сформовані столи вже зараз.`
                      : 'Усі попередні матчі завершено. Натисніть кнопку, коли учасники будуть готові.'
                    : 'Пари вже сформовано. Очікуємо, поки ведучий запустить наступний етап.'}
                </p>
              </div>
            </div>

            {state.me.isHost && (
              <button
                type="button"
                onClick={onStartNextStage}
                className="inline-flex items-center gap-2 rounded-xl bg-olive px-5 py-2.5 text-sm font-semibold text-onAccent shadow-sm transition hover:bg-oliveHover"
              >
                <Play className="h-4 w-4" />
                {readyMatches.length === 1
                  ? `Запустити: ${nextStageTitleUk}`
                  : `Запустити етап (${readyMatches.length})`}
              </button>
            )}
          </div>
        )}

        {state.status === 'finished' && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-terracotta/40 bg-terracotta/10 p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-terracotta text-onAccent shadow-md">
                <Trophy className="h-7 w-7" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-terracotta">
                  Турнір завершено
                </div>
                <h2 className="font-serif text-2xl font-semibold text-textPrimary sm:text-3xl">
                  {champion ? `Чемпіон — ${champion.nickname}!` : 'Переможця не визначено'}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isSharing}
                onClick={() => void handleShareTournamentResult()}
                className={cn(
                  'inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:opacity-65',
                  shareFeedback !== 'idle'
                    ? 'border-olive/50 bg-olive/15 text-olive'
                    : 'border-borderWarm bg-surface text-textPrimary hover:bg-table',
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
                        ? 'Поширено!'
                        : shareFeedback === 'copied'
                          ? 'Скопійовано!'
                          : 'Поділитися результатом'}
              </button>

              {state.me.isHost && (
                <button
                  type="button"
                  onClick={onRestart}
                  className="inline-flex items-center gap-2 rounded-xl bg-olive px-5 py-2.5 text-sm font-semibold text-onAccent transition hover:bg-oliveHover"
                >
                  <RotateCcw className="h-4 w-4" />
                  Новий турнір у лобі
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex items-start gap-6 overflow-x-auto pb-4">
          {state.rounds.map((round) => (
            <div key={round.roundIndex} className="flex shrink-0 flex-col gap-4">
              <div className="flex items-center justify-between rounded-xl border border-borderWarm bg-surface/80 px-3 py-2">
                <span className="font-serif text-sm font-semibold text-textPrimary">
                  {round.titleUk}
                </span>
                <span className="text-xs text-textMuted">
                  {round.matches.length}{' '}
                  {round.matches.length === 1 ? 'матч' : round.matches.length < 5 ? 'матчі' : 'матчів'}
                </span>
              </div>

              <div
                className="flex flex-col justify-around gap-4"
                style={{
                  paddingTop: round.roundIndex > 0 ? `${round.roundIndex * 24}px` : undefined,
                }}
              >
                {round.matches.map((match) => (
                  <BracketMatchCard
                    key={match.id}
                    match={match}
                    participantsMap={participantsMap}
                    meId={state.me.id}
                    isHost={state.me.isHost}
                    canWatch={canWatchMatches}
                    nowMs={nowMs}
                    onWatch={() => onWatchMatch(match.id)}
                    onForfeit={(winnerId) => onHostForfeit(match.id, winnerId)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
