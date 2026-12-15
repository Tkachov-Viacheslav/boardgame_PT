'use client';

import { useState, type FormEvent } from 'react';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Eye,
  Info,
  Link2,
  Pencil,
  Play,
  Trophy,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import {
  NicknameSchema,
  TOURNAMENT_BEST_OF_OPTIONS,
  TOURNAMENT_GAME_IDS,
  TOURNAMENT_MIN_PLAYERS,
  TURN_TIMER_OPTIONS,
  nextPowerOfTwo,
  type AckResponse,
  type ParticipantRole,
  type TournamentStateView,
  type TournamentUpdateSettingsPayload,
} from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { copyTextToClipboard } from '@/lib/clipboard';
import { CATALOG_GAMES, formatTurnTimerLabel } from '@/lib/gameCatalog';

export interface TournamentLobbyViewProps {
  state: TournamentStateView;
  onStart: () => void;
  onSetRole: (targetPlayerId: string, role: ParticipantRole) => void;
  onKick: (targetPlayerId: string) => void;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onUpdateSettings: (payload: TournamentUpdateSettingsPayload) => Promise<AckResponse>;
  onCopied: (messageUk: string) => void;
}

export function TournamentLobbyView({
  state,
  onStart,
  onSetRole,
  onKick,
  onUpdateNickname,
  onUpdateSettings,
  onCopied,
}: TournamentLobbyViewProps): JSX.Element {
  const players = state.participants.filter((p) => p.role === 'player');
  const spectators = state.participants.filter((p) => p.role === 'spectator');
  const me = state.participants.find((p) => p.id === state.me.id);

  const [editingNick, setEditingNick] = useState<boolean>(false);
  const [nickDraft, setNickDraft] = useState<string>(me?.nickname ?? '');

  const bracketSize = players.length >= 2 ? nextPowerOfTwo(players.length) : 2;
  const byeCount = players.length >= 2 ? bracketSize - players.length : 0;
  const canStart = state.me.isHost && players.length >= TOURNAMENT_MIN_PLAYERS;

  const handleCopyInvite = async (): Promise<void> => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/tournament/${state.code}`
        : state.code;
    const ok = await copyTextToClipboard(url);
    onCopied(ok ? 'Посилання скопійовано — надішліть учасникам!' : `Код: ${state.code}`);
  };

  const handleSaveNickname = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    const parsed = NicknameSchema.safeParse(nickDraft);
    if (!parsed.success) return;
    const res = await onUpdateNickname(parsed.data);
    if (res.ok) {
      setEditingNick(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="rounded-3xl border border-borderWarm bg-surface p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-terracotta/12 px-3 py-1 text-xs font-semibold text-terracotta">
                <Trophy className="h-3.5 w-3.5" />
                Лобі турніру · {CATALOG_GAMES[state.gameId].titleUk}
              </div>
              <h1 className="mt-2 font-serif text-2xl font-semibold text-textPrimary sm:text-3xl">
                Очікування учасників
              </h1>
              <p className="mt-1 text-sm text-textMuted">
                Надішліть посилання друзям. Коли всі приєднаються, організатор запустить сітку.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyInvite()}
                className="inline-flex items-center gap-2 rounded-xl border border-borderWarm bg-canvas px-4 py-2.5 text-sm font-semibold text-textPrimary transition hover:bg-table"
              >
                <Link2 className="h-4 w-4 text-terracotta" />
                <span>Код: {state.code}</span>
                <Copy className="h-3.5 w-3.5 text-textMuted" />
              </button>

              {state.me.isHost && (
                <button
                  type="button"
                  onClick={onStart}
                  disabled={!canStart}
                  className="inline-flex items-center gap-2 rounded-xl bg-olive px-5 py-2.5 text-sm font-semibold text-onAccent transition hover:bg-oliveHover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Play className="h-4 w-4" />
                  Почати турнір
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-borderWarm/70 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-textMuted">
                Моя роль:
              </span>
              <button
                type="button"
                onClick={() => onSetRole(state.me.id, 'player')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition',
                  state.me.role === 'player'
                    ? 'border-olive bg-olive text-onAccent'
                    : 'border-borderWarm bg-canvas text-textPrimary hover:bg-table',
                )}
              >
                <UserCheck className="h-3.5 w-3.5" />
                Учасник
              </button>
              <button
                type="button"
                onClick={() => onSetRole(state.me.id, 'spectator')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition',
                  state.me.role === 'spectator'
                    ? 'border-terracotta bg-terracotta text-onAccent'
                    : 'border-borderWarm bg-canvas text-textPrimary hover:bg-table',
                )}
              >
                <Eye className="h-3.5 w-3.5" />
                {state.me.isHost ? 'Наглядач (організатор)' : 'Глядач'}
              </button>
            </div>

            {editingNick ? (
              <form onSubmit={handleSaveNickname} className="flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={24}
                  value={nickDraft}
                  onChange={(e) => setNickDraft(e.target.value)}
                  className="h-8 w-40 rounded-lg border border-borderWarm bg-canvas px-2.5 text-xs font-medium text-textPrimary focus:border-terracotta"
                />
                <button
                  type="submit"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-olive text-onAccent"
                  aria-label="Зберегти нікнейм"
                >
                  <Check className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setNickDraft(me?.nickname ?? '');
                  setEditingNick(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-textMuted transition hover:bg-table hover:text-textPrimary"
              >
                <Pencil className="h-3.5 w-3.5" />
                Змінити нікнейм ({me?.nickname})
              </button>
            )}
          </div>

          {players.length >= 2 && byeCount > 0 && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-olive/30 bg-olive/10 px-4 py-3 text-xs text-textPrimary sm:text-sm">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-olive" />
              <p>
                Зараз <strong>{players.length}</strong> учасників — сітка на{' '}
                <strong>{bracketSize}</strong>.{' '}
                <strong>{byeCount}</strong>{' '}
                {byeCount === 1 ? 'випадковий гравець отримає' : 'випадкові гравці отримають'}{' '}
                автоматичний прохід (BYE) у 2-й раунд, після чого сітка буде ідеально парною.
              </p>
            </div>
          )}
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="rounded-3xl border border-borderWarm bg-surface p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 font-serif text-lg font-semibold text-textPrimary">
                <Users className="h-4 w-4 text-olive" />
                Учасники ({players.length})
              </h2>
              <span className="text-xs text-textMuted">Мін. {TOURNAMENT_MIN_PLAYERS}</span>
            </div>

            {players.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-borderWarm p-4 text-center text-sm text-textMuted">
                Поки немає жодного учасника. Перемкніться на «Учасник» або запросіть друзів.
              </p>
            ) : (
              <ul className="space-y-2">
                {players.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-borderWarm/70 bg-canvas/60 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AvatarBadge
                        nickname={p.nickname}
                        avatarSeed={p.avatarSeed}
                        avatarUrl={p.avatarUrl}
                        size="sm"
                      />
                      <span className="truncate text-sm font-semibold text-textPrimary">
                        {p.nickname}
                      </span>
                      {p.isHost && (
                        <Crown className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                      )}
                      {!p.isConnected && (
                        <span className="text-[11px] text-textMuted">(офлайн)</span>
                      )}
                    </div>

                    {state.me.isHost && p.id !== state.me.id && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onSetRole(p.id, 'spectator')}
                          title="Перевести в глядачі"
                          className="rounded-lg border border-borderWarm bg-surface px-2 py-1 text-[11px] font-medium text-textMuted hover:bg-table hover:text-textPrimary"
                        >
                          У глядачі
                        </button>
                        <button
                          type="button"
                          onClick={() => onKick(p.id)}
                          title="Виключити"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-terracotta hover:bg-terracotta/10"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-5">
            <div className="rounded-3xl border border-borderWarm bg-surface p-5 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 font-serif text-lg font-semibold text-textPrimary">
                <Eye className="h-4 w-4 text-terracotta" />
                Наглядачі та глядачі ({spectators.length})
              </h2>
              {spectators.length === 0 ? (
                <p className="text-sm text-textMuted">
                  Глядачі можуть дивитися сітку й будь-які активні матчі наживо.
                </p>
              ) : (
                <ul className="space-y-2">
                  {spectators.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-borderWarm/70 bg-canvas/60 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <AvatarBadge
                          nickname={p.nickname}
                          avatarSeed={p.avatarSeed}
                          avatarUrl={p.avatarUrl}
                          size="sm"
                        />
                        <span className="truncate text-sm font-medium text-textPrimary">
                          {p.nickname}
                        </span>
                        {p.isHost && (
                          <span className="rounded-md bg-terracotta/12 px-1.5 py-0.5 text-[10px] font-bold text-terracotta">
                            Організатор
                          </span>
                        )}
                      </div>
                      {state.me.isHost && p.id !== state.me.id && (
                        <button
                          type="button"
                          onClick={() => onSetRole(p.id, 'player')}
                          className="rounded-lg border border-borderWarm bg-surface px-2 py-1 text-[11px] font-medium text-olive hover:bg-olive/10"
                        >
                          В учасники
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {state.me.isHost && (
              <div className="rounded-3xl border border-borderWarm bg-surface p-5 shadow-sm">
                <h2 className="mb-3 font-serif text-lg font-semibold text-textPrimary">
                  Налаштування турніру
                </h2>
                <div className="space-y-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-textMuted">
                      Гра
                    </label>
                    <select
                      value={state.gameId}
                      onChange={(e) =>
                        void onUpdateSettings({
                          gameId: e.target.value as TournamentStateView['gameId'],
                        })
                      }
                      className="h-10 w-full rounded-xl border border-borderWarm bg-canvas px-3 text-sm font-medium text-textPrimary focus:border-terracotta"
                    >
                      {TOURNAMENT_GAME_IDS.map((id) => (
                        <option key={id} value={id}>
                          {CATALOG_GAMES[id].titleUk}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <div>
                      <div className="mb-1.5 text-xs font-semibold text-textMuted">
                        Формат серії
                      </div>
                      <div className="flex gap-1.5">
                        {TOURNAMENT_BEST_OF_OPTIONS.map((bo) => (
                          <button
                            key={bo}
                            type="button"
                            onClick={() => void onUpdateSettings({ bestOf: bo })}
                            className={cn(
                              'rounded-lg border px-2.5 py-1 text-xs font-semibold transition',
                              state.bestOf === bo
                                ? 'border-terracotta bg-terracotta text-onAccent'
                                : 'border-borderWarm bg-canvas text-textPrimary hover:bg-table',
                            )}
                          >
                            Bo{bo}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-textMuted">
                        <Clock className="h-3 w-3" />
                        Таймер
                      </div>
                      <div className="flex gap-1.5">
                        {TURN_TIMER_OPTIONS.map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => void onUpdateSettings({ turnTimerSec: sec })}
                            className={cn(
                              'rounded-lg border px-2.5 py-1 text-xs font-semibold transition',
                              state.turnTimerSec === sec
                                ? 'border-olive bg-olive text-onAccent'
                                : 'border-borderWarm bg-canvas text-textPrimary hover:bg-table',
                            )}
                          >
                            {formatTurnTimerLabel(sec)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
