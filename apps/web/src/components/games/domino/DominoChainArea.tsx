'use client';

import type { DominoPlacedTile, DominoSide } from '@boardgame/shared';
import { motion } from 'framer-motion';
import { cn } from '@/lib/cn';
import { DominoTile } from './DominoTile';

export interface DominoChainAreaProps {
  chain: readonly DominoPlacedTile[];
  leftEnd: number | null;
  rightEnd: number | null;
  boneyardCount: number;
  statusText: string;
  isChoosingSide: boolean;
  onChooseSide: (side: DominoSide) => void;
  onCancelSelection: () => void;
}

function SideDropButton({
  side,
  endValue,
  onClick,
}: {
  side: DominoSide;
  endValue: number;
  onClick: () => void;
}): JSX.Element {
  const label = side === 'left' ? `← Ліворуч (${endValue})` : `Праворуч (${endValue}) →`;

  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.96 }}
      className="min-h-[38px] shrink-0 rounded-xl border-2 border-[#FFFDF8]/80 bg-[#56704F] px-3 py-1.5 text-xs font-extrabold text-[#FFFDF8] shadow-[0_0_16px_rgba(86,112,79,0.5)] transition hover:bg-[#496043] sm:min-h-[42px] sm:px-3.5 sm:text-sm"
    >
      {label}
    </motion.button>
  );
}

function EndCapBadge({ label, value }: { label: string; value: number }): JSX.Element {
  return (
    <span
      aria-label={`${label}: ${value}`}
      className="inline-flex h-7 min-w-[28px] shrink-0 items-center justify-center rounded-lg border border-[#D5BF9E] bg-[#FFFDF8]/85 px-1.5 text-xs font-extrabold text-[#7A6A58] shadow-sm"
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
}): JSX.Element {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
      <span className="rounded-full border border-[#D5BF9E] bg-[#FFFDF8]/90 px-3 py-1 text-xs font-bold text-[#3A2C20] shadow-sm">
        Базар: {boneyardCount}
      </span>
      <span className="max-w-[260px] truncate rounded-full border border-[#D5BF9E]/90 bg-[#EFE6D5]/95 px-3 py-1 text-xs font-semibold text-[#5E4D3B] shadow-sm sm:max-w-[420px]">
        {statusText}
      </span>
    </div>
  );
}

function ChainTilesFlow({
  chain,
  leftEnd,
  rightEnd,
  isChoosingSide,
  onChooseSide,
}: Pick<
  DominoChainAreaProps,
  'chain' | 'leftEnd' | 'rightEnd' | 'isChoosingSide' | 'onChooseSide'
>): JSX.Element {
  const tileSize = chain.length > 14 ? 'sm' : 'md';

  return (
    <div
      aria-label="Ланцюжок доміно на столі"
      className="flex max-w-full flex-wrap items-center justify-center gap-1.5 sm:gap-2"
    >
      {isChoosingSide && leftEnd !== null ? (
        <SideDropButton side="left" endValue={leftEnd} onClick={() => onChooseSide('left')} />
      ) : (
        leftEnd !== null && <EndCapBadge label="Лівий край" value={leftEnd} />
      )}
      {chain.map((tile) => (
        <motion.div
          key={tile.id}
          layout
          initial={{ opacity: 0, scale: 0.82 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.18 }}
          className="shrink-0"
        >
          <DominoTile
            first={tile.left}
            second={tile.right}
            orientation={tile.isDouble ? 'vertical' : 'horizontal'}
            size={tileSize}
          />
        </motion.div>
      ))}
      {isChoosingSide && rightEnd !== null ? (
        <SideDropButton side="right" endValue={rightEnd} onClick={() => onChooseSide('right')} />
      ) : (
        rightEnd !== null && <EndCapBadge label="Правий край" value={rightEnd} />
      )}
    </div>
  );
}

export function DominoChainArea(props: DominoChainAreaProps): JSX.Element {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-between px-2 py-1.5 sm:px-5 sm:py-2.5">
      <ChainStatusHeader boneyardCount={props.boneyardCount} statusText={props.statusText} />

      <div className="flex min-h-0 w-full flex-1 items-center justify-center overflow-y-auto px-1 py-2">
        {props.chain.length === 0 ? (
          props.isChoosingSide ? (
            <motion.button
              type="button"
              onClick={() => props.onChooseSide('left')}
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#FFFDF8]/85 bg-[#56704F] px-7 py-5 text-center text-[#FFFDF8] shadow-[0_10px_28px_rgba(86,112,79,0.4)] transition hover:bg-[#496043]"
            >
              <span className="text-sm font-extrabold sm:text-base">
                Викласти кістяшку на стіл
              </span>
              <span className="mt-1 text-xs text-[#FFFDF8]/85">
                Натисніть сюди, щоб розпочати ланцюжок
              </span>
            </motion.button>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#CBB594] bg-[#EFE6D5]/60 px-6 py-5 text-center">
              <p className="text-sm font-bold text-[#5E4D3B]">Стіл порожній</p>
              <p className="mt-1 text-xs text-[#7A6A58]">
                Оберіть кістяшку в руці, щоб розпочати ланцюжок
              </p>
            </div>
          )
        ) : (
          <ChainTilesFlow
            chain={props.chain}
            leftEnd={props.leftEnd}
            rightEnd={props.rightEnd}
            isChoosingSide={props.isChoosingSide}
            onChooseSide={props.onChooseSide}
          />
        )}
      </div>

      <div
        className={cn(
          'flex h-6 shrink-0 items-center justify-center',
          !props.isChoosingSide && 'invisible',
        )}
      >
        <button
          type="button"
          onClick={props.onCancelSelection}
          className="rounded-full border border-[#D5BF9E] bg-[#FFFDF8]/90 px-3 py-0.5 text-[11px] font-semibold text-[#7A6A58] transition hover:text-[#3A2C20]"
        >
          {props.chain.length === 0
            ? 'Натисніть на зелену кнопку на столі або скасуйте вибір'
            : 'Оберіть край ланцюжка або скасуйте вибір'}
        </button>
      </div>
    </div>
  );
}
