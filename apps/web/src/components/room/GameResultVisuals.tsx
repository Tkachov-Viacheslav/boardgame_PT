'use client';

import { motion } from 'framer-motion';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';

export type ViewerOutcome = 'winner' | 'durak_loser' | 'durak_escaped' | 'loser' | 'draw';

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

export function PixelConfettiBurst(): React.JSX.Element {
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

export function ResultEmblem({ outcome }: { outcome: ViewerOutcome }): React.JSX.Element {
  if (outcome === 'durak_loser') {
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
        <motion.div
          animate={{ rotate: [-8, 8, -6, 6, 0], y: [0, -5, 0] }}
          transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 0.5 }}
          className="h-20 w-20"
        >
          <AdaptiveImage
            src="/stickers/owls/shock.png"
            alt="Здивована сова"
            width={80}
            height={80}
            sizes="80px"
            className="h-20 w-20 object-contain"
          />
        </motion.div>
      </div>
    );
  }

  if (outcome === 'draw') {
    return (
      <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
        <motion.span
          animate={{ scale: [0.92, 1.08, 0.92], opacity: [0.35, 0.65, 0.35] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute h-20 w-20 rounded-full bg-olive/25 blur-md"
        />
        <motion.div
          initial={{ scale: 0.7, rotate: -10, opacity: 0 }}
          animate={{ scale: [1, 1.04, 1], y: [0, -6, 0], rotate: [-3, 3, -3], opacity: 1 }}
          transition={{
            opacity: { duration: 0.25 },
            y: { duration: 2.1, repeat: Infinity, ease: 'easeInOut' },
            rotate: { duration: 3.0, repeat: Infinity, ease: 'easeInOut' },
            scale: { duration: 2.1, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="relative z-10 h-20 w-20 drop-shadow-[0_6px_10px_rgba(58,44,32,0.18)]"
        >
          <AdaptiveImage
            src="/owls/memory/owl-1.png"
            alt="Кавова сова — нічия"
            width={80}
            height={80}
            sizes="80px"
            className="h-20 w-20 object-contain"
          />
        </motion.div>
      </div>
    );
  }

  if (outcome === 'loser') {
    return (
      <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
        {['z', 'Z'].map((glyph, idx) => (
          <motion.span
            key={glyph}
            initial={{ opacity: 0, y: 6, x: 10 }}
            animate={{ opacity: [0, 0.9, 0], y: -22 - idx * 10, x: 14 + idx * 8 }}
            transition={{ duration: 2.2, delay: idx * 0.75, repeat: Infinity, ease: 'easeOut' }}
            className="pointer-events-none absolute right-2 top-3 font-serif text-xs font-bold text-textMuted"
          >
            {glyph}
          </motion.span>
        ))}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ y: [0, 3, 0], rotate: [-2, 2, -2], scale: [1, 0.96, 1], opacity: 1 }}
          transition={{
            opacity: { duration: 0.25 },
            y: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' },
            rotate: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
            scale: { duration: 2.4, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="h-20 w-20 opacity-95 drop-shadow-[0_4px_8px_rgba(58,44,32,0.16)]"
        >
          <AdaptiveImage
            src="/stickers/owls/sleep.png"
            alt="Сонна сова"
            width={80}
            height={80}
            sizes="80px"
            className="h-20 w-20 object-contain"
          />
        </motion.div>
      </div>
    );
  }

  return (
    <div className="relative mx-auto flex h-24 w-24 items-center justify-center">
      <motion.span
        animate={{ scale: [0.9, 1.15, 0.9], opacity: [0.45, 0.8, 0.45] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute h-20 w-20 rounded-full bg-[#F2C12E]/35 blur-md"
      />
      {[0, 1, 2, 3].map((idx) => (
        <motion.span
          key={idx}
          animate={{
            y: [4, -14, 4],
            opacity: [0.25, 1, 0.25],
            scale: [0.8, 1.2, 0.8],
          }}
          transition={{ duration: 1.6, delay: idx * 0.35, repeat: Infinity, ease: 'easeInOut' }}
          style={{
            top: idx % 2 === 0 ? '4px' : '18px',
            left: idx < 2 ? `${8 + idx * 14}%` : `${64 + (idx - 2) * 18}%`,
          }}
          className="pointer-events-none absolute h-2 w-2 rotate-45 bg-[#F2C12E] shadow-sm"
        />
      ))}
      <motion.div
        initial={{ scale: 0.65, y: 12, opacity: 0 }}
        animate={{ y: [0, -10, 0], rotate: [0, -4, 4, 0], scale: [1, 1.07, 1], opacity: 1 }}
        transition={{
          opacity: { duration: 0.25 },
          y: { duration: 1.35, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
          scale: { duration: 1.35, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="relative z-10 h-20 w-20 drop-shadow-[0_8px_14px_rgba(58,44,32,0.25)]"
      >
        <AdaptiveImage
          src="/owls/memory/owl-6.png"
          alt="Королівська сова-переможець"
          width={80}
          height={80}
          sizes="80px"
          className="h-20 w-20 object-contain"
        />
      </motion.div>
    </div>
  );
}
