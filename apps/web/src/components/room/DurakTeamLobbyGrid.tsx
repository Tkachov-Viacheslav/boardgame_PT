'use client';

import { Bot, UserPlus } from 'lucide-react';
import type {
  AckResponse,
  BotDifficulty,
  ParticipantRole,
  ParticipantView,
} from '@boardgame/shared';
import { SeatedPlayerCard } from './SeatedPlayerCard';

function TeamColumnCard({
  teamIndex,
  members,
  myId,
  isHost,
  isMyTeam,
  onSelectTeam,
  onAddBot,
  onUpdateBotDifficulty,
  onUpdateNickname,
  onKickParticipant,
}: {
  teamIndex: 0 | 1;
  members: ParticipantView[];
  myId: string;
  isHost: boolean;
  isMyTeam: boolean;
  onSelectTeam: (teamIndex: 0 | 1) => void;
  onAddBot: (difficulty: BotDifficulty, teamIndex: 0 | 1) => void;
  onUpdateBotDifficulty: (targetPlayerId: string, difficulty: BotDifficulty) => void;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onKickParticipant: (targetPlayerId: string) => void;
}): React.JSX.Element {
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
            canManageBot={isHost}
            onUpdateNickname={onUpdateNickname}
            onKickParticipant={onKickParticipant}
            onUpdateBotDifficulty={onUpdateBotDifficulty}
          />
        ))}
        {Array.from({ length: openSlots }).map((_, idx) =>
          !isMyTeam ? (
            <div
              key={`team-${teamIndex}-slot-${idx}`}
              className="flex items-center gap-2"
            >
              <button
                type="button"
                onClick={() => onSelectTeam(teamIndex)}
                className="flex flex-1 items-center gap-2 rounded-2xl border border-dashed border-borderWarm bg-surface/65 px-3 py-2.5 text-xs font-semibold text-textPrimary transition hover:bg-surface"
              >
                <UserPlus className="h-4 w-4 shrink-0 text-olive" />
                <span>У Команду {teamIndex + 1}</span>
              </button>
              {isHost && (
                <button
                  type="button"
                  onClick={() => onAddBot('medium', teamIndex)}
                  title={`Додати бота у Команду ${teamIndex + 1}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-2xl border border-olive/35 bg-felt px-3 py-2.5 text-xs font-semibold text-olive transition hover:bg-olive hover:text-onAccent"
                >
                  <Bot className="h-3.5 w-3.5" />
                  + Бот
                </button>
              )}
            </div>
          ) : (
            <div
              key={`team-${teamIndex}-empty-${idx}`}
              className="flex items-center justify-between gap-2 rounded-2xl border border-dashed border-borderWarm bg-canvas/50 px-3.5 py-2.5 text-xs font-medium text-textMuted"
            >
              <span className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 shrink-0 opacity-70" />
                Вільне місце у вашій команді
              </span>
              {isHost && (
                <button
                  type="button"
                  onClick={() => onAddBot('medium', teamIndex)}
                  title={`Додати бота у Команду ${teamIndex + 1}`}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-olive/35 bg-felt px-2.5 py-1 text-[11px] font-semibold text-olive transition hover:bg-olive hover:text-onAccent"
                >
                  <Bot className="h-3.5 w-3.5" />
                  + Бот
                </button>
              )}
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
  onAddBot: (difficulty: BotDifficulty, teamIndex: 0 | 1) => void;
  onUpdateBotDifficulty: (targetPlayerId: string, difficulty: BotDifficulty) => void;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onKickParticipant: (targetPlayerId: string) => void;
}

export function DurakTeamLobbyGrid({
  players,
  myId,
  myRole,
  isHost,
  onSelectTeam,
  onAddBot,
  onUpdateBotDifficulty,
  onUpdateNickname,
  onKickParticipant,
}: DurakTeamLobbyGridProps): React.JSX.Element {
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
        onAddBot={onAddBot}
        onUpdateBotDifficulty={onUpdateBotDifficulty}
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
        onAddBot={onAddBot}
        onUpdateBotDifficulty={onUpdateBotDifficulty}
        onUpdateNickname={onUpdateNickname}
        onKickParticipant={onKickParticipant}
      />
    </div>
  );
}
