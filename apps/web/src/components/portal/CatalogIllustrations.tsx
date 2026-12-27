const DARK_PIECES: readonly [number, number][] = [
  [0, 1], [0, 3], [0, 5], [1, 0], [1, 2], [1, 6], [2, 5],
];

const LIGHT_PIECES: readonly [number, number][] = [
  [5, 2], [6, 1], [6, 3], [6, 5], [7, 0], [7, 4], [7, 6],
];

export function CheckersCatalogSvg(): React.JSX.Element {
  const cells: React.JSX.Element[] = [];
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      cells.push(
        <rect
          key={`${row}-${col}`}
          x={20 + col * 20}
          y={20 + row * 20}
          width="20"
          height="20"
          fill={(row + col) % 2 === 1 ? '#8F6A4A' : '#EFE3CE'}
        />,
      );
    }
  }

  return (
    <svg
      viewBox="0 0 200 200"
      className="mx-auto h-40 w-40 drop-shadow-[0_8px_16px_rgba(58,44,32,0.16)] dark:drop-shadow-[0_8px_18px_rgba(0,0,0,0.45)] sm:h-44 sm:w-44"
      aria-hidden="true"
    >
      <rect x="10" y="10" width="180" height="180" rx="10" fill="#5D3F28" />
      <rect x="14" y="14" width="172" height="172" rx="7" fill="#775338" />
      <rect x="18" y="18" width="164" height="164" rx="3" fill="#EFE3CE" />
      {cells}
      {DARK_PIECES.map(([r, c]) => (
        <g key={`d-${r}-${c}`}>
          <circle cx={30 + c * 20} cy={31.4 + r * 20} r="7.6" fill="rgba(26,16,10,0.35)" />
          <circle cx={30 + c * 20} cy={30 + r * 20} r="7.5" fill="#3B2719" stroke="#5A3E2A" strokeWidth="1" />
          <circle cx={30 + c * 20} cy={30 + r * 20} r="4.6" fill="none" stroke="#6B4B34" strokeWidth="0.9" />
        </g>
      ))}
      {LIGHT_PIECES.map(([r, c]) => (
        <g key={`l-${r}-${c}`}>
          <circle cx={30 + c * 20} cy={31.4 + r * 20} r="7.6" fill="rgba(58,44,32,0.28)" />
          <circle cx={30 + c * 20} cy={30 + r * 20} r="7.5" fill="#F7EBD7" stroke="#D8C2A3" strokeWidth="1" />
          <circle cx={30 + c * 20} cy={30 + r * 20} r="4.6" fill="none" stroke="#C9B08E" strokeWidth="0.9" />
        </g>
      ))}
    </svg>
  );
}

function HeartPath({ cx, cy, scale }: { cx: number; cy: number; scale: number }): React.JSX.Element {
  return (
    <path
      transform={`translate(${cx}, ${cy}) scale(${scale})`}
      d="M0 10 C-2 7 -12 1 -12 -5 C-12 -10 -7 -13 -3 -10 C-1 -8.5 0 -7 0 -6 C0 -7 1 -8.5 3 -10 C7 -13 12 -10 12 -5 C12 1 2 7 0 10 Z"
      fill="#C45D3E"
    />
  );
}

function SpadePath({ cx, cy, scale }: { cx: number; cy: number; scale: number }): React.JSX.Element {
  return (
    <path
      transform={`translate(${cx}, ${cy}) scale(${scale})`}
      d="M0 -13 C3 -8 12 -2 12 4 C12 8.5 8 11 4 9.5 C2.2 8.8 1.2 7.8 0.8 6.8 L2.8 13 L-2.8 13 L-0.8 6.8 C-1.2 7.8 -2.2 8.8 -4 9.5 C-8 11 -12 8.5 -12 4 C-12 -2 -3 -8 0 -13 Z"
      fill="#3A2C20"
    />
  );
}

export function DurakCatalogSvg(): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 220 200"
      className="mx-auto h-40 w-44 drop-shadow-[0_8px_16px_rgba(58,44,32,0.13)] dark:drop-shadow-[0_8px_18px_rgba(0,0,0,0.45)] sm:h-44 sm:w-48"
      aria-hidden="true"
    >
      <g transform="translate(76, 108) rotate(-19)">
        <rect x="-42" y="-60" width="84" height="120" rx="9" fill="#FAF2E1" stroke="#D5C4A8" strokeWidth="1.4" />
        <HeartPath cx={-28} cy={-43} scale={0.48} />
        <HeartPath cx={0} cy={0} scale={1.35} />
      </g>
      <g transform="translate(110, 102) rotate(-2)">
        <rect x="-42" y="-60" width="84" height="120" rx="9" fill="#FBF4E6" stroke="#D5C4A8" strokeWidth="1.4" />
        <HeartPath cx={-28} cy={-43} scale={0.48} />
        <HeartPath cx={0} cy={-2} scale={1.3} />
      </g>
      <g transform="translate(142, 110) rotate(17)">
        <rect x="-42" y="-60" width="84" height="120" rx="9" fill="#FFF9EE" stroke="#CFC0A5" strokeWidth="1.4" />
        <SpadePath cx={-28} cy={-43} scale={0.45} />
        <SpadePath cx={0} cy={-1} scale={1.45} />
        <g transform="rotate(180)">
          <SpadePath cx={-28} cy={-43} scale={0.45} />
        </g>
      </g>
    </svg>
  );
}

