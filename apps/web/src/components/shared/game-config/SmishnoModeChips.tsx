'use client';

import {
  SMISHNO_BLACK_LIMIT_OPTIONS,
  SMISHNO_TARGET_SCORE_OPTIONS,
  type SmishnoEndMode,
} from '@boardgame/shared';
import { OptionChip } from './OptionChip';

export function SmishnoModeChips({
  cfg,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}): React.JSX.Element {
  const mode = cfg.mode === 'fortune' ? 'fortune' : 'classic';
  const endMode: SmishnoEndMode =
    cfg.endMode === 'target_score' || cfg.endMode === 'black_limit' ? cfg.endMode : 'all_black';
  const targetScore = typeof cfg.targetScore === 'number' ? cfg.targetScore : 10;
  const blackCardLimit = typeof cfg.blackCardLimit === 'number' ? cfg.blackCardLimit : 15;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <OptionChip
          active={mode === 'classic'}
          tone="terracotta"
          label="Класична (3–10)"
          onClick={() => onPatchConfig({ mode: 'classic' })}
        />
        <OptionChip
          active={mode === 'fortune'}
          label="Гадання (1–10)"
          onClick={() => onPatchConfig({ mode: 'fortune' })}
        />
      </div>

      {mode === 'classic' && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-textMuted">Граємо:</span>
          <OptionChip
            active={endMode === 'all_black'}
            tone="terracotta"
            label="Вся колода"
            onClick={() => onPatchConfig({ endMode: 'all_black' })}
          />
          <OptionChip
            active={endMode === 'target_score'}
            label="До перемог"
            onClick={() => onPatchConfig({ endMode: 'target_score' })}
          />
          <OptionChip
            active={endMode === 'black_limit'}
            label="Ліміт чорних"
            onClick={() => onPatchConfig({ endMode: 'black_limit' })}
          />

          {endMode === 'target_score' &&
            SMISHNO_TARGET_SCORE_OPTIONS.map((score) => (
              <OptionChip
                key={score}
                active={targetScore === score}
                tone="terracotta"
                label={`до ${score}`}
                onClick={() => onPatchConfig({ targetScore: score })}
              />
            ))}

          {endMode === 'black_limit' &&
            SMISHNO_BLACK_LIMIT_OPTIONS.map((limit) => (
              <OptionChip
                key={limit}
                active={blackCardLimit === limit}
                tone="terracotta"
                label={`${limit} карт`}
                onClick={() => onPatchConfig({ blackCardLimit: limit })}
              />
            ))}
        </div>
      )}
    </div>
  );
}
