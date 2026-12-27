'use client';

import { ArrowRight } from 'lucide-react';
import { ChessPieceIcon, OWL_PIECE_LIST } from '@/components/games/chess/ChessPieceIcon';
import type { RulesVisualId } from '@/lib/gameRules';

const DIE_PIPS: Readonly<Record<number, readonly [number, number][]>> = {
  1: [[12, 12]],
  2: [
    [7, 7],
    [17, 17],
  ],
  3: [
    [7, 7],
    [12, 12],
    [17, 17],
  ],
  4: [
    [7, 7],
    [17, 7],
    [7, 17],
    [17, 17],
  ],
  5: [
    [7, 7],
    [17, 7],
    [12, 12],
    [7, 17],
    [17, 17],
  ],
  6: [
    [7, 6.5],
    [17, 6.5],
    [7, 12],
    [17, 12],
    [7, 17.5],
    [17, 17.5],
  ],
};

export function DiceFaceRow({ values }: { values: readonly number[] }): React.JSX.Element {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label={`Приклад: ${values.join('-')}`}>
      {values.map((val, idx) => (
        <svg
          key={`${val}-${idx}`}
          viewBox="0 0 24 24"
          className="h-6 w-6 rounded-md border border-borderWarm bg-surface text-textPrimary shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
          aria-hidden="true"
        >
          {(DIE_PIPS[val] ?? DIE_PIPS[1]).map(([cx, cy], pIdx) => (
            <circle key={pIdx} cx={cx} cy={cy} r="2.1" fill="currentColor" />
          ))}
        </svg>
      ))}
    </div>
  );
}

