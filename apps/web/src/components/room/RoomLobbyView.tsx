'use client';

import { useState } from 'react';
import { ArrowLeftRight, BookOpen, Clock, Loader2, Play, UserPlus } from 'lucide-react';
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
import {
  CATALOG_GAMES,
  formatTurnTimerLabel,
  getEffectiveMinPlayers,
  getRoomModeBadgesUk,
} from '@/lib/gameCatalog';
import { AddBotBar } from './AddBotBar';
import { DurakTeamLobbyGrid } from './DurakTeamLobbyGrid';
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
  onOpenRules: () => void;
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
  onOpenRules,
  onUpdateSettings,
  onCopied,
}: RoomLobbyViewProps): JSX.Element {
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
  const players = roomState.participants
    .filter((p) => p.role === 'player')
    .sort((a, b) => (a.seatIndex ?? 99) - (b.seatIndex ?? 99));
  const spectators = roomState.participants.filter((p) => p.role === 'spectator');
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
    <div className="flex flex-1 min-h-0 flex-col items-center overflow-y-auto px-3 pb-16 pt-3 sm:p-6">
      <div className="my-auto w-full max-w-5xl shrink-0 rounded-[28px] border border-borderWarm bg-surface p-5 shadow-[0_18px_46px_-18px_rgba(58,44,32,0.18)] dark:shadow-[0_18px_46px_-18px_rgba(0,0,0,0.55)] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borderWarm/70 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-2xl font-semibold text-textPrimary sm:text-3xl">
                Лобі · {game.titleUk}
              </h2>
              {modeBadges.map((badge) => (
                <span
                  key={badge}
                  className="rounded-lg border border-olive/35 bg-felt px-2.5 py-0.5 text-xs font-semibold text-olive"
                >
                  {badge}
                </span>
              ))}
            </div>
            <p className="mt-1 text-sm text-textMuted">{game.summaryUk}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-3 py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table active:scale-95"
            >
              <BookOpen className="h-3.5 w-3.5 text-olive" />
              Правила
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-3 py-1.5 text-xs font-semibold text-textPrimary">
              <Clock className="h-3.5 w-3.5 text-terracotta" />
              {formatTurnTimerLabel(roomState.turnTimerSec)}
            </span>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-5 lg:col-span-7">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted">
                  Гравці за столом ({players.length}/{maxSeats})
                </h3>
                <button
                  type="button"
                  disabled={!canJoinSeat || pendingAction !== null}
                  aria-busy={pendingAction === 'role'}
                  onClick={() => void runLobbyAction('role', () => onSwitchOwnRole(nextRole))}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas/80 px-3 py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {pendingAction === 'role' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-terracotta" />
                  ) : (
                    <ArrowLeftRight className="h-3.5 w-3.5 text-terracotta" />
                  )}
                  {roomState.me.role === 'player' ? 'Стати глядачем' : 'Сісти за стіл'}
                </button>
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
                    {Array.from({ length: openSlots }).map((_, idx) => (
                      <div
                        key={`empty-${idx}`}
                        className="flex items-center gap-2.5 rounded-2xl border border-dashed border-borderWarm bg-canvas/50 px-3.5 py-3 text-xs font-medium text-textMuted"
                      >
                        <UserPlus className="h-4 w-4 shrink-0 opacity-70" />
                        <span>Вільне місце — надішліть код другу або додайте бота</span>
                      </div>
                    ))}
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

            {roomState.me.isHost && (
              <LobbySettingsPanel
                gameId={roomState.gameId}
                turnTimerSec={roomState.turnTimerSec}
                gameConfig={roomState.gameConfig}
                isPublic={Boolean(roomState.isPublic)}
                onUpdateSettings={onUpdateSettings}
              />
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-borderWarm pt-5 sm:flex-row">
          {roomState.me.isHost ? (
            <>
              <p className="text-xs text-textMuted sm:text-sm">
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
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-6 py-3 text-sm font-semibold text-onAccent shadow-[0_4px_14px_rgba(196,93,62,0.28)] transition hover:bg-terracottaHover active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:text-base"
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
