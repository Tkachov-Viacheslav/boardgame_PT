'use client';

import { useEffect } from 'react';
import type { GameId } from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Sparkles, Target, X } from 'lucide-react';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { CATALOG_GAMES, type CatalogGameItem } from '@/lib/gameCatalog';
import { GAME_RULES, type GameModeRule, type GameRulesEntry } from '@/lib/gameRules';

export interface GameRulesModalProps {
  gameId: GameId | null;
  onClose: () => void;
  onPlayGame?: (gameId: GameId) => void;
}

function ModeRuleCard({ mode }: { mode: GameModeRule }): JSX.Element {
  return (
    <div className="rounded-2xl border border-borderWarm bg-canvas/70 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-textPrimary">{mode.titleUk}</span>
        {mode.badgeUk && (
          <span className="rounded-lg border border-olive/30 bg-felt px-2 py-0.5 text-[11px] font-semibold text-olive">
            {mode.badgeUk}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs leading-relaxed text-textMuted sm:text-sm">
        {mode.descriptionUk}
      </p>
    </div>
  );
}

function RulesModalHeader({
  game,
  onClose,
}: {
  game: CatalogGameItem;
  onClose: () => void;
}): JSX.Element {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-borderWarm/80 px-5 py-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <AdaptiveImage
          src={`/games/${game.id}.webp`}
          alt={game.titleUk}
          width={44}
          height={44}
          sizes="44px"
          className="h-11 w-11 shrink-0 rounded-xl border border-borderWarm bg-canvas object-contain p-0.5"
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="game-rules-title"
              className="font-serif text-xl font-semibold text-textPrimary sm:text-2xl"
            >
              {game.titleUk}
            </h2>
            <span className="rounded-lg border border-borderWarm bg-canvas px-2 py-0.5 text-xs font-semibold text-textMuted">
              {game.playersPillUk}
            </span>
          </div>
          <p className="mt-0.5 text-xs font-medium text-textMuted">Правила та режими гри</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Закрити правила"
        className="shrink-0 rounded-xl p-1.5 text-textMuted transition hover:bg-table hover:text-textPrimary"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function RulesModalBody({ rules }: { rules: GameRulesEntry }): JSX.Element {
  return (
    <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
      <div className="rounded-2xl border border-olive/25 bg-felt/60 px-4 py-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-olive">
          <Target className="h-3.5 w-3.5" />
          <span>Мета гри</span>
        </div>
        <p className="mt-1 text-sm font-medium leading-relaxed text-textPrimary">
          {rules.goalUk}
        </p>
      </div>

      <div>
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
          <BookOpen className="h-3.5 w-3.5" />
          <span>Основні правила</span>
        </h3>
        <ul className="mt-2 space-y-2">
          {rules.basicsUk.map((rule) => (
            <li
              key={rule}
              className="flex items-start gap-2.5 text-xs leading-relaxed text-textPrimary sm:text-sm"
            >
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-terracotta" />
              <span>{rule}</span>
            </li>
          ))}
        </ul>
      </div>

      {rules.modesUk.length > 0 && (
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-textMuted">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Режими та налаштування</span>
          </h3>
          <div className="mt-2 space-y-2">
            {rules.modesUk.map((mode) => (
              <ModeRuleCard key={mode.titleUk} mode={mode} />
            ))}
          </div>
        </div>
      )}

      {rules.tipUk && (
        <p className="rounded-xl border border-borderWarm/80 bg-canvas/60 px-3.5 py-2 text-xs text-textMuted">
          {rules.tipUk}
        </p>
      )}
    </div>
  );
}

function RulesModalCard({
  game,
  rules,
  onClose,
  onPlayGame,
}: {
  game: CatalogGameItem;
  rules: GameRulesEntry;
  onClose: () => void;
  onPlayGame?: (gameId: GameId) => void;
}): JSX.Element {
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-rules-title"
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onClick={(e) => e.stopPropagation()}
      className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-borderWarm bg-surface shadow-[0_24px_60px_-15px_rgba(58,44,32,0.3)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.7)]"
    >
      <RulesModalHeader game={game} onClose={onClose} />
      <RulesModalBody rules={rules} />

      <div className="flex items-center justify-end gap-2.5 border-t border-borderWarm/80 bg-surface px-5 py-3.5 sm:px-6">
        {onPlayGame ? (
          <>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-borderWarm bg-canvas/80 px-4 py-2.5 text-sm font-semibold text-textPrimary transition hover:bg-table"
            >
              Закрити
            </button>
            <button
              type="button"
              onClick={() => onPlayGame(game.id)}
              className="flex-1 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-onAccent shadow-[0_4px_14px_rgba(196,93,62,0.28)] transition hover:bg-terracottaHover"
            >
              Створити кімнату
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-onAccent shadow-sm transition hover:bg-terracottaHover"
          >
            Зрозуміло
          </button>
        )}
      </div>
    </motion.div>
  );
}

export function GameRulesModal({
  gameId,
  onClose,
  onPlayGame,
}: GameRulesModalProps): JSX.Element {
  useEffect(() => {
    if (!gameId) return;
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameId, onClose]);

  const game = gameId ? CATALOG_GAMES[gameId] : null;
  const rules = gameId ? GAME_RULES[gameId] : null;

  return (
    <AnimatePresence>
      {game && rules && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1E14]/45 p-4 backdrop-blur-[2px] dark:bg-black/65"
        >
          <RulesModalCard
            game={game}
            rules={rules}
            onClose={onClose}
            onPlayGame={onPlayGame}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
