'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { ChessPieceIcon, OWL_PIECE_LIST } from './ChessPieceIcon';

export interface OwlPiecesLegendModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function OwlPiecesLegendModal({
  isOpen,
  onClose,
}: OwlPiecesLegendModalProps): React.JSX.Element {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="dialog"
          aria-modal="true"
          aria-label="Довідник фігур Совиних шахів"
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1D13]/55 p-3 backdrop-blur-[2px] dark:bg-black/70 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.18 }}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-borderWarm bg-surface p-4 shadow-[0_24px_60px_-14px_rgba(42,29,19,0.5)] dark:shadow-[0_24px_60px_-14px_rgba(0,0,0,0.75)] sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-serif text-lg font-bold text-textPrimary sm:text-xl">
                  Фігури Совиних шахів (16×16)
                </h2>
                <p className="mt-0.5 text-xs text-textMuted">
                  Без рокіровки та взяття на проході; Гетьман і Отаман — на центральних вертикалях 7 і 8.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрити довідник"
                className="rounded-xl p-1.5 text-textMuted transition hover:bg-table hover:text-textPrimary"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3.5 grid gap-2 sm:grid-cols-1">
              {OWL_PIECE_LIST.map((item) => (
                <div
                  key={item.type}
                  className="flex items-center gap-3 rounded-xl border border-borderWarm bg-canvas/70 px-3 py-2"
                >
                  <div className="flex shrink-0 items-center gap-1 rounded-lg bg-[#EFE3CE] p-1 dark:bg-boardLight/85">
                    <ChessPieceIcon
                      type={item.type}
                      color="white"
                      variant="owl"
                      sizePx={40}
                      sizes="40px"
                      className="h-9 w-9"
                    />
                    <ChessPieceIcon
                      type={item.type}
                      color="black"
                      variant="owl"
                      sizePx={40}
                      sizes="40px"
                      className="h-9 w-9"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-textPrimary sm:text-sm">
                      {item.number}. {item.nameUk}
                    </p>
                    <p className="text-[11px] leading-snug text-textMuted sm:text-xs">
                      {item.shortHintUk}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
