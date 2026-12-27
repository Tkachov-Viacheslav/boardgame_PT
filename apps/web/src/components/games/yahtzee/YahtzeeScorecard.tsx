'use client';

import { useEffect, useState } from 'react';
import type {
  YahtzeeCategory,
  YahtzeeLastScoredAction,
  YahtzeePlayerState,
} from '@boardgame/shared';
import { DesktopTwoPlayerSheet } from './scorecard/DesktopTwoPlayerSheet';
import { MobileTwoColumnSheet } from './scorecard/MobileTwoColumnSheet';
import { MultiPlayerScoreTable } from './scorecard/MultiPlayerScoreTable';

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
}: YahtzeeScorecardProps): React.JSX.Element {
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
        <MultiPlayerScoreTable
          orderedPlayers={orderedPlayers}
          activePlayerId={activePlayerId}
          selfPlayerId={selfPlayerId}
          mobileShowAllTable={mobileShowAllTable}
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
      )}
    </>
  );
}
