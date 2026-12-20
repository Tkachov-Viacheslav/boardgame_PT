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
import { YAHTZEE_CATEGORY_BADGE_SHORT } from './yahtzeeMeta';

export interface YahtzeeScorecardProps {
  players: readonly YahtzeePlayerState[];
  activePlayerId: string | null;
  selfPlayerId: string;
  isOrdered: boolean;
  yahtzeeBonusEnabled: boolean;
  canScore: boolean;
  availableCategories: readonly YahtzeeCategory[];
  potentialScores: Readonly<Partial<Record<YahtzeeCategory, number>>>;
  lastScored: YahtzeeLastScoredAction | null;
  onSelectCategory: (category: YahtzeeCategory) => void;
}

function ScoreCell({
  player,
  category,
  isActiveColumn,
  canPick,
  potential,
  isBestOption,
  isLastScored,
  onSelect,
}: {
  player: YahtzeePlayerState;
  category: YahtzeeCategory;
  isActiveColumn: boolean;
  canPick: boolean;
  potential: number | undefined;
  isBestOption: boolean;
  isLastScored: boolean;
  onSelect: (category: YahtzeeCategory) => void;
}): JSX.Element {
  const recorded = player.scores[category];

  if (recorded !== null) {
    return (
      <td
        className={cn(
          'px-2 py-1.5 text-center font-mono text-xs font-bold sm:px-3 sm:text-sm',
          isLastScored
            ? 'bg-amber-500/20 text-textPrimary ring-1 ring-inset ring-amber-500/45 dark:bg-amber-400/20'
            : isActiveColumn
              ? 'bg-terracotta/[0.05] text-textPrimary'
              : 'text-textPrimary/90',
          recorded === 0 && 'text-textMuted/70',
        )}
      >
        {recorded}
      </td>
    );
  }

  if (canPick && potential !== undefined) {
    const isZero = potential === 0;
    return (
      <td className={cn('p-1 text-center', isActiveColumn && 'bg-terracotta/[0.05]')}>
        <button
          type="button"
          onClick={() => onSelect(category)}
          aria-label={`Записати ${potential} очок у категорію ${YAHTZEE_CATEGORY_LABELS_UK[category]}`}
          className={cn(
            'inline-flex h-7 min-w-[44px] items-center justify-center rounded-lg border px-2 font-mono text-xs font-extrabold transition active:scale-95 sm:h-8 sm:min-w-[52px] sm:text-sm',
            isZero
              ? 'border-dashed border-borderWarm bg-canvas/70 text-textMuted hover:border-terracotta/55 hover:bg-terracotta/10 hover:text-terracotta'
              : isBestOption
                ? 'border-terracotta bg-terracotta text-onAccent shadow-sm hover:bg-terracottaHover'
                : 'border-olive/50 bg-olive/15 text-[#354B30] hover:bg-olive hover:text-onAccent dark:border-olive/60 dark:bg-olive/25 dark:text-[#CBE6C3]',
          )}
        >
          {isZero ? '0' : `+${potential}`}
        </button>
      </td>
    );
  }

  return (
    <td
      className={cn(
        'px-2 py-1.5 text-center font-mono text-xs text-textMuted/45 sm:px-3',
        isActiveColumn && 'bg-terracotta/[0.05]',
      )}
    >
      —
    </td>
  );
}

function CategoryLabelCell({
  category,
  isTargetOrdered,
}: {
  category: YahtzeeCategory;
  isTargetOrdered: boolean;
}): JSX.Element {
  return (
    <th
      scope="row"
      className="sticky left-0 z-10 border-r border-borderWarm/75 bg-surface px-2.5 py-1.5 text-left align-middle sm:px-3.5"
    >
      <div className="flex items-center gap-2">
        <span className="inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-md border border-borderWarm/80 bg-canvas font-mono text-[11px] font-bold text-textPrimary">
          {YAHTZEE_CATEGORY_BADGE_SHORT[category]}
        </span>
        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <span className="truncate text-xs font-semibold text-textPrimary sm:text-[13px]">
              {YAHTZEE_CATEGORY_LABELS_UK[category]}
            </span>
            {isTargetOrdered && (
              <span
                title="Ціль поточного ходу"
                className="inline-flex items-center gap-0.5 rounded bg-terracotta/15 px-1 py-0.5 text-[9px] font-bold uppercase text-terracotta"
              >
                <Target className="h-2.5 w-2.5" />
                Ціль
              </span>
            )}
          </div>
          <span className="hidden text-[11px] text-textMuted sm:block">
            {YAHTZEE_CATEGORY_HINTS_UK[category]}
          </span>
        </div>
      </div>
    </th>
  );
}

