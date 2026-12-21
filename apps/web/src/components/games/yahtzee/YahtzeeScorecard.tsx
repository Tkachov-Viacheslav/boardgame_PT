'use client';

import { useEffect, useState } from 'react';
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
import { ArrowLeft, Check, Target } from 'lucide-react';
import { cn } from '@/lib/cn';
import { YahtzeeCategoryIcon } from './YahtzeeCategoryIcon';
import {
  YAHTZEE_COMPACT_RULE_TAG,
  YAHTZEE_SHORT_LABELS_UK,
} from './yahtzeeMeta';

export interface YahtzeeScorecardProps {
  players: readonly YahtzeePlayerState[];
  activePlayerId: string | null;
  selfPlayerId: string;
  inspectedPlayerId: string;
  mobileShowAllTable: boolean;
  rollsLeft: number;
  isOrdered: boolean;
  yahtzeeBonusEnabled: boolean;
  canScore: boolean;
  availableCategories: readonly YahtzeeCategory[];
  potentialScores: Readonly<Partial<Record<YahtzeeCategory, number>>>;
  lastScored: YahtzeeLastScoredAction | null;
  onHoverCategory: (category: YahtzeeCategory | null) => void;
  onSelectCategory: (category: YahtzeeCategory) => void;
  onResetInspectToSelf: () => void;
}

