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

function ReactionFeedBubbles({
  reactionFeed,
}: {
  reactionFeed: RoomReactionEvent[];
}): JSX.Element {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-28 left-2.5 z-30 flex flex-col items-start gap-2 sm:bottom-20 sm:left-5"
    >
      <AnimatePresence>
        {reactionFeed.map((item) => {
          const sticker = getReactionSticker(item.emoji);
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 12, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -14, scale: 0.9 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-borderWarm bg-surface/95 px-2.5 py-1.5 shadow-[0_8px_22px_rgba(58,44,32,0.16)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sticker.src}
                alt={sticker.labelUk}
                className="h-10 w-10 shrink-0 [image-rendering:pixelated]"
              />
              <span className="max-w-[140px] truncate text-xs font-semibold text-textPrimary">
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
      <ReactionFeedBubbles reactionFeed={reactionFeed} />

      <div className="fixed bottom-16 left-2.5 z-30 sm:bottom-5 sm:left-5">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.92 }}
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              className="mb-2 grid grid-cols-3 gap-1.5 rounded-2xl border border-borderWarm bg-surface/95 p-2 shadow-[0_14px_34px_rgba(58,44,32,0.22)] backdrop-blur-sm"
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
                      'flex h-12 w-12 items-center justify-center rounded-xl transition hover:scale-110 hover:bg-table/80 active:scale-95',
                      isCoolingDown && 'cursor-not-allowed opacity-45 hover:scale-100',
                    )}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={sticker.src}
                      alt={sticker.labelUk}
                      className="h-10 w-10 [image-rendering:pixelated]"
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
            'flex h-11 w-11 items-center justify-center rounded-full border border-borderWarm bg-surface/95 shadow-[0_8px_22px_rgba(58,44,32,0.18)] transition hover:scale-105 hover:bg-canvas active:scale-95 sm:h-12 sm:w-12',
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
              className="h-8 w-8 [image-rendering:pixelated]"
            />
          )}
        </button>
      </div>
    </>
  );
}
