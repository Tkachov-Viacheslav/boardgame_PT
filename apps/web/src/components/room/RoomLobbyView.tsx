'use client';

import { useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  Play,
  Share2,
  Trophy,
  UserPlus,
  UserX,
} from 'lucide-react';
import type {
  AckResponse,
  GameId,
  ParticipantRole,
  ParticipantView,
  RoomStateView,
  TurnTimerOption,
} from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { copyTextToClipboard, shareRoomInvite } from '@/lib/clipboard';
import {
  CATALOG_GAMES,
  formatTurnTimerLabel,
  getEffectiveMinPlayers,
  getRoomModeBadgesUk,
} from '@/lib/gameCatalog';
import { LobbyNicknameEditor } from './LobbyNicknameEditor';
import { LobbySettingsPanel } from './LobbySettingsPanel';
import { LobbySpectatorsSection } from './LobbySpectatorsSection';

export interface RoomLobbyViewProps {
  roomState: RoomStateView;
  onStartGame: () => void;
  onSwitchOwnRole: (nextRole: ParticipantRole) => void;
  onSelectTeam: (teamIndex: 0 | 1) => void;
  onToggleNextGameQueue: () => void;
  onDraftNextPlayers: () => void;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onKickParticipant: (targetPlayerId: string) => void;
  onOpenRules: () => void;
  onUpdateSettings: (payload: {
    gameId?: GameId;
    turnTimerSec?: TurnTimerOption;
    gameConfig?: unknown;
    isPublic?: boolean;
  }) => Promise<AckResponse> | void;
  onCopied: (messageUk: string) => void;
}

function InviteCodeStrip({
  code,
  gameTitle,
  onCopied,
}: {
  code: string;
  gameTitle: string;
  onCopied: (messageUk: string) => void;
}): JSX.Element {
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const copyValue = async (type: 'code' | 'link'): Promise<void> => {
    const text =
      type === 'code'
        ? code
        : typeof window !== 'undefined'
          ? window.location.href
          : code;
    const copiedOk = await copyTextToClipboard(text);
    if (copiedOk) {
      setCopiedType(type);
      onCopied(type === 'code' ? 'Код кімнати скопійовано' : 'Посилання скопійовано');
      setTimeout(() => setCopiedType(null), 1_800);
    }
  };

  const handleShare = async (): Promise<void> => {
    const url = typeof window !== 'undefined' ? window.location.href : code;
    const outcome = await shareRoomInvite({
      title: `PIXEL TABLE SPACE · ${gameTitle}`,
      text: `Приєднуйся до гри «${gameTitle}»! Код кімнати: ${code}`,
      url,
    });
    if (outcome === 'shared') {
      onCopied('Запрошення надіслано');
    } else if (outcome === 'copied') {
      onCopied('Посилання скопійовано');
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-borderWarm bg-canvas/75 px-4 py-3.5">
      <div>
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-textMuted">
          Код запрошення
        </span>
        <span className="font-mono text-2xl font-bold tracking-[0.2em] text-textPrimary">
          {code}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void copyValue('code')}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 text-xs font-semibold text-textPrimary transition hover:bg-table"
        >
          {copiedType === 'code' ? (
            <Check className="h-3.5 w-3.5 text-olive" />
          ) : (
            <Copy className="h-3.5 w-3.5 text-textMuted" />
          )}
          Копіювати код
        </button>
        <button
          type="button"
          onClick={() => void copyValue('link')}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-olive px-3.5 text-xs font-semibold text-onAccent transition hover:bg-oliveHover"
        >
          {copiedType === 'link' ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Link2 className="h-3.5 w-3.5" />
          )}
          Скопіювати посилання
        </button>
        <button
          type="button"
          onClick={() => void handleShare()}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-terracotta/40 bg-terracotta/10 px-3 text-xs font-semibold text-terracotta transition hover:bg-terracotta/15"
        >
          <Share2 className="h-3.5 w-3.5" />
          Поділитися
        </button>
      </div>
    </div>
  );
}

