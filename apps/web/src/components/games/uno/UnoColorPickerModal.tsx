'use client';

import { useEffect } from 'react';
import { UNO_COLORS, type UnoColor } from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { UNO_COLOR_META } from './unoMeta';

export interface UnoColorPickerModalProps {
  isOpen: boolean;
  isWildFour: boolean;
  onSelectColor: (color: UnoColor) => void;
  onClose: () => void;
}

export function UnoColorPickerModal({
  isOpen,
  isWildFour,
  onSelectColor,
  onClose,
}: UnoColorPickerModalProps): React.JSX.Element {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Оберіть активний колір"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A2C20]/45 p-4 backdrop-blur-[2px] dark:bg-black/65"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-xs rounded-[24px] border-2 border-borderWarm bg-surface p-5 shadow-xl"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-lg font-bold text-textPrimary">
                  Оберіть колір
                </h2>
                <p className="text-xs text-textMuted">
                  {isWildFour ? 'Дика карта +4' : 'Зміна активного кольору'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Скасувати вибір кольору"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-borderWarm bg-canvas text-textMuted transition hover:text-textPrimary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {UNO_COLORS.map((color) => {
                const meta = UNO_COLOR_META[color];
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => onSelectColor(color)}
                    className={cn(
                      'flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border-2 border-[#FFFDF8]/70 px-3 py-3 text-sm font-bold text-onAccent shadow-sm transition active:scale-[0.97] dark:border-white/25',
                      meta.buttonBg,
                      meta.buttonHover,
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 rounded-full bg-[#FFFDF8]/85 shadow-inner"
                    />
                    {meta.labelUk}
                  </button>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
