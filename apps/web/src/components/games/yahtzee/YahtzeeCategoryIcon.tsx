'use client';

import type { YahtzeeCategory } from '@boardgame/shared';
import { getUpperFace, YAHTZEE_PIP_MAP } from './yahtzeeMeta';

const PIP_COORDS: ReadonlyArray<readonly [number, number]> = [
  [5.5, 5.5],
  [10, 5.5],
  [14.5, 5.5],
  [5.5, 10],
  [10, 10],
  [14.5, 10],
  [5.5, 14.5],
  [10, 14.5],
  [14.5, 14.5],
];

function TileFrame({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 22 22"
      className="h-[22px] w-[22px] shrink-0 text-textPrimary"
      aria-hidden="true"
    >
      <rect
        x="1.25"
        y="1.25"
        width="19.5"
        height="19.5"
        rx="5"
        className="fill-canvas stroke-borderWarm"
        strokeWidth="1.35"
      />
      {children}
    </svg>
  );
}

function MiniDieSvg({ face }: { face: number }): React.JSX.Element {
  const pips = YAHTZEE_PIP_MAP[face] ?? [];
  return (
    <TileFrame>
      <g transform="translate(1, 1)">
        {pips.map((cell) => {
          const [cx, cy] = PIP_COORDS[cell]!;
          const isAccent = face === 1 || face === 4;
          return (
            <circle
              key={cell}
              cx={cx}
              cy={cy}
              r={face === 1 ? 2.1 : 1.5}
              className={isAccent ? 'fill-terracotta' : 'fill-current'}
            />
          );
        })}
      </g>
    </TileFrame>
  );
}

export function YahtzeeCategoryIcon({
  category,
}: {
  category: YahtzeeCategory;
}): React.JSX.Element {
  const upperFace = getUpperFace(category);
  if (upperFace !== null) {
    return <MiniDieSvg face={upperFace} />;
  }

  switch (category) {
    case 'threeOfAKind':
      // Пірамідка з 3 однакових кубиків (1 зверху + 2 знизу)
      return (
        <TileFrame>
          <rect x="8.25" y="4.5" width="5.5" height="5.5" rx="1.4" className="fill-olive" />
          <rect x="4.75" y="11.5" width="5.5" height="5.5" rx="1.4" className="fill-olive" />
          <rect x="11.75" y="11.5" width="5.5" height="5.5" rx="1.4" className="fill-olive" />
        </TileFrame>
      );

    case 'fourOfAKind':
      // Квадрат 2×2 з 4 однакових кубиків
      return (
        <TileFrame>
          <rect x="4.75" y="4.75" width="5.5" height="5.5" rx="1.4" className="fill-terracotta" />
          <rect x="11.75" y="4.75" width="5.5" height="5.5" rx="1.4" className="fill-terracotta" />
          <rect x="4.75" y="11.75" width="5.5" height="5.5" rx="1.4" className="fill-terracotta" />
          <rect x="11.75" y="11.75" width="5.5" height="5.5" rx="1.4" className="fill-terracotta" />
        </TileFrame>
      );

    case 'fullHouse':
      // 3 кубики одного кольору зверху + 2 кубики іншого кольору знизу (3 + 2)
      return (
        <TileFrame>
          <rect x="3.8" y="5.2" width="4.2" height="4.6" rx="1.1" className="fill-terracotta" />
          <rect x="8.9" y="5.2" width="4.2" height="4.6" rx="1.1" className="fill-terracotta" />
          <rect x="14" y="5.2" width="4.2" height="4.6" rx="1.1" className="fill-terracotta" />
          <rect x="5.8" y="11.8" width="4.6" height="4.6" rx="1.1" className="fill-olive" />
          <rect x="11.6" y="11.8" width="4.6" height="4.6" rx="1.1" className="fill-olive" />
        </TileFrame>
      );

    case 'smallStraight':
      // 4 послідовні сходинки (1-2-3-4)
      return (
        <TileFrame>
          <rect x="4.5" y="13.5" width="2.6" height="3.5" rx="0.8" className="fill-olive" />
          <rect x="8.1" y="11" width="2.6" height="6" rx="0.8" className="fill-olive" />
          <rect x="11.7" y="8.5" width="2.6" height="8.5" rx="0.8" className="fill-olive" />
          <rect x="15.3" y="6" width="2.6" height="11" rx="0.8" className="fill-olive" />
        </TileFrame>
      );

    case 'largeStraight':
      // 5 послідовних сходинок (1-2-3-4-5)
      return (
        <TileFrame>
          <rect x="3.8" y="14" width="2.2" height="3.2" rx="0.7" className="fill-terracotta" />
          <rect x="6.8" y="11.8" width="2.2" height="5.4" rx="0.7" className="fill-terracotta" />
          <rect x="9.8" y="9.6" width="2.2" height="7.6" rx="0.7" className="fill-terracotta" />
          <rect x="12.8" y="7.4" width="2.2" height="9.8" rx="0.7" className="fill-terracotta" />
          <rect x="15.8" y="5.2" width="2.2" height="12" rx="0.7" className="fill-terracotta" />
        </TileFrame>
      );

    case 'yahtzee':
      // 5 однакових кісток хрестом (4 кутові + 1 центральна золотава/теракотова)
      return (
        <TileFrame>
          <rect x="4.3" y="4.3" width="4.4" height="4.4" rx="1.1" className="fill-terracotta" />
          <rect x="13.3" y="4.3" width="4.4" height="4.4" rx="1.1" className="fill-terracotta" />
          <rect x="8.8" y="8.8" width="4.4" height="4.4" rx="1.1" className="fill-olive" />
          <rect x="4.3" y="13.3" width="4.4" height="4.4" rx="1.1" className="fill-terracotta" />
          <rect x="13.3" y="13.3" width="4.4" height="4.4" rx="1.1" className="fill-terracotta" />
        </TileFrame>
      );

    case 'chance':
      // Класичний кубик «Шанс» зі знаком питання
      return (
        <TileFrame>
          <path
            d="M8.7 8.4a2.4 2.4 0 0 1 4.6.8c0 1.4-2.1 1.8-2.1 3.1"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
          />
          <circle cx="11.2" cy="15.6" r="1.1" className="fill-terracotta" />
        </TileFrame>
      );

    default:
      return <MiniDieSvg face={1} />;
  }
}
