'use client';

import type { BackgammonColor, BackgammonPoint } from '@boardgame/shared';
import { cn } from '@/lib/cn';
import {
  BOTTOM_LEFT_POINTS,
  BOTTOM_RIGHT_POINTS,
  TOP_LEFT_POINTS,
  TOP_RIGHT_POINTS,
} from './backgammonMeta';

export interface BackgammonBoardProps {
  points: readonly BackgammonPoint[];
  bar: Readonly<Record<BackgammonColor, number>>;
  borneOff: Readonly<Record<BackgammonColor, number>>;
  myColor: BackgammonColor | null;
  selectedFrom: number | 'bar' | null;
  legalSourceSet: ReadonlySet<number | 'bar'>;
  legalTargetPoints: ReadonlySet<number>;
  canBearOffSelected: boolean;
  isInteractive: boolean;
  onPointClick: (index: number) => void;
  onBarClick: () => void;
  onBearOffClick: () => void;
}

const MAX_VISIBLE_DISCS = 5;

function CheckerDisc({
  color,
  extraCount,
  isHighlighted,
  isSelected,
}: {
  color: BackgammonColor;
  extraCount: number;
  isHighlighted: boolean;
  isSelected: boolean;
}): React.JSX.Element {
  return (
    <span
      className={cn(
        'relative flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-transform sm:h-7 sm:w-7',
        color === 'white'
          ? 'border-[#BBA382] bg-[radial-gradient(circle_at_32%_28%,#FFFDF9,#EAE0CE_68%,#D6C4A8)] text-[#3A2C20] shadow-[0_2px_4px_rgba(38,24,12,0.38),inset_0_1px_1px_#FFFFFF]'
          : 'border-[#1C130C] bg-[radial-gradient(circle_at_32%_28%,#624936,#362519_65%,#1F140D)] text-[#FFFDF8] shadow-[0_2px_4px_rgba(0,0,0,0.5),inset_0_1px_1px_rgba(255,255,255,0.18)]',
        isHighlighted && 'ring-2 ring-[#719467] ring-offset-1 ring-offset-transparent',
        isSelected && 'scale-110 ring-2 ring-[#C45D3E]',
      )}
    >
      <span
        className={cn(
          'pointer-events-none absolute inset-[3px] rounded-full border',
          color === 'white' ? 'border-[#CBB697]/75' : 'border-[#7E624A]/50',
        )}
      />
      <span
        className={cn(
          'pointer-events-none absolute inset-[6px] hidden rounded-full border sm:block',
          color === 'white' ? 'border-[#D8C7AE]/50' : 'border-[#5D4634]/45',
        )}
      />
      {extraCount > 0 && (
        <span className="relative z-10 text-[9px] font-extrabold leading-none sm:text-[11px]">
          {extraCount}
        </span>
      )}
    </span>
  );
}

