'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Globe, SlidersHorizontal, X } from 'lucide-react';
import {
  DURAK_DECK_SIZES,
  INVESTIGATION_CASE_TIMER_OPTIONS,
  INVESTIGATION_TARGET_SCORE_OPTIONS,
  NicknameSchema,
  SMISHNO_BLACK_LIMIT_OPTIONS,
  SMISHNO_TARGET_SCORE_OPTIONS,
  TETRIS_START_LEVELS,
  TURN_TIMER_OPTIONS,
  type BackgammonVariant,
  type ChessVariant,
  type DiceGameMode,
  type DurakCheatPenalty,
  type DurakDeckSize,
  type GameId,
  type InvestigationCaseTimerSec,
  type InvestigationTargetScore,
  type MemoryBoardSize,
  type SmishnoEndMode,
  type SmishnoMode,
  type TetrisMode,
  type TetrisStartLevel,
  type TicTacToeVariant,
  type TurnTimerOption,
  type YahtzeeVariant,
} from '@boardgame/shared';
import { useAuth } from '@/components/auth/AuthProvider';
import { ProfileNicknameField } from '@/components/auth/ProfileNicknameField';
import { cn } from '@/lib/cn';
import { CATALOG_GAMES, formatTurnTimerLabel, type CatalogGameItem } from '@/lib/gameCatalog';
import { getStoredNickname } from '@/lib/session';
import { createRoomViaSocket } from '@/lib/socketClient';

export interface CreateRoomModalProps {
  gameId: GameId | null;
  onClose: () => void;
}

interface ModeOptionsState {
  giveaway: boolean;
  chessVariant: ChessVariant;
  backgammonVariant: BackgammonVariant;
  transferable: boolean;
  deckSize: DurakDeckSize;
  teamMode: boolean;
  neighborsOnly: boolean;
  jokers: boolean;
  cheatMode: boolean;
  cheatPenalty: DurakCheatPenalty;
  stacking: boolean;
  sevenZero: boolean;
  drawUntilPlayable: boolean;
  jumpIn: boolean;
  rouletteRounds: number;
  customRouletteRounds: boolean;
  smishnoMode: SmishnoMode;
  smishnoEndMode: SmishnoEndMode;
  smishnoTargetScore: number;
  smishnoBlackLimit: number;
  investigationTargetScore: InvestigationTargetScore;
  investigationCaseTimerSec: InvestigationCaseTimerSec;
  memoryBoardSize: MemoryBoardSize;
  memoryComboBonus: boolean;
  tictactoeVariant: TicTacToeVariant;
  yahtzeeVariant: YahtzeeVariant;
  yahtzeeBonus: boolean;
  diceGameMode: DiceGameMode;
  kregRounds: number;
  customKregRounds: boolean;
  reversiAnti: boolean;
  cornersDiagonal: boolean;
  tetrisMode: TetrisMode;
  tetrisStartLevel: TetrisStartLevel;
}

const DEFAULT_MODE_OPTIONS: ModeOptionsState = {
  giveaway: false,
  chessVariant: 'classic',
  backgammonVariant: 'short',
  transferable: false,
  deckSize: 36,
  teamMode: false,
  neighborsOnly: false,
  jokers: false,
  cheatMode: false,
  cheatPenalty: 'return',
  stacking: true,
  sevenZero: false,
  drawUntilPlayable: false,
  jumpIn: false,
  rouletteRounds: 10,
  customRouletteRounds: false,
  smishnoMode: 'classic',
  smishnoEndMode: 'all_black',
  smishnoTargetScore: 10,
  smishnoBlackLimit: 15,
  investigationTargetScore: 30,
  investigationCaseTimerSec: 0,
  memoryBoardSize: '4x4',
  memoryComboBonus: true,
  tictactoeVariant: 'classic',
  yahtzeeVariant: 'classic',
  yahtzeeBonus: true,
  diceGameMode: 'yahtzee',
  kregRounds: 5,
  customKregRounds: false,
  reversiAnti: false,
  cornersDiagonal: false,
  tetrisMode: 'marathon',
  tetrisStartLevel: 1,
};

function ModeChip({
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
        'rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:text-sm',
        active ? activeStyle : 'border-borderWarm bg-canvas/70 text-textPrimary hover:bg-table/70',
      )}
    >
      {label}
    </button>
  );
}

