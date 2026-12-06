'use client';

import {
  CHESS_PROMOTION_PIECES,
  type ChessColor,
  type ChessPromotionPiece,
} from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect } from 'react';
import { CHESS_PIECE_LABELS, ChessPieceSvg } from './ChessPieceSvg';

export interface PromotionModalProps {
  isOpen: boolean;
  color: ChessColor;
  onSelect: (piece: ChessPromotionPiece) => void;
  onCancel: () => void;
}

export function PromotionModal({
  isOpen,
  color,
  onSelect,
  onCancel,
}: PromotionModalProps): JSX.Element {
  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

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
          aria-label="Перетворення пішака"
          onClick={onCancel}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1D13]/55 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 6 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-xs rounded-2xl border border-borderWarm bg-surface p-4 shadow-[0_20px_48px_-14px_rgba(42,29,19,0.5)]"
          >
            <h2 className="text-center text-base font-bold text-textPrimary">
              Перетворення пішака
            </h2>
            <p className="mt-0.5 text-center text-xs text-textMuted">
              Оберіть фігуру для заміни
            </p>

            <div className="mt-3.5 grid grid-cols-2 gap-2.5">
              {CHESS_PROMOTION_PIECES.map((piece) => (
                <button
                  key={piece}
                  type="button"
                  onClick={() => onSelect(piece)}
                  className="flex flex-col items-center justify-center gap-1 rounded-xl border border-borderWarm bg-[#F8F1E5] px-3 py-3 transition-all hover:border-terracotta hover:bg-[#EFE3CE] focus:outline-none focus-visible:ring-2 focus-visible:ring-terracotta active:scale-95"
                >
                  <ChessPieceSvg type={piece} color={color} className="h-11 w-11" />
                  <span className="text-xs font-semibold text-textPrimary">
                    {CHESS_PIECE_LABELS[piece]}
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onCancel}
              className="mt-3 w-full rounded-xl border border-borderWarm bg-surface py-2 text-xs font-semibold text-textMuted transition-colors hover:bg-table hover:text-textPrimary"
            >
              Скасувати
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
