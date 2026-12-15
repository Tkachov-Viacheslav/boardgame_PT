'use client';

import { useEffect, useRef, useState } from 'react';
import {
  DURAK_DECK_SIZES,
  INVESTIGATION_CASE_TIMER_OPTIONS,
  INVESTIGATION_TARGET_SCORE_OPTIONS,
  SMISHNO_BLACK_LIMIT_OPTIONS,
  SMISHNO_TARGET_SCORE_OPTIONS,
  TURN_TIMER_OPTIONS,
  type AckResponse,
  type GameId,
  type SmishnoEndMode,
  type TurnTimerOption,
} from '@boardgame/shared';
import { ChevronDown, Clock, FilePlus2, Globe, Lock, SlidersHorizontal, X } from 'lucide-react';
import { InvestigationCustomDeckModal } from './InvestigationCustomDeckModal';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { cn } from '@/lib/cn';
import {
  CATALOG_GAMES,
  CATALOG_GAME_ORDER,
  GAME_ICON_SRC,
  formatTurnTimerLabel,
} from '@/lib/gameCatalog';

export interface LobbySettingsPanelProps {
  gameId: GameId;
  turnTimerSec: TurnTimerOption;
  gameConfig: unknown;
  isPublic?: boolean;
  onUpdateSettings: (payload: {
    gameId?: GameId;
    turnTimerSec?: TurnTimerOption;
    gameConfig?: unknown;
    isPublic?: boolean;
  }) => Promise<AckResponse> | void;
}

interface PendingSettings {
  gameId?: GameId;
  turnTimerSec?: TurnTimerOption;
  isPublic?: boolean;
  configPatch?: Record<string, unknown>;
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
      ? 'border-olive bg-olive text-onAccent shadow-sm'
      : 'border-terracotta bg-terracotta text-onAccent shadow-sm';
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

function RouletteRoundsControl({
  rounds,
  onChange,
}: {
  rounds: number;
  onChange: (rounds: number) => void;
}): JSX.Element {
  const [isCustom, setIsCustom] = useState(![5, 10, 20].includes(rounds));
  const [customValue, setCustomValue] = useState(String(rounds));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCustomValue(String(rounds));
    setIsCustom(![5, 10, 20].includes(rounds));
  }, [rounds]);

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
        {[5, 10, 20].map((value) => <OptionChip key={value} active={!isCustom && rounds === value} label={`${value} раундів`} onClick={() => { setIsCustom(false); setError(null); onChange(value); }} />)}
        <OptionChip active={isCustom} label="Своя кількість" onClick={() => setIsCustom(true)} />
      </div>
      {isCustom && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label className="text-xs font-semibold text-textMuted">
            Раунди (2–50)
            <input type="number" min={2} max={50} step={1} value={customValue} onChange={(event) => setCustomValue(event.currentTarget.value)} className="mt-1 h-9 w-28 rounded-lg border border-borderWarm bg-surface px-2 text-sm text-textPrimary" />
          </label>
          <button type="button" onClick={applyCustomRounds} className="h-9 rounded-lg bg-terracotta px-3 text-xs font-semibold text-onAccent">Застосувати</button>
        </div>
      )}
      {error && <p role="alert" className="mt-1 text-xs font-medium text-terracotta">{error}</p>}
    </div>
  );
}

