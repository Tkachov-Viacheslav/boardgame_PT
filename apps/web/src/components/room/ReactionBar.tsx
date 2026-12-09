'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type {
  ReactionEmoji,
  RoomReactionEvent,
  StickerPackId,
} from '@boardgame/shared';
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

function hashReactionId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function useDismissOnOutsideOrEscape(
  isOpen: boolean,
  ref: RefObject<HTMLDivElement>,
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
}): JSX.Element {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden"
    >
      <AnimatePresence>
        {reactionFeed.map((item) => {
          const sticker = getReactionSticker(item.emoji);
          const hash = hashReactionId(item.id);
          const leftPct = 16 + (hash % 63);
          const sway = (hash % 2 === 0 ? 1 : -1) * (12 + (hash % 14));

          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 0, x: 0, scale: 0.6 }}
              animate={{
                opacity: [0, 1, 1, 0],
                y: [0, -90, -185, -260],
                x: [0, sway, -sway * 0.6, sway * 0.3],
                scale: [0.6, 1.15, 1.05, 0.95],
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.3, ease: [0.22, 1, 0.36, 1] }}
              style={{ left: `${leftPct}%` }}
              className="absolute bottom-16 flex -translate-x-1/2 flex-col items-center gap-1"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sticker.src}
                alt={sticker.labelUk}
                width={96}
                height={96}
                decoding="async"
                className="h-20 w-20 drop-shadow-[0_10px_18px_rgba(58,44,32,0.28)] [image-rendering:pixelated] sm:h-24 sm:w-24"
              />
              <span className="max-w-[130px] truncate rounded-full border border-borderWarm/80 bg-surface/85 px-2.5 py-0.5 text-[11px] font-semibold text-textPrimary shadow-sm backdrop-blur-sm">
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
}): JSX.Element {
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
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={pack.iconSrc}
        alt=""
        width={28}
        height={28}
        decoding="async"
        className="h-7 w-7 [image-rendering:pixelated]"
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
}): JSX.Element {
  return (
    <div className="mb-2 border-b border-borderWarm/70 pb-1.5">
      <div
        role="tablist"
        aria-label="Набори стікерів"
        className="grid grid-cols-4 gap-1"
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
}): JSX.Element {
  return (
    <div
      role="tabpanel"
      aria-label={`Стікери: ${pack.labelUk}`}
      className={cn(
        'grid justify-items-center gap-1.5 sm:gap-2',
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
              'flex h-[62px] w-[62px] items-center justify-center rounded-xl transition hover:scale-110 hover:bg-table/80 active:scale-95 sm:h-[72px] sm:w-[72px]',
              isCoolingDown && 'cursor-not-allowed opacity-45 hover:scale-100',
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={sticker.src}
              alt={sticker.labelUk}
              width={64}
              height={64}
              fetchPriority="low"
              decoding="async"
              className="h-[54px] w-[54px] [image-rendering:pixelated] sm:h-16 sm:w-16"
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
}: ReactionBarProps): JSX.Element {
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
              className="mb-2 w-[292px] max-w-[calc(100vw-1.25rem)] rounded-2xl border border-borderWarm bg-surface/95 p-2.5 shadow-[0_14px_34px_rgba(58,44,32,0.22)] backdrop-blur-sm sm:w-[336px] sm:p-3"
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
            'flex h-11 w-11 items-center justify-center rounded-full border border-borderWarm bg-surface/95 shadow-[0_8px_22px_rgba(58,44,32,0.18)] transition hover:scale-105 hover:bg-canvas active:scale-95',
            isOpen && 'border-terracotta ring-2 ring-terracotta/25',
          )}
        >
          {isOpen ? (
            <X className="h-5 w-5 text-textPrimary" />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={activePackMeta.iconSrc}
              alt="Стікери"
              width={32}
              height={32}
              decoding="async"
              className="h-8 w-8 [image-rendering:pixelated]"
            />
          )}
        </button>
      </div>
    </>
  );
}
