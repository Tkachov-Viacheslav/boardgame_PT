'use client';

import { AnimatePresence, motion } from 'framer-motion';
import type { GameId } from '@boardgame/shared';
import { CATALOG_GAMES } from '@/lib/gameCatalog';
import { CreateRoomDialogCard } from './create-room/CreateRoomDialogCard';

export interface CreateRoomModalProps {
  gameId: GameId | null;
  onClose: () => void;
}

export function CreateRoomModal({ gameId, onClose }: CreateRoomModalProps): React.JSX.Element {
  const game = gameId ? CATALOG_GAMES[gameId] : null;
  return (
    <AnimatePresence>
      {game && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1E14]/45 p-4 backdrop-blur-[2px] dark:bg-black/65"
        >
          <CreateRoomDialogCard game={game} onClose={onClose} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
