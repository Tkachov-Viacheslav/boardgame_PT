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
  UserPlus,
} from 'lucide-react';
import type {
  ParticipantRole,
  ParticipantView,
  RoomStateView,
  TurnTimerOption,
} from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { copyTextToClipboard } from '@/lib/clipboard';
import {
  CATALOG_GAMES,
  formatTurnTimerLabel,
  getRoomModeBadgesUk,
} from '@/lib/gameCatalog';
import { LobbySettingsPanel } from './LobbySettingsPanel';

export interface RoomLobbyViewProps {
  roomState: RoomStateView;
  onStartGame: () => void;
  onSwitchOwnRole: (nextRole: ParticipantRole) => void;
  onOpenRules: () => void;
  onUpdateSettings: (payload: {
    turnTimerSec?: TurnTimerOption;
    gameConfig?: unknown;
  }) => void;
  onCopied: (messageUk: string) => void;
}

function InviteCodeStrip({
  code,
  onCopied,
}: {
  code: string;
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
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-olive px-3.5 text-xs font-semibold text-surface transition hover:bg-[#496043]"
        >
          {copiedType === 'link' ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Link2 className="h-3.5 w-3.5" />
          )}
          Скопіювати посилання
        </button>
      </div>
    </div>
  );
}

function SeatedPlayerCard({
  player,
  isMe,
}: {
  player: ParticipantView;
  isMe: boolean;
}): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-borderWarm bg-surface px-3.5 py-2.5 shadow-sm">
      <div className="flex min-w-0 items-center gap-2.5">
        <AvatarBadge
          nickname={player.nickname}
          avatarSeed={player.avatarSeed}
          isOnline={player.isConnected}
          size="md"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-textPrimary">
              {player.nickname}
            </span>
            {isMe && (
              <span className="rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-bold uppercase text-textMuted">
                Ви
              </span>
            )}
          </div>
          <span className="text-xs text-textMuted">
            {player.isConnected ? 'Готовий до гри' : 'Перепідключення…'}
          </span>
        </div>
      </div>
      {player.isHost && (
        <span
          title="Хост кімнати"
          className="inline-flex items-center gap-1 rounded-lg bg-[#F5E8D0] px-2 py-1 text-[11px] font-semibold text-[#8E652B]"
        >
          <Crown className="h-3.5 w-3.5" />
          Хост
        </span>
      )}
    </div>
  );
}

export function RoomLobbyView({
  roomState,
  onStartGame,
  onSwitchOwnRole,
  onOpenRules,
  onUpdateSettings,
  onCopied,
}: RoomLobbyViewProps): JSX.Element {
  const game = CATALOG_GAMES[roomState.gameId];
  const modeBadges = getRoomModeBadgesUk(roomState.gameId, roomState.gameConfig);
  const players = roomState.participants
    .filter((p) => p.role === 'player')
    .sort((a, b) => (a.seatIndex ?? 99) - (b.seatIndex ?? 99));
  const spectators = roomState.participants.filter((p) => p.role === 'spectator');
  const canStart = players.length >= game.minPlayers && players.length <= game.maxPlayers;
  const openSlots = Math.max(0, Math.min(game.maxPlayers, Math.max(game.minPlayers, players.length + 1)) - players.length);
  const nextRole: ParticipantRole = roomState.me.role === 'player' ? 'spectator' : 'player';
  const canJoinSeat = nextRole === 'spectator' || players.length < game.maxPlayers;

  return (
    <div className="flex flex-1 min-h-0 items-center justify-center overflow-y-auto p-3 sm:p-6">
      <div className="w-full max-w-2xl rounded-[28px] border border-borderWarm bg-surface p-5 shadow-[0_18px_46px_-18px_rgba(58,44,32,0.18)] sm:p-7">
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
          <InviteCodeStrip code={roomState.code} onCopied={onCopied} />
        </div>

        {roomState.me.isHost && (
          <LobbySettingsPanel
            gameId={roomState.gameId}
            turnTimerSec={roomState.turnTimerSec}
            gameConfig={roomState.gameConfig}
            onUpdateSettings={onUpdateSettings}
          />
        )}

        <div className="mt-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted">
              Гравці за столом ({players.length}/{game.maxPlayers})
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

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {players.map((player) => (
              <SeatedPlayerCard
                key={player.id}
                player={player}
                isMe={player.id === roomState.me.id}
              />
            ))}
            {Array.from({ length: openSlots }).map((_, idx) => (
              <div
                key={`empty-${idx}`}
                className="flex items-center gap-2.5 rounded-2xl border border-dashed border-[#D3C4AC] bg-canvas/50 px-3.5 py-3 text-xs font-medium text-textMuted"
              >
                <UserPlus className="h-4 w-4 shrink-0 opacity-70" />
                <span>Вільне місце — надішліть код другу</span>
              </div>
            ))}
          </div>
        </div>

        {spectators.length > 0 && (
          <div className="mt-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted">
              Глядачі ({spectators.length})
            </h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {spectators.map((spec) => (
                <div
                  key={spec.id}
                  className="inline-flex items-center gap-2 rounded-full border border-borderWarm bg-canvas/80 py-1 pl-1.5 pr-3 text-xs font-medium text-textPrimary"
                >
                  <AvatarBadge
                    nickname={spec.nickname}
                    avatarSeed={spec.avatarSeed}
                    isOnline={spec.isConnected}
                    size="sm"
                  />
                  <span>{spec.nickname}</span>
                  {spec.isHost && <Crown className="h-3.5 w-3.5 text-[#B48A4E]" />}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-borderWarm pt-5 sm:flex-row">
          {roomState.me.isHost ? (
            <>
              <p className="text-xs text-textMuted sm:text-sm">
                {canStart
                  ? 'Усі готові — можна розпочинати партію!'
                  : `Для старту потрібно щонайменше ${game.minPlayers} гравці за столом.`}
              </p>
              <button
                type="button"
                disabled={!canStart}
                onClick={onStartGame}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-6 py-3 text-sm font-semibold text-surface shadow-[0_4px_14px_rgba(196,93,62,0.28)] transition hover:bg-[#B14F32] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:text-base"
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
