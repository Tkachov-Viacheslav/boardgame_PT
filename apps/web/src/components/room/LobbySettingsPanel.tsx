'use client';

import {
  DURAK_DECK_SIZES,
  TURN_TIMER_OPTIONS,
  type GameId,
  type TurnTimerOption,
} from '@boardgame/shared';
import { Clock, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatTurnTimerLabel } from '@/lib/gameCatalog';

export interface LobbySettingsPanelProps {
  gameId: GameId;
  turnTimerSec: TurnTimerOption;
  gameConfig: unknown;
  onUpdateSettings: (payload: {
    turnTimerSec?: TurnTimerOption;
    gameConfig?: unknown;
  }) => void;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function readBool(cfg: Record<string, unknown>, key: string, fallback = false): boolean {
  return typeof cfg[key] === 'boolean' ? (cfg[key] as boolean) : fallback;
}

function OptionChip({
  active,
  label,
  tone = 'olive',
  onClick,
}: {
  active: boolean;
  label: string;
  tone?: 'olive' | 'terracotta';
  onClick: () => void;
}): JSX.Element {
  const activeStyle =
    tone === 'olive'
      ? 'border-olive bg-olive text-surface shadow-sm'
      : 'border-terracotta bg-terracotta text-surface shadow-sm';
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-xl border px-3 py-1.5 text-xs font-semibold transition',
        active ? activeStyle : 'border-borderWarm bg-surface text-textPrimary hover:bg-table/70',
      )}
    >
      {label}
    </button>
  );
}

function GameModeChips({
  gameId,
  gameConfig,
  onPatchConfig,
}: {
  gameId: GameId;
  gameConfig: unknown;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}): JSX.Element | null {
  const cfg = asRecord(gameConfig);

  if (gameId === 'checkers') {
    const giveaway = readBool(cfg, 'giveaway');
    return (
      <div className="flex flex-wrap gap-2">
        <OptionChip active={!giveaway} tone="terracotta" label="Класичні" onClick={() => onPatchConfig({ giveaway: false })} />
        <OptionChip active={giveaway} label="Піддавки" onClick={() => onPatchConfig({ giveaway: true })} />
      </div>
    );
  }

  if (gameId === 'backgammon') {
    const isLong = cfg.variant === 'long';
    return (
      <div className="flex flex-wrap gap-2">
        <OptionChip active={!isLong} tone="terracotta" label="Короткі" onClick={() => onPatchConfig({ variant: 'short' })} />
        <OptionChip active={isLong} label="Довгі" onClick={() => onPatchConfig({ variant: 'long' })} />
      </div>
    );
  }

  if (gameId === 'durak') {
    const transferable = readBool(cfg, 'transferable');
    const deckSize = cfg.deckSize === 52 ? 52 : 36;
    const teamMode = readBool(cfg, 'teamMode');
    const neighborsOnly = readBool(cfg, 'neighborsOnly');
    const jokers = deckSize === 52 && readBool(cfg, 'jokers');
    const base = { transferable, deckSize, teamMode, neighborsOnly, jokers };

    return (
      <div className="flex flex-wrap gap-2">
        <OptionChip active={!transferable} tone="terracotta" label="Підкидний" onClick={() => onPatchConfig({ ...base, transferable: false })} />
        <OptionChip active={transferable} label="Перевідний" onClick={() => onPatchConfig({ ...base, transferable: true })} />
        {DURAK_DECK_SIZES.map((size) => (
          <OptionChip
            key={size}
            active={deckSize === size}
            tone="terracotta"
            label={size === 36 ? '36 карт' : '52 карти'}
            onClick={() => onPatchConfig({ ...base, deckSize: size, jokers: size === 36 ? false : jokers })}
          />
        ))}
        <OptionChip active={teamMode} label="2 на 2" onClick={() => onPatchConfig({ ...base, teamMode: !teamMode })} />
        <OptionChip active={neighborsOnly} label="Тільки сусіди" onClick={() => onPatchConfig({ ...base, neighborsOnly: !neighborsOnly })} />
        {deckSize === 52 && (
          <OptionChip active={jokers} label="2 Джокери" onClick={() => onPatchConfig({ ...base, jokers: !jokers })} />
        )}
      </div>
    );
  }

  if (gameId === 'uno') {
    const stacking = readBool(cfg, 'stacking', true);
    const sevenZero = readBool(cfg, 'sevenZero');
    const drawUntilPlayable = readBool(cfg, 'drawUntilPlayable');
    const jumpIn = readBool(cfg, 'jumpIn');
    const base = { stacking, sevenZero, drawUntilPlayable, jumpIn };

    return (
      <div className="flex flex-wrap gap-2">
        <OptionChip active={stacking} label="Складання +2/+4" onClick={() => onPatchConfig({ ...base, stacking: !stacking })} />
        <OptionChip active={sevenZero} label="Режим «7–0»" onClick={() => onPatchConfig({ ...base, sevenZero: !sevenZero })} />
        <OptionChip active={drawUntilPlayable} label="Тягни до придатної" onClick={() => onPatchConfig({ ...base, drawUntilPlayable: !drawUntilPlayable })} />
        <OptionChip active={jumpIn} label="Jump-In" onClick={() => onPatchConfig({ ...base, jumpIn: !jumpIn })} />
      </div>
    );
  }

  return null;
}

export function LobbySettingsPanel({
  gameId,
  turnTimerSec,
  gameConfig,
  onUpdateSettings,
}: LobbySettingsPanelProps): JSX.Element {
  const modeChips = GameModeChips({
    gameId,
    gameConfig,
    onPatchConfig: (nextConfig) => onUpdateSettings({ gameConfig: nextConfig }),
  });

  return (
    <div className="mt-4 space-y-3 rounded-2xl border border-borderWarm bg-canvas/75 px-4 py-3.5">
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-textMuted">
        <SlidersHorizontal className="h-3.5 w-3.5 text-terracotta" />
        <span>Налаштування кімнати</span>
      </div>

      {modeChips}

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-textMuted">
          <Clock className="h-3.5 w-3.5" />
          Таймер:
        </span>
        {TURN_TIMER_OPTIONS.map((option) => (
          <OptionChip
            key={option}
            active={turnTimerSec === option}
            tone="terracotta"
            label={formatTurnTimerLabel(option)}
            onClick={() => onUpdateSettings({ turnTimerSec: option })}
          />
        ))}
      </div>
    </div>
  );
}
