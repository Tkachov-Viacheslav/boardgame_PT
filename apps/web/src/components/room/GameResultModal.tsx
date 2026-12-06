'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, Handshake, RotateCcw } from 'lucide-react';
import type { RoomStateView } from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';

const CONFETTI_COLORS = ['#C45D3E', '#F2C12E', '#56704F', '#3C6E9C', '#FFFDF8'] as const;

interface ConfettiPiece {
  id: number;
  leftPct: number;
  dx: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
  rotate: number;
}

const CONFETTI_PIECES: readonly ConfettiPiece[] = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  leftPct: 6 + ((i * 37) % 88),
  dx: ((i % 7) - 3) * 28,
  size: i % 3 === 0 ? 10 : 7,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] ?? '#C45D3E',
  delay: (i % 8) * 0.09,
  duration: 2.2 + (i % 5) * 0.35,
  rotate: (i % 2 === 0 ? 1 : -1) * (180 + (i % 4) * 90),
}));

function PixelConfettiBurst(): JSX.Element {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      {CONFETTI_PIECES.map((p) => (
        <motion.span
          key={p.id}
          initial={{ opacity: 0, y: '-8vh', x: 0, rotate: 0, scale: 0.7 }}
          animate={{
            opacity: [0, 1, 1, 0],
            y: '105vh',
            x: p.dx,
            rotate: p.rotate,
            scale: [0.8, 1.05, 1, 0.85],
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            repeat: Infinity,
            repeatDelay: 0.6,
            ease: 'easeOut',
          }}
          style={{
            left: `${p.leftPct}%`,
            width: p.size,
            height: p.size,
            backgroundColor: p.color,
          }}
          className="absolute top-0 border border-[#1F1915]/20 shadow-sm"
        />
      ))}
    </div>
  );
}

function ResultEmblem({
  isDurakLoser,
  isDraw,
}: {
  isDurakLoser: boolean;
  isDraw: boolean;
}): JSX.Element {
  if (isDurakLoser) {
    return (
      <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
        {[0, 1, 2].map((starIdx) => (
          <motion.span
            key={starIdx}
            animate={{ rotate: 360 }}
            transition={{ duration: 2.6 + starIdx * 0.4, repeat: Infinity, ease: 'linear' }}
            style={{ originX: '50%', originY: '50%' }}
            className="pointer-events-none absolute inset-0"
          >
            <span
              style={{
                top: starIdx === 0 ? '-4px' : starIdx === 1 ? '10px' : '6px',
                left: starIdx === 0 ? '42%' : starIdx === 1 ? '4%' : '82%',
              }}
              className="absolute block h-2.5 w-2.5 bg-[#F2C12E] shadow-[0_0_0_2px_#1F1915]"
            />
          </motion.span>
        ))}
        <motion.img
          src="/owls/stickers/shock.png"
          alt="Здивована сова"
          animate={{ rotate: [-8, 8, -6, 6, 0], y: [0, -5, 0] }}
          transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 0.5 }}
          className="h-20 w-20 [image-rendering:pixelated]"
        />
      </div>
    );
  }

  if (isDraw) {
    return (
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#DFC9A4] bg-[#FBF2E1] text-[#B8863B] shadow-sm">
        <Handshake className="h-8 w-8" />
      </div>
    );
  }

  return (
    <motion.img
      src="/owls/memory/owl-6.png"
      alt="Сова-переможець"
      animate={{ y: [0, -8, 0], scale: [1, 1.04, 1] }}
      transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
      className="mx-auto h-20 w-20 drop-shadow-[0_6px_12px_rgba(58,44,32,0.22)] [image-rendering:pixelated]"
    />
  );
}

export interface GameResultModalProps {
  roomState: RoomStateView;
  onRestartGame: () => void;
}

export function GameResultModal({
  roomState,
  onRestartGame,
}: GameResultModalProps): JSX.Element | null {
  const [inspectingTable, setInspectingTable] = useState<boolean>(false);

  useEffect(() => {
    if (roomState.status !== 'finished') {
      setInspectingTable(false);
    }
  }, [roomState.status]);

  if (roomState.status !== 'finished' || !roomState.result) {
    return null;
  }

  const { result } = roomState;
  const winner = result.winnerId
    ? roomState.participants.find((p) => p.id === result.winnerId)
    : undefined;
  const isDraw = result.status === 'draw';
  const isDurakLoser =
    roomState.gameId === 'durak' && result.loserId === roomState.me.id;

  if (inspectingTable) {
    return (
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-2xl border border-borderWarm bg-surface/95 p-2 shadow-[0_12px_32px_rgba(58,44,32,0.2)]">
        <button
          type="button"
          onClick={() => setInspectingTable(false)}
          className="rounded-xl border border-borderWarm bg-canvas px-3 py-2 text-xs font-semibold text-textPrimary transition hover:bg-table"
        >
          Підсумки партії
        </button>
        {roomState.me.isHost && (
          <button
            type="button"
            onClick={onRestartGame}
            className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-3.5 py-2 text-xs font-semibold text-surface transition hover:bg-[#B14F32]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Нова партія
          </button>
        )}
      </div>
    );
  }

  const headingUk = isDurakLoser
    ? 'Ви залишились Дурнем!'
    : isDraw
      ? 'Нічия!'
      : 'Партію завершено';

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#2A1E14]/45 p-4 backdrop-blur-[2px]"
      >
        {!isDurakLoser && !isDraw && <PixelConfettiBurst />}

        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="game-result-heading"
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 w-full max-w-md rounded-3xl border border-borderWarm bg-surface p-6 text-center shadow-[0_24px_60px_-15px_rgba(58,44,32,0.32)] sm:p-8"
        >
          <ResultEmblem isDurakLoser={isDurakLoser} isDraw={isDraw} />

          <h2
            id="game-result-heading"
            className="mt-3 font-serif text-3xl font-semibold text-textPrimary"
          >
            {headingUk}
          </h2>

          {!isDraw && winner && (
            <div className="mt-4 inline-flex items-center gap-2.5 rounded-full border border-borderWarm bg-canvas px-4 py-1.5">
              <AvatarBadge
                nickname={winner.nickname}
                avatarSeed={winner.avatarSeed}
                isOnline={winner.isConnected}
                size="sm"
              />
              <span className="text-sm font-bold text-textPrimary">
                Переміг {winner.nickname}
              </span>
            </div>
          )}

          <p className="mt-3 text-sm leading-relaxed text-textMuted">
            {result.reasonUk}
          </p>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => setInspectingTable(true)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-borderWarm bg-canvas py-3 text-sm font-semibold text-textPrimary transition hover:bg-table"
            >
              <Eye className="h-4 w-4 text-textMuted" />
              Переглянути стіл
            </button>

            {roomState.me.isHost && (
              <button
                type="button"
                onClick={onRestartGame}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-terracotta py-3 text-sm font-semibold text-surface shadow-[0_4px_14px_rgba(196,93,62,0.28)] transition hover:bg-[#B14F32]"
              >
                <RotateCcw className="h-4 w-4" />
                Нова партія
              </button>
            )}
          </div>

          {!roomState.me.isHost && (
            <p className="mt-3 text-xs text-textMuted">
              Очікуємо рішення хоста щодо нової партії
            </p>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
