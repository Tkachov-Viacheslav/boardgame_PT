'use client';

import { useEffect } from 'react';
import { playSleighBell } from './newYearSound';

const THEME_CLASS = 'ny-theme';

/**
 * Вмикає святкову палітру (клас `ny-theme` на <html>) і дзвіночок
 * при натисканні кнопок на картках ігор. Усе знімається при розмонтуванні.
 */
export function NewYearEffects(): null {
  useEffect(() => {
    document.documentElement.classList.add(THEME_CLASS);

    const onClick = (event: MouseEvent): void => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-game-card] button')) {
        playSleighBell();
      }
    };
    document.addEventListener('click', onClick);

    return () => {
      document.documentElement.classList.remove(THEME_CLASS);
      document.removeEventListener('click', onClick);
    };
  }, []);

  return null;
}
