'use client';

import { useMemo } from 'react';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  Clock,
  Flame,
  Layers,
  RotateCcw,
  RotateCw,
  Trophy,
} from 'lucide-react';
import {
  TETRIS_SPRINT_TARGET_LINES,
  type TetrisView,
} from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { useTurnCountdown } from '@/hooks/useTurnCountdown';
import { cn } from '@/lib/cn';
import { TetrisBoard } from './TetrisBoard';
import { TETRIS_MODE_LABELS_UK } from './tetrisColors';
import { TetrisMiniBoard } from './TetrisMiniBoard';
import { TetrisPiecePreview } from './TetrisPiecePreview';
import { useTetrisEngine } from './useTetrisEngine';

function StatTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}): React.JSX.Element {
  return (
    <div className="rounded-xl border border-borderWarm bg-surface/90 px-2.5 py-2 text-center shadow-sm">
      <span className="block text-[10px] font-semibold uppercase tracking-wide text-textMuted">
        {label}
      </span>
      <span
        className={cn(
          'mt-0.5 block font-mono text-sm font-bold sm:text-base',
          accent ? 'text-terracotta' : 'text-textPrimary',
        )}
      >
        {value}
      </span>
    </div>
  );
}

function ControlButton({
  label,
  onClick,
  children,
  accent = false,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  accent?: boolean;
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'flex h-11 min-w-[44px] flex-1 items-center justify-center rounded-xl border text-sm font-semibold active:scale-95 transition select-none touch-manipulation',
        accent
          ? 'border-terracotta bg-terracotta text-onAccent shadow-sm'
          : 'border-borderWarm bg-surface text-textPrimary hover:bg-table',
      )}
    >
      {children}
    </button>
  );
}