export function YahtzeeScorecard({
  players,
  activePlayerId,
  selfPlayerId,
  isOrdered,
  yahtzeeBonusEnabled,
  canScore,
  availableCategories,
  potentialScores,
  lastScored,
  onSelectCategory,
}: YahtzeeScorecardProps): JSX.Element {
  const allowedSet = new Set<YahtzeeCategory>(availableCategories);
  const orderedTarget = isOrdered && availableCategories.length === 1 ? availableCategories[0] : null;
  const maxPositivePotential = Math.max(
    0,
    ...availableCategories.map((cat) => potentialScores[cat] ?? 0),
  );

  const orderedPlayers = [...players].sort((a, b) => {
    if (a.id === selfPlayerId) return -1;
    if (b.id === selfPlayerId) return 1;
    return 0;
  });

  const renderCategoryRows = (categories: readonly YahtzeeCategory[]): JSX.Element[] =>
    categories.map((cat) => (
      <tr key={cat} className="border-b border-borderWarm/55 transition-colors hover:bg-canvas/45">
        <CategoryLabelCell category={cat} isTargetOrdered={orderedTarget === cat} />
        {orderedPlayers.map((player) => {
          const isActiveCol = player.id === activePlayerId && !player.isRemoved;
          const isSelfPlayable = canScore && player.id === selfPlayerId && allowedSet.has(cat);
          const pot = isSelfPlayable ? potentialScores[cat] : undefined;
          const isBest =
            isSelfPlayable &&
            maxPositivePotential > 0 &&
            pot === maxPositivePotential;
          const isRecent =
            lastScored?.playerId === player.id && lastScored.category === cat;
          return (
            <ScoreCell
              key={player.id}
              player={player}
              category={cat}
              isActiveColumn={isActiveCol}
              canPick={isSelfPlayable}
              potential={pot}
              isBestOption={isBest}
              isLastScored={isRecent}
              onSelect={onSelectCategory}
            />
          );
        })}
      </tr>
    ));

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-3xl border border-borderWarm bg-surface shadow-sm">
      <div className="min-h-0 flex-1 overflow-auto">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-20 border-b border-borderWarm bg-canvas/95 backdrop-blur-sm">
            <tr>
              <th
                scope="col"
                className="sticky left-0 z-30 min-w-[146px] border-r border-borderWarm/75 bg-canvas px-2.5 py-2 text-[11px] font-bold uppercase tracking-wider text-textMuted sm:min-w-[205px] sm:px-3.5"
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
                      'min-w-[66px] px-2 py-2 text-center text-xs font-bold sm:min-w-[84px] sm:px-3',
                      isActive ? 'bg-terracotta/12 text-terracotta' : 'text-textPrimary',
                    )}
                  >
                    <div className="mx-auto max-w-[78px] truncate sm:max-w-[96px]">
                      {isSelf && players.length === 1 ? 'Бали' : player.nickname}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            <tr className="border-b border-borderWarm/70 bg-table/60">
              <td
                colSpan={orderedPlayers.length + 1}
                className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-textMuted sm:px-3.5"
              >
                Верхня секція · ціль 63 для бонусу +35
              </td>
            </tr>

            {renderCategoryRows(YAHTZEE_UPPER_CATEGORIES)}

            <tr className="border-b border-borderWarm bg-felt/55">
              <th
                scope="row"
                className="sticky left-0 z-10 border-r border-borderWarm/75 bg-felt/85 px-2.5 py-1.5 text-xs font-bold text-olive sm:px-3.5"
              >
                Бонус 63+ (+{YAHTZEE_UPPER_BONUS_SCORE})
              </th>
              {orderedPlayers.map((player) => {
                const earned = player.upperBonus > 0;
                return (
                  <td
                    key={player.id}
                    className="px-2 py-1.5 text-center font-mono text-xs font-bold sm:px-3"
                  >
                    {earned ? (
                      <span className="inline-flex items-center gap-0.5 rounded-md bg-olive px-1.5 py-0.5 text-[11px] text-onAccent">
                        <Check className="h-3 w-3" />+{player.upperBonus}
                      </span>
                    ) : (
                      <span className="text-[11px] text-textMuted">
                        {player.upperSubtotal}/{YAHTZEE_UPPER_BONUS_THRESHOLD}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>

            <tr className="border-b border-borderWarm/70 bg-table/60">
              <td
                colSpan={orderedPlayers.length + 1}
                className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-textMuted sm:px-3.5"
              >
                Нижня секція · комбінації Покеру на кістках
              </td>
            </tr>

            {renderCategoryRows(YAHTZEE_LOWER_CATEGORIES)}

            {yahtzeeBonusEnabled && (
              <tr className="border-b border-borderWarm bg-felt/40">
                <th
                  scope="row"
                  className="sticky left-0 z-10 border-r border-borderWarm/75 bg-surface px-2.5 py-1.5 text-xs font-semibold text-textMuted sm:px-3.5"
                >
                  Бонус Яцзи (+100)
                </th>
                {orderedPlayers.map((player) => (
                  <td
                    key={player.id}
                    className="px-2 py-1.5 text-center font-mono text-xs font-bold text-terracotta sm:px-3"
                  >
                    {player.yahtzeeBonusPoints > 0 ? `+${player.yahtzeeBonusPoints}` : '—'}
                  </td>
                ))}
              </tr>
            )}
          </tbody>

          <tfoot className="sticky bottom-0 z-20 border-t-2 border-borderWarm bg-canvas/95 backdrop-blur-sm">
            <tr>
              <th
                scope="row"
                className="sticky left-0 z-30 border-r border-borderWarm/75 bg-canvas px-2.5 py-2 font-serif text-sm font-bold text-textPrimary sm:px-3.5"
              >
                Разом
              </th>
              {orderedPlayers.map((player) => (
                <td
                  key={player.id}
                  className={cn(
                    'px-2 py-2 text-center font-mono text-sm font-extrabold sm:px-3 sm:text-base',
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
