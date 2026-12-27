'use client';

import {
  YAHTZEE_CATEGORY_HINTS_UK,
  YAHTZEE_CATEGORY_LABELS_UK,
  YAHTZEE_LOWER_CATEGORIES,
  YAHTZEE_UPPER_BONUS_SCORE,
  YAHTZEE_UPPER_BONUS_THRESHOLD,
  YAHTZEE_UPPER_CATEGORIES,
  type YahtzeeCategory,
  type YahtzeeLastScoredAction,
  type YahtzeePlayerState,
} from '@boardgame/shared';
import { Target } from 'lucide-react';
import { cn } from '@/lib/cn';
import { YahtzeeCategoryIcon } from '../YahtzeeCategoryIcon';
import { ScoreActionButton } from './ScoreActionButton';

export interface DesktopTwoPlayerSheetProps {
  orderedPlayers: readonly YahtzeePlayerState[];
  activePlayerId: string | null;
  selfPlayerId: string;
  orderedTarget: YahtzeeCategory | null;
  canScore: boolean;
  allowedSet: ReadonlySet<YahtzeeCategory>;
  potentialScores: Readonly<Partial<Record<YahtzeeCategory, number>>>;
  maxPositivePotential: number;
  confirmZeroCat: YahtzeeCategory | null;
  lastScored: YahtzeeLastScoredAction | null;
  yahtzeeBonusEnabled: boolean;
  onHoverCategory: (category: YahtzeeCategory | null) => void;
  onCategoryClick: (category: YahtzeeCategory, potential: number) => void;
}