function BoardPoint({
  index,
  point,
  isTop,
  isSelected,
  isLegalSource,
  isLegalTarget,
  isInteractive,
  onClick,
}: {
  index: number;
  point: BackgammonPoint;
  isTop: boolean;
  isSelected: boolean;
  isLegalSource: boolean;
  isLegalTarget: boolean;
  isInteractive: boolean;
  onClick: () => void;
}): React.JSX.Element {
  const isEven = index % 2 === 0;
  const visibleCount = Math.min(point.count, MAX_VISIBLE_DISCS);
  const canClick = isInteractive && (isLegalSource || isLegalTarget || isSelected);

  return (
    <button
      type="button"
      disabled={!canClick}
      onClick={onClick}
      aria-label={`Пункт ${index + 1}`}
      className={cn(
        'group relative flex h-full min-w-0 flex-1 flex-col items-center py-1 transition focus:outline-none',
        isTop ? 'justify-start' : 'justify-end',
        canClick ? 'cursor-pointer' : 'cursor-default',
        isLegalTarget && 'bg-olive/20 ring-1 ring-inset ring-olive/85',
        isSelected && 'bg-terracotta/15',
      )}
    >
      <svg
        viewBox="0 0 40 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-x-[2px] h-[88%] w-[calc(100%-4px)] drop-shadow-[0_1px_1px_rgba(58,44,32,0.18)]',
          isTop ? 'top-0' : 'bottom-0 rotate-180',
        )}
      >
        <polygon
          points="1,0 39,0 20,99"
          className={cn(
            'stroke-[#3A2C20]/35 dark:stroke-[#1B120B]/75',
            isEven ? 'fill-[#B35339] dark:fill-[#A34932]' : 'fill-[#4B5B43] dark:fill-[#495C41]',
          )}
          strokeWidth="1.2"
        />
      </svg>

      <div
        className={cn(
          'relative z-10 flex items-center gap-0.5',
          isTop ? 'flex-col' : 'flex-col-reverse',
        )}
      >
        {point.owner &&
          Array.from({ length: visibleCount }, (_, idx) => {
            const isLastVisible = idx === visibleCount - 1;
            return (
              <CheckerDisc
                key={idx}
                color={point.owner!}
                extraCount={isLastVisible && point.count > MAX_VISIBLE_DISCS ? point.count : 0}
                isHighlighted={isLastVisible && isLegalSource && !isSelected}
                isSelected={isLastVisible && isSelected}
              />
            );
          })}
      </div>

      {isLegalTarget && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none relative z-20 mt-1 h-2.5 w-2.5 rounded-full bg-olive shadow-[0_0_8px_rgba(86,112,79,0.85)] ring-2 ring-[#FFFDF8]',
            !isTop && 'mb-1 mt-0',
          )}
        />
      )}
    </button>
  );
}

function PointNumbersRow({
  leftIndices,
  rightIndices,
}: {
  leftIndices: readonly number[];
  rightIndices: readonly number[];
}): React.JSX.Element {
  const renderNums = (indices: readonly number[]) => (
    <div className="flex flex-1 items-center">
      {indices.map((idx) => (
        <span
          key={idx}
          className="flex-1 text-center text-[9px] font-semibold tabular-nums text-[#E5CFA8]/70 sm:text-[10px]"
        >
          {idx + 1}
        </span>
      ))}
    </div>
  );

  return (
    <div className="flex w-full items-center px-0.5">
      {renderNums(leftIndices)}
      <div className="w-7 shrink-0 sm:w-10" aria-hidden="true" />
      {renderNums(rightIndices)}
      <div className="ml-1.5 w-8 shrink-0 sm:ml-2 sm:w-12" aria-hidden="true" />
    </div>
  );
}

function CenterBar({
  bar,
  selectedFrom,
  canSelectBar,
  onBarClick,
}: {
  bar: Readonly<Record<BackgammonColor, number>>;
  selectedFrom: number | 'bar' | null;
  canSelectBar: boolean;
  onBarClick: () => void;
}): React.JSX.Element {
  return (
    <button
      type="button"
      disabled={!canSelectBar}
      onClick={onBarClick}
      aria-label="Бар"
      className={cn(
        'relative flex w-7 shrink-0 flex-col items-center justify-between border-x-2 border-[#3C2615] bg-gradient-to-b from-[#6B4A2E] via-[#583B23] to-[#462E1B] py-2.5 shadow-[inset_0_0_10px_rgba(0,0,0,0.35)] dark:border-[#24160C] dark:from-[#4E3622] dark:via-[#3E2A1A] dark:to-[#2D1D11] sm:w-10',
        canSelectBar ? 'cursor-pointer hover:brightness-110' : 'cursor-default',
        selectedFrom === 'bar' && 'ring-2 ring-inset ring-[#FFFDF8]',
      )}
    >
      <span className="h-3 w-4 rounded-sm border border-[#92703A] bg-gradient-to-b from-[#E0C387] to-[#9E7B42] shadow-sm sm:w-5" />
      <div className="flex flex-col items-center gap-1">
        {bar.black > 0 && (
          <CheckerDisc
            color="black"
            extraCount={bar.black > 1 ? bar.black : 0}
            isHighlighted={canSelectBar && selectedFrom !== 'bar'}
            isSelected={selectedFrom === 'bar'}
          />
        )}
      </div>
      <span className="text-[8px] font-bold uppercase tracking-widest text-[#E5CFA8]/55 sm:text-[9px]">
        бар
      </span>
      <div className="flex flex-col items-center gap-1">
        {bar.white > 0 && (
          <CheckerDisc
            color="white"
            extraCount={bar.white > 1 ? bar.white : 0}
            isHighlighted={canSelectBar && selectedFrom !== 'bar'}
            isSelected={selectedFrom === 'bar'}
          />
        )}
      </div>
      <span className="h-3 w-4 rounded-sm border border-[#92703A] bg-gradient-to-b from-[#E0C387] to-[#9E7B42] shadow-sm sm:w-5" />
    </button>
  );
}

