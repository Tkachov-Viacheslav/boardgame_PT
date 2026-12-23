'use client';

import { useEffect, useState } from 'react';
import {
  DURAK_DECK_SIZES,
  INVESTIGATION_CASE_TIMER_OPTIONS,
  INVESTIGATION_TARGET_SCORE_OPTIONS,
  MATHBLITZ_DIFFICULTIES,
  MATHBLITZ_ROUND_OPTIONS,
  MATHBLITZ_SPRINT_OPTIONS,
  MATHBLITZ_TOPICS,
  SMISHNO_BLACK_LIMIT_OPTIONS,
  SMISHNO_TARGET_SCORE_OPTIONS,
  TETRIS_START_LEVELS,
  type GameId,
  type MathBlitzDifficulty,
  type MathBlitzTopic,
  type SmishnoEndMode,
} from '@boardgame/shared';
import { Clock, FilePlus2, X } from 'lucide-react';
import { InvestigationCustomDeckModal } from '@/components/room/InvestigationCustomDeckModal';
import { cn } from '@/lib/cn';
import { OptionChip } from './OptionChip';

const ROULETTE_ROUND_PRESETS = [5, 10, 20] as const;
const KREG_ROUND_PRESETS = [5, 10] as const;

export function asConfigRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function readBool(cfg: Record<string, unknown>, key: string, fallback = false): boolean {
  return typeof cfg[key] === 'boolean' ? (cfg[key] as boolean) : fallback;
}