function DurakHierarchyVisual(): React.JSX.Element {
  const steps = [
    { label: 'Карта', sub: '6–A / 2–A', tone: 'border-borderWarm bg-surface text-textPrimary' },
    { label: 'Старша', sub: 'тієї ж масті', tone: 'border-borderWarm bg-surface text-textPrimary' },
    { label: 'Козир', sub: 'б’є масті', tone: 'border-olive/40 bg-felt/80 text-olive' },
    { label: 'Чорний Джокер', sub: '52 карти', tone: 'border-textPrimary/35 bg-textPrimary/10 text-textPrimary' },
    { label: 'Червоний Джокер', sub: 'непереможний', tone: 'border-terracotta/45 bg-terracotta/15 text-terracotta' },
  ];

  return (
    <div className="rounded-2xl border border-borderWarm/90 bg-canvas/75 p-3">
      <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-textMuted">
        Ієрархія побиття
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {steps.map((step, index) => (
          <div key={step.label} className="flex items-center gap-1.5">
            <div className={`rounded-lg border px-2 py-1 text-center ${step.tone}`}>
              <span className="block text-[11px] font-bold leading-tight">{step.label}</span>
              <span className="block text-[10px] opacity-75">{step.sub}</span>
            </div>
            {index < steps.length - 1 && (
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-textMuted/70" aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function BattleshipFleetVisual(): React.JSX.Element {
  const fleet = [
    { count: 1, decks: 4, label: '1× 4-палубний' },
    { count: 2, decks: 3, label: '2× 3-палубні' },
    { count: 3, decks: 2, label: '3× 2-палубні' },
    { count: 4, decks: 1, label: '4× 1-палубні' },
  ];

  return (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto]">
      <div className="rounded-2xl border border-borderWarm/90 bg-canvas/75 p-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-textMuted">
          Склад флоту (10 кораблів)
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {fleet.map((ship) => (
            <div key={ship.label} className="flex items-center justify-between gap-2 rounded-xl border border-borderWarm/70 bg-surface/80 px-2.5 py-1.5">
              <div className="flex gap-0.5" aria-hidden="true">
                {Array.from({ length: ship.decks }).map((_, idx) => (
                  <span
                    key={idx}
                    className="h-3.5 w-3.5 rounded-[3px] border border-olive/45 bg-olive/25"
                  />
                ))}
              </div>
              <span className="text-[11px] font-semibold text-textPrimary">{ship.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col items-center justify-center rounded-2xl border border-borderWarm/90 bg-canvas/75 px-3.5 py-3">
        <div className="grid grid-cols-3 gap-0.5" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => {
            const isShip = cell === 4;
            return (
              <span
                key={cell}
                className={`flex h-5 w-5 items-center justify-center rounded-[3px] border text-[10px] font-bold ${
                  isShip
                    ? 'border-olive bg-olive/30 text-olive'
                    : 'border-terracotta/30 bg-terracotta/10 text-terracotta/80'
                }`}
              >
                {isShip ? '■' : '×'}
              </span>
            );
          })}
        </div>
        <span className="mt-1.5 text-center text-[10px] font-semibold leading-tight text-textMuted">
          Без дотику
          <br />
          навіть кутами
        </span>
      </div>
    </div>
  );
}

function UnoSpecialsVisual(): React.JSX.Element {
  const cards = [
    { symbol: '⊘', name: 'Пропуск', desc: 'Наступний пропускає хід', bg: 'bg-sky-600/90 text-white' },
    { symbol: '⇄', name: 'Реверс', desc: 'Зміна напрямку гри', bg: 'bg-emerald-600/90 text-white' },
    { symbol: '+2', name: 'Добрати 2', desc: '+2 і пропуск (якщо не перекрито)', bg: 'bg-amber-500/95 text-slate-950' },
    { symbol: '+4', name: 'Дика +4', desc: 'Новий колір, +4 і пропуск (якщо не перекрито)', bg: 'bg-[#2E241C] text-white border border-borderWarm/40 dark:border-white/20' },
  ];

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.name}
          className="flex flex-col items-center rounded-2xl border border-borderWarm/90 bg-canvas/75 px-2.5 py-2.5 text-center"
        >
          <span
            className={`flex h-9 w-7 items-center justify-center rounded-lg text-sm font-extrabold shadow-sm ${card.bg}`}
            aria-hidden="true"
          >
            {card.symbol}
          </span>
          <span className="mt-1.5 text-xs font-bold text-textPrimary">{card.name}</span>
          <span className="mt-0.5 text-[10px] leading-snug text-textMuted">{card.desc}</span>
        </div>
      ))}
    </div>
  );
}

function RoulettePayoutsVisual(): React.JSX.Element {
  const payouts = [
    { bet: 'Точне число', example: '0–36', mult: '3×', tone: 'text-terracotta border-terracotta/30 bg-terracotta/10' },
    { bet: 'Дюжина / Стовпець', example: '1–12, 13–24, 25–36 або ряд', mult: '2×', tone: 'text-olive border-olive/30 bg-felt/85' },
    { bet: 'Колір / Парність / Половина', example: 'Червоне · Чорне · Пар · Непар · 1–18 · 19–36', mult: '1.5×', tone: 'text-textPrimary border-borderWarm bg-surface' },
  ];

  return (
    <div className="rounded-2xl border border-borderWarm/90 bg-canvas/75 p-3">
      <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-textMuted">
        Таблиця виплат (загальне повернення зі ставкою)
      </p>
      <div className="mt-2 space-y-1.5">
        {payouts.map((row) => (
          <div
            key={row.bet}
            className="flex items-center justify-between gap-2 rounded-xl border border-borderWarm/75 bg-surface/85 px-3 py-1.5"
          >
            <div className="min-w-0">
              <span className="text-xs font-semibold text-textPrimary">{row.bet}</span>
              <span className="ml-2 text-[11px] text-textMuted">{row.example}</span>
            </div>
            <span className={`shrink-0 rounded-md border px-2 py-0.5 text-xs font-bold tabular-nums ${row.tone}`}>
              {row.mult}
            </span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[10px] leading-snug text-textMuted">
        Ставка вже включена в множник; дробові виплати округлюються до цілого.
      </p>
    </div>
  );
}

export function OwlPiecesVisual(): React.JSX.Element {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {OWL_PIECE_LIST.map((item) => (
        <div
          key={item.type}
          className="flex items-center gap-2.5 rounded-2xl border border-borderWarm/90 bg-canvas/75 px-3 py-2"
        >
          <div className="flex shrink-0 items-center rounded-xl bg-[#EFE3CE] p-1 dark:bg-boardLight/85">
            <ChessPieceIcon
              type={item.type}
              color="white"
              variant="owl"
              sizePx={34}
              sizes="34px"
              className="h-8 w-8"
            />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-textPrimary">
              {item.number}. {item.nameUk}
            </p>
            <p className="text-[11px] leading-snug text-textMuted">{item.shortHintUk}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export function RulesVisualBlock({ visualId }: { visualId: RulesVisualId }): React.JSX.Element {
  switch (visualId) {
    case 'durak-hierarchy':
      return <DurakHierarchyVisual />;
    case 'battleship-fleet':
      return <BattleshipFleetVisual />;
    case 'chess-owl-pieces':
      return <OwlPiecesVisual />;
    case 'uno-specials':
      return <UnoSpecialsVisual />;
    case 'roulette-payouts':
      return <RoulettePayoutsVisual />;
  }
}
