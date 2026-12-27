'use client';

import { Fragment, useState } from 'react';
import { ChevronDown, ChevronRight, Crown, ExternalLink, Trash2, UserX } from 'lucide-react';
import type { GameId } from '@boardgame/shared';
import type { AdminRoomSummary, AdminTournamentSummary } from '@/lib/adminClient';
import { CATALOG_GAMES } from '@/lib/gameCatalog';

const STATUS_LABELS: Record<string, string> = {
  lobby: 'Лобі',
  playing: 'Гра',
  finished: 'Завершено',
};

function getGameNameUk(gameId: GameId): string {
  return CATALOG_GAMES[gameId]?.titleUk ?? gameId;
}

function formatAge(createdAtMs: number): string {
  const mins = Math.max(0, Math.floor((Date.now() - createdAtMs) / 60_000));
  if (mins < 1) return 'щойно';
  if (mins < 60) return `${mins} хв`;
  return `${Math.floor(mins / 60)}г ${mins % 60}хв`;
}

interface AdminRoomsTableProps {
  rooms: AdminRoomSummary[];
  tournaments: AdminTournamentSummary[];
  busy: boolean;
  onCloseRoom: (code: string) => Promise<void>;
  onCloseTournament: (code: string) => Promise<void>;
  onKickParticipant: (code: string, playerId: string) => Promise<void>;
  onTransferHost: (code: string, playerId: string) => Promise<void>;
}

