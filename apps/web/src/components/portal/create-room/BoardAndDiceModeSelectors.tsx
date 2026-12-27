'use client';

import { TETRIS_START_LEVELS } from '@boardgame/shared';
import { SlidersHorizontal } from 'lucide-react';
import { ModeChip } from './ModeChip';
import type { ModeOptionsState } from './modeOptions';

interface SelectorProps {
  opts: ModeOptionsState;
  onPatch: (patch: Partial<ModeOptionsState>) => void;
}

export function BinaryModeSelector({
  title,
  leftLabel,
  rightLabel,
  isRightActive,
  onSelectLeft,
  onSelectRight,
}: {
  title: string;
  leftLabel: string;
  rightLabel: string;
  isRightActive: boolean;
  onSelectLeft: () => void;
  onSelectRight: () => void;
}): React.JSX.Element {
  return (
    <div>
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
        <SlidersHorizontal className="h-3.5 w-3.5" />
        {title}
      </span>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <ModeChip active={!isRightActive} tone="terracotta" label={leftLabel} onClick={onSelectLeft} />
        <ModeChip active={isRightActive} tone="olive" label={rightLabel} onClick={onSelectRight} />
      </div>
    </div>
  );
}

export function RoundsInputSelector({
  presets,
  rounds,
  isCustom,
  onSelectPreset,
  onEnableCustom,
  onChangeCustom,
}: {
  presets: readonly number[];
  rounds: number;
  isCustom: boolean;
  onSelectPreset: (value: number) => void;
  onEnableCustom: () => void;
  onChangeCustom: (value: number) => void;
}): React.JSX.Element {
  return (
    <div>
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
        <SlidersHorizontal className="h-3.5 w-3.5" />
        Кількість раундів
      </span>
      <div className="mt-2 flex flex-wrap gap-2">
        {presets.map((value) => (
          <ModeChip
            key={value}
            active={!isCustom && rounds === value}
            label={`${value} раундів`}
            onClick={() => onSelectPreset(value)}
          />
        ))}
        <ModeChip active={isCustom} label="Своя кількість" onClick={onEnableCustom} />
      </div>
      {isCustom && (
        <label className="mt-3 block text-xs font-semibold text-textMuted">
          Введіть від 2 до 50 раундів
          <input
            type="number"
            min={2}
            max={50}
            step={1}
            value={Number.isFinite(rounds) ? rounds : ''}
            onChange={(event) => onChangeCustom(event.currentTarget.valueAsNumber)}
            className="mt-1 h-10 w-full rounded-xl border border-borderWarm bg-surface px-3 text-sm text-textPrimary"
          />
        </label>
      )}
    </div>
  );
}

export function MemoryModeSelector({ opts, onPatch }: SelectorProps): React.JSX.Element {
  return (
    <div className="space-y-3">
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Розмір поля
        </span>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <ModeChip
            active={opts.memoryBoardSize === '4x4'}
            tone="terracotta"
            label="4×4 (8 пар)"
            onClick={() => onPatch({ memoryBoardSize: '4x4' })}
          />
          <ModeChip
            active={opts.memoryBoardSize === '4x5'}
            tone="terracotta"
            label="4×5 (10 пар)"
            onClick={() => onPatch({ memoryBoardSize: '4x5' })}
          />
          <ModeChip
            active={opts.memoryBoardSize === '6x6'}
            tone="terracotta"
            label="6×6 (18 пар)"
            onClick={() => onPatch({ memoryBoardSize: '6x6' })}
          />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <ModeChip
          active={opts.memoryComboBonus}
          label="Комбо-бонус (+1/+2/+3)"
          onClick={() => onPatch({ memoryComboBonus: !opts.memoryComboBonus })}
        />
      </div>
    </div>
  );
}

export function YahtzeeModeSelector({ opts, onPatch }: SelectorProps): React.JSX.Element {
  return (
    <div className="space-y-3">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wide text-textMuted">Гра</span>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ModeChip
            active={opts.diceGameMode === 'yahtzee'}
            tone="terracotta"
            label="Яцзи"
            onClick={() => onPatch({ diceGameMode: 'yahtzee' })}
          />
          <ModeChip
            active={opts.diceGameMode === 'kreg'}
            tone="olive"
            label="Креґ"
            onClick={() => onPatch({ diceGameMode: 'kreg' })}
          />
        </div>
      </div>
      {opts.diceGameMode === 'yahtzee' && (
        <>
          <div>
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Порядок заповнення
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <ModeChip
                active={opts.yahtzeeVariant === 'classic'}
                tone="terracotta"
                label="Класичний"
                onClick={() => onPatch({ yahtzeeVariant: 'classic' })}
              />
              <ModeChip
                active={opts.yahtzeeVariant === 'ordered'}
                tone="olive"
                label="По порядку (1→13)"
                onClick={() => onPatch({ yahtzeeVariant: 'ordered' })}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ModeChip
              active={opts.yahtzeeBonus}
              label="Бонус Яцзи (+100)"
              onClick={() => onPatch({ yahtzeeBonus: !opts.yahtzeeBonus })}
            />
          </div>
        </>
      )}
      {opts.diceGameMode === 'kreg' && (
        <div className="space-y-3">
          <RoundsInputSelector
            presets={[5, 10]}
            rounds={opts.kregRounds}
            isCustom={opts.customKregRounds}
            onSelectPreset={(value) => onPatch({ kregRounds: value, customKregRounds: false })}
            onEnableCustom={() => onPatch({ customKregRounds: true })}
            onChangeCustom={(value) => onPatch({ kregRounds: value })}
          />
          <p className="text-xs leading-relaxed text-textMuted">
            3 кубики · один повторний кидок із фіксацією потрібних кубиків.
          </p>
        </div>
      )}
    </div>
  );
}

export function TetrisModeSelector({ opts, onPatch }: SelectorProps): React.JSX.Element {
  return (
    <div className="space-y-3">
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Режим гри
        </span>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <ModeChip
            active={opts.tetrisMode === 'marathon'}
            tone="terracotta"
            label="Марафон"
            onClick={() => onPatch({ tetrisMode: 'marathon' })}
          />
          <ModeChip
            active={opts.tetrisMode === 'sprint'}
            tone="olive"
            label="Спринт 40"
            onClick={() => onPatch({ tetrisMode: 'sprint' })}
          />
          <ModeChip
            active={opts.tetrisMode === 'ultra'}
            tone="olive"
            label="Ультра 2 хв"
            onClick={() => onPatch({ tetrisMode: 'ultra' })}
          />
        </div>
      </div>
      <div>
        <span className="block text-xs font-semibold uppercase tracking-wide text-textMuted">
          Початкова швидкість
        </span>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {TETRIS_START_LEVELS.map((lvl) => (
            <ModeChip
              key={lvl}
              active={opts.tetrisStartLevel === lvl}
              tone="terracotta"
              label={`Рівень ${lvl}`}
              onClick={() => onPatch({ tetrisStartLevel: lvl })}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