function BearOffStack({
  color,
  count,
}: {
  color: BackgammonColor;
  count: number;
}): React.JSX.Element {
  return (
    <div className="flex flex-col items-center gap-[2px]">
      {Array.from({ length: Math.min(count, 15) }, (_, idx) => (
        <span
          key={idx}
          className={cn(
            'h-[5px] w-5 rounded-[2px] border sm:h-[6px] sm:w-7',
            color === 'white'
              ? 'border-[#C8B294] bg-gradient-to-r from-[#FFFDF8] to-[#DFCEB4]'
              : 'border-[#1B120B] bg-gradient-to-r from-[#573F2E] to-[#261910]',
          )}
        />
      ))}
    </div>
  );
}

function BearOffTray({
  borneOff,
  myColor,
  canBearOffSelected,
  onBearOffClick,
}: {
  borneOff: Readonly<Record<BackgammonColor, number>>;
  myColor: BackgammonColor | null;
  canBearOffSelected: boolean;
  onBearOffClick: () => void;
}): React.JSX.Element {
  return (
    <button
      type="button"
      disabled={!canBearOffSelected}
      onClick={onBearOffClick}
      aria-label="Лоток виведених фішок"
      className={cn(
        'ml-1.5 flex w-8 shrink-0 flex-col items-center justify-between rounded-xl border p-1 shadow-[inset_0_2px_8px_rgba(0,0,0,0.4)] transition sm:ml-2 sm:w-12 sm:p-1.5',
        canBearOffSelected
          ? 'cursor-pointer border-[#A3C798] bg-olive ring-2 ring-[#FFFDF8]/85 hover:bg-oliveHover active:scale-95'
          : 'cursor-default border-[#3B2616] bg-[#362314]/85 dark:border-[#24160C] dark:bg-[#26180E]/90',
      )}
    >
      <div className="flex flex-col items-center gap-1">
        <span className="text-[9px] font-bold tabular-nums text-[#E5CFA8]/75">
          {borneOff.black}
        </span>
        <BearOffStack color="black" count={borneOff.black} />
      </div>

      {canBearOffSelected && (
        <span className="rounded-md bg-[#FFFDF8]/95 px-1 py-0.5 text-[8px] font-extrabold uppercase tracking-tight text-[#3A2C20] shadow-sm dark:bg-surface/95 dark:text-textPrimary sm:text-[9px]">
          Вивести
        </span>
      )}

      <div className="flex flex-col items-center gap-1">
        <BearOffStack color="white" count={borneOff.white} />
        <span
          className={cn(
            'text-[9px] font-bold tabular-nums',
            myColor === 'white' ? 'text-[#FFFDF8]' : 'text-[#E5CFA8]/75',
          )}
        >
          {borneOff.white}
        </span>
      </div>
    </button>
  );
}