function InvestigationLobbyChips({
  cfg,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}): JSX.Element {
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const targetScore = typeof cfg.targetScore === 'number' ? cfg.targetScore : 30;
  const caseTimerSec = typeof cfg.caseTimerSec === 'number' ? cfg.caseTimerSec : 0;
  const customCardsCount =
    typeof cfg.customCardsCount === 'number' ? cfg.customCardsCount : 0;
  const deckMode =
    cfg.deckMode === 'custom' || cfg.deckMode === 'mixed' ? cfg.deckMode : 'default';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-textMuted">Ціль:</span>
        {INVESTIGATION_TARGET_SCORE_OPTIONS.map((score) => (
          <OptionChip
            key={score}
            active={targetScore === score}
            tone="terracotta"
            label={score === 0 ? 'Вільна гра' : `До ${score} б.`}
            onClick={() => onPatchConfig({ targetScore: score })}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-textMuted">
          <Clock className="h-3.5 w-3.5" />
          На справу:
        </span>
        {INVESTIGATION_CASE_TIMER_OPTIONS.map((sec) => (
          <OptionChip
            key={sec}
            active={caseTimerSec === sec}
            label={sec === 0 ? 'Без таймера' : `${sec / 60} хв`}
            onClick={() => onPatchConfig({ caseTimerSec: sec })}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-textMuted">Колода:</span>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition',
            customCardsCount > 0
              ? 'border-olive bg-olive/15 text-olive hover:bg-olive hover:text-onAccent'
              : 'border-borderWarm bg-surface text-textPrimary hover:bg-table/70',
          )}
        >
          <FilePlus2 className="h-3.5 w-3.5" />
          {customCardsCount > 0 ? `Свої картки (${customCardsCount})` : 'Завантажити свої картки'}
        </button>

        {customCardsCount > 0 && (
          <>
            <OptionChip
              active={deckMode === 'custom'}
              label="Тільки свої"
              onClick={() => onPatchConfig({ deckMode: 'custom' })}
            />
            <OptionChip
              active={deckMode === 'mixed'}
              label="Базова + свої"
              onClick={() => onPatchConfig({ deckMode: 'mixed' })}
            />
            <button
              type="button"
              onClick={() => onPatchConfig({ deckMode: 'default', customCards: [] })}
              title="Очистити свої картки"
              className="inline-flex items-center gap-1 rounded-xl border border-borderWarm bg-surface px-2.5 py-1.5 text-xs font-semibold text-textMuted transition hover:text-terracotta"
            >
              <X className="h-3.5 w-3.5" />
              Скинути
            </button>
          </>
        )}
      </div>

      <InvestigationCustomDeckModal
        open={modalOpen}
        initialMode={deckMode}
        onClose={() => setModalOpen(false)}
        onApply={({ deckMode: nextMode, customCards }) =>
          onPatchConfig({ deckMode: nextMode, customCards })
        }
      />
    </div>
  );
}

function SmishnoLobbyChips({
  cfg,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}): JSX.Element {
  const mode = cfg.mode === 'fortune' ? 'fortune' : 'classic';
  const endMode: SmishnoEndMode =
    cfg.endMode === 'target_score' || cfg.endMode === 'black_limit' ? cfg.endMode : 'all_black';
  const targetScore = typeof cfg.targetScore === 'number' ? cfg.targetScore : 10;
  const blackCardLimit = typeof cfg.blackCardLimit === 'number' ? cfg.blackCardLimit : 15;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <OptionChip active={mode === 'classic'} tone="terracotta" label="Класична (3–10)" onClick={() => onPatchConfig({ mode: 'classic' })} />
        <OptionChip active={mode === 'fortune'} label="Гадання (1–10)" onClick={() => onPatchConfig({ mode: 'fortune' })} />
      </div>

      {mode === 'classic' && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-textMuted">Граємо:</span>
          <OptionChip active={endMode === 'all_black'} tone="terracotta" label="Вся колода" onClick={() => onPatchConfig({ endMode: 'all_black' })} />
          <OptionChip active={endMode === 'target_score'} label="До перемог" onClick={() => onPatchConfig({ endMode: 'target_score' })} />
          <OptionChip active={endMode === 'black_limit'} label="Ліміт чорних" onClick={() => onPatchConfig({ endMode: 'black_limit' })} />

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

  if (gameId === 'chess') {
    const isOwl = cfg.variant === 'owl';
    return (
      <div className="flex flex-wrap gap-2">
        <OptionChip active={!isOwl} tone="terracotta" label="Класичні 8×8" onClick={() => onPatchConfig({ variant: 'classic' })} />
        <OptionChip active={isOwl} label="Совині 16×16" onClick={() => onPatchConfig({ variant: 'owl' })} />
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

  if (gameId === 'tictactoe') {
    const isGomoku = cfg.variant === 'gomoku';
    return (
      <div className="flex flex-wrap gap-2">
        <OptionChip active={!isGomoku} tone="terracotta" label="Класичні 3×3" onClick={() => onPatchConfig({ variant: 'classic' })} />
        <OptionChip active={isGomoku} label="5 в ряд (15×15)" onClick={() => onPatchConfig({ variant: 'gomoku' })} />
      </div>
    );
  }

  if (gameId === 'smishno') {
    return <SmishnoLobbyChips cfg={cfg} onPatchConfig={onPatchConfig} />;
  }

  if (gameId === 'investigation') {
    return <InvestigationLobbyChips cfg={cfg} onPatchConfig={onPatchConfig} />;
  }

  if (gameId === 'durak') {
    const transferable = readBool(cfg, 'transferable');
    const deckSize = cfg.deckSize === 52 ? 52 : 36;
    const teamMode = readBool(cfg, 'teamMode');
    const neighborsOnly = readBool(cfg, 'neighborsOnly');
    const jokers = deckSize === 52 && readBool(cfg, 'jokers');

    return (
      <div className="flex flex-wrap gap-2">
        <OptionChip active={!transferable} tone="terracotta" label="Підкидний" onClick={() => onPatchConfig({ transferable: false })} />
        <OptionChip active={transferable} label="Перевідний" onClick={() => onPatchConfig({ transferable: true })} />
        {DURAK_DECK_SIZES.map((size) => (
          <OptionChip
            key={size}
            active={deckSize === size}
            tone="terracotta"
            label={size === 36 ? '36 карт' : '52 карти'}
            onClick={() =>
              onPatchConfig(size === 36 ? { deckSize: size, jokers: false } : { deckSize: size })
            }
          />
        ))}
        <OptionChip active={teamMode} label="2 на 2" onClick={() => onPatchConfig({ teamMode: !teamMode })} />
        <OptionChip active={neighborsOnly} label="Тільки сусіди" onClick={() => onPatchConfig({ neighborsOnly: !neighborsOnly })} />
        {deckSize === 52 && (
          <OptionChip active={jokers} label="2 Джокери" onClick={() => onPatchConfig({ jokers: !jokers })} />
        )}
      </div>
    );
  }

  if (gameId === 'uno') {
    const stacking = readBool(cfg, 'stacking', true);
    const sevenZero = readBool(cfg, 'sevenZero');
    const drawUntilPlayable = readBool(cfg, 'drawUntilPlayable');
    const jumpIn = readBool(cfg, 'jumpIn');

    return (
      <div className="flex flex-wrap gap-2">
        <OptionChip active={stacking} label="Складання +2/+4" onClick={() => onPatchConfig({ stacking: !stacking })} />
        <OptionChip active={sevenZero} label="Режим «7–0»" onClick={() => onPatchConfig({ sevenZero: !sevenZero })} />
        <OptionChip active={drawUntilPlayable} label="Тягни до придатної" onClick={() => onPatchConfig({ drawUntilPlayable: !drawUntilPlayable })} />
        <OptionChip active={jumpIn} label="Jump-In" onClick={() => onPatchConfig({ jumpIn: !jumpIn })} />
      </div>
    );
  }

  if (gameId === 'memory') {
    const boardSize =
      cfg.boardSize === '4x5' || cfg.boardSize === '6x6' ? cfg.boardSize : '4x4';
    const comboBonus = readBool(cfg, 'comboBonus', true);
    return (
      <div className="flex flex-wrap gap-2">
        <OptionChip
          active={boardSize === '4x4'}
          tone="terracotta"
          label="4×4 (8 пар)"
          onClick={() => onPatchConfig({ boardSize: '4x4' })}
        />
        <OptionChip
          active={boardSize === '4x5'}
          tone="terracotta"
          label="4×5 (10 пар)"
          onClick={() => onPatchConfig({ boardSize: '4x5' })}
        />
        <OptionChip
          active={boardSize === '6x6'}
          tone="terracotta"
          label="6×6 (18 пар)"
          onClick={() => onPatchConfig({ boardSize: '6x6' })}
        />
        <OptionChip
          active={comboBonus}
          label="Комбо-бонус"
          onClick={() => onPatchConfig({ comboBonus: !comboBonus })}
        />
      </div>
    );
  }

  if (gameId === 'roulette') {
    const rounds = typeof cfg.rounds === 'number' ? cfg.rounds : 10;
    return <RouletteRoundsControl rounds={rounds} onChange={(value) => onPatchConfig({ rounds: value })} />;
  }

  return null;
}

function LobbyGameSelector({
  gameId,
  onSelectGame,
}: {
  gameId: GameId;
  onSelectGame: (id: GameId) => void;
}): JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const currentGame = CATALOG_GAMES[gameId];

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-borderWarm bg-surface px-3 py-2 text-left transition hover:bg-table/60"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 text-xs font-semibold text-textMuted">Гра кімнати:</span>
          <AdaptiveImage
            src={GAME_ICON_SRC[gameId]}
            alt=""
            width={20}
            height={20}
            sizes="20px"
            className="h-5 w-5 shrink-0 rounded-md bg-canvas/70 object-contain"
          />
          <span className="truncate text-xs font-semibold text-textPrimary">
            {currentGame.titleUk}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-textMuted">
          <span>{isOpen ? 'Згорнути' : 'Змінити'}</span>
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-textMuted transition-transform duration-200',
              isOpen && 'rotate-180',
            )}
          />
        </div>
      </button>

      {isOpen && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {CATALOG_GAME_ORDER.map((id) => {
            const active = gameId === id;
            const item = CATALOG_GAMES[id];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  if (!active) onSelectGame(id);
                  setIsOpen(false);
                }}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition',
                  active
                    ? 'border-terracotta bg-terracotta text-onAccent shadow-sm'
                    : 'border-borderWarm bg-surface text-textPrimary hover:bg-table/70',
                )}
              >
                <AdaptiveImage
                  src={GAME_ICON_SRC[id]}
                  alt=""
                  width={20}
                  height={20}
                  sizes="20px"
                  className="h-5 w-5 rounded-md bg-canvas/70 object-contain"
                />
                <span>{item.titleUk}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function LobbySettingsPanel({
  gameId,
  turnTimerSec,
  gameConfig,
  isPublic = false,
  onUpdateSettings,
}: LobbySettingsPanelProps): JSX.Element {
  const [pending, setPending] = useState<PendingSettings>({});
  const requestSeqRef = useRef<number>(0);

  useEffect(() => {
    setPending({});
  }, [gameId, turnTimerSec, gameConfig, isPublic]);

  const effectiveGameId = pending.gameId ?? gameId;
  const effectiveTurnTimerSec = pending.turnTimerSec ?? turnTimerSec;
  const effectiveIsPublic = pending.isPublic ?? isPublic;
  const effectiveConfig =
    pending.gameId !== undefined && pending.gameId !== gameId
      ? (pending.configPatch ?? {})
      : { ...asRecord(gameConfig), ...pending.configPatch };

  const applySettings = (payload: {
    gameId?: GameId;
    turnTimerSec?: TurnTimerOption;
    gameConfig?: Record<string, unknown>;
    isPublic?: boolean;
  }): void => {
    requestSeqRef.current += 1;
    const seq = requestSeqRef.current;

    setPending((prev) => {
      if (payload.gameId !== undefined && payload.gameId !== gameId) {
        return {
          ...prev,
          gameId: payload.gameId,
          configPatch: payload.gameConfig,
        };
      }
      return {
        ...prev,
        ...(payload.turnTimerSec !== undefined ? { turnTimerSec: payload.turnTimerSec } : {}),
        ...(payload.isPublic !== undefined ? { isPublic: payload.isPublic } : {}),
        ...(payload.gameConfig !== undefined
          ? { configPatch: { ...prev.configPatch, ...payload.gameConfig } }
          : {}),
      };
    });

    const result = onUpdateSettings(payload);
    if (result && typeof result.then === 'function') {
      void result.then((ack) => {
        if (!ack.ok && requestSeqRef.current === seq) {
          setPending({});
        }
      });
    }
  };

  const modeChips = GameModeChips({
    gameId: effectiveGameId,
    gameConfig: effectiveConfig,
    onPatchConfig: (nextConfig) => applySettings({ gameConfig: nextConfig }),
  });

  return (
    <div className="mt-4 space-y-3 rounded-2xl border border-borderWarm bg-canvas/75 px-4 py-3.5">
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-textMuted">
        <SlidersHorizontal className="h-3.5 w-3.5 text-terracotta" />
        <span>Налаштування кімнати</span>
      </div>

      <LobbyGameSelector
        gameId={effectiveGameId}
        onSelectGame={(nextGameId) =>
          applySettings(
            nextGameId === 'investigation'
              ? { gameId: nextGameId, turnTimerSec: 0 }
              : { gameId: nextGameId },
          )
        }
      />

      {modeChips}

      {effectiveGameId !== 'investigation' && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-textMuted">
            <Clock className="h-3.5 w-3.5" />
            Таймер:
          </span>
          {TURN_TIMER_OPTIONS.map((option) => (
            <OptionChip
              key={option}
              active={effectiveTurnTimerSec === option}
              tone="terracotta"
              label={formatTurnTimerLabel(option)}
              onClick={() => applySettings({ turnTimerSec: option })}
            />
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-borderWarm/70 pt-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-textMuted">
          {effectiveIsPublic ? (
            <Globe className="h-3.5 w-3.5 text-olive" />
          ) : (
            <Lock className="h-3.5 w-3.5" />
          )}
          {effectiveIsPublic ? 'Відкрита кімната (видна на головній)' : 'Приватна кімната (лише за кодом)'}
        </span>
        <OptionChip
          active={effectiveIsPublic}
          tone="olive"
          label={effectiveIsPublic ? 'Відкрита' : 'Зробити відкритою'}
          onClick={() => applySettings({ isPublic: !effectiveIsPublic })}
        />
      </div>
    </div>
  );
}
