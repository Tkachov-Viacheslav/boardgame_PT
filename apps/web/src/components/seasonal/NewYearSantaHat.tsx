'use client';

import { NEW_YEAR_THEME_ENABLED } from '@/lib/seasonalTheme';

/**
 * Компактна шапка Санти точно на голові сови в емблемі хедера.
 * Повторює темний контур і червоний відтінок шарфика `pixel-table-emblem.png`.
 */
export function NewYearSantaHat(): React.JSX.Element | null {
  if (!NEW_YEAR_THEME_ENABLED) {
    return null;
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 22"
      className="pointer-events-none absolute -top-[9px] left-[20px] z-10 h-[16px] w-[24px] rotate-[8deg] select-none"
    >
      {/* Червоний ковпак (заходить під облямівку, щоб не було щілини) */}
      <path
        d="M3.5 17 C4.5 5.5, 11.5 1.5, 19 2.5 C24 3.2, 27 6.8, 28 11.2 C25 10.2, 22.8 8.8, 20.5 8.5 C21.2 11.2, 21.5 14, 21 17 Z"
        fill="#C83E35"
        stroke="#1D1714"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* М'який відблиск на ковпаку */}
      <path
        d="M7 11.5 C8 6.8, 12.2 4.3, 17 4.4"
        fill="none"
        stroke="#E46960"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      {/* Білий помпон */}
      <circle
        cx="27.5"
        cy="11.5"
        r="3.2"
        fill="#FFFDF8"
        stroke="#1D1714"
        strokeWidth="1.4"
      />
      {/* Біла пухнаста облямівка поверх стику */}
      <path
        d="M2.5 16.2 C2.5 13.6, 6.8 12.6, 12.3 12.6 C17.8 12.6, 22.2 13.6, 22.2 16.2 C22.2 18.8, 18.6 19.9, 12.3 19.9 C6.1 19.9, 2.5 18.8, 2.5 16.2 Z"
        fill="#FFFDF8"
        stroke="#1D1714"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M4.5 17.6 C7.2 18.6, 17.4 18.6, 20.2 17.6"
        fill="none"
        stroke="#E4DDD0"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