export function BackgammonBoard(props: BackgammonBoardProps): React.JSX.Element {
  const renderRow = (indices: readonly number[], isTop: boolean) =>
    indices.map((idx) => (
      <BoardPoint
        key={idx}
        index={idx}
        point={props.points[idx]!}
        isTop={isTop}
        isSelected={props.selectedFrom === idx}
        isLegalSource={props.legalSourceSet.has(idx)}
        isLegalTarget={props.legalTargetPoints.has(idx)}
        isInteractive={props.isInteractive}
        onClick={() => props.onPointClick(idx)}
      />
    ));

  return (
    <div className="flex min-h-0 w-full max-w-3xl flex-1 flex-col justify-center">
      <div className="flex min-h-0 flex-1 flex-col rounded-[22px] border-2 border-[#3C2716] bg-gradient-to-br from-[#6B4A2E] via-[#583B23] to-[#422B18] p-2 shadow-[0_18px_40px_-14px_rgba(38,24,12,0.55)] ring-1 ring-inset ring-[#C9A66B]/30 dark:border-[#24160C] dark:from-[#4C3420] dark:via-[#3C2817] dark:to-[#2B1B0F] dark:shadow-[0_18px_40px_-14px_rgba(0,0,0,0.75)] dark:ring-[#C9A66B]/15 sm:rounded-[28px] sm:p-3">
        <PointNumbersRow leftIndices={TOP_LEFT_POINTS} rightIndices={TOP_RIGHT_POINTS} />

        <div className="my-1 flex min-h-0 flex-1 items-stretch">
          <div className="flex min-w-0 flex-1 overflow-hidden rounded-xl border-2 border-[#3C2716] bg-gradient-to-b from-[#F5ECDB] via-[#EFE2CA] to-[#E8D7B9] shadow-[inset_0_3px_14px_rgba(58,44,32,0.2)] dark:border-[#24160C] dark:from-[#453324] dark:via-[#3C2B1E] dark:to-[#332419] dark:shadow-[inset_0_3px_14px_rgba(0,0,0,0.48)] sm:rounded-2xl">
            <div className="flex min-w-0 flex-1 flex-col justify-between">
              <div className="flex h-[47%] min-h-[112px] w-full">{renderRow(TOP_LEFT_POINTS, true)}</div>
              <div className="h-[6%] border-y border-[#D5BF9E]/45 bg-[#DFCDAE]/45 dark:border-[#2B1D12]/60 dark:bg-[#2C1F14]/55" />
              <div className="flex h-[47%] min-h-[112px] w-full">{renderRow(BOTTOM_LEFT_POINTS, false)}</div>
            </div>

            <CenterBar
              bar={props.bar}
              selectedFrom={props.selectedFrom}
              canSelectBar={props.isInteractive && props.legalSourceSet.has('bar')}
              onBarClick={props.onBarClick}
            />

            <div className="flex min-w-0 flex-1 flex-col justify-between">
              <div className="flex h-[47%] min-h-[112px] w-full">{renderRow(TOP_RIGHT_POINTS, true)}</div>
              <div className="h-[6%] border-y border-[#D5BF9E]/45 bg-[#DFCDAE]/45 dark:border-[#2B1D12]/60 dark:bg-[#2C1F14]/55" />
              <div className="flex h-[47%] min-h-[112px] w-full">{renderRow(BOTTOM_RIGHT_POINTS, false)}</div>
            </div>
          </div>

          <BearOffTray
            borneOff={props.borneOff}
            myColor={props.myColor}
            canBearOffSelected={props.canBearOffSelected}
            onBearOffClick={props.onBearOffClick}
          />
        </div>

        <PointNumbersRow leftIndices={BOTTOM_LEFT_POINTS} rightIndices={BOTTOM_RIGHT_POINTS} />
      </div>
    </div>
  );
}
