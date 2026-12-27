'use client';

import {
  YAHTZEE_LOWER_CATEGORIES,
  YAHTZEE_UPPER_BONUS_THRESHOLD,
  YAHTZEE_UPPER_CATEGORIES,
  type YahtzeeCategory,
  type YahtzeeLastScoredAction,
  type YahtzeePlayerState,
} from '@boardgame/shared';
import { ArrowLeft } from 'lucide-react';
import { cn } from '@/lib/cn';
import { YahtzeeCategoryIcon } from '../YahtzeeCategoryIcon';
import {
  YAHTZEE_COMPACT_RULE_TAG,
  YAHTZEE_SHORT_LABELS_UK,
} from '../yahtzeeMeta';
import { ScoreActionButton } from './ScoreActionButton';

export interface MobileTwoColumnSheetProps {
  player: YahtzeePlayerState;
  isSelf: boolean;
  showReturnToSelfBanner: boolean;
  canScore: boolean;
  allowedSet: ReadonlySet<YahtzeeCategory>;
  orderedTarget: YahtzeeCategory | null;
  potentialScores: Readonly<Partial<Record<YahtzeeCategory, number>>>;
  maxPositivePotential: number;
  confirmZeroCat: YahtzeeCategory | null;
  lastScored: YahtzeeLastScoredAction | null;
  yahtzeeBonusEnabled: boolean;
  onCategoryClick: (category: YahtzeeCategory, potential: number) => void;
  onResetInspectToSelf: () => void;
}

function MobileScoreTile({
  cat,
  player,
  isSelf,
  canScore,
  allowedSet,
  orderedTarget,
  potentialScores,
  maxPositivePotential,
  confirmZeroCat,
  lastScored,
  onCategoryClick,
}: {
  cat: YahtzeeCategory;
  player: YahtzeePlayerState;
  isSelf: boolean;
  canScore: boolean;
  allowedSet: ReadonlySet<YahtzeeCategory>;
  orderedTarget: YahtzeeCategory | null;
  potentialScores: Readonly<Partial<Record<YahtzeeCategory, number>>>;
  maxPositivePotential: number;
  confirmZeroCat: YahtzeeCategory | null;
  lastScored: YahtzeeLastScoredAction | null;
  onCategoryClick: (category: YahtzeeCategory, potential: number) => void;
}): React.JSX.Element {
  const recorded = player.scores[cat];
  const isPlayable = isSelf && canScore && allowedSet.has(cat);
  const pot = isPlayable ? potentialScores[cat] : undefined;
  const isRecent = lastScored?.playerId === player.id && lastScored.category === cat;

  return (
    <div
      className={cn(
        'flex min-h-[38px] items-center justify-between gap-1 px-2 py-1',
        orderedTarget === cat && 'bg-terracotta/[0.08]',
        isRecent && 'bg-amber-500/15',
      )}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <YahtzeeCategoryIcon category={cat} />
        <span className="truncate text-[11px] font-semibold text-textPrimary">
          {YAHTZEE_SHORT_LABELS_UK[cat]}
        </span>
      </div>

      {recorded !== null ? (
        <span
          className={cn(
            'shrink-0 px-1.5 font-mono text-xs font-bold tabular-nums',
            recorded === 0 ? 'text-textMuted/65' : 'text-textPrimary',
          )}
        >
          {recorded}
        </span>
      ) : isPlayable && pot !== undefined ? (
        <ScoreActionButton
          category={cat}
          potential={pot}
          isBestOption={maxPositivePotential > 0 && pot === maxPositivePotential}
          isConfirmingZero={confirmZeroCat === cat}
          compact
          onClick={() => onCategoryClick(cat, pot)}
        />
      ) : (
        <span className="shrink-0 px-1.5 font-mono text-[10px] tabular-nums text-textMuted/55">
          {YAHTZEE_COMPACT_RULE_TAG[cat]}
        </span>
      )}
    </div>
  );
}

export function MobileTwoColumnSheet({
  player,
  isSelf,
  showReturnToSelfBanner,
  canScore,
  allowedSet,
  orderedTarget,
  potentialScores,
  maxPositivePotential,
  confirmZeroCat,
  lastScored,
  yahtzeeBonusEnabled,
  onCategoryClick,
  onResetInspectToSelf,
}: MobileTwoColumnSheetProps): React.JSX.Element {
  const bonusEarned = player.upperBonus > 0;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-1.5 overflow-y-auto md:hidden">
      {showReturnToSelfBanner && (
        <div className="flex items-center justify-between rounded-xl border border-olive/35 bg-felt px-2.5 py-1.5 text-xs">
          <span className="truncate font-semibold text-textPrimary">
            Бланк: {player.nickname} ({player.totalScore} оч.)
          </span>
          <button
            type="button"
            onClick={onResetInspectToSelf}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-olive px-2 py-0.5 text-[11px] font-bold text-onAccent"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>Мій бланк</span>
          </button>
        </div>
      )}

      {/* Дві симетричні колонки по 7 рядків (6 чисел + Бонус 63+ зліва, 7 комбінацій покеру справа) */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-borderWarm bg-surface shadow-sm">
          <div className="divide-y divide-borderWarm/55">
            {YAHTZEE_UPPER_CATEGORIES.map((cat) => (
              <MobileScoreTile
                key={cat}
                cat={cat}
                player={player}
                isSelf={isSelf}
                canScore={canScore}
                allowedSet={allowedSet}
                orderedTarget={orderedTarget}
                potentialScores={potentialScores}
                maxPositivePotential={maxPositivePotential}
                confirmZeroCat={confirmZeroCat}
                lastScored={lastScored}
                onCategoryClick={onCategoryClick}
              />
            ))}
            <div className="flex min-h-[38px] items-center justify-between bg-felt/65 px-2.5 py-1 text-[11px] font-bold">
              <span className="text-olive">Бонус 63+</span>
              <span className="font-mono tabular-nums text-textPrimary">
                {bonusEarned
                  ? `+${player.upperBonus}`
                  : `${player.upperSubtotal}/${YAHTZEE_UPPER_BONUS_THRESHOLD}`}
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-borderWarm bg-surface shadow-sm">
          <div className="divide-y divide-borderWarm/55">
            {YAHTZEE_LOWER_CATEGORIES.map((cat) => (
              <MobileScoreTile
                key={cat}
                cat={cat}
                player={player}
                isSelf={isSelf}
                canScore={canScore}
                allowedSet={allowedSet}
                orderedTarget={orderedTarget}
                potentialScores={potentialScores}
                maxPositivePotential={maxPositivePotential}
                confirmZeroCat={confirmZeroCat}
                lastScored={lastScored}
                onCategoryClick={onCategoryClick}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Компактний підсумковий рядок унизу бланка */}
      <div className="flex items-center justify-between rounded-2xl border border-borderWarm bg-canvas px-3 py-1.5 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="font-serif text-xs font-bold text-textPrimary">
            Разом · {player.nickname}
          </span>
          {yahtzeeBonusEnabled && player.yahtzeeBonusPoints > 0 && (
            <span className="rounded-md bg-terracotta/15 px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums text-terracotta">
              +{player.yahtzeeBonusPoints} Яцзи
            </span>
          )}
        </div>
        <span className="font-mono text-sm font-extrabold tabular-nums text-terracotta">
          {player.totalScore} оч.
        </span>
      </div>
    </div>
  );
}
