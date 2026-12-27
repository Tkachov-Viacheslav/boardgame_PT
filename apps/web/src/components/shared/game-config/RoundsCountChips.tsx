'use client';

import { useEffect, useState } from 'react';
import { OptionChip } from './OptionChip';

export const ROULETTE_ROUND_PRESETS = [5, 10, 20] as const;
export const KREG_ROUND_PRESETS = [5, 10] as const;

export interface RoundsCountChipsProps {
  rounds: number;
  onChange: (rounds: number) => void;
  presets?: readonly number[];
}

export function RoundsCountChips({
  rounds,
  onChange,
  presets = ROULETTE_ROUND_PRESETS,
}: RoundsCountChipsProps): React.JSX.Element {
  const [isCustom, setIsCustom] = useState(!presets.includes(rounds));
  const [customValue, setCustomValue] = useState(String(rounds));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCustomValue(String(rounds));
    setIsCustom(!presets.includes(rounds));
  }, [rounds, presets]);

  const applyCustomRounds = (): void => {
    const value = Number(customValue);
    if (!Number.isInteger(value) || value < 2 || value > 50) {
      setError('Вкажіть ціле число від 2 до 50');
      return;
    }
    setError(null);
    onChange(value);
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {presets.map((value) => (
          <OptionChip
            key={value}
            active={!isCustom && rounds === value}
            label={`${value} раундів`}
            onClick={() => {
              setIsCustom(false);
              setError(null);
              onChange(value);
            }}
          />
        ))}
        <OptionChip active={isCustom} label="Своя кількість" onClick={() => setIsCustom(true)} />
      </div>
      {isCustom && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="text-xs font-semibold text-textMuted">
            Раунди (2–50)
            <input
              type="number"
              min={2}
              max={50}
              step={1}
              value={customValue}
              onChange={(event) => setCustomValue(event.currentTarget.value)}
              className="mt-1 h-9 w-28 rounded-lg border border-borderWarm bg-surface px-2 text-sm text-textPrimary"
            />
          </label>
          <button
            type="button"
            onClick={applyCustomRounds}
            className="h-9 rounded-lg bg-terracotta px-3 text-xs font-semibold text-onAccent"
          >
            Застосувати
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-terracotta">
          {error}
        </p>
      )}
    </div>
  );
}
