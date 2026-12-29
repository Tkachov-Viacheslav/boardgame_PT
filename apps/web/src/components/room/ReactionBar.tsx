'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type {
  ReactionEmoji,
  RoomReactionEvent,
  StickerPackId,
} from '@boardgame/shared';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { cn } from '@/lib/cn';
import {
  getReactionSticker,
  getStickerPackMeta,
  getStoredStickerPack,
  setStoredStickerPack,
  STICKER_PACKS,
  type StickerPackMeta,
} from '@/lib/reactionStickers';

const COOLDOWN_MS = 2_000;

export interface ReactionBarProps {
  reactionFeed: RoomReactionEvent[];
  onSendReaction: (emoji: ReactionEmoji) => void;
}

interface ReactionLane {
  leftPct: number;
  bottomPx: number;
  swayDir: 1 | -1;
}

const REACTION_LANES: readonly ReactionLane[] = [
  { leftPct: 20, bottomPx: 64, swayDir: 1 },
  { leftPct: 80, bottomPx: 92, swayDir: -1 },
  { leftPct: 50, bottomPx: 156, swayDir: 1 },
  { leftPct: 30, bottomPx: 220, swayDir: -1 },
  { leftPct: 70, bottomPx: 248, swayDir: 1 },
];

function assignReactionLanes(
  feed: readonly RoomReactionEvent[],
  laneById: Map<string, number>,
  cursorRef: { current: number },
): void {
  const activeIds = new Set(feed.map((item) => item.id));
  for (const id of Array.from(laneById.keys())) {
    if (!activeIds.has(id)) {
      laneById.delete(id);
    }
  }

  const usedLanes = new Set(laneById.values());
  for (const item of feed) {
    if (laneById.has(item.id)) continue;

    let chosen = cursorRef.current % REACTION_LANES.length;
    for (let offset = 0; offset < REACTION_LANES.length; offset += 1) {
      const candidate = (cursorRef.current + offset) % REACTION_LANES.length;
      if (!usedLanes.has(candidate)) {
        chosen = candidate;
        break;
      }
    }
    laneById.set(item.id, chosen);
    usedLanes.add(chosen);
    cursorRef.current = (chosen + 1) % REACTION_LANES.length;
  }
}

function useDismissOnOutsideOrEscape(
  isOpen: boolean,
  ref: RefObject<HTMLDivElement | null>,
  onClose: () => void,
): void {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handlePointerDown = (event: PointerEvent): void => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, ref, onClose]);
}

