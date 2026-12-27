'use client';

import { useEffect, useRef, useState } from 'react';
import { KREG_COMBINATION_LABELS_UK, type KregCombination, type KregMove, type KregView, type AckResponse } from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { playDiceRoll, playWoodMove } from '@/lib/sound';
import { InteractiveDie } from './YahtzeeDiceTray';

function isKregView(value: unknown): value is KregView {
  return value !== null && typeof value === 'object' && 'currentCombination' in value && 'totalRounds' in value;
}

export function KregTable({ roomState, onMove, isMuted }: GameTableSlotProps): React.JSX.Element {
  const view = isKregView(roomState.gameView) ? roomState.gameView : null;
  const [submitting, setSubmitting] = useState(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);
  const previousRollSeq = useRef(view?.rollSeq ?? 0);
  const selfId = roomState.me.id;
  const isSpectator = roomState.me.role === 'spectator';
  const isDisabled = isSpectator || roomState.isPaused || roomState.status !== 'playing' || Boolean(view?.result);
  const activePlayer = view?.players.find((player) => player.id === view.activePlayerId);

  useEffect(() => {
    if (!view || view.rollSeq <= previousRollSeq.current) return;
    previousRollSeq.current = view.rollSeq;
    if (!isMuted) playDiceRoll();
  }, [isMuted, view?.rollSeq]);

  if (!view) return <div className="flex flex-1 items-center justify-center text-sm text-textMuted">Завантаження столу Креґу…</div>;

  const sendMove = async (move: KregMove): Promise<void> => {
    setSubmitting(true);
    setErrorUk(null);
    try {
      const ack: AckResponse = await onMove(move);
      if (!ack.ok) setErrorUk(ack.errorUk ?? 'Не вдалося виконати хід');
    } catch {
      setErrorUk('Помилка з’єднання при надсиланні ходу');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleHeld = (index: number): void => {
    if (!view.canToggleHold || submitting) return;
    const held: [boolean, boolean, boolean] = [...view.held];
    held[index] = !held[index];
    if (!isMuted) playWoodMove();
    void sendMove({ type: 'kregSetHeld', held });
  };

  const rollLabel = view.rollsUsed === 0 ? 'Кинути 3 кубики' : 'Перекинути незафіксовані';
  const combination = view.currentCombination ? KREG_COMBINATION_LABELS_UK[view.currentCombination] : 'Киньте кубики, щоб побачити комбінацію';
  return (
    <div className="flex h-full w-full flex-col items-center overflow-y-auto bg-table px-2 pb-14 pt-2 sm:px-5 sm:pb-4">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 rounded-[28px] border-[4px] border-borderWarm bg-felt p-3 shadow-sm sm:gap-4 sm:rounded-[36px] sm:p-5">
        <header className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#172018] px-4 py-3 text-white">
          <div><p className="text-xs font-bold uppercase tracking-wider">Гральні кістки · Креґ</p><p className="mt-1 text-[11px] text-white/70">Три кубики · один повторний кидок</p></div>
          <span className="rounded-full bg-white/10 px-3 py-1 text-sm font-bold">Раунд {view.round} / {view.totalRounds}</span>
        </header>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_250px]">
          <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-borderWarm bg-[#1C5536] p-3 shadow-inner sm:gap-4 sm:p-4">
            <div className="rounded-xl bg-[#17452F] p-3 text-center text-white">
              <p className="text-sm font-semibold">{roomState.isPaused ? 'Гру поставлено на паузу' : activePlayer ? `Хід: ${activePlayer.nickname}` : 'Партію завершено'}</p>
              <div className="mt-3 flex items-center justify-center gap-3 sm:gap-5">
                {view.dice.map((die, index) => (
                  <InteractiveDie
                    key={`${view.rollSeq}-${index}`}
                    index={index}
                    value={die}
                    held={view.held[index]!}
                    highlighted={false}
                    hasRolled={view.rollsUsed > 0}
                    canToggle={view.canToggleHold && !submitting}
                    tumble={view.rolledMask[index]!}
                    onToggle={toggleHeld}
                  />
                ))}
              </div>
              <p className="mt-2 text-xs text-white/75">{view.rollsUsed === 0 ? 'Кидок 0 / 2' : `Кидок ${view.rollsUsed} / 2`} · можна зафіксувати кубики перед повторним кидком</p>
            </div>

            <div className="rounded-xl bg-[#17452F] px-3 py-3 text-center text-white" aria-live="polite">
              <p className="text-xs font-semibold uppercase tracking-wide text-white/70">Результат кидка</p>
              <p className="mt-1 text-lg font-extrabold">{combination}</p>
              <p className="mt-0.5 text-sm">{view.rollsUsed > 0 ? `${view.currentPoints} очок` : '—'}</p>
            </div>

            {view.canRoll && (
              <button type="button" disabled={isDisabled || submitting || (view.rollsUsed > 0 && view.held.every(Boolean))} onClick={() => void sendMove({ type: 'kregRoll', ...(view.rollsUsed > 0 ? { held: view.held } : {}) })} className="min-h-11 rounded-xl bg-terracotta px-4 py-2.5 text-sm font-bold text-onAccent transition hover:bg-terracottaHover disabled:cursor-not-allowed disabled:opacity-50">
                {rollLabel}
              </button>
            )}
            {view.canScore && (
              <button type="button" disabled={isDisabled || submitting} onClick={() => void sendMove({ type: 'kregScore' })} className="min-h-11 rounded-xl border border-borderWarm bg-surface px-4 py-2.5 text-sm font-bold text-textPrimary transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50">
                Зарахувати раунд · {view.currentPoints} очок
              </button>
            )}
            {errorUk && <p role="alert" className="text-center text-xs font-semibold text-white">{errorUk}</p>}
          </section>

          <aside className="rounded-2xl border border-borderWarm bg-surface p-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-textMuted">Рахунок · 5 раундів</h2>
            <div className="mt-2 space-y-2">
              {view.players.map((player) => (
                <div key={player.id} className={`rounded-xl border p-2.5 ${player.id === view.activePlayerId ? 'border-terracotta bg-felt' : 'border-borderWarm bg-canvas/60'}`}>
                  <div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold text-textPrimary">{player.nickname}{player.id === selfId ? ' · ви' : ''}</span><strong className="text-sm text-terracotta">{player.totalScore}</strong></div>
                  <div className="mt-2 grid grid-cols-5 gap-1 text-center text-[10px]">
                    {Array.from({ length: view.totalRounds }, (_, index) => <span key={index} className="rounded-md bg-surface px-1 py-1 text-textMuted">{player.roundScores[index] ?? '—'}</span>)}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1 rounded-xl bg-canvas p-2.5 text-xs text-textMuted">
              <p><strong className="text-textPrimary">Креґ</strong> · пара + сума 13 — 50</p>
              <p><strong className="text-textPrimary">Тринадцять</strong> · сума 13 — 27</p>
              <p><strong className="text-textPrimary">Стріт</strong> · 123, 456, 246, 135 — 25</p>
              <p><strong className="text-textPrimary">Трійка</strong> · три однакові — 20</p>
              <p><strong className="text-textPrimary">Пара</strong> · два однакові — 10</p>
              <p>Інакше — 0 очок</p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
