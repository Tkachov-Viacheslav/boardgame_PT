'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { DominoPlacedTile, DominoSide } from '@boardgame/shared';
import { motion } from 'framer-motion';
import { cn } from '@/lib/cn';
import { DominoTile } from './DominoTile';
import { computeDominoSnakeLayout, type SnakeEndCap } from './dominoSnakeLayout';

export interface DominoChainAreaProps {
  chain: readonly DominoPlacedTile[];
  leftEnd: number | null;
  rightEnd: number | null;
  boneyardCount: number;
  statusText: string;
  isMyTurn?: boolean;
  isChoosingSide: boolean;
  onChooseSide: (side: DominoSide) => void;
  onCancelSelection: () => void;
}

function useContainerWidth(): { ref: React.RefObject<HTMLDivElement | null>; width: number } {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>(360);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width;
      if (next) setWidth(next);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

function SideDropButton({
  side,
  endValue,
  onClick,
}: {
  side: DominoSide;
  endValue: number;
  onClick: () => void;
}): React.JSX.Element {
  const label = side === 'left' ? `← Ліворуч (${endValue})` : `Праворуч (${endValue}) →`;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={{ scale: 0.92, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      className="min-h-[34px] shrink-0 rounded-xl border border-[#FFFDF8]/80 bg-olive px-3 py-1 text-xs font-extrabold text-onAccent shadow-md transition hover:bg-oliveHover dark:border-borderWarm sm:px-3.5"
    >
      {label}
    </motion.button>
  );
}

function getCapTransformClass(anchor: SnakeEndCap['anchor']): string {
  if (anchor === 'left') return '-translate-x-full -translate-y-1/2';
  if (anchor === 'right') return '-translate-y-1/2';
  return '-translate-x-1/2';
}

function SnakeEndCapBadge({
  cap,
  label,
  value,
  isInteractive,
  onClick,
}: {
  cap: SnakeEndCap;
  label: string;
  value: number;
  isInteractive: boolean;
  onClick?: () => void;
}): React.JSX.Element {
  const posClass = cn('absolute z-10', getCapTransformClass(cap.anchor));

  if (isInteractive && onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        aria-label={label}
        animate={{ scale: [1, 1.08, 1] }}
        transition={{ duration: 1.2, repeat: Infinity }}
        style={{ left: cap.x, top: cap.y }}
        className={cn(
          posClass,
          'inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg border-2 border-[#FFFDF8] bg-olive px-1.5 text-xs font-extrabold text-onAccent shadow-[0_0_12px_rgba(86,112,79,0.65)] hover:bg-oliveHover dark:border-borderWarm',
        )}
      >
        {value}
      </motion.button>
    );
  }

  return (
    <span
      aria-label={`${label}: ${value}`}
      style={{ left: cap.x, top: cap.y }}
      className={cn(
        posClass,
        'inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg border border-borderWarm bg-surface/85 px-1.5 text-xs font-extrabold text-textMuted shadow-sm',
      )}
    >
      {value}
    </span>
  );
}

function ChainStatusHeader({
  boneyardCount,
  statusText,
}: {
  boneyardCount: number;
  statusText: string;
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
      <span className="rounded-full border border-borderWarm bg-surface/90 px-3 py-1 text-xs font-bold text-textPrimary shadow-sm">
        Базар: {boneyardCount}
      </span>
      <span className="max-w-[260px] truncate rounded-full border border-borderWarm/90 bg-table/80 px-3 py-1 text-xs font-semibold text-textPrimary/80 shadow-sm dark:bg-surface/85 sm:max-w-[420px]">
        {statusText}
      </span>
    </div>
  );
}

function ChainSnakeCanvas({
  chain,
  leftEnd,
  rightEnd,
  containerWidth,
  isChoosingSide,
  onChooseSide,
}: Pick<
  DominoChainAreaProps,
  'chain' | 'leftEnd' | 'rightEnd' | 'isChoosingSide' | 'onChooseSide'
> & { containerWidth: number }): React.JSX.Element {
  const isWide = containerWidth >= 640;
  const unitPx = isWide ? (chain.length > 18 ? 28 : 34) : chain.length > 16 ? 22 : 26;
  const tileSize = unitPx >= 30 ? 'md' : 'sm';
  const gapPx = isWide ? 4 : 3;
  const maxRowWidth = Math.max(180, containerWidth - 96);

  const layout = useMemo(
    () => computeDominoSnakeLayout(chain, maxRowWidth, unitPx, gapPx),
    [chain, gapPx, maxRowWidth, unitPx],
  );

  return (
    <div
      aria-label="Ланцюжок доміно на столі"
      style={{ width: layout.width, height: layout.height }}
      className="relative mx-auto my-auto shrink-0"
    >
      {layout.leftCap && leftEnd !== null && (
        <SnakeEndCapBadge
          cap={layout.leftCap}
          label="Лівий край"
          value={leftEnd}
          isInteractive={isChoosingSide}
          onClick={() => onChooseSide('left')}
        />
      )}

      {layout.items.map((item) => (
        <motion.div
          key={item.id}
          initial={{ opacity: 0, scale: 0.84 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.18 }}
          style={{ left: item.x, top: item.y }}
          className="absolute"
        >
          <DominoTile
            first={item.first}
            second={item.second}
            orientation={item.orientation}
            size={tileSize}
            style={{ width: item.width, height: item.height }}
          />
        </motion.div>
      ))}

      {layout.rightCap && rightEnd !== null && (
        <SnakeEndCapBadge
          cap={layout.rightCap}
          label="Правий край"
          value={rightEnd}
          isInteractive={isChoosingSide}
          onClick={() => onChooseSide('right')}
        />
      )}
    </div>
  );
}

export function DominoChainArea(props: DominoChainAreaProps): React.JSX.Element {
  const { ref, width } = useContainerWidth();

  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-between px-2 py-1.5 sm:px-5 sm:py-2.5">
      <ChainStatusHeader boneyardCount={props.boneyardCount} statusText={props.statusText} />

      <div ref={ref} className="flex min-h-0 w-full flex-1 overflow-auto px-1 py-2">
        {props.chain.length === 0 ? (
          props.isChoosingSide ? (
            <motion.button
              type="button"
              onClick={() => props.onChooseSide('left')}
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="m-auto flex flex-col items-center justify-center rounded-2xl border-2 border-[#FFFDF8]/85 bg-olive px-7 py-5 text-center text-onAccent shadow-[0_10px_28px_rgba(86,112,79,0.4)] transition hover:bg-oliveHover"
            >
              <span className="text-sm font-extrabold sm:text-base">
                Викласти кістяшку на стіл
              </span>
              <span className="mt-1 text-xs text-onAccent/85">
                Натисніть сюди, щоб розпочати ланцюжок
              </span>
            </motion.button>
          ) : (
            <div className="m-auto flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-borderWarm bg-table/60 px-6 py-5 text-center dark:bg-surface/60">
              <p className="text-sm font-bold text-textPrimary/80">Стіл порожній</p>
              <p className="mt-1 text-xs text-textMuted">
                {props.isMyTurn
                  ? 'Оберіть кістяшку в руці, щоб розпочати ланцюжок'
                  : 'Очікування першого ходу…'}
              </p>
            </div>
          )
        ) : (
          <ChainSnakeCanvas
            chain={props.chain}
            leftEnd={props.leftEnd}
            rightEnd={props.rightEnd}
            containerWidth={width}
            isChoosingSide={props.isChoosingSide}
            onChooseSide={props.onChooseSide}
          />
        )}
      </div>

      <div
        className={cn(
          'flex min-h-[36px] shrink-0 flex-wrap items-center justify-center gap-2',
          !props.isChoosingSide && 'invisible',
        )}
      >
        {props.chain.length > 0 && props.leftEnd !== null && (
          <SideDropButton
            side="left"
            endValue={props.leftEnd}
            onClick={() => props.onChooseSide('left')}
          />
        )}
        <button
          type="button"
          onClick={props.onCancelSelection}
          className="rounded-full border border-borderWarm bg-surface/90 px-3 py-1 text-[11px] font-semibold text-textMuted transition hover:text-textPrimary"
        >
          Скасувати
        </button>
        {props.chain.length > 0 && props.rightEnd !== null && (
          <SideDropButton
            side="right"
            endValue={props.rightEnd}
            onClick={() => props.onChooseSide('right')}
          />
        )}
      </div>
    </div>
  );
}
