'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import {
  REACTION_EMOJIS,
  type ReactionEmoji,
  type RoomReactionEvent,
} from '@boardgame/shared';
import { cn } from '@/lib/cn';
import { getReactionSticker } from '@/lib/reactionStickers';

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

export function ReactionBar({
  reactionFeed,
  onSendReaction,
}: ReactionBarProps): JSX.Element {
  const [cooldownUntil, setCooldownUntil] = useState<number>(0);
  const [isCoolingDown, setIsCoolingDown] = useState<boolean>(false);
  const [isOpen, setIsOpen] = useState<boolean>(false);

  useEffect(() => {
    if (cooldownUntil <= Date.now()) {
      setIsCoolingDown(false);
      return;
    }
    setIsCoolingDown(true);
    const timer = setTimeout(() => setIsCoolingDown(false), cooldownUntil - Date.now());
    return () => clearTimeout(timer);
  }, [cooldownUntil]);

  const handleTrigger = (emoji: ReactionEmoji): void => {
    if (isCoolingDown) {
      return;
    }
    setCooldownUntil(Date.now() + COOLDOWN_MS);
    onSendReaction(emoji);
    setIsOpen(false);
  };

  return (
    <>
      <FloatingReactionLayer reactionFeed={reactionFeed} />

      <div className="fixed bottom-2.5 left-2.5 z-30 sm:bottom-5 sm:left-5">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.92 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="mb-2 grid grid-cols-4 gap-1.5 rounded-2xl border border-borderWarm bg-surface/95 p-2 shadow-[0_14px_34px_rgba(58,44,32,0.22)] backdrop-blur-sm"
            >
              {REACTION_EMOJIS.map((emoji) => {
                const sticker = getReactionSticker(emoji);
                return (
                  <button
                    key={emoji}
                    type="button"
                    disabled={isCoolingDown}
                    onClick={() => handleTrigger(emoji)}
                    title={sticker.labelUk}
                    aria-label={`Надіслати стікер: ${sticker.labelUk}`}
                    className={cn(
                      'flex h-14 w-14 items-center justify-center rounded-xl transition hover:scale-110 hover:bg-table/80 active:scale-95 sm:h-16 sm:w-16',
                      isCoolingDown && 'cursor-not-allowed opacity-45 hover:scale-100',
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sticker.src}
                      alt={sticker.labelUk}
                      width={56}
                      height={56}
                      fetchPriority="low"
                      decoding="async"
                      className="h-12 w-12 [image-rendering:pixelated] sm:h-14 sm:w-14"
                    />
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label={isOpen ? 'Закрити стікери' : 'Відкрити стікери сов'}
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
              src="/owls/stickers/clap.png"
              alt="Стікери сов"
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
