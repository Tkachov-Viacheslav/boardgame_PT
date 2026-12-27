'use client';

import { NEW_YEAR_THEME_ENABLED } from '@/lib/seasonalTheme';
import { NewYearGarland } from './NewYearGarland';
import { NewYearSnowPile } from './NewYearSnowPile';
import { NewYearSnowfall } from './NewYearSnowfall';
import { NewYearEffects } from './NewYearEffects';
import { NewYearSparkles } from './NewYearSparkles';
import { NewYearTrees } from './NewYearTrees';
import './new-year.css';

export function NewYearDecorations(): React.JSX.Element | null {
  if (!NEW_YEAR_THEME_ENABLED) {
    return null;
  }

  return (
    <>
      <NewYearEffects />
      <div
        aria-hidden="true"
        className="ny-frost pointer-events-none absolute inset-x-0 top-0 z-0 h-72 dark:hidden"
      />
      <NewYearGarland />
      <NewYearSparkles />
      <NewYearSnowfall />
      <NewYearSnowPile />
      <NewYearTrees />
    </>
  );
}

