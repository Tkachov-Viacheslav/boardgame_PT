'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  Globe,
  Info,
  Loader2,
  Lock,
  Play,
  Plus,
  Users,
} from 'lucide-react';
import {
  isBotSupportedGame,
  type AckResponse,
  type BotDifficulty,
  type GameId,
  type ParticipantRole,
  type RoomStateView,
  type TurnTimerOption,
} from '@boardgame/shared';
import { InviteCodeStrip } from '@/components/shared/InviteCodeStrip';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import {
  CATALOG_GAMES,
  GAME_ICON_SRC,
  formatTurnTimerLabel,
  getEffectiveMinPlayers,
  getRoomModeBadgesUk,
} from '@/lib/gameCatalog';
import { AddBotBar } from './AddBotBar';
import { DurakTeamLobbyGrid } from './DurakTeamLobbyGrid';
import { InviteFriendsSection } from './InviteFriendsSection';
import { LobbySettingsPanel } from './LobbySettingsPanel';
import { LobbySpectatorsSection } from './LobbySpectatorsSection';
import { SeatedPlayerCard } from './SeatedPlayerCard';

export interface RoomLobbyViewProps {
  roomState: RoomStateView;
  onStartGame: () => Promise<AckResponse> | void;
  onSwitchOwnRole: (nextRole: ParticipantRole) => Promise<AckResponse> | void;
  onSelectTeam: (teamIndex: 0 | 1) => Promise<AckResponse> | void;
  onToggleNextGameQueue: () => Promise<AckResponse> | void;
  onDraftNextPlayers: () => Promise<AckResponse> | void;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onKickParticipant: (targetPlayerId: string) => Promise<AckResponse> | void;
  onAddBot: (difficulty: BotDifficulty, teamIndex?: 0 | 1) => Promise<AckResponse> | void;
  onUpdateBot: (
    targetPlayerId: string,
    patch: { difficulty?: BotDifficulty; teamIndex?: 0 | 1 },
  ) => Promise<AckResponse> | void;
  onUpdateSettings: (payload: {
    gameId?: GameId;
    turnTimerSec?: TurnTimerOption;
    gameConfig?: unknown;
    isPublic?: boolean;
  }) => Promise<AckResponse> | void;
  onCopied: (messageUk: string) => void;
}

