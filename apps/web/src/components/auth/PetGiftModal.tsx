'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Gift, Sparkles, X } from 'lucide-react';
import {
  ACHIEVEMENT_RARITY_LABELS_UK,
  type AchievementProgressItem,
  type AvatarFrameId,
} from '@boardgame/shared';
import { cn } from '@/lib/cn';
import { getFrameForAchievement } from '@/lib/pendingGifts';

export interface PetGiftModalProps {
  item: AchievementProgressItem;
  remainingCount: number;
  onEquipFrame?: (frameId: AvatarFrameId) => Promise<{ ok: boolean; errorUk?: string }>;
  onClaim: () => void;
  onClose: () => void;
}

export function PetGiftModal({
  item,
  remainingCount,
  onEquipFrame,
  onClaim,
  onClose,
}: PetGiftModalProps) {
  const [opened, setOpened] = useState<boolean>(false);
  const [frameEquipped, setFrameEquipped] = useState<boolean>(false);
  const [equipping, setEquipping] = useState<boolean>(false);
  const { definition } = item;
  const frame = getFrameForAchievement(definition.id);

  if (typeof document === 'undefined') return null;

  const handleOpenGift = (): void => {
    setOpened(true);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Подарунок від улюбленця"
    >
      <div
        className="relative w-full max-w-sm rounded-3xl border border-borderWarm bg-surface p-6 text-center shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити"
          className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-xl text-textMuted transition hover:bg-canvas hover:text-textPrimary"
        >
          <X className="h-4 w-4" />
        </button>

        {!opened ? (
          <div className="space-y-4 py-2">
            <div className="mx-auto flex h-20 w-20 animate-bounce items-center justify-center rounded-3xl border border-terracotta/30 bg-terracotta/12 text-terracotta motion-reduce:animate-none">
              <Gift className="h-10 w-10" />
            </div>
            <div>
              <h3 className="font-serif text-lg font-bold text-textPrimary">
                Твій улюбленець приніс подарунок!
              </h3>
              <p className="mt-1 text-xs text-textMuted">
                Натисни, щоб відкрити нову нагороду.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenGift}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-terracotta px-4 text-xs font-semibold text-onAccent transition hover:opacity-95 active:scale-[0.98]"
            >
              <Sparkles className="h-4 w-4" />
              Відкрити подарунок
            </button>
          </div>
        ) : (
          <div className="space-y-4 py-2">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-olive/35 bg-olive/12 text-olive">
              <Sparkles className="h-8 w-8" />
            </div>
            <div>
              <span
                className={cn(
                  'inline-block rounded-full border border-borderWarm bg-canvas px-2 py-0.5 text-[10px] font-semibold text-textMuted',
                )}
              >
                {ACHIEVEMENT_RARITY_LABELS_UK[definition.rarity]}
              </span>
              <h3 className="mt-2 font-serif text-xl font-bold text-textPrimary">
                {definition.titleUk}
              </h3>
              <p className="mt-1 text-xs text-textMuted">
                {definition.descriptionUk}
              </p>
            </div>

            {frame && (
              <div className="space-y-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <p>+ Розблоковано рамку: «{frame.titleUk}»</p>
                {onEquipFrame && (
                  <button
                    type="button"
                    disabled={equipping || frameEquipped}
                    onClick={async () => {
                      setEquipping(true);
                      const res = await onEquipFrame(frame.id);
                      setEquipping(false);
                      if (res.ok) setFrameEquipped(true);
                    }}
                    className="inline-flex h-8 w-full items-center justify-center rounded-lg bg-amber-500 px-3 text-[11px] font-bold text-white transition hover:bg-amber-600 disabled:opacity-65"
                  >
                    {frameEquipped ? 'Рамку одягнено!' : equipping ? 'Зберігаємо…' : 'Одягнути рамку'}
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={onClaim}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-olive px-4 text-xs font-semibold text-onAccent transition hover:opacity-95 active:scale-[0.98]"
            >
              {remainingCount > 1 ? `Чудово! (${remainingCount - 1} ще)` : 'Чудово!'}
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
