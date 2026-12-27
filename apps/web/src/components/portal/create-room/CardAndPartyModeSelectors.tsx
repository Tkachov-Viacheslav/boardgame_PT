'use client';

import {
  DURAK_DECK_SIZES,
  INVESTIGATION_CASE_TIMER_OPTIONS,
  INVESTIGATION_TARGET_SCORE_OPTIONS,
  SMISHNO_BLACK_LIMIT_OPTIONS,
  SMISHNO_TARGET_SCORE_OPTIONS,
} from '@boardgame/shared';
import { Clock, SlidersHorizontal } from 'lucide-react';
import { ModeChip } from './ModeChip';
import type { ModeOptionsState } from './modeOptions';

interface SelectorProps {
  opts: ModeOptionsState;
  onPatch: (patch: Partial<ModeOptionsState>) => void;
}

export function DurakModeSelector({ opts, onPatch }: SelectorProps): React.JSX.Element {
  return (
    <div className="space-y-3">
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Режим та колода
        </span>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ModeChip active={!opts.transferable} tone="terracotta" label="Підкидний" onClick={() => onPatch({ transferable: false })} />
          <ModeChip active={opts.transferable} tone="olive" label="Перевідний" onClick={() => onPatch({ transferable: true })} />
          {DURAK_DECK_SIZES.map((size) => (
            <ModeChip
              key={size}
              active={opts.deckSize === size}
              tone="terracotta"
              label={size === 36 ? '36 карт' : '52 карти'}
              onClick={() =>
                onPatch(size === 36 ? { deckSize: 36, jokers: false } : { deckSize: 52 })
              }
            />
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <ModeChip active={opts.teamMode} label="2 на 2 (4 гравці)" onClick={() => onPatch({ teamMode: !opts.teamMode })} />
        <ModeChip active={opts.neighborsOnly} label="Тільки сусіди" onClick={() => onPatch({ neighborsOnly: !opts.neighborsOnly })} />
        {opts.deckSize === 52 && (
          <ModeChip active={opts.jokers} label="Із 2 Джокерами" onClick={() => onPatch({ jokers: !opts.jokers })} />
        )}
        <ModeChip active={opts.cheatMode} label="З хитрощами" onClick={() => onPatch({ cheatMode: !opts.cheatMode })} />
      </div>
      {opts.cheatMode && (
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-textMuted">
            Покарання за викритий обман
          </span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <ModeChip
              active={opts.cheatPenalty === 'return'}
              tone="terracotta"
              label="Повернення карти"
              onClick={() => onPatch({ cheatPenalty: 'return' })}
            />
            <ModeChip
              active={opts.cheatPenalty === 'take_table'}
              tone="terracotta"
              label="Забрати стіл"
              onClick={() => onPatch({ cheatPenalty: 'take_table' })}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function UnoModeSelector({ opts, onPatch }: SelectorProps): React.JSX.Element {
  return (
    <div>
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
        <SlidersHorizontal className="h-3.5 w-3.5" />
        Правила UNO
      </span>
      <div className="mt-2 flex flex-wrap gap-2">
        <ModeChip active={opts.stacking} label="Складання +2/+4" onClick={() => onPatch({ stacking: !opts.stacking })} />
        <ModeChip active={opts.sevenZero} label="Режим «7–0»" onClick={() => onPatch({ sevenZero: !opts.sevenZero })} />
        <ModeChip active={opts.drawUntilPlayable} label="Тягни до придатної" onClick={() => onPatch({ drawUntilPlayable: !opts.drawUntilPlayable })} />
        <ModeChip active={opts.jumpIn} label="Jump-In" onClick={() => onPatch({ jumpIn: !opts.jumpIn })} />
      </div>
    </div>
  );
}

export function SmishnoModeSelector({ opts, onPatch }: SelectorProps): React.JSX.Element {
  return (
    <div className="space-y-3">
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Режим гри
        </span>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ModeChip active={opts.smishnoMode === 'classic'} tone="terracotta" label="Класична (3–10)" onClick={() => onPatch({ smishnoMode: 'classic' })} />
          <ModeChip active={opts.smishnoMode === 'fortune'} tone="olive" label="Гадання (1–10)" onClick={() => onPatch({ smishnoMode: 'fortune' })} />
        </div>
      </div>

      {opts.smishnoMode === 'classic' && (
        <div>
          <span className="block text-xs font-semibold uppercase tracking-wide text-textMuted">
            Завершення партії
          </span>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            <ModeChip active={opts.smishnoEndMode === 'all_black'} tone="terracotta" label="Вся колода" onClick={() => onPatch({ smishnoEndMode: 'all_black' })} />
            <ModeChip active={opts.smishnoEndMode === 'target_score'} tone="olive" label="До перемог" onClick={() => onPatch({ smishnoEndMode: 'target_score' })} />
            <ModeChip active={opts.smishnoEndMode === 'black_limit'} tone="olive" label="Ліміт чорних" onClick={() => onPatch({ smishnoEndMode: 'black_limit' })} />
          </div>

          {opts.smishnoEndMode === 'target_score' && (
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {SMISHNO_TARGET_SCORE_OPTIONS.map((score) => (
                <ModeChip
                  key={score}
                  active={opts.smishnoTargetScore === score}
                  tone="terracotta"
                  label={`${score}`}
                  onClick={() => onPatch({ smishnoTargetScore: score })}
                />
              ))}
            </div>
          )}

          {opts.smishnoEndMode === 'black_limit' && (
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {SMISHNO_BLACK_LIMIT_OPTIONS.map((limit) => (
                <ModeChip
                  key={limit}
                  active={opts.smishnoBlackLimit === limit}
                  tone="terracotta"
                  label={`${limit}`}
                  onClick={() => onPatch({ smishnoBlackLimit: limit })}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function InvestigationModeSelector({ opts, onPatch }: SelectorProps): React.JSX.Element {
  return (
    <div className="space-y-3">
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Ціль партії
        </span>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {INVESTIGATION_TARGET_SCORE_OPTIONS.map((score) => (
            <ModeChip
              key={score}
              active={opts.investigationTargetScore === score}
              tone="terracotta"
              label={score === 0 ? 'Вільна гра' : `До ${score} б.`}
              onClick={() => onPatch({ investigationTargetScore: score })}
            />
          ))}
        </div>
      </div>
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <Clock className="h-3.5 w-3.5" />
          Таймер на справу
        </span>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {INVESTIGATION_CASE_TIMER_OPTIONS.map((sec) => (
            <ModeChip
              key={sec}
              active={opts.investigationCaseTimerSec === sec}
              tone="olive"
              label={sec === 0 ? 'Без таймера' : `${sec / 60} хв`}
              onClick={() => onPatch({ investigationCaseTimerSec: sec })}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