export function AdminRoomsTable({
  rooms,
  tournaments,
  busy,
  onCloseRoom,
  onCloseTournament,
  onKickParticipant,
  onTransferHost,
}: AdminRoomsTableProps): React.JSX.Element {
  const [expandedCode, setExpandedCode] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm">
        <h2 className="font-serif text-lg font-bold text-textPrimary">
          Кімнати ({rooms.length})
        </h2>
        {rooms.length === 0 ? (
          <p className="mt-3 text-sm text-textMuted">Активних кімнат зараз немає.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-borderWarm text-xs uppercase text-textMuted">
                <tr>
                  <th className="py-2 pr-3">Код</th>
                  <th className="py-2 pr-3">Гра</th>
                  <th className="py-2 pr-3">Статус</th>
                  <th className="py-2 pr-3">Доступ</th>
                  <th className="py-2 pr-3">Хост</th>
                  <th className="py-2 pr-3">Учасники</th>
                  <th className="py-2 pr-3">Вік</th>
                  <th className="py-2 text-right">Дія</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderWarm/60">
                {rooms.map((room) => {
                  const isExpanded = expandedCode === room.code;
                  return (
                    <Fragment key={room.code}>
                      <tr>
                        <td className="py-2.5 pr-3">
                          <button
                            type="button"
                            onClick={() => setExpandedCode(isExpanded ? null : room.code)}
                            className="inline-flex items-center gap-1 font-mono font-semibold text-textPrimary hover:text-terracotta"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                            {room.code}
                          </button>
                        </td>
                        <td className="py-2.5 pr-3 text-textPrimary">
                          {getGameNameUk(room.gameId)}
                        </td>
                        <td className="py-2.5 pr-3 text-textMuted">
                          {STATUS_LABELS[room.status] ?? room.status}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-textMuted">
                          {room.isPublic ? 'Публічна' : 'Приватна'}
                        </td>
                        <td className="py-2.5 pr-3 text-textPrimary">{room.hostNickname}</td>
                        <td className="py-2.5 pr-3 text-textMuted">
                          {room.playersCount} гр. / {room.spectatorsCount} гл. (онлайн:{' '}
                          {room.connectedCount}
                          {room.botsCount > 0 ? `, ботів: ${room.botsCount}` : ''})
                        </td>
                        <td className="py-2.5 pr-3 text-textMuted">
                          {formatAge(room.createdAtMs)}
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <a
                              href={`/room/${room.code}`}
                              target="_blank"
                              rel="noreferrer"
                              title="Відкрити кімнату"
                              className="inline-flex items-center gap-1 rounded-lg border border-borderWarm px-2 py-1 text-xs font-semibold text-textPrimary hover:bg-table"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void onCloseRoom(room.code)}
                              className="inline-flex items-center gap-1 rounded-lg border border-terracotta/40 px-2.5 py-1 text-xs font-semibold text-terracotta transition hover:bg-terracotta/10 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Закрити
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr className="bg-canvas/60">
                          <td colSpan={8} className="px-4 py-3">
                            <div className="space-y-1.5">
                              {room.participants.map((p) => (
                                <div
                                  key={p.id}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-borderWarm/60 bg-surface px-3 py-1.5 text-xs"
                                >
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-textPrimary">
                                      {p.isHost ? '👑 ' : p.isBot ? '🤖 ' : ''}
                                      {p.nickname}
                                    </span>
                                    <span className="text-textMuted">
                                      ({p.role === 'player' ? 'гравець' : 'глядач'} ·{' '}
                                      {p.connected ? 'онлайн' : 'офлайн'})
                                    </span>
                                  </div>
                                  {!p.isHost && (
                                    <div className="inline-flex items-center gap-1.5">
                                      {!p.isBot && (
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={() => void onTransferHost(room.code, p.id)}
                                          className="inline-flex items-center gap-1 rounded-md border border-borderWarm px-2 py-0.5 font-semibold text-textPrimary hover:bg-table disabled:opacity-50"
                                        >
                                          <Crown className="h-3 w-3 text-terracotta" />
                                          Хост
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void onKickParticipant(room.code, p.id)}
                                        className="inline-flex items-center gap-1 rounded-md border border-terracotta/40 px-2 py-0.5 font-semibold text-terracotta hover:bg-terracotta/10 disabled:opacity-50"
                                      >
                                        <UserX className="h-3 w-3" />
                                        Кік
                                      </button>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm">
        <h2 className="font-serif text-lg font-bold text-textPrimary">
          Турніри ({tournaments.length})
        </h2>
        {tournaments.length === 0 ? (
          <p className="mt-3 text-sm text-textMuted">Активних турнірів зараз немає.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-borderWarm text-xs uppercase text-textMuted">
                <tr>
                  <th className="py-2 pr-3">Код</th>
                  <th className="py-2 pr-3">Гра</th>
                  <th className="py-2 pr-3">Статус</th>
                  <th className="py-2 pr-3">Формат</th>
                  <th className="py-2 pr-3">Хост</th>
                  <th className="py-2 pr-3">Учасники</th>
                  <th className="py-2 pr-3">Вік</th>
                  <th className="py-2 text-right">Дія</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-borderWarm/60">
                {tournaments.map((t) => (
                  <tr key={t.code}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-textPrimary">
                      {t.code}
                    </td>
                    <td className="py-2.5 pr-3 text-textPrimary">{getGameNameUk(t.gameId)}</td>
                    <td className="py-2.5 pr-3 text-textMuted">
                      {STATUS_LABELS[t.status] ?? t.status}
                    </td>
                    <td className="py-2.5 pr-3 text-textMuted">Bo{t.bestOf}</td>
                    <td className="py-2.5 pr-3 text-textPrimary">{t.hostNickname}</td>
                    <td className="py-2.5 pr-3 text-textMuted">
                      {t.participantsCount} (онлайн: {t.connectedCount}, матчів:{' '}
                      {t.activeMatchesCount})
                    </td>
                    <td className="py-2.5 pr-3 text-textMuted">{formatAge(t.createdAtMs)}</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onCloseTournament(t.code)}
                        className="inline-flex items-center gap-1 rounded-lg border border-terracotta/40 px-2.5 py-1 text-xs font-semibold text-terracotta transition hover:bg-terracotta/10 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Закрити
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