function DesktopCategoryRow({
  cat,
  orderedPlayers,
  selfPlayerId,
  orderedTarget,
  canScore,
  allowedSet,
  potentialScores,
  maxPositivePotential,
  confirmZeroCat,
  lastScored,
  onHoverCategory,
  onCategoryClick,
}: {
  cat: YahtzeeCategory;
  orderedPlayers: readonly YahtzeePlayerState[];
  selfPlayerId: string;
  orderedTarget: YahtzeeCategory | null;
  canScore: boolean;
  allowedSet: ReadonlySet<YahtzeeCategory>;
  potentialScores: Readonly<Partial<Record<YahtzeeCategory, number>>>;
  maxPositivePotential: number;
  confirmZeroCat: YahtzeeCategory | null;
  lastScored: YahtzeeLastScoredAction | null;
  onHoverCategory: (category: YahtzeeCategory | null) => void;
  onCategoryClick: (category: YahtzeeCategory, potential: number) => void;
}): React.JSX.Element {
  return (
    <div
      onMouseEnter={() => onHoverCategory(cat)}
      onMouseLeave={() => onHoverCategory(null)}
      className={cn(
        'flex items-center justify-between gap-2 px-3 py-1.5 transition-colors hover:bg-canvas/55',
        orderedTarget === cat && 'bg-terracotta/[0.06]',
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <YahtzeeCategoryIcon category={cat} />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold text-textPrimary">
              {YAHTZEE_CATEGORY_LABELS_UK[cat]}
            </span>
            {orderedTarget === cat && (
              <span className="inline-flex items-center gap-0.5 rounded-md bg-terracotta/15 px-1.5 py-0.5 text-[10px] font-bold text-terracotta">
                <Target className="h-2.5 w-2.5" />
                Ціль
              </span>
            )}
          </div>
          <span className="block truncate text-[11px] text-textMuted">
            {YAHTZEE_CATEGORY_HINTS_UK[cat]}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {orderedPlayers.map((player) => {
          const recorded = player.scores[cat];
          const isSelfPlayable =
            canScore && player.id === selfPlayerId && allowedSet.has(cat);
          const pot = isSelfPlayable ? potentialScores[cat] : undefined;
          const isRecent =
            lastScored?.playerId === player.id && lastScored.category === cat;

          if (recorded !== null) {
            return (
              <span
                key={player.id}
                className={cn(
                  'inline-flex h-8 w-14 items-center justify-center rounded-xl font-mono text-sm font-bold tabular-nums',
                  isRecent
                    ? 'bg-amber-500/20 text-textPrimary ring-1 ring-amber-500/45'
                    : 'text-textPrimary',
                  recorded === 0 && 'text-textMuted/65',
                )}
              >
                {recorded}
              </span>
            );
          }

          if (isSelfPlayable && pot !== undefined) {
            const isBest = maxPositivePotential > 0 && pot === maxPositivePotential;
            return (
              <ScoreActionButton
                key={player.id}
                category={cat}
                potential={pot}
                isBestOption={isBest}
                isConfirmingZero={confirmZeroCat === cat}
                onClick={() => onCategoryClick(cat, pot)}
              />
            );
          }

          return (
            <span
              key={player.id}
              className="inline-flex h-8 w-14 items-center justify-center font-mono text-xs text-textMuted/45"
            >
              —
            </span>
          );
        })}
      </div>
    </div>
  );
}

function DesktopCategorySection({
  titleUk,
  categories,
  showOpponentHeader,
  orderedPlayers,
  activePlayerId,
  selfPlayerId,
  orderedTarget,
  canScore,
  allowedSet,
  potentialScores,
  maxPositivePotential,
  confirmZeroCat,
  lastScored,
  onHoverCategory,
  onCategoryClick,
}: {
  titleUk: string;
  categories: readonly YahtzeeCategory[];
  showOpponentHeader: boolean;
  orderedPlayers: readonly YahtzeePlayerState[];
  activePlayerId: string | null;
  selfPlayerId: string;
  orderedTarget: YahtzeeCategory | null;
  canScore: boolean;
  allowedSet: ReadonlySet<YahtzeeCategory>;
  potentialScores: Readonly<Partial<Record<YahtzeeCategory, number>>>;
  maxPositivePotential: number;
  confirmZeroCat: YahtzeeCategory | null;
  lastScored: YahtzeeLastScoredAction | null;
  onHoverCategory: (category: YahtzeeCategory | null) => void;
  onCategoryClick: (category: YahtzeeCategory, potential: number) => void;
}): React.JSX.Element {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-borderWarm/85 bg-surface shadow-sm">
      <div className="flex items-center justify-between border-b border-borderWarm/75 bg-canvas px-3 py-2">
        <h3 className="font-serif text-sm font-semibold text-textPrimary">{titleUk}</h3>
        {showOpponentHeader && (
          <div className="flex items-center gap-2 text-[11px] font-bold">
            {orderedPlayers.map((p) => (
              <span
                key={p.id}
                className={cn(
                  'w-14 truncate text-center',
                  p.id === activePlayerId ? 'text-terracotta' : 'text-textMuted',
                )}
              >
                {p.id === selfPlayerId ? 'Ви' : p.nickname}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="divide-y divide-borderWarm/55">
        {categories.map((cat) => (
          <DesktopCategoryRow
            key={cat}
            cat={cat}
            orderedPlayers={orderedPlayers}
            selfPlayerId={selfPlayerId}
            orderedTarget={orderedTarget}
            canScore={canScore}
            allowedSet={allowedSet}
            potentialScores={potentialScores}
            maxPositivePotential={maxPositivePotential}
            confirmZeroCat={confirmZeroCat}
            lastScored={lastScored}
            onHoverCategory={onHoverCategory}
            onCategoryClick={onCategoryClick}
          />
        ))}
      </div>
    </div>
  );
}

export function DesktopTwoPlayerSheet(props: DesktopTwoPlayerSheetProps): React.JSX.Element {
  const {
    orderedPlayers,
    activePlayerId,
    yahtzeeBonusEnabled,
  } = props;
  const showOpponentHeader = orderedPlayers.length === 2;

  return (
    <div className="hidden min-h-0 w-full flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5 md:flex">
      <div className="grid grid-cols-2 items-start gap-2.5">
        <div className="flex flex-col gap-2.5">
          <DesktopCategorySection
            titleUk="Числа (1–6)"
            categories={YAHTZEE_UPPER_CATEGORIES}
            showOpponentHeader={showOpponentHeader}
            {...props}
          />
          <div className="flex items-center justify-between rounded-2xl border border-olive/35 bg-felt px-3.5 py-2 text-xs font-bold">
            <span className="text-olive">
              Бонус 63+ (+{YAHTZEE_UPPER_BONUS_SCORE})
            </span>
            <div className="flex items-center gap-2 font-mono tabular-nums">
              {orderedPlayers.map((p) => (
                <span key={p.id} className="w-14 text-center text-textPrimary">
                  {p.upperBonus > 0
                    ? `+${p.upperBonus}`
                    : `${p.upperSubtotal}/${YAHTZEE_UPPER_BONUS_THRESHOLD}`}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <DesktopCategorySection
            titleUk="Комбінації Покеру"
            categories={YAHTZEE_LOWER_CATEGORIES}
            showOpponentHeader={showOpponentHeader}
            {...props}
          />
          {yahtzeeBonusEnabled &&
            orderedPlayers.some((p) => p.yahtzeeBonusPoints > 0) && (
              <div className="flex items-center justify-between rounded-2xl border border-terracotta/35 bg-terracotta/10 px-3.5 py-2 text-xs font-bold text-terracotta">
                <span>Бонус повторного Яцзи</span>
                <div className="flex items-center gap-2 font-mono tabular-nums">
                  {orderedPlayers.map((p) => (
                    <span key={p.id} className="w-14 text-center">
                      {p.yahtzeeBonusPoints > 0 ? `+${p.yahtzeeBonusPoints}` : '—'}
                    </span>
                  ))}
                </div>
              </div>
            )}
          <div className="flex items-center justify-between rounded-2xl border border-borderWarm bg-canvas px-3.5 py-2.5">
            <span className="font-serif text-sm font-bold text-textPrimary">Разом</span>
            <div className="flex items-center gap-2 font-mono text-base font-extrabold tabular-nums">
              {orderedPlayers.map((p) => (
                <span
                  key={p.id}
                  className={cn(
                    'w-14 text-center',
                    p.id === activePlayerId ? 'text-terracotta' : 'text-textPrimary',
                  )}
                >
                  {p.totalScore}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