export function RoomLobbyView({
  roomState,
  onStartGame,
  onSwitchOwnRole,
  onSelectTeam,
  onToggleNextGameQueue,
  onDraftNextPlayers,
  onUpdateNickname,
  onKickParticipant,
  onAddBot,
  onUpdateBot,
  onUpdateSettings,
  onCopied,
}: RoomLobbyViewProps) {
  const [pendingAction, setPendingAction] = useState<'start' | 'role' | null>(null);

  const runLobbyAction = async (
    action: 'start' | 'role',
    fn: () => Promise<AckResponse> | void,
  ): Promise<void> => {
    if (pendingAction !== null) return;
    setPendingAction(action);
    try {
      await fn();
    } finally {
      setPendingAction(null);
    }
  };

  const game = CATALOG_GAMES[roomState.gameId];
  const modeBadges = getRoomModeBadgesUk(roomState.gameId, roomState.gameConfig);
  const isDurakTeamMode =
    roomState.gameId === 'durak' &&
    roomState.gameConfig !== null &&
    typeof roomState.gameConfig === 'object' &&
    Boolean((roomState.gameConfig as Record<string, unknown>).teamMode);
  const { players, spectators } = useMemo(() => {
    const sortedPlayers = roomState.participants
      .filter((p) => p.role === 'player')
      .sort((a, b) => (a.seatIndex ?? 99) - (b.seatIndex ?? 99));
    const specs = roomState.participants.filter((p) => p.role === 'spectator');
    return { players: sortedPlayers, spectators: specs };
  }, [roomState.participants]);
  const minPlayers = getEffectiveMinPlayers(roomState.gameId, roomState.gameConfig);
  const maxSeats = isDurakTeamMode ? 4 : game.maxPlayers;
  const team0Count = players.filter((p) => p.teamIndex === 0).length;
  const team1Count = players.filter((p) => p.teamIndex === 1).length;
  const canStart = isDurakTeamMode
    ? team0Count === 2 && team1Count === 2
    : players.length >= minPlayers && players.length <= game.maxPlayers;
  const openSlots = Math.max(
    0,
    Math.min(maxSeats, Math.max(minPlayers, players.length + 1)) - players.length,
  );
  const nextRole: ParticipantRole = roomState.me.role === 'player' ? 'spectator' : 'player';
  const canJoinSeat = nextRole === 'spectator' || players.length < maxSeats;
  const canAddBot =
    roomState.me.isHost && isBotSupportedGame(roomState.gameId) && players.length < maxSeats;

  return (
    <div className="flex flex-1 min-h-0 flex-col items-center overflow-y-auto px-3 pb-24 pt-3 sm:p-6 lg:pb-6">
      <div data-lobby-card="true" className="my-auto w-full max-w-5xl shrink-0 rounded-[28px] border border-borderWarm bg-surface p-4 shadow-[0_18px_46px_-18px_rgba(58,44,32,0.18)] dark:shadow-[0_18px_46px_-18px_rgba(0,0,0,0.55)] sm:p-7">
        <div className="-mx-4 -mt-4 flex flex-col gap-2.5 rounded-t-[27px] border-b border-borderWarm/70 bg-gradient-to-r from-felt via-felt/65 to-table/75 px-4 py-3 sm:-mx-7 sm:-mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-7 sm:pb-5 sm:pt-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <AdaptiveImage
              src={GAME_ICON_SRC[roomState.gameId]}
              alt={game.titleUk}
              width={56}
              height={56}
              sizes="56px"
              className="h-10 w-10 shrink-0 rounded-xl border border-borderWarm/70 bg-canvas object-contain p-1 sm:h-14 sm:w-14 sm:rounded-2xl"
            />
            <div className="min-w-0">
              <h2 className="font-serif text-lg font-semibold leading-tight text-textPrimary sm:text-3xl">
                Лобі · {game.titleUk}
              </h2>
              <p className="mt-0.5 text-xs leading-snug text-textMuted sm:mt-1 sm:text-sm">
                {game.summaryUk}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
            <span className="inline-flex items-center gap-1 rounded-lg border border-borderWarm bg-surface/90 px-2.5 py-1 text-[11px] font-semibold text-textPrimary shadow-xs sm:gap-1.5 sm:rounded-xl sm:px-3 sm:py-1.5 sm:text-xs">
              {roomState.isPublic ? (
                <Globe className="h-3 w-3 text-olive sm:h-3.5 sm:w-3.5" />
              ) : (
                <Lock className="h-3 w-3 text-textMuted sm:h-3.5 sm:w-3.5" />
              )}
              {roomState.isPublic ? 'Відкрита' : 'Приватна'}
            </span>
            {modeBadges.map((badge) => (
              <span
                key={badge}
                className="rounded-lg border border-olive/35 bg-felt px-2.5 py-1 text-[11px] font-semibold text-olive sm:rounded-xl sm:py-1.5 sm:text-xs"
              >
                {badge}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-5 lg:col-span-7">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted">
                  Гравці за столом ({players.length}/{maxSeats})
                </h3>
                {roomState.me.role === 'player' && (
                  <button
                    type="button"
                    disabled={pendingAction !== null}
                    aria-busy={pendingAction === 'role'}
                    onClick={() => void runLobbyAction('role', () => onSwitchOwnRole('spectator'))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas/80 px-3 py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {pendingAction === 'role' ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-terracotta" />
                    ) : (
                      <ArrowLeftRight className="h-3.5 w-3.5 text-terracotta" />
                    )}
                    Стати глядачем
                  </button>
                )}
              </div>

              <div
                className="mt-2.5 flex items-center gap-1"
                aria-label={`Заповнено ${players.length} з ${maxSeats} місць`}
              >
                {Array.from({ length: maxSeats }).map((_, idx) => {
                  const isFilled = idx < players.length;
                  const isRequired = idx < minPlayers;
                  return (
                    <span
                      key={`seat-dot-${idx}`}
                      className={
                        isFilled
                          ? 'h-1.5 flex-1 rounded-full bg-olive transition-colors'
                          : isRequired
                            ? 'h-1.5 flex-1 rounded-full border border-dashed border-terracotta/60 bg-terracotta/15'
                            : 'h-1.5 flex-1 rounded-full bg-borderWarm/45'
                      }
                    />
                  );
                })}
              </div>

              {isDurakTeamMode ? (
                <DurakTeamLobbyGrid
                  players={players}
                  myId={roomState.me.id}
                  myRole={roomState.me.role}
                  isHost={roomState.me.isHost}
                  onSelectTeam={(teamIndex) => void onSelectTeam(teamIndex)}
                  onAddBot={(difficulty, teamIndex) => void onAddBot(difficulty, teamIndex)}
                  onUpdateBotDifficulty={(id, difficulty) =>
                    void onUpdateBot(id, { difficulty })
                  }
                  onUpdateNickname={onUpdateNickname}
                  onKickParticipant={(id) => void onKickParticipant(id)}
                />
              ) : (
                <>
                  <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {players.map((player) => (
                      <SeatedPlayerCard
                        key={player.id}
                        player={player}
                        isMe={player.id === roomState.me.id}
                        canKick={
                          roomState.me.isHost && player.id !== roomState.me.id && !player.isHost
                        }
                        canManageBot={roomState.me.isHost}
                        onUpdateNickname={onUpdateNickname}
                        onKickParticipant={(id) => void onKickParticipant(id)}
                        onUpdateBotDifficulty={(id, difficulty) =>
                          void onUpdateBot(id, { difficulty })
                        }
                      />
                    ))}
                    {Array.from({ length: openSlots }).map((_, idx) =>
                      roomState.me.role === 'spectator' && canJoinSeat ? (
                        <button
                          key={`empty-${idx}`}
                          type="button"
                          disabled={pendingAction !== null}
                          onClick={() => void runLobbyAction('role', () => onSwitchOwnRole('player'))}
                          className="group flex items-center gap-2.5 rounded-2xl border border-dashed border-olive/45 bg-canvas/50 px-3.5 py-2.5 text-left text-textMuted transition hover:border-olive hover:bg-felt/40 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-olive/50 bg-surface/80 text-olive transition group-hover:bg-olive group-hover:text-onAccent">
                            <Plus className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-textPrimary">Вільне місце</p>
                            <p className="truncate text-[11px] text-olive">
                              Натисніть, щоб сісти за стіл
                            </p>
                          </div>
                        </button>
                      ) : (
                        <div
                          key={`empty-${idx}`}
                          className="flex items-center gap-2.5 rounded-2xl border border-dashed border-borderWarm/90 bg-canvas/40 px-3.5 py-2.5 text-textMuted"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dashed border-borderWarm bg-surface/70">
                            <Plus className="h-4 w-4 opacity-70" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-textMuted">Вільне місце</p>
                            <p className="truncate text-[11px] text-textMuted/75">
                              Очікуємо гравця
                            </p>
                          </div>
                        </div>
                      ),
                    )}
                  </div>
                  {canAddBot && (
                    <AddBotBar
                      disabled={pendingAction !== null}
                      onAddBot={(difficulty) => onAddBot(difficulty)}
                    />
                  )}
                </>
              )}
            </div>

            <InviteFriendsSection roomCode={roomState.code} />

            <LobbySpectatorsSection
              spectators={spectators}
              myId={roomState.me.id}
              myRole={roomState.me.role}
              isHost={roomState.me.isHost}
              onToggleNextGameQueue={() => void onToggleNextGameQueue()}
              onDraftNextPlayers={() => void onDraftNextPlayers()}
              onUpdateNickname={onUpdateNickname}
              onKickParticipant={(id) => void onKickParticipant(id)}
            />
          </div>

          <div className="space-y-4 lg:col-span-5">
            <InviteCodeStrip code={roomState.code} gameTitle={game.titleUk} onCopied={onCopied} />

            {roomState.me.isHost ? (
              <LobbySettingsPanel
                gameId={roomState.gameId}
                turnTimerSec={roomState.turnTimerSec}
                gameConfig={roomState.gameConfig}
                isPublic={Boolean(roomState.isPublic)}
                onUpdateSettings={onUpdateSettings}
              />
            ) : (
              <div className="space-y-3 rounded-2xl border border-borderWarm bg-canvas/75 px-4 py-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-textMuted">
                  <Info className="h-3.5 w-3.5 text-olive" />
                  <span>Параметри партії</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-xl border border-borderWarm/70 bg-surface/80 px-3 py-2">
                    <span className="flex items-center gap-1 text-[11px] text-textMuted">
                      <Users className="h-3 w-3 text-olive" />
                      Гравці
                    </span>
                    <p className="mt-0.5 font-semibold text-textPrimary">
                      {minPlayers === maxSeats ? `${maxSeats}` : `${minPlayers}–${maxSeats}`}
                    </p>
                  </div>
                  <div className="rounded-xl border border-borderWarm/70 bg-surface/80 px-3 py-2">
                    <span className="flex items-center gap-1 text-[11px] text-textMuted">
                      <Clock className="h-3 w-3 text-terracotta" />
                      Таймер ходу
                    </span>
                    <p className="mt-0.5 font-semibold text-textPrimary">
                      {formatTurnTimerLabel(roomState.turnTimerSec)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-borderWarm/70 pt-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-textMuted">
                    {roomState.isPublic ? (
                      <Globe className="h-3.5 w-3.5 text-olive" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                    {roomState.isPublic ? 'Відкрита кімната' : 'Приватна кімната'}
                  </span>
                  {modeBadges.length > 0 && (
                    <span className="truncate font-semibold text-olive">
                      {modeBadges.join(' · ')}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-2.5 border-t border-borderWarm bg-surface/95 py-2.5 pl-16 pr-3 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.22)] backdrop-blur-md sm:px-6 sm:py-3 lg:static lg:inset-auto lg:mt-6 lg:border-t lg:bg-transparent lg:px-0 lg:pb-0 lg:pt-5 lg:shadow-none lg:backdrop-blur-none">
          {roomState.me.isHost ? (
            <>
              <p
                className={
                  canStart
                    ? 'hidden text-xs text-textMuted sm:block sm:text-sm'
                    : 'text-xs text-textMuted sm:text-sm'
                }
              >
                {canStart
                  ? 'Усі готові — можна розпочинати партію!'
                  : isDurakTeamMode
                    ? 'Для режиму «2 на 2» потрібно по 2 гравці в обох командах.'
                    : `Для старту потрібно щонайменше ${minPlayers} гравці за столом.`}
              </p>
              <button
                type="button"
                disabled={!canStart || pendingAction !== null}
                aria-busy={pendingAction === 'start'}
                onClick={() => void runLobbyAction('start', onStartGame)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-onAccent shadow-[0_4px_14px_rgba(196,93,62,0.28)] transition hover:bg-terracottaHover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:px-6 sm:py-3 sm:text-base"
              >
                {pendingAction === 'start' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Запускаємо…
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" />
                    Почати партію
                  </>
                )}
              </button>
            </>
          ) : (
            <p className="w-full text-center text-sm font-medium text-textMuted">
              Очікуємо, поки хост кімнати розпочне партію…
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