function SeatedPlayerCard({
  player,
  isMe,
  canKick,
  onUpdateNickname,
  onKickParticipant,
}: {
  player: ParticipantView;
  isMe: boolean;
  canKick: boolean;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onKickParticipant: (targetPlayerId: string) => void;
}): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-borderWarm bg-surface px-3.5 py-2.5 shadow-sm">
      <div className="flex min-w-0 items-center gap-2.5">
        <AvatarBadge
          nickname={player.nickname}
          avatarSeed={player.avatarSeed}
          avatarUrl={player.avatarUrl}
          isOnline={player.isConnected}
          size="md"
        />
        <div className="min-w-0">
          {isMe ? (
            <LobbyNicknameEditor
              nickname={player.nickname}
              showSelfBadge
              onSave={onUpdateNickname}
            />
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="truncate text-sm font-semibold text-textPrimary">
                {player.nickname}
              </span>
            </div>
          )}
          <span className="text-xs text-textMuted">
            {player.isConnected ? 'Готовий до гри' : 'Перепідключення…'}
          </span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {(player.wins ?? 0) > 0 && (
          <span
            title={`Перемог у серії: ${player.wins}`}
            className="inline-flex items-center gap-1 rounded-lg bg-felt px-2 py-1 text-[11px] font-bold text-olive"
          >
            <Trophy className="h-3 w-3" />
            {player.wins}
          </span>
        )}
        {player.isHost && (
          <span
            title="Хост кімнати"
            className="inline-flex items-center gap-1 rounded-lg bg-[#F5E8D0] px-2 py-1 text-[11px] font-semibold text-[#8E652B] dark:bg-[#3A2E1E] dark:text-[#DFB674]"
          >
            <Crown className="h-3.5 w-3.5" />
            Хост
          </span>
        )}
        {canKick && (
          <button
            type="button"
            onClick={() => onKickParticipant(player.id)}
            title={`Виключити ${player.nickname} з кімнати`}
            aria-label={`Виключити ${player.nickname}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-textMuted transition hover:bg-terracotta/15 hover:text-terracotta"
          >
            <UserX className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

function TeamColumnCard({
  teamIndex,
  members,
  myId,
  isHost,
  isMyTeam,
  onSelectTeam,
  onUpdateNickname,
  onKickParticipant,
}: {
  teamIndex: 0 | 1;
  members: ParticipantView[];
  myId: string;
  isHost: boolean;
  isMyTeam: boolean;
  onSelectTeam: (teamIndex: 0 | 1) => void;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onKickParticipant: (targetPlayerId: string) => void;
}): JSX.Element {
  const isOlive = teamIndex === 0;
  const isFull = members.length >= 2;
  const openSlots = Math.max(0, 2 - members.length);

  return (
    <div
      className={
        isOlive
          ? 'rounded-2xl border border-olive/35 bg-felt/45 p-3'
          : 'rounded-2xl border border-terracotta/35 bg-terracotta/5 p-3'
      }
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span
          className={
            isOlive
              ? 'text-xs font-bold uppercase tracking-wider text-olive'
              : 'text-xs font-bold uppercase tracking-wider text-terracotta'
          }
        >
          Команда {teamIndex + 1} ({members.length}/2)
        </span>
        {isMyTeam ? (
          <span className="rounded-lg bg-surface px-2 py-0.5 text-[11px] font-bold text-textPrimary shadow-sm">
            Ваша команда
          </span>
        ) : !isFull ? (
          <button
            type="button"
            onClick={() => onSelectTeam(teamIndex)}
            className={
              isOlive
                ? 'rounded-lg bg-olive px-2.5 py-1 text-[11px] font-semibold text-onAccent transition hover:bg-oliveHover'
                : 'rounded-lg bg-terracotta px-2.5 py-1 text-[11px] font-semibold text-onAccent transition hover:bg-terracottaHover'
            }
          >
            Приєднатися
          </button>
        ) : (
          <span className="text-[11px] font-semibold text-textMuted">Заповнено</span>
        )}
      </div>

      <div className="space-y-2">
        {members.map((player) => (
          <SeatedPlayerCard
            key={player.id}
            player={player}
            isMe={player.id === myId}
            canKick={isHost && player.id !== myId && !player.isHost}
            onUpdateNickname={onUpdateNickname}
            onKickParticipant={onKickParticipant}
          />
        ))}
        {Array.from({ length: openSlots }).map((_, idx) =>
          !isMyTeam ? (
            <button
              key={`team-${teamIndex}-slot-${idx}`}
              type="button"
              onClick={() => onSelectTeam(teamIndex)}
              className="flex w-full items-center gap-2.5 rounded-2xl border border-dashed border-[#C7B69B] bg-surface/65 px-3.5 py-3 text-xs font-semibold text-textPrimary transition hover:bg-surface dark:border-borderWarm"
            >
              <UserPlus className="h-4 w-4 shrink-0 text-olive" />
              <span>Приєднатися до Команди {teamIndex + 1}</span>
            </button>
          ) : (
            <div
              key={`team-${teamIndex}-empty-${idx}`}
              className="flex items-center gap-2.5 rounded-2xl border border-dashed border-[#D3C4AC] bg-canvas/50 px-3.5 py-3 text-xs font-medium text-textMuted dark:border-borderWarm"
            >
              <UserPlus className="h-4 w-4 shrink-0 opacity-70" />
              <span>Вільне місце у вашій команді</span>
            </div>
          ),
        )}
      </div>
    </div>
  );
}

function DurakTeamLobbyGrid({
  players,
  myId,
  myRole,
  isHost,
  onSelectTeam,
  onUpdateNickname,
  onKickParticipant,
}: {
  players: ParticipantView[];
  myId: string;
  myRole: ParticipantRole;
  isHost: boolean;
  onSelectTeam: (teamIndex: 0 | 1) => void;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onKickParticipant: (targetPlayerId: string) => void;
}): JSX.Element {
  const team0 = players.filter((p) => p.teamIndex === 0);
  const team1 = players.filter((p) => p.teamIndex === 1);
  const myTeam = myRole === 'player' ? players.find((p) => p.id === myId)?.teamIndex : null;

  return (
    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
      <TeamColumnCard
        teamIndex={0}
        members={team0}
        myId={myId}
        isHost={isHost}
        isMyTeam={myTeam === 0}
        onSelectTeam={onSelectTeam}
        onUpdateNickname={onUpdateNickname}
        onKickParticipant={onKickParticipant}
      />
      <TeamColumnCard
        teamIndex={1}
        members={team1}
        myId={myId}
        isHost={isHost}
        isMyTeam={myTeam === 1}
        onSelectTeam={onSelectTeam}
        onUpdateNickname={onUpdateNickname}
        onKickParticipant={onKickParticipant}
      />
    </div>
  );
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
  onOpenRules,
  onUpdateSettings,
  onCopied,
}: RoomLobbyViewProps): JSX.Element {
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
  const openSlots = Math.max(0, Math.min(maxSeats, Math.max(minPlayers, players.length + 1)) - players.length);
  const nextRole: ParticipantRole = roomState.me.role === 'player' ? 'spectator' : 'player';
  const canJoinSeat = nextRole === 'spectator' || players.length < maxSeats;

  return (
    <div className="flex flex-1 min-h-0 flex-col items-center overflow-y-auto px-3 pb-16 pt-3 sm:p-6">
      <div className="my-auto w-full max-w-2xl shrink-0 rounded-[28px] border border-borderWarm bg-surface p-5 shadow-[0_18px_46px_-18px_rgba(58,44,32,0.18)] dark:shadow-[0_18px_46px_-18px_rgba(0,0,0,0.55)] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-3 py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table"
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

        <div className="mt-5">
          <InviteCodeStrip code={roomState.code} gameTitle={game.titleUk} onCopied={onCopied} />
        </div>

        {roomState.me.isHost && (
          <LobbySettingsPanel
            gameId={roomState.gameId}
            turnTimerSec={roomState.turnTimerSec}
            gameConfig={roomState.gameConfig}
            isPublic={Boolean(roomState.isPublic)}
            onUpdateSettings={onUpdateSettings}
          />
        )}

        <div className="mt-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted">
              Гравці за столом ({players.length}/{maxSeats})
            </h3>
            <button
              type="button"
              disabled={!canJoinSeat}
              onClick={() => onSwitchOwnRole(nextRole)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas/80 px-3 py-1.5 text-xs font-semibold text-textPrimary transition hover:bg-table disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-terracotta" />
              {roomState.me.role === 'player' ? 'Стати глядачем' : 'Сісти за стіл'}
            </button>
          </div>

          {isDurakTeamMode ? (
            <DurakTeamLobbyGrid
              players={players}
              myId={roomState.me.id}
              myRole={roomState.me.role}
              isHost={roomState.me.isHost}
              onSelectTeam={onSelectTeam}
              onUpdateNickname={onUpdateNickname}
              onKickParticipant={onKickParticipant}
            />
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {players.map((player) => (
                <SeatedPlayerCard
                  key={player.id}
                  player={player}
                  isMe={player.id === roomState.me.id}
                  canKick={
                    roomState.me.isHost && player.id !== roomState.me.id && !player.isHost
                  }
                  onUpdateNickname={onUpdateNickname}
                  onKickParticipant={onKickParticipant}
                />
              ))}
              {Array.from({ length: openSlots }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  className="flex items-center gap-2.5 rounded-2xl border border-dashed border-[#D3C4AC] bg-canvas/50 px-3.5 py-3 text-xs font-medium text-textMuted dark:border-borderWarm"
                >
                  <UserPlus className="h-4 w-4 shrink-0 opacity-70" />
                  <span>Вільне місце — надішліть код другу</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <LobbySpectatorsSection
          spectators={spectators}
          myId={roomState.me.id}
          myRole={roomState.me.role}
          isHost={roomState.me.isHost}
          onToggleNextGameQueue={onToggleNextGameQueue}
          onDraftNextPlayers={onDraftNextPlayers}
          onUpdateNickname={onUpdateNickname}
          onKickParticipant={onKickParticipant}
        />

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
                disabled={!canStart}
                onClick={onStartGame}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-6 py-3 text-sm font-semibold text-onAccent shadow-[0_4px_14px_rgba(196,93,62,0.28)] transition hover:bg-terracottaHover disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:text-base"
              >
                <Play className="h-4 w-4 fill-current" />
                Почати партію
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
