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
import { Check, Target } from 'lucide-react';
import { cn } from '@/lib/cn';
import { YahtzeeCategoryIcon } from '../YahtzeeCategoryIcon';
import { YAHTZEE_COMPACT_RULE_TAG } from '../yahtzeeMeta';
import { ScoreActionButton } from './ScoreActionButton';

export interface MultiPlayerScoreTableProps {
  orderedPlayers: readonly YahtzeePlayerState[];
  activePlayerId: string | null;
  selfPlayerId: string;
  mobileShowAllTable: boolean;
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

function ScoreTableCategoryRow({
  cat,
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
  cat: YahtzeeCategory;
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
    <tr
      onMouseEnter={() => onHoverCategory(cat)}
      onMouseLeave={() => onHoverCategory(null)}
      className="border-b border-borderWarm/55 transition-colors hover:bg-canvas/45"
    >
      <th
        scope="row"
        title={YAHTZEE_CATEGORY_HINTS_UK[cat]}
        className="sticky left-0 z-10 border-r border-borderWarm/75 bg-surface px-2.5 py-1 text-left align-middle sm:px-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <YahtzeeCategoryIcon category={cat} />
            <span className="truncate text-xs font-semibold text-textPrimary sm:text-[13px]">
              {YAHTZEE_CATEGORY_LABELS_UK[cat]}
            </span>
            {orderedTarget === cat && (
              <span className="inline-flex items-center gap-0.5 rounded bg-terracotta/15 px-1 py-0.5 text-[9px] font-bold text-terracotta">
                <Target className="h-2.5 w-2.5" />
                Ціль
              </span>
            )}
          </div>
          <span className="hidden shrink-0 rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-textMuted sm:inline-block">
            {YAHTZEE_COMPACT_RULE_TAG[cat]}
          </span>
        </div>
      </th>
      {orderedPlayers.map((player) => {
        const recorded = player.scores[cat];
        const isActiveCol = player.id === activePlayerId && !player.isRemoved;
        const isSelfPlayable =
          canScore && player.id === selfPlayerId && allowedSet.has(cat);
        const pot = isSelfPlayable ? potentialScores[cat] : undefined;
        const isRecent =
          lastScored?.playerId === player.id && lastScored.category === cat;

        if (recorded !== null) {
          return (
            <td
              key={player.id}
              className={cn(
                'px-2 py-1 text-center font-mono text-xs font-bold tabular-nums sm:px-3 sm:text-[13px]',
                isRecent
                  ? 'bg-amber-500/20 text-textPrimary ring-1 ring-inset ring-amber-500/45'
                  : isActiveCol
                    ? 'bg-terracotta/[0.05] text-textPrimary'
                    : 'text-textPrimary/90',
                recorded === 0 && 'text-textMuted/65',
              )}
            >
              {recorded}
            </td>
          );
        }

        if (isSelfPlayable && pot !== undefined) {
          const isBest = maxPositivePotential > 0 && pot === maxPositivePotential;
          return (
            <td
              key={player.id}
              className={cn('px-1 py-0.5 text-center', isActiveCol && 'bg-terracotta/[0.05]')}
            >
              <ScoreActionButton
                category={cat}
                potential={pot}
                isBestOption={isBest}
                isConfirmingZero={confirmZeroCat === cat}
                compact
                onClick={() => onCategoryClick(cat, pot)}
              />
            </td>
          );
        }

        return (
          <td
            key={player.id}
            className={cn(
              'px-2 py-1 text-center font-mono text-xs text-textMuted/45 sm:px-3',
              isActiveCol && 'bg-terracotta/[0.05]',
            )}
          >
            —
          </td>
        );
      })}
    </tr>
  );
}

export function MultiPlayerScoreTable(props: MultiPlayerScoreTableProps): React.JSX.Element {
  const {
    orderedPlayers,
    activePlayerId,
    selfPlayerId,
    mobileShowAllTable,
    yahtzeeBonusEnabled,
  } = props;

  const anyYahtzeeBonusEarned =
    yahtzeeBonusEnabled && orderedPlayers.some((p) => p.yahtzeeBonusPoints > 0);

  return (
    <div
      className={cn(
        'min-h-0 w-full flex-1 flex-col overflow-hidden rounded-2xl border border-borderWarm bg-surface shadow-sm sm:rounded-3xl',
        mobileShowAllTable ? 'flex' : 'hidden md:flex',
      )}
    >
      <div className="min-h-0 overflow-auto">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-20 border-b border-borderWarm bg-canvas">
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-30 min-w-[136px] border-r border-borderWarm/75 bg-canvas px-2.5 py-2 font-serif text-xs font-semibold text-textPrimary sm:min-w-[200px] sm:px-3"
              >
                Комбінація
              </th>
              {orderedPlayers.map((player) => {
                const isActive = player.id === activePlayerId && !player.isRemoved;
                const isSelf = player.id === selfPlayerId;
                return (
                  <th
                    key={player.id}
                    scope="col"
                    className={cn(
                      'min-w-[62px] px-2 py-2 text-center text-xs font-bold sm:min-w-[82px] sm:px-3',
                      isActive ? 'bg-terracotta/12 text-terracotta' : 'text-textPrimary',
                    )}
                  >
                    <div className="mx-auto max-w-[76px] truncate sm:max-w-[94px]">
                      {player.nickname}
                      {isSelf ? ' •' : ''}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {YAHTZEE_UPPER_CATEGORIES.map((cat) => (
              <ScoreTableCategoryRow key={cat} cat={cat} {...props} />
            ))}
            <tr className="border-b border-borderWarm bg-felt">
              <th
                scope="row"
                className="sticky left-0 z-10 border-r border-borderWarm/75 bg-felt px-2.5 py-1.5 text-xs font-bold text-olive sm:px-3"
              >
                Бонус 63+ (+{YAHTZEE_UPPER_BONUS_SCORE})
              </th>
              {orderedPlayers.map((player) => (
                <td
                  key={player.id}
                  className="px-2 py-1.5 text-center font-mono text-xs font-bold tabular-nums sm:px-3"
                >
                  {player.upperBonus > 0 ? (
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-olive px-1.5 py-0.5 text-[11px] text-onAccent">
                      <Check className="h-3 w-3" />+{player.upperBonus}
                    </span>
                  ) : (
                    <span className="text-[11px] text-textMuted">
                      {player.upperSubtotal}/{YAHTZEE_UPPER_BONUS_THRESHOLD}
                    </span>
                  )}
                </td>
              ))}
            </tr>
            {YAHTZEE_LOWER_CATEGORIES.map((cat) => (
              <ScoreTableCategoryRow key={cat} cat={cat} {...props} />
            ))}
            {anyYahtzeeBonusEarned && (
              <tr className="border-b border-borderWarm bg-felt/45">
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-r border-borderWarm/75 bg-surface px-2.5 py-1 text-xs font-semibold text-terracotta sm:px-3"
                >
                  Бонус Яцзи (+100)
                </th>
                {orderedPlayers.map((player) => (
                  <td
                    key={player.id}
                    className="px-2 py-1 text-center font-mono text-xs font-bold tabular-nums text-terracotta sm:px-3"
                  >
                    {player.yahtzeeBonusPoints > 0 ? `+${player.yahtzeeBonusPoints}` : '—'}
                  </td>
                ))}
              </tr>
            )}
          </tbody>
          <tfoot className="sticky bottom-0 z-20 border-t-2 border-borderWarm bg-canvas">
            <tr>
              <th
                scope="row"
                className="sticky left-0 z-30 border-r border-borderWarm/75 bg-canvas px-2.5 py-2 font-serif text-sm font-bold text-textPrimary sm:px-3"
              >
                Разом
              </th>
              {orderedPlayers.map((player) => (
                <td
                  key={player.id}
                  className={cn(
                    'px-2 py-2 text-center font-mono text-sm font-extrabold tabular-nums sm:px-3 sm:text-base',
                    player.id === activePlayerId && !player.isRemoved
                      ? 'text-terracotta'
                      : 'text-textPrimary',
                  )}
                >
                  {player.totalScore}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
