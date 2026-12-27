'use client';

import { NEW_YEAR_THEME_ENABLED } from '@/lib/seasonalTheme';
import { NewYearEffects } from './NewYearEffects';
import { NewYearGarland } from './NewYearGarland';
import { NewYearSnowfall } from './NewYearSnowfall';
import './new-year.css';

const ROOM_FLAKE_COUNT = 18;

/** Легке оформлення кімнати: палітра, гірлянда та (лише в лобі) рідкий сніг. */
export function NewYearRoomDecorations({
  showSnow,
}: {
  showSnow: boolean;
}): React.JSX.Element | null {
  if (!NEW_YEAR_THEME_ENABLED) {
    return null;
  }

  return (
    <>
      <NewYearEffects />
      <NewYearGarland compact />
      {showSnow && <NewYearSnowfall count={ROOM_FLAKE_COUNT} />}
    </>
  );
}