function ScoreActionButton({
  category,
  potential,
  isBestOption,
  isConfirmingZero,
  compact = false,
  onClick,
}: {
  category: YahtzeeCategory;
  potential: number;
  isBestOption: boolean;
  isConfirmingZero: boolean;
  compact?: boolean;
  onClick: () => void;
}): JSX.Element {
  const isZero = potential === 0;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Записати ${potential} очок у категорію ${YAHTZEE_CATEGORY_LABELS_UK[category]}`}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-extrabold tabular-nums transition active:scale-95',
        compact
          ? 'h-7 min-w-[40px] px-1.5'
          : 'h-8 min-w-[48px] px-2 sm:min-w-[54px] sm:text-sm',
        isConfirmingZero
          ? 'border-terracotta bg-terracotta text-onAccent shadow-sm'
          : isZero
            ? 'border-dashed border-borderWarm bg-canvas/75 text-textMuted hover:border-terracotta/60 hover:bg-terracotta/10 hover:text-terracotta'
            : isBestOption
              ? 'border-terracotta bg-terracotta text-onAccent shadow-[0_4px_12px_-3px_rgba(196,93,62,0.42)] hover:bg-terracottaHover'
              : 'border-olive/55 bg-olive/15 text-[#354B30] hover:bg-olive hover:text-onAccent dark:border-olive/60 dark:bg-olive/25 dark:text-[#CBE6C3]',
      )}
    >
      {isConfirmingZero ? '0?' : isZero ? '0' : `+${potential}`}
    </button>
  );
}

function MobileTwoColumnSheet({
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
}: {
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
}): JSX.Element {
  const bonusEarned = player.upperBonus > 0;

  const renderTile = (cat: YahtzeeCategory): JSX.Element => {
    const recorded = player.scores[cat];
    const isPlayable = isSelf && canScore && allowedSet.has(cat);
    const pot = isPlayable ? potentialScores[cat] : undefined;
    const isRecent = lastScored?.playerId === player.id && lastScored.category === cat;

    return (
      <div
        key={cat}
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
  };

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
            {YAHTZEE_UPPER_CATEGORIES.map(renderTile)}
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
            {YAHTZEE_LOWER_CATEGORIES.map(renderTile)}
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

function DesktopTwoPlayerSheet({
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
  yahtzeeBonusEnabled,
  onHoverCategory,
  onCategoryClick,
}: {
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
}): JSX.Element {
  const showOpponentHeader = orderedPlayers.length === 2;

  const renderSection = (
    titleUk: string,
    categories: readonly YahtzeeCategory[],
  ): JSX.Element => (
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
          <div
            key={cat}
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
        ))}
      </div>
    </div>
  );

  return (
    <div className="hidden min-h-0 w-full flex-1 flex-col gap-2.5 overflow-y-auto pr-0.5 md:flex">
      <div className="grid grid-cols-2 items-start gap-2.5">
        <div className="flex flex-col gap-2.5">
          {renderSection('Числа (1–6)', YAHTZEE_UPPER_CATEGORIES)}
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
          {renderSection('Комбінації Покеру', YAHTZEE_LOWER_CATEGORIES)}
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

export function YahtzeeScorecard({
  players,
  activePlayerId,
  selfPlayerId,
  inspectedPlayerId,
  mobileShowAllTable,
  rollsLeft,
  isOrdered,
  yahtzeeBonusEnabled,
  canScore,
  availableCategories,
  potentialScores,
  lastScored,
  onHoverCategory,
  onSelectCategory,
  onResetInspectToSelf,
}: YahtzeeScorecardProps): JSX.Element {
  const [confirmZeroCat, setConfirmZeroCat] = useState<YahtzeeCategory | null>(null);

  useEffect(() => {
    setConfirmZeroCat(null);
  }, [activePlayerId, availableCategories.length, rollsLeft]);

  useEffect(() => {
    if (!confirmZeroCat) return undefined;
    const timer = window.setTimeout(() => setConfirmZeroCat(null), 2600);
    return () => window.clearTimeout(timer);
  }, [confirmZeroCat]);

  const allowedSet = new Set<YahtzeeCategory>(availableCategories);
  const orderedTarget =
    isOrdered && availableCategories.length === 1 ? availableCategories[0]! : null;
  const maxPositivePotential = Math.max(
    0,
    ...availableCategories.map((cat) => potentialScores[cat] ?? 0),
  );

  const orderedPlayers = [...players].sort((a, b) => {
    if (a.id === selfPlayerId) return -1;
    if (b.id === selfPlayerId) return 1;
    return 0;
  });

  const handleCategoryClick = (category: YahtzeeCategory, potential: number): void => {
    const needsZeroGuard =
      potential === 0 && (rollsLeft > 0 || maxPositivePotential > 0) && !isOrdered;
    if (needsZeroGuard && confirmZeroCat !== category) {
      setConfirmZeroCat(category);
      return;
    }
    setConfirmZeroCat(null);
    onSelectCategory(category);
  };

  const selfSeatedPlayer = players.find((p) => p.id === selfPlayerId);
  const inspectedPlayer =
    players.find((p) => p.id === inspectedPlayerId) ??
    selfSeatedPlayer ??
    players[0]!;
  const isViewingSelf = Boolean(selfSeatedPlayer && inspectedPlayer.id === selfSeatedPlayer.id);
  const showReturnToSelfBanner = Boolean(selfSeatedPlayer && !isViewingSelf);

  const anyYahtzeeBonusEarned =
    yahtzeeBonusEnabled && orderedPlayers.some((p) => p.yahtzeeBonusPoints > 0);

  const renderTableRows = (categories: readonly YahtzeeCategory[]): JSX.Element[] =>
    categories.map((cat) => (
      <tr
        key={cat}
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
                  onClick={() => handleCategoryClick(cat, pot)}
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
    ));

  return (
    <>
      {!mobileShowAllTable && (
        <MobileTwoColumnSheet
          player={inspectedPlayer}
          isSelf={isViewingSelf}
          showReturnToSelfBanner={showReturnToSelfBanner}
          canScore={canScore}
          allowedSet={allowedSet}
          orderedTarget={orderedTarget}
          potentialScores={potentialScores}
          maxPositivePotential={maxPositivePotential}
          confirmZeroCat={confirmZeroCat}
          lastScored={lastScored}
          yahtzeeBonusEnabled={yahtzeeBonusEnabled}
          onCategoryClick={handleCategoryClick}
          onResetInspectToSelf={onResetInspectToSelf}
        />
      )}

      {orderedPlayers.length <= 2 && !mobileShowAllTable ? (
        <DesktopTwoPlayerSheet
          orderedPlayers={orderedPlayers}
          activePlayerId={activePlayerId}
          selfPlayerId={selfPlayerId}
          orderedTarget={orderedTarget}
          canScore={canScore}
          allowedSet={allowedSet}
          potentialScores={potentialScores}
          maxPositivePotential={maxPositivePotential}
          confirmZeroCat={confirmZeroCat}
          lastScored={lastScored}
          yahtzeeBonusEnabled={yahtzeeBonusEnabled}
          onHoverCategory={onHoverCategory}
          onCategoryClick={handleCategoryClick}
        />
      ) : (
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
                {renderTableRows(YAHTZEE_UPPER_CATEGORIES)}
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
                {renderTableRows(YAHTZEE_LOWER_CATEGORIES)}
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
      )}
    </>
  );
}
