'use client';

import { TETRIS_START_LEVELS } from '@boardgame/shared';
import { readBool } from './configHelpers';
import { OptionChip } from './OptionChip';
import { KREG_ROUND_PRESETS, RoundsCountChips } from './RoundsCountChips';

export function BinaryModeChips({
  isRightActive,
  leftLabel,
  rightLabel,
  onSelectLeft,
  onSelectRight,
}: {
  isRightActive: boolean;
  leftLabel: string;
  rightLabel: string;
  onSelectLeft: () => void;
  onSelectRight: () => void;
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap gap-2">
      <OptionChip active={!isRightActive} tone="terracotta" label={leftLabel} onClick={onSelectLeft} />
      <OptionChip active={isRightActive} label={rightLabel} onClick={onSelectRight} />
    </div>
  );
}

export function MemoryModeChips({
  cfg,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}): React.JSX.Element {
  const boardSize =
    cfg.boardSize === '4x5' || cfg.boardSize === '6x6' ? cfg.boardSize : '4x4';
  const comboBonus = readBool(cfg, 'comboBonus', true);

  return (
    <div className="flex flex-wrap gap-2">
      <OptionChip active={boardSize === '4x4'} tone="terracotta" label="4×4 (8 пар)" onClick={() => onPatchConfig({ boardSize: '4x4' })} />
      <OptionChip active={boardSize === '4x5'} tone="terracotta" label="4×5 (10 пар)" onClick={() => onPatchConfig({ boardSize: '4x5' })} />
      <OptionChip active={boardSize === '6x6'} tone="terracotta" label="6×6 (18 пар)" onClick={() => onPatchConfig({ boardSize: '6x6' })} />
      <OptionChip active={comboBonus} label="Комбо-бонус" onClick={() => onPatchConfig({ comboBonus: !comboBonus })} />
    </div>
  );
}

export function YahtzeeModeChips({
  cfg,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}): React.JSX.Element {
  const isKreg = cfg.gameMode === 'kreg';
  const isOrdered = cfg.variant === 'ordered';
  const yahtzeeBonus = readBool(cfg, 'yahtzeeBonus', true);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <OptionChip
          active={!isKreg}
          tone="terracotta"
          label="Яцзи"
          onClick={() => onPatchConfig({ gameMode: 'yahtzee' })}
        />
        <OptionChip
          active={isKreg}
          tone="olive"
          label="Креґ"
          onClick={() => onPatchConfig({ gameMode: 'kreg' })}
        />
      </div>
      {!isKreg && (
        <div className="flex flex-wrap gap-2">
          <OptionChip
            active={!isOrdered}
            tone="terracotta"
            label="Класичний"
            onClick={() => onPatchConfig({ variant: 'classic' })}
          />
          <OptionChip
            active={isOrdered}
            tone="terracotta"
            label="По порядку (1→13)"
            onClick={() => onPatchConfig({ variant: 'ordered' })}
          />
          <OptionChip
            active={yahtzeeBonus}
            label="Бонус Яцзи (+100)"
            onClick={() => onPatchConfig({ yahtzeeBonus: !yahtzeeBonus })}
          />
        </div>
      )}
      {isKreg && (
        <RoundsCountChips
          rounds={typeof cfg.rounds === 'number' ? cfg.rounds : 5}
          presets={KREG_ROUND_PRESETS}
          onChange={(rounds) => onPatchConfig({ rounds })}
        />
      )}
    </div>
  );
}

export function TetrisModeChips({
  cfg,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}): React.JSX.Element {
  const mode = cfg.mode === 'sprint' || cfg.mode === 'ultra' ? cfg.mode : 'marathon';
  const startLevel =
    cfg.startLevel === 5 || cfg.startLevel === 10 ? cfg.startLevel : 1;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <OptionChip
          active={mode === 'marathon'}
          tone="terracotta"
          label="Марафон"
          onClick={() => onPatchConfig({ mode: 'marathon' })}
        />
        <OptionChip
          active={mode === 'sprint'}
          tone="olive"
          label="Спринт 40 ліній"
          onClick={() => onPatchConfig({ mode: 'sprint' })}
        />
        <OptionChip
          active={mode === 'ultra'}
          tone="olive"
          label="Ультра 2 хв"
          onClick={() => onPatchConfig({ mode: 'ultra' })}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-textMuted">Старт:</span>
        {TETRIS_START_LEVELS.map((lvl) => (
          <OptionChip
            key={lvl}
            active={startLevel === lvl}
            label={`Рівень ${lvl}`}
            onClick={() => onPatchConfig({ startLevel: lvl })}
          />
        ))}
      </div>
    </div>
  );
}