function SmishnoModeSelectors({
  opts,
  onPatch,
}: {
  opts: ModeOptionsState;
  onPatch: (patch: Partial<ModeOptionsState>) => void;
}): JSX.Element {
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

function GameModeSelectors({
  gameId,
  opts,
  onPatch,
}: {
  gameId: GameId;
  opts: ModeOptionsState;
  onPatch: (patch: Partial<ModeOptionsState>) => void;
}): JSX.Element | null {
  if (gameId === 'checkers') {
    return (
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Режим гри
        </span>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ModeChip active={!opts.giveaway} tone="terracotta" label="Класичні" onClick={() => onPatch({ giveaway: false })} />
          <ModeChip active={opts.giveaway} tone="olive" label="Піддавки" onClick={() => onPatch({ giveaway: true })} />
        </div>
      </div>
    );
  }
  if (gameId === 'durak') {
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
                  onPatch(
                    size === 36
                      ? { deckSize: 36, jokers: false }
                      : { deckSize: 52 },
                  )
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
  if (gameId === 'uno') {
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
  if (gameId === 'chess') {
    return (
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Режим шахів
        </span>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ModeChip
            active={opts.chessVariant === 'classic'}
            tone="terracotta"
            label="Класичні 8×8"
            onClick={() => onPatch({ chessVariant: 'classic' })}
          />
          <ModeChip
            active={opts.chessVariant === 'owl'}
            tone="olive"
            label="Совині 16×16"
            onClick={() => onPatch({ chessVariant: 'owl' })}
          />
        </div>
      </div>
    );
  }
  if (gameId === 'backgammon') {
    return (
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Різновид нардів
        </span>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ModeChip
            active={opts.backgammonVariant === 'short'}
            tone="terracotta"
            label="Короткі"
            onClick={() => onPatch({ backgammonVariant: 'short' })}
          />
          <ModeChip
            active={opts.backgammonVariant === 'long'}
            tone="olive"
            label="Довгі"
            onClick={() => onPatch({ backgammonVariant: 'long' })}
          />
        </div>
      </div>
    );
  }
  if (gameId === 'roulette') {
    return (
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Кількість раундів
        </span>
        <div className="mt-2 flex flex-wrap gap-2">
          {[5, 10, 20].map((rounds) => <ModeChip key={rounds} active={!opts.customRouletteRounds && opts.rouletteRounds === rounds} label={`${rounds} раундів`} onClick={() => onPatch({ rouletteRounds: rounds, customRouletteRounds: false })} />)}
          <ModeChip active={opts.customRouletteRounds} label="Своя кількість" onClick={() => onPatch({ customRouletteRounds: true })} />
        </div>
        {opts.customRouletteRounds && (
          <label className="mt-3 block text-xs font-semibold text-textMuted">
            Введіть від 2 до 50 раундів
            <input type="number" min={2} max={50} step={1} value={Number.isFinite(opts.rouletteRounds) ? opts.rouletteRounds : ''} onChange={(event) => onPatch({ rouletteRounds: event.currentTarget.valueAsNumber })} className="mt-1 h-10 w-full rounded-xl border border-borderWarm bg-surface px-3 text-sm text-textPrimary" />
          </label>
        )}
      </div>
    );
  }
  if (gameId === 'smishno') {
    return <SmishnoModeSelectors opts={opts} onPatch={onPatch} />;
  }
  if (gameId === 'memory') {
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
  if (gameId === 'investigation') {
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
  if (gameId === 'tictactoe') {
    return (
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Режим поля
        </span>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ModeChip
            active={opts.tictactoeVariant === 'classic'}
            tone="terracotta"
            label="Класичні 3×3"
            onClick={() => onPatch({ tictactoeVariant: 'classic' })}
          />
          <ModeChip
            active={opts.tictactoeVariant === 'gomoku'}
            tone="olive"
            label="5 в ряд (15×15)"
            onClick={() => onPatch({ tictactoeVariant: 'gomoku' })}
          />
        </div>
      </div>
    );
  }
  if (gameId === 'yahtzee') {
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
            <div>
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Кількість раундів
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {[5, 10].map((rounds) => <ModeChip key={rounds} active={!opts.customKregRounds && opts.kregRounds === rounds} label={`${rounds} раундів`} onClick={() => onPatch({ kregRounds: rounds, customKregRounds: false })} />)}
                <ModeChip active={opts.customKregRounds} label="Своя кількість" onClick={() => onPatch({ customKregRounds: true })} />
              </div>
              {opts.customKregRounds && (
                <label className="mt-3 block text-xs font-semibold text-textMuted">
                  Введіть від 2 до 50 раундів
                  <input type="number" min={2} max={50} step={1} value={Number.isFinite(opts.kregRounds) ? opts.kregRounds : ''} onChange={(event) => onPatch({ kregRounds: event.currentTarget.valueAsNumber })} className="mt-1 h-10 w-full rounded-xl border border-borderWarm bg-surface px-3 text-sm text-textPrimary" />
                </label>
              )}
            </div>
            <p className="text-xs leading-relaxed text-textMuted">3 кубики · один повторний кидок із фіксацією потрібних кубиків.</p>
          </div>
        )}
      </div>
    );
  }
  if (gameId === 'reversi') {
    return (
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Режим гри
        </span>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ModeChip
            active={!opts.reversiAnti}
            tone="terracotta"
            label="Класичне"
            onClick={() => onPatch({ reversiAnti: false })}
          />
          <ModeChip
            active={opts.reversiAnti}
            tone="olive"
            label="Антиреверсі"
            onClick={() => onPatch({ reversiAnti: true })}
          />
        </div>
      </div>
    );
  }
  if (gameId === 'corners') {
    return (
      <div>
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Режим гри
        </span>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <ModeChip
            active={!opts.cornersDiagonal}
            tone="terracotta"
            label="Класичні"
            onClick={() => onPatch({ cornersDiagonal: false })}
          />
          <ModeChip
            active={opts.cornersDiagonal}
            tone="olive"
            label="З діагоналями"
            onClick={() => onPatch({ cornersDiagonal: true })}
          />
        </div>
      </div>
    );
  }
  if (gameId === 'tetris') {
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
  return null;
}

function buildGameConfig(gameId: GameId, o: ModeOptionsState): Record<string, unknown> | undefined {
  if (gameId === 'checkers') return { giveaway: o.giveaway };
  if (gameId === 'chess') return { variant: o.chessVariant };
  if (gameId === 'backgammon') return { variant: o.backgammonVariant };
  if (gameId === 'tictactoe') return { variant: o.tictactoeVariant };
  if (gameId === 'reversi') return { anti: o.reversiAnti };
  if (gameId === 'corners') return { diagonal: o.cornersDiagonal };
  if (gameId === 'tetris') {
    return { mode: o.tetrisMode, startLevel: o.tetrisStartLevel };
  }
  if (gameId === 'yahtzee') {
    return {
      gameMode: o.diceGameMode,
      ...(o.diceGameMode === 'kreg' ? { rounds: o.kregRounds } : {}),
      variant: o.yahtzeeVariant,
      yahtzeeBonus: o.yahtzeeBonus,
    };
  }
  if (gameId === 'smishno') {
    return {
      mode: o.smishnoMode,
      endMode: o.smishnoEndMode,
      targetScore: o.smishnoTargetScore,
      blackCardLimit: o.smishnoBlackLimit,
    };
  }
  if (gameId === 'durak') {
    return {
      transferable: o.transferable,
      deckSize: o.deckSize,
      teamMode: o.teamMode,
      neighborsOnly: o.neighborsOnly,
      jokers: o.deckSize === 52 ? o.jokers : false,
      cheatMode: o.cheatMode,
      cheatPenalty: o.cheatMode ? o.cheatPenalty : 'return',
    };
  }
  if (gameId === 'uno') {
    return {
      stacking: o.stacking,
      sevenZero: o.sevenZero,
      drawUntilPlayable: o.drawUntilPlayable,
      jumpIn: o.jumpIn,
    };
  }
  if (gameId === 'roulette') return { rounds: o.rouletteRounds };
  if (gameId === 'memory') {
    return {
      boardSize: o.memoryBoardSize,
      comboBonus: o.memoryComboBonus,
    };
  }
  if (gameId === 'investigation') {
    return {
      targetScore: o.investigationTargetScore,
      caseTimerSec: o.investigationCaseTimerSec,
    };
  }
  return undefined;
}

function CreateRoomDialogCard({ game, onClose }: { game: CatalogGameItem; onClose: () => void }): JSX.Element {
  const router = useRouter();
  const { profile } = useAuth();
  const [nickname, setNickname] = useState<string>(
    () => profile?.displayName ?? getStoredNickname(),
  );
  const [turnTimerSec, setTurnTimerSec] = useState<TurnTimerOption>(60);
  const [isPublic, setIsPublic] = useState<boolean>(false);
  const [opts, setOpts] = useState<ModeOptionsState>(DEFAULT_MODE_OPTIONS);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorUk, setErrorUk] = useState<string | null>(null);

  useEffect(() => {
    setNickname(profile?.displayName ?? getStoredNickname());
    setOpts(DEFAULT_MODE_OPTIONS);
    setIsPublic(false);
    setErrorUk(null);
    setIsSubmitting(false);
  }, [game.id, profile?.displayName]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (isSubmitting) return;
    const parsedNick = NicknameSchema.safeParse(nickname);
    if (!parsedNick.success) {
      setErrorUk(parsedNick.error.issues[0]?.message ?? 'Введіть нікнейм');
      return;
    }
    if (game.id === 'roulette' && (!Number.isInteger(opts.rouletteRounds) || opts.rouletteRounds < 2 || opts.rouletteRounds > 50)) {
      setErrorUk('Кількість раундів має бути цілим числом від 2 до 50');
      return;
    }
    if (game.id === 'yahtzee' && opts.diceGameMode === 'kreg' && (!Number.isInteger(opts.kregRounds) || opts.kregRounds < 2 || opts.kregRounds > 50)) {
      setErrorUk('Кількість раундів Креґу має бути цілим числом від 2 до 50');
      return;
    }
    setErrorUk(null);
    setIsSubmitting(true);
    const gameConfig = buildGameConfig(game.id, opts);
    const res = await createRoomViaSocket({
      nickname: parsedNick.data,
      gameId: game.id,
      turnTimerSec: game.id === 'investigation' || game.id === 'tetris' ? 0 : turnTimerSec,
      ...(isPublic ? { isPublic: true } : {}),
      ...(gameConfig ? { gameConfig } : {}),
    });
    if (!res.ok) {
      setIsSubmitting(false);
      setErrorUk(res.errorUk);
      return;
    }
    router.push(`/room/${res.code}`);
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-room-title"
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onClick={(e) => e.stopPropagation()}
      className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-borderWarm bg-surface p-6 shadow-[0_24px_60px_-15px_rgba(58,44,32,0.3)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.65)] sm:p-7"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 id="create-room-title" className="font-serif text-2xl font-semibold text-textPrimary">
              {game.titleUk}
            </h2>
            <span className="rounded-lg border border-borderWarm bg-canvas px-2.5 py-0.5 text-xs font-semibold text-textMuted">
              {game.playersPillUk}
            </span>
          </div>
          <p className="mt-1 text-sm text-textMuted">{game.summaryUk}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Закрити вікно" className="rounded-xl p-1.5 text-textMuted transition hover:bg-table hover:text-textPrimary">
          <X className="h-5 w-5" />
        </button>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
        <ProfileNicknameField
          id="creator-nickname"
          label="Ваш нікнейм за столом"
          placeholder="Наприклад, Олена"
          nickname={nickname}
          profile={profile}
          onChange={setNickname}
        />

        <GameModeSelectors gameId={game.id} opts={opts} onPatch={(p) => setOpts((prev) => ({ ...prev, ...p }))} />

        {game.id !== 'investigation' && game.id !== 'tetris' && (
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
              <Clock className="h-3.5 w-3.5" />
              Таймер на хід
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TURN_TIMER_OPTIONS.map((option) => (
                <ModeChip key={option} active={turnTimerSec === option} tone="terracotta" label={formatTurnTimerLabel(option)} onClick={() => setTurnTimerSec(option)} />
              ))}
            </div>
          </div>
        )}

        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-borderWarm bg-canvas/65 px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <Globe className="h-4 w-4 shrink-0 text-olive" />
            <div>
              <span className="block text-xs font-semibold text-textPrimary">
                Відкрита кімната
              </span>
              <span className="block text-[11px] text-textMuted">
                Показувати лобі у списку на головній
              </span>
            </div>
          </div>
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="h-4 w-4 rounded border-borderWarm accent-olive"
          />
        </label>

        {errorUk && (
          <p className="rounded-xl border border-terracotta/30 bg-terracotta/10 px-3.5 py-2 text-xs font-medium text-terracotta">
            {errorUk}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-xl bg-terracotta py-3.5 text-sm font-semibold text-onAccent shadow-[0_4px_14px_rgba(196,93,62,0.28)] transition hover:bg-terracottaHover disabled:cursor-not-allowed disabled:opacity-65 sm:text-base"
        >
          {isSubmitting ? 'Створюємо кімнату…' : 'Створити та увійти'}
        </button>
      </form>
    </motion.div>
  );
}

export function CreateRoomModal({ gameId, onClose }: CreateRoomModalProps): JSX.Element {
  const game = gameId ? CATALOG_GAMES[gameId] : null;
  return (
    <AnimatePresence>
      {game && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1E14]/45 p-4 backdrop-blur-[2px] dark:bg-black/65"
        >
          <CreateRoomDialogCard game={game} onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