export function TetrisTable({
  roomState,
  onMove,
  activeReactions,
  isMuted,
}: GameTableSlotProps): React.JSX.Element {
  const view = roomState.gameView as TetrisView | null;
  const countdown = useTurnCountdown(roomState.timer, roomState.turnTimerSec);
  const myPlayer =
    view?.meId ? view.players.find((p) => p.id === view.meId) ?? null : null;

  const isPaused = Boolean(roomState.timer?.paused);
  const isFinished = roomState.status === 'finished' || Boolean(view?.result);

  const engine = useTetrisEngine({
    player: myPlayer,
    isPaused,
    isFinished,
    isMuted,
    onMove,
  });

  const avatarByPlayerId = useMemo(
    () => new Map(roomState.participants.map((p) => [p.id, p.avatarUrl])),
    [roomState.participants],
  );
  const leaderId = useMemo(() => {
    if (!view) return undefined;
    return [...view.players].sort((a, b) =>
      view.config.mode === 'sprint'
        ? b.lines - a.lines || b.score - a.score
        : b.score - a.score || b.lines - a.lines,
    )[0]?.id;
  }, [view]);

  if (!view) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-sm text-textMuted">
        Завантаження поля Тетрісу…
      </div>
    );
  }

  const opponents = view.players.filter((p) => p.id !== myPlayer?.id);

  // Режим спостерігача: показуємо всі живі поля сіткою
  if (!myPlayer) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-3 sm:p-5">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-textMuted">
          <span className="rounded-lg border border-borderWarm bg-surface px-2.5 py-1 text-textPrimary">
            {TETRIS_MODE_LABELS_UK[view.config.mode]}
          </span>
          {view.config.mode === 'ultra' && countdown.enabled && (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono font-bold',
                countdown.isLow
                  ? 'border-terracotta bg-terracotta/15 text-terracotta'
                  : 'border-borderWarm bg-surface text-textPrimary',
              )}
            >
              <Clock className="h-3.5 w-3.5" />
              {countdown.formattedClock}
            </span>
          )}
        </div>
        <div className="grid w-full max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3">
          {view.players.map((p) => (
            <TetrisMiniBoard
              key={p.id}
              player={p}
              avatarUrl={avatarByPlayerId.get(p.id)}
              reaction={activeReactions[p.id]}
              isLeader={p.id === leaderId && view.players.length > 1}
            />
          ))}
        </div>
      </div>
    );
  }

  const linesLabel =
    view.config.mode === 'sprint'
      ? `${myPlayer.lines}/${TETRIS_SPRINT_TARGET_LINES}`
      : String(myPlayer.lines);

  return (
    <div className="flex flex-1 flex-col items-center justify-between gap-2.5 px-2.5 py-2 pb-14 sm:px-4 sm:py-3 sm:pb-3">
      {/* Основна арена: Ліва панель (Статистика) | Поле 10×20 | Права панель (Next + Суперники) */}
      <div className="flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-3 md:flex-row md:items-start">
        {/* Ліва колонка (десктоп) */}
        <aside className="hidden w-40 shrink-0 flex-col gap-2.5 md:flex">
          <div className="grid grid-cols-1 gap-2">
            <StatTile label="Рахунок" value={myPlayer.score.toLocaleString('uk-UA')} accent />
            <StatTile label="Лінії" value={linesLabel} />
            <StatTile label="Рівень" value={String(myPlayer.level)} />
            {view.config.mode === 'ultra' && countdown.enabled && (
              <StatTile
                label="Час Ультра"
                value={countdown.formattedClock}
                accent={countdown.isLow}
              />
            )}
            {myPlayer.combo >= 2 && (
              <div className="flex items-center justify-center gap-1 rounded-xl border border-terracotta/40 bg-terracotta/10 px-2.5 py-1.5 text-xs font-bold text-terracotta">
                <Flame className="h-3.5 w-3.5" />
                Комбо ×{myPlayer.combo}
              </div>
            )}
          </div>
        </aside>

        {/* Центральна колонка: Поле + Next для мобільних */}
        <div className="flex w-full shrink-0 flex-col items-center gap-2 md:w-auto">
          <div className="flex items-start justify-center gap-2">
            <TetrisBoard
              board={myPlayer.board}
              active={engine.active}
              ghostRow={engine.ghostRow}
              isPaused={isPaused}
              eliminated={myPlayer.eliminated}
              finishedSprint={myPlayer.finishedSprint}
              lastClearLines={myPlayer.lastClearLines}
              combo={myPlayer.combo}
            />

            {/* Права компактна колонка на мобільних: Далі + Статистика */}
            <div className="flex w-20 shrink-0 flex-col gap-2 md:hidden">
              <div className="flex flex-col items-center gap-1 rounded-xl border border-borderWarm bg-surface/90 px-1.5 py-2">
                <span className="text-[9px] font-bold uppercase tracking-wide text-textMuted">
                  Далі
                </span>
                {myPlayer.nextPieces.slice(0, 3).map((piece, idx) => (
                  <TetrisPiecePreview key={`${piece}-${idx}`} piece={piece} size="sm" />
                ))}
              </div>
              <StatTile label="Рахунок" value={myPlayer.score.toLocaleString('uk-UA')} accent />
              <StatTile label="Лінії" value={linesLabel} />
              <StatTile label="Рівень" value={String(myPlayer.level)} />
              {view.config.mode === 'ultra' && countdown.enabled && (
                <StatTile
                  label="Час"
                  value={countdown.formattedClock}
                  accent={countdown.isLow}
                />
              )}
            </div>
          </div>

          {/* Сенсорне керування для телефонів і планшетів (рівно по центру над ReactionBar) */}
          <div className="flex w-full max-w-[330px] flex-col gap-1.5 md:hidden">
            <div className="flex items-center gap-1.5">
              <ControlButton label="Поворот ліворуч" onClick={() => engine.rotate(-1)}>
                <RotateCcw className="h-4 w-4" />
              </ControlButton>
              <ControlButton label="Поворот праворуч" onClick={() => engine.rotate(1)}>
                <RotateCw className="h-4 w-4" />
              </ControlButton>
              <ControlButton label="Миттєвий скид (Hard Drop)" onClick={engine.hardDrop} accent>
                <ArrowDownToLine className="h-4 w-4" />
              </ControlButton>
            </div>
            <div className="flex items-center gap-1.5">
              <ControlButton label="Вліво" onClick={() => engine.moveHorizontal(-1)}>
                <ArrowLeft className="h-5 w-5" />
              </ControlButton>
              <ControlButton label="Вниз" onClick={engine.softDrop}>
                <ArrowDown className="h-5 w-5" />
              </ControlButton>
              <ControlButton label="Вправо" onClick={() => engine.moveHorizontal(1)}>
                <ArrowRight className="h-5 w-5" />
              </ControlButton>
            </div>
          </div>
        </div>

        {/* Права колонка: Наступні фігури + Підказки клавіш + Суперники */}
        <aside className="flex w-full flex-col gap-2.5 md:w-52 lg:w-60">
          <div className="hidden rounded-2xl border border-borderWarm bg-surface/90 p-3 shadow-sm md:block">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-textMuted">
              <span className="inline-flex items-center gap-1">
                <Layers className="h-3.5 w-3.5" />
                Наступні
              </span>
              <span className="text-[10px]">{TETRIS_MODE_LABELS_UK[view.config.mode]}</span>
            </div>
            <div className="divide-y divide-borderWarm/50">
              {myPlayer.nextPieces.slice(0, 3).map((piece, idx) => (
                <div key={`${piece}-${idx}`} className="py-1">
                  <TetrisPiecePreview piece={piece} size={idx === 0 ? 'md' : 'sm'} />
                </div>
              ))}
            </div>
          </div>

          {opponents.length > 0 && (
            <div className="rounded-2xl border border-borderWarm bg-surface/80 p-2.5 shadow-sm">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-textMuted">
                <Trophy className="h-3.5 w-3.5 text-terracotta" />
                Суперники ({opponents.length})
              </div>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-1 lg:grid-cols-2">
                {opponents.map((opp) => (
                  <TetrisMiniBoard
                    key={opp.id}
                    player={opp}
                    avatarUrl={avatarByPlayerId.get(opp.id)}
                    reaction={activeReactions[opp.id]}
                    isLeader={opp.id === leaderId}
                    compact
                  />
                ))}
              </div>
            </div>
          )}

          <div className="hidden rounded-2xl border border-borderWarm/70 bg-canvas/70 p-2.5 text-[11px] text-textMuted md:block">
            <p className="font-semibold text-textPrimary">Клавіші</p>
            <p className="mt-1 leading-relaxed">
              ← → рух · ↓ вниз · ↑/X та Z поворот · Пробіл — скинути вниз
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
