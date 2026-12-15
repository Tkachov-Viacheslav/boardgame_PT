'use client';

import { UserPlus } from 'lucide-react';
import type { AckResponse, ParticipantRole, ParticipantView } from '@boardgame/shared';
import { SeatedPlayerCard } from './SeatedPlayerCard';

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
              className="flex w-full items-center gap-2.5 rounded-2xl border border-dashed border-borderWarm bg-surface/65 px-3.5 py-3 text-xs font-semibold text-textPrimary transition hover:bg-surface"
            >
              <UserPlus className="h-4 w-4 shrink-0 text-olive" />
              <span>Приєднатися до Команди {teamIndex + 1}</span>
            </button>
          ) : (
            <div
              key={`team-${teamIndex}-empty-${idx}`}
              className="flex items-center gap-2.5 rounded-2xl border border-dashed border-borderWarm bg-canvas/50 px-3.5 py-3 text-xs font-medium text-textMuted"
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

export interface DurakTeamLobbyGridProps {
  players: ParticipantView[];
  myId: string;
  myRole: ParticipantRole;
  isHost: boolean;
  onSelectTeam: (teamIndex: 0 | 1) => void;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onKickParticipant: (targetPlayerId: string) => void;
}

export function DurakTeamLobbyGrid({
  players,
  myId,
  myRole,
  isHost,
  onSelectTeam,
  onUpdateNickname,
  onKickParticipant,
}: DurakTeamLobbyGridProps): JSX.Element {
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