function RouletteRoundsControl({
  rounds,
  onChange,
  presets = ROULETTE_ROUND_PRESETS,
}: {
  rounds: number;
  onChange: (rounds: number) => void;
  presets?: readonly number[];
}): JSX.Element {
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

function InvestigationModeChips({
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

function SmishnoModeChips({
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

const MATHBLITZ_DIFFICULTY_LABELS: Record<MathBlitzDifficulty, string> = {
  easy: 'Легкий',
  medium: 'Середній',
  hard: 'Складний',
  progressive: 'Прогресивний',
};

const MATHBLITZ_TOPIC_LABELS: Record<MathBlitzTopic, string> = {
  addSub: '+ / −',
  mulDiv: '× / ÷',
  brackets: 'Дужки',
  powersRoots: 'x² / √',
  equations: 'Рівняння ?',
  sequences: 'Послідовності',
  percentages: 'Відсотки %',
  comparison: 'Порівняння (< = >)',
  trueFalse: 'Правда / хиба',
};

function readMathBlitzTopics(value: unknown): MathBlitzTopic[] {
  if (!Array.isArray(value)) return [];
  const valid = new Set<string>(MATHBLITZ_TOPICS);
  return value.filter((item): item is MathBlitzTopic => typeof item === 'string' && valid.has(item));
}

function MathBlitzModeChips({
  cfg,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}): JSX.Element {
  const mode =
    cfg.mode === 'sprint' || cfg.mode === 'endless' ? cfg.mode : 'rounds';
  const difficulty: MathBlitzDifficulty =
    cfg.difficulty === 'easy' ||
    cfg.difficulty === 'hard' ||
    cfg.difficulty === 'progressive'
      ? cfg.difficulty
      : 'medium';
  const totalRounds =
    cfg.totalRounds === 15 || cfg.totalRounds === 20 ? cfg.totalRounds : 10;
  const sprintDurationSec =
    cfg.sprintDurationSec === 45 || cfg.sprintDurationSec === 90
      ? cfg.sprintDurationSec
      : 60;
  const selectedTopics = readMathBlitzTopics(cfg.topics);

  const toggleTopic = (topic: MathBlitzTopic): void => {
    const exists = selectedTopics.includes(topic);
    const next = exists
      ? selectedTopics.filter((item) => item !== topic)
      : [...selectedTopics, topic];
    onPatchConfig({ topics: next });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-textMuted">Режим:</span>
        <OptionChip
          active={mode === 'rounds'}
          tone="terracotta"
          label="Хто перший (раунди)"
          onClick={() => onPatchConfig({ mode: 'rounds' })}
        />
        <OptionChip
          active={mode === 'sprint'}
          label="Спринт на час"
          onClick={() => onPatchConfig({ mode: 'sprint' })}
        />
        <OptionChip
          active={mode === 'endless'}
          label="Безкінечно"
          onClick={() => onPatchConfig({ mode: 'endless' })}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-textMuted">Складність:</span>
        {MATHBLITZ_DIFFICULTIES.map((diff) => (
          <OptionChip
            key={diff}
            active={difficulty === diff}
            tone="terracotta"
            label={MATHBLITZ_DIFFICULTY_LABELS[diff]}
            onClick={() => onPatchConfig({ difficulty: diff })}
          />
        ))}
      </div>

      {mode === 'rounds' ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-textMuted">Раунди:</span>
          {MATHBLITZ_ROUND_OPTIONS.map((count) => (
            <OptionChip
              key={count}
              active={totalRounds === count}
              label={`${count} раундів`}
              onClick={() => onPatchConfig({ totalRounds: count })}
            />
          ))}
        </div>
      ) : mode === 'sprint' ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-textMuted">
            <Clock className="h-3.5 w-3.5" />
            Спринт:
          </span>
          {MATHBLITZ_SPRINT_OPTIONS.map((sec) => (
            <OptionChip
              key={sec}
              active={sprintDurationSec === sec}
              label={`${sec} с`}
              onClick={() => onPatchConfig({ sprintDurationSec: sec })}
            />
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold text-textMuted">Операції:</span>
        <OptionChip
          active={selectedTopics.length === 0}
          tone="terracotta"
          label="Авто"
          onClick={() => onPatchConfig({ topics: [] })}
        />
        {MATHBLITZ_TOPICS.map((topic) => (
          <OptionChip
            key={topic}
            active={selectedTopics.includes(topic)}
            label={MATHBLITZ_TOPIC_LABELS[topic]}
            onClick={() => toggleTopic(topic)}
          />
        ))}
      </div>
    </div>
  );
}

export interface GameModeChipsProps {
  gameId: GameId;
  gameConfig: unknown;
  tournamentMode?: boolean;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}

export function GameModeChips({
  gameId,
  gameConfig,
  tournamentMode = false,
  onPatchConfig,
}: GameModeChipsProps): JSX.Element | null {
  const cfg = asConfigRecord(gameConfig);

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
    return <SmishnoModeChips cfg={cfg} onPatchConfig={onPatchConfig} />;
  }

  if (gameId === 'investigation') {
    return <InvestigationModeChips cfg={cfg} onPatchConfig={onPatchConfig} />;
  }

  if (gameId === 'durak') {
    const transferable = readBool(cfg, 'transferable');
    const deckSize = cfg.deckSize === 52 ? 52 : 36;
    const teamMode = readBool(cfg, 'teamMode');
    const neighborsOnly = readBool(cfg, 'neighborsOnly');
    const jokers = deckSize === 52 && readBool(cfg, 'jokers');
    const cheatMode = readBool(cfg, 'cheatMode');
    const cheatPenalty = cfg.cheatPenalty === 'take_table' ? 'take_table' : 'return';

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
        {!tournamentMode && (
          <>
            <OptionChip active={teamMode} label="2 на 2" onClick={() => onPatchConfig({ teamMode: !teamMode })} />
            <OptionChip active={neighborsOnly} label="Тільки сусіди" onClick={() => onPatchConfig({ neighborsOnly: !neighborsOnly })} />
          </>
        )}
        {deckSize === 52 && (
          <OptionChip active={jokers} label="2 Джокери" onClick={() => onPatchConfig({ jokers: !jokers })} />
        )}
        <OptionChip
          active={cheatMode}
          label="З хитрощами"
          onClick={() => onPatchConfig({ cheatMode: !cheatMode })}
        />
        {cheatMode && (
          <>
            <OptionChip
              active={cheatPenalty === 'return'}
              tone="terracotta"
              label="Повернення карти"
              onClick={() => onPatchConfig({ cheatPenalty: 'return' })}
            />
            <OptionChip
              active={cheatPenalty === 'take_table'}
              tone="terracotta"
              label="Забрати стіл"
              onClick={() => onPatchConfig({ cheatPenalty: 'take_table' })}
            />
          </>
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
        <OptionChip active={boardSize === '4x4'} tone="terracotta" label="4×4 (8 пар)" onClick={() => onPatchConfig({ boardSize: '4x4' })} />
        <OptionChip active={boardSize === '4x5'} tone="terracotta" label="4×5 (10 пар)" onClick={() => onPatchConfig({ boardSize: '4x5' })} />
        <OptionChip active={boardSize === '6x6'} tone="terracotta" label="6×6 (18 пар)" onClick={() => onPatchConfig({ boardSize: '6x6' })} />
        <OptionChip active={comboBonus} label="Комбо-бонус" onClick={() => onPatchConfig({ comboBonus: !comboBonus })} />
      </div>
    );
  }

  if (gameId === 'roulette') {
    const rounds = typeof cfg.rounds === 'number' ? cfg.rounds : 10;
    return <RouletteRoundsControl rounds={rounds} onChange={(value) => onPatchConfig({ rounds: value })} />;
  }

  if (gameId === 'mathblitz') {
    return <MathBlitzModeChips cfg={cfg} onPatchConfig={onPatchConfig} />;
  }

  if (gameId === 'yahtzee') {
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
          <RouletteRoundsControl
            rounds={typeof cfg.rounds === 'number' ? cfg.rounds : 5}
            presets={KREG_ROUND_PRESETS}
            onChange={(rounds) => onPatchConfig({ rounds })}
          />
        )}
      </div>
    );
  }

  if (gameId === 'reversi') {
    const anti = readBool(cfg, 'anti');
    return (
      <div className="flex flex-wrap gap-2">
        <OptionChip active={!anti} tone="terracotta" label="Класичне" onClick={() => onPatchConfig({ anti: false })} />
        <OptionChip active={anti} label="Антиреверсі" onClick={() => onPatchConfig({ anti: true })} />
      </div>
    );
  }

  if (gameId === 'corners') {
    const diagonal = readBool(cfg, 'diagonal');
    return (
      <div className="flex flex-wrap gap-2">
        <OptionChip active={!diagonal} tone="terracotta" label="Класичні" onClick={() => onPatchConfig({ diagonal: false })} />
        <OptionChip active={diagonal} label="З діагоналями" onClick={() => onPatchConfig({ diagonal: true })} />
      </div>
    );
  }

  if (gameId === 'tetris') {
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

  return null;
}