function FloatingReactionLayer({
  reactionFeed,
}: {
  reactionFeed: RoomReactionEvent[];
}) {
  const laneByIdRef = useRef<Map<string, number>>(new Map());
  const laneCursorRef = useRef<number>(0);

  assignReactionLanes(reactionFeed, laneByIdRef.current, laneCursorRef);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      <AnimatePresence>
        {reactionFeed.map((item) => {
          const sticker = getReactionSticker(item.emoji);
          const laneIndex = laneByIdRef.current.get(item.id) ?? 0;
          const lane = REACTION_LANES[laneIndex] ?? REACTION_LANES[0]!;
          const sway = lane.swayDir * 6;

          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 0, x: 0, scale: 0.6 }}
              animate={{
                opacity: [0, 1, 1, 0],
                y: [0, -75, -150, -210],
                x: [0, sway, -sway * 0.5, sway * 0.25],
                scale: [0.6, 1.12, 1.04, 0.95],
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.3, ease: [0.22, 1, 0.36, 1] }}
              style={{ left: `${lane.leftPct}%`, bottom: `${lane.bottomPx}px` }}
              className="absolute flex -translate-x-1/2 flex-col items-center gap-1"
            >
              <AdaptiveImage
                src={sticker.src}
                alt={sticker.labelUk}
                width={96}
                height={96}
                sizes="(max-width: 640px) 80px, 96px"
                className="h-20 w-20 object-contain drop-shadow-[0_10px_18px_rgba(58,44,32,0.28)] dark:drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)] sm:h-24 sm:w-24"
              />
              <span className="max-w-[130px] truncate rounded-full border border-borderWarm/80 bg-surface/85 px-2.5 py-0.5 text-[11px] font-semibold text-textPrimary shadow-xs backdrop-blur-xs">
                {item.nickname}
              </span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

function PackTabButton({
  pack,
  isActive,
  onSelect,
}: {
  pack: StickerPackMeta;
  isActive: boolean;
  onSelect: (packId: StickerPackId) => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isActive}
      aria-label={pack.labelUk}
      title={pack.labelUk}
      onClick={() => onSelect(pack.id)}
      className={cn(
        'flex h-10 w-full items-center justify-center rounded-xl border transition active:scale-95 sm:h-11',
        isActive
          ? 'border-terracotta/45 bg-terracotta/15'
          : 'border-transparent hover:bg-table/70',
      )}
    >
      <AdaptiveImage
        src={pack.iconSrc}
        alt=""
        width={28}
        height={28}
        sizes="28px"
        className="h-7 w-7 object-contain"
      />
    </button>
  );
}

function StickerPackTabs({
  activePackMeta,
  onSelectPack,
}: {
  activePackMeta: StickerPackMeta;
  onSelectPack: (pack: StickerPackId) => void;
}) {
  return (
    <div className="mb-2 border-b border-borderWarm/70 pb-1.5">
      <div
        role="tablist"
        aria-label="Набори стікерів"
        className="grid grid-cols-5 gap-1"
      >
        {STICKER_PACKS.map((pack) => (
          <PackTabButton
            key={pack.id}
            pack={pack}
            isActive={pack.id === activePackMeta.id}
            onSelect={onSelectPack}
          />
        ))}
      </div>
      <p className="mt-1 px-0.5 text-xs font-semibold leading-none text-textMuted">
        {activePackMeta.labelUk}
      </p>
    </div>
  );
}

function StickerGrid({
  pack,
  isCoolingDown,
  onTrigger,
}: {
  pack: StickerPackMeta;
  isCoolingDown: boolean;
  onTrigger: (emoji: ReactionEmoji) => void;
}) {
  return (
    <div
      role="tabpanel"
      aria-label={`Стікери: ${pack.labelUk}`}
      className={cn(
        'grid max-h-[55vh] justify-items-center gap-1.5 overflow-x-hidden overflow-y-auto sm:gap-2',
        pack.columns === 4 ? 'grid-cols-4' : 'grid-cols-3',
      )}
    >
      {pack.emojis.map((emoji) => {
        const sticker = getReactionSticker(emoji);
        return (
          <button
            key={emoji}
            type="button"
            disabled={isCoolingDown}
            onClick={() => onTrigger(emoji)}
            title={sticker.labelUk}
            aria-label={`Надіслати стікер: ${sticker.labelUk}`}
            className={cn(
              'group flex aspect-square w-full max-w-[62px] items-center justify-center overflow-hidden rounded-xl transition hover:bg-table/80 active:scale-95 sm:max-w-[72px]',
              isCoolingDown && 'cursor-not-allowed opacity-45',
            )}
          >
            <AdaptiveImage
              src={sticker.src}
              alt={sticker.labelUk}
              width={64}
              height={64}
              sizes="(max-width: 640px) 54px, 64px"
              className={cn(
                'h-[54px] w-[54px] object-contain transition-transform sm:h-16 sm:w-16',
                !isCoolingDown && 'group-hover:scale-110',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}

export function ReactionBar({
  reactionFeed,
  onSendReaction,
}: ReactionBarProps) {
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);
  const [isCoolingDown, setIsCoolingDown] = useState<boolean>(false);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [activePack, setActivePack] = useState<StickerPackId>('owls');
  const containerRef = useRef<HTMLDivElement>(null);
  const handleClose = useCallback(() => setIsOpen(false), []);

  useDismissOnOutsideOrEscape(isOpen, containerRef, handleClose);

  useEffect(() => {
    setActivePack(getStoredStickerPack());
  }, []);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      setIsCoolingDown(false);
      return;
    }
    setIsCoolingDown(true);
    const timer = setTimeout(() => setIsCoolingDown(false), cooldownUntil - Date.now());
    return () => clearTimeout(timer);
  }, [cooldownUntil]);

  const handleSelectPack = (pack: StickerPackId): void => {
    setActivePack(pack);
    setStoredStickerPack(pack);
  };

  const handleTrigger = (emoji: ReactionEmoji): void => {
    if (isCoolingDown) {
      return;
    }
    setCooldownUntil(Date.now() + COOLDOWN_MS);
    onSendReaction(emoji);
    setIsOpen(false);
  };

  const activePackMeta = getStickerPackMeta(activePack);

  return (
    <>
      <FloatingReactionLayer reactionFeed={reactionFeed} />

      <div
        ref={containerRef}
        className="fixed bottom-2.5 left-2.5 z-30 sm:bottom-5 sm:left-5"
      >
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.92 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="mb-2 w-[292px] max-w-[calc(100vw-1.25rem)] rounded-2xl border border-borderWarm bg-surface/95 p-2.5 shadow-[0_14px_34px_rgba(58,44,32,0.22)] backdrop-blur-xs dark:shadow-[0_14px_34px_rgba(0,0,0,0.55)] sm:w-[336px] sm:p-3"
            >
              <StickerPackTabs
                activePackMeta={activePackMeta}
                onSelectPack={handleSelectPack}
              />
              <StickerGrid
                pack={activePackMeta}
                isCoolingDown={isCoolingDown}
                onTrigger={handleTrigger}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label={isOpen ? 'Закрити стікери' : 'Відкрити стікери'}
          className={cn(
            'flex h-11 w-11 items-center justify-center rounded-full border border-borderWarm bg-surface/95 shadow-[0_8px_22px_rgba(58,44,32,0.18)] transition hover:scale-105 hover:bg-canvas active:scale-95 dark:shadow-[0_8px_22px_rgba(0,0,0,0.5)]',
            isOpen && 'border-terracotta ring-2 ring-terracotta/25',
          )}
        >
          {isOpen ? (
            <X className="h-5 w-5 text-textPrimary" />
          ) : (
            <AdaptiveImage
              src={activePackMeta.iconSrc}
              alt="Стікери"
              width={32}
              height={32}
              sizes="32px"
              className="h-8 w-8 object-contain"
            />
          )}
        </button>
      </div>
    </>
  );
}
