'use client';

import { CheckCircle2, Crown, Minus, Plus, Trophy } from 'lucide-react';
import type { InvestigationPlayerView, InvestigationView } from '@boardgame/shared';
import { cn } from '@/lib/cn';

export interface InvestigationScoreboardProps {
  view: InvestigationView;
  meId: string;
  onAwardClue: (playerId: string, delta: 0.5 | -0.5) => Promise<void>;
  onMarkSolved: (solverId: string) => Promise<void>;
}

function formatScore(score: number): string {
  return Number.isInteger(score) ? String(score) : score.toFixed(1);
}

function PlayerScoreRow({
  player,
  isMe,
  canLeaderAward,
  targetScore,
  onAwardClue,
  onMarkSolved,
}: {
  player: InvestigationPlayerView;
  isMe: boolean;
  canLeaderAward: boolean;
  targetScore: number;
  onAwardClue: (delta: 0.5 | -0.5) => void;
  onMarkSolved: () => void;
}): React.JSX.Element {
  return (
    <li
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 transition',
        player.isLeader
          ? 'border-[#D9B878]/60 bg-[#D9B878]/10'
          : isMe
            ? 'border-terracotta/40 bg-surface'
            : 'border-borderWarm bg-surface/85',
        !player.active && 'opacity-55',
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        {player.isLeader ? (
          <Crown className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        ) : (
          <span className="h-2 w-2 shrink-0 rounded-full bg-olive/70" />
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-xs font-bold text-textPrimary sm:text-sm">
              {player.nickname}
            </span>
            {player.isLeader && (
              <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                Ведучий
              </span>
            )}
          </div>
          <span className="text-[11px] text-textMuted">
            {formatScore(player.score)}
            {targetScore > 0 ? ` / ${targetScore} б.` : ' б.'}
            {player.solvedCount > 0 ? ` · справ: ${player.solvedCount}` : ''}
          </span>
        </div>
      </div>

      {canLeaderAward && !player.isLeader && player.active && (
        <div className="flex items-center gap-1">
          {player.score >= 0.5 && (
            <button
              type="button"
              onClick={() => onAwardClue(-0.5)}
              title="Скасувати 0.5 бала"
              aria-label={`Зняти 0.5 бала у ${player.nickname}`}
              className="rounded-lg border border-borderWarm bg-canvas px-1.5 py-1 text-textMuted transition hover:bg-table hover:text-textPrimary"
            >
              <Minus className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onAwardClue(0.5)}
            title="Нарахувати +0.5 за влучне усне «Так»"
            className="inline-flex items-center gap-0.5 rounded-lg border border-olive/40 bg-olive/10 px-2 py-1 text-[11px] font-bold text-olive transition hover:bg-olive hover:text-onAccent"
          >
            <Plus className="h-3 w-3" />
            0.5
          </button>
          <button
            type="button"
            onClick={onMarkSolved}
            title="Зарахувати правильну розгадку (+1 бал)"
            className="inline-flex items-center gap-1 rounded-lg bg-terracotta px-2.5 py-1 text-[11px] font-bold text-onAccent transition hover:bg-terracottaHover"
          >
            <CheckCircle2 className="h-3 w-3" />
            Відгадав
          </button>
        </div>
      )}
    </li>
  );
}

export function InvestigationScoreboard({
  view,
  meId,
  onAwardClue,
  onMarkSolved,
}: InvestigationScoreboardProps): React.JSX.Element {
  const canLeaderAward = view.isMeLeader && view.phase === 'investigating' && view.result === null;
  const sortedPlayers = [...view.players].sort(
    (a, b) => Number(b.isLeader) - Number(a.isLeader) || b.score - a.score,
  );

  return (
    <section className="rounded-3xl border border-borderWarm bg-canvas/85 p-3.5 sm:p-4">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-textMuted">
          <Trophy className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
          Детективи ({view.players.length})
        </h3>
        <span className="text-[11px] text-textMuted">
          {view.config.targetScore > 0 ? `Ціль: ${view.config.targetScore} б.` : 'Вільна гра'}
        </span>
      </div>

      <ul className="max-h-[260px] space-y-1.5 overflow-y-auto pr-1">
        {sortedPlayers.map((player) => (
          <PlayerScoreRow
            key={player.id}
            player={player}
            isMe={player.id === meId}
            canLeaderAward={canLeaderAward}
            targetScore={view.config.targetScore}
            onAwardClue={(delta) => void onAwardClue(player.id, delta)}
            onMarkSolved={() => void onMarkSolved(player.id)}
          />
        ))}
      </ul>
    </section>
  );
}