const BATTLESHIP_MISSES: readonly [number, number][] = [
  [1, 6], [2, 2], [4, 5], [6, 1], [6, 6], [7, 4],
];

export function BattleshipCatalogSvg(): React.JSX.Element {
  const lines: React.JSX.Element[] = [];
  for (let i = 1; i < 8; i += 1) {
    const pos = 20 + i * 20;
    lines.push(
      <line key={`v-${i}`} x1={pos} y1="20" x2={pos} y2="180" stroke="#C5D3D6" strokeWidth="1" />,
      <line key={`h-${i}`} x1="20" y1={pos} x2="180" y2={pos} stroke="#C5D3D6" strokeWidth="1" />,
    );
  }

  return (
    <svg
      viewBox="0 0 200 200"
      className="mx-auto h-40 w-40 drop-shadow-[0_8px_16px_rgba(58,44,32,0.15)] dark:drop-shadow-[0_8px_18px_rgba(0,0,0,0.45)] sm:h-44 sm:w-44"
      aria-hidden="true"
    >
      <rect x="10" y="10" width="180" height="180" rx="10" fill="#5D3F28" />
      <rect x="14" y="14" width="172" height="172" rx="7" fill="#775338" />
      <rect x="20" y="20" width="160" height="160" rx="3" fill="#EBF1F2" />
      {lines}
      <rect x="24" y="44" width="72" height="12" rx="6" fill="#56704F" stroke="#3E5339" strokeWidth="1.2" />
      <rect x="144" y="64" width="12" height="52" rx="6" fill="#56704F" stroke="#3E5339" strokeWidth="1.2" />
      <rect x="44" y="124" width="52" height="12" rx="6" fill="#3A2C20" />
      <rect x="104" y="144" width="32" height="12" rx="6" fill="#56704F" stroke="#3E5339" strokeWidth="1.2" />
      {BATTLESHIP_MISSES.map(([r, c]) => (
        <circle key={`m-${r}-${c}`} cx={30 + c * 20} cy={30 + r * 20} r="2.8" fill="#8EA2A8" />
      ))}
      {[[1, 3], [5, 1], [5, 2], [5, 3]].map(([r, c]) => {
        const cx = 30 + c * 20;
        const cy = 30 + r * 20;
        return (
          <g key={`hit-${r}-${c}`}>
            <circle cx={cx} cy={cy} r="6.5" fill="#C45D3E" opacity="0.22" />
            <path d={`M${cx - 4} ${cy - 4}L${cx + 4} ${cy + 4}M${cx + 4} ${cy - 4}L${cx - 4} ${cy + 4}`} stroke="#C45D3E" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        );
      })}
    </svg>
  );
}

export function ChessCatalogSvg(): React.JSX.Element {
  const squares: React.JSX.Element[] = [];
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      squares.push(
        <rect
          key={`c-${row}-${col}`}
          x={20 + col * 40}
          y={20 + row * 40}
          width="40"
          height="40"
          fill={(row + col) % 2 === 1 ? '#8F6A4A' : '#EFE3CE'}
        />,
      );
    }
  }

  return (
    <svg
      viewBox="0 0 200 200"
      className="mx-auto h-40 w-40 drop-shadow-[0_8px_16px_rgba(58,44,32,0.16)] dark:drop-shadow-[0_8px_18px_rgba(0,0,0,0.45)] sm:h-44 sm:w-44"
      aria-hidden="true"
    >
      <rect x="10" y="10" width="180" height="180" rx="10" fill="#5D3F28" />
      <rect x="14" y="14" width="172" height="172" rx="7" fill="#775338" />
      <rect x="18" y="18" width="164" height="164" rx="3" fill="#EFE3CE" />
      {squares}
      <g transform="translate(64, 148)" fill="#F7EBD7" stroke="#8C6E4D" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M-18 0H18L14 -12H-14Z" />
        <path d="M-11 -12C-12 -32 -15 -46 -18 -56C-8 -62 8 -62 18 -56C15 -46 12 -32 11 -12Z" />
        <path d="M0 -61V-78M-7 -71H7" stroke="#8C6E4D" strokeWidth="3.2" strokeLinecap="round" />
        <rect x="-21" y="0" width="42" height="8" rx="3" />
      </g>
      <g transform="translate(136, 150)" fill="#3A2719" stroke="#6E4E37" strokeWidth="2" strokeLinejoin="round">
        <path d="M-17 0H18C18 -14 14 -30 8 -42C14 -45 17 -53 13 -62C8 -70 -2 -74 -11 -70L-18 -56L-11 -51L-18 -40C-9 -38 -4 -41 0 -46C-3 -33 -12 -22 -17 0Z" />
        <rect x="-20" y="0" width="40" height="8" rx="3" />
      </g>
    </svg>
  );
}
