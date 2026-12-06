'use client';

import { useEffect } from 'react';
import type { ParticipantView, UnoPlayerView } from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeftRight, X } from 'lucide-react';
import { AvatarBadge } from '@/components/ui/AvatarBadge';

export interface UnoSwapPickerModalProps {
  isOpen: boolean;
  opponents: UnoPlayerView[];
  participantsById: Record<string, ParticipantView>;
  onSelectTarget: (targetPlayerId: string) => void;
  onClose: () => void;
}

export function UnoSwapPickerModal({
  isOpen,
  opponents,
  participantsById,
  onSelectTarget,
  onClose,
}: UnoSwapPickerModalProps): JSX.Element {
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
          aria-label="Оберіть гравця для обміну картами"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#3A2C20]/45 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-xs rounded-[24px] border-2 border-[#D5BF9E] bg-[#FFFDF8] p-5 shadow-xl"
          >
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#DFA428]/20 text-[#96680A]">
                  <ArrowLeftRight className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="font-serif text-base font-bold text-[#3A2C20]">
                    Обмін картами (7)
                  </h2>
                  <p className="text-[11px] text-[#7A6A58]">
                    Оберіть, з ким помінятися рукою
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Скасувати обмін"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2D6C1] bg-[#F6F1E7] text-[#7A6A58] transition hover:text-[#3A2C20]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
              {opponents.map((opponent) => {
                const participant = participantsById[opponent.id];
                return (
                  <button
                    key={opponent.id}
                    type="button"
                    onClick={() => onSelectTarget(opponent.id)}
                    className="flex min-h-[50px] items-center justify-between gap-2 rounded-2xl border border-[#E2D6C1] bg-[#F6F1E7]/75 px-3 py-2 text-left transition hover:border-[#C45D3E] hover:bg-[#FFFDF8] active:scale-[0.98]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <AvatarBadge
                        nickname={opponent.nickname}
                        avatarSeed={participant?.avatarSeed ?? opponent.avatarSeed ?? opponent.id}
                        isOnline={participant?.isConnected ?? true}
                        size="sm"
                      />
                      <span className="truncate text-sm font-bold text-[#3A2C20]">
                        {opponent.nickname}
                      </span>
                    </div>
                    <span className="shrink-0 rounded-full bg-[#3A2C20] px-2.5 py-0.5 text-xs font-bold text-[#FFFDF8]">
                      Карт: {opponent.cardCount}
                    </span>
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
