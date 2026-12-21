'use client';

import { useEffect, type ReactNode } from 'react';
import type { GameId } from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, Clock, Dices, Lightbulb, Sparkles, Target, Users, X } from 'lucide-react';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { CATALOG_GAMES, GAME_ICON_SRC, type CatalogGameItem } from '@/lib/gameCatalog';
import { GAME_RULES, type GameModeRule, type GameRulesEntry } from '@/lib/gameRules';

export interface GameRulesModalProps {
  gameId: GameId | null;
  onClose: () => void;
  onPlayGame?: (gameId: GameId) => void;
}

const COMPACT_MODE_DESCRIPTION_LIMIT = 185;

function SectionHeading({
  icon,
  title,
}: {
  icon: ReactNode;
  title: string;
}): JSX.Element {
  return (
    <div className="flex items-center gap-2.5">
      <h3 className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-textMuted">
        {icon}
        <span>{title}</span>
      </h3>
      <div className="h-px flex-1 bg-borderWarm/75" aria-hidden="true" />
    </div>
  );
}

function ModeRuleCard({
  mode,
  spanFull,
}: {
  mode: GameModeRule;
  spanFull: boolean;
}): JSX.Element {
  return (
    <div
      className={`rounded-2xl border border-borderWarm/90 bg-canvas/75 px-3.5 py-3 transition-colors hover:border-terracotta/35 ${
        spanFull ? 'sm:col-span-2' : ''
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-serif text-sm font-semibold text-textPrimary">{mode.titleUk}</span>
        {mode.badgeUk && (
          <span className="rounded-md border border-olive/30 bg-felt/85 px-2 py-0.5 text-[11px] font-semibold text-olive">
            {mode.badgeUk}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-textMuted sm:text-[13px]">
        {mode.descriptionUk}
      </p>
    </div>
  );
}

function RulesModalHeader({
  game,
  rules,
  onClose,
}: {
  game: CatalogGameItem;
  rules: GameRulesEntry;
  onClose: () => void;
}): JSX.Element {
  return (
    <div className="relative border-b border-borderWarm/85 bg-gradient-to-br from-table/65 via-canvas/75 to-felt/40 px-5 pb-4 pt-4 sm:px-6 dark:from-table/55 dark:via-surface dark:to-felt/30">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <AdaptiveImage
            src={GAME_ICON_SRC[game.id]}
            alt={game.titleUk}
            width={56}
            height={56}
            sizes="56px"
            className="h-14 w-14 shrink-0 rounded-2xl border border-borderWarm bg-surface object-contain p-1 shadow-sm"
          />
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-terracotta">
              Правила гри
            </span>
            <h2
              id="game-rules-title"
              className="mt-0.5 font-serif text-xl font-semibold leading-tight text-textPrimary sm:text-2xl"
            >
              {game.titleUk}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-lg border border-borderWarm/90 bg-surface/90 px-2 py-0.5 text-[11px] font-semibold text-textPrimary">
                <Users className="h-3 w-3 text-textMuted" />
                {game.playersPillUk}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg border border-borderWarm/90 bg-surface/90 px-2 py-0.5 text-[11px] font-semibold text-textMuted">
                <Clock className="h-3 w-3" />
                {rules.durationUk}
              </span>
              <span className="rounded-lg border border-olive/30 bg-felt/80 px-2 py-0.5 text-[11px] font-semibold text-olive">
                {rules.categoryUk}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити правила"
          className="shrink-0 rounded-xl border border-transparent p-1.5 text-textMuted transition hover:border-borderWarm/80 hover:bg-surface/80 hover:text-textPrimary"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}

function RulesModalBody({ rules }: { rules: GameRulesEntry }): JSX.Element {
  const useTwoColumnModes =
    rules.modesUk.length > 1 &&
    rules.modesUk.every((mode) => mode.descriptionUk.length <= COMPACT_MODE_DESCRIPTION_LIMIT);

  return (
    <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
      <div className="rounded-2xl border border-olive/30 border-l-[3px] border-l-olive bg-felt/60 px-4 py-3.5">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-olive">
          <Target className="h-3.5 w-3.5" />
          <span>Мета гри</span>
        </div>
        <p className="mt-1 font-serif text-[15px] font-medium leading-snug text-textPrimary sm:text-base">
          {rules.goalUk}
        </p>
      </div>

      <section>
        <SectionHeading icon={<BookOpen className="h-3.5 w-3.5" />} title="Як грати" />
        <ol className="mt-3 space-y-2.5">
          {rules.basicsUk.map((rule, index) => (
            <li
              key={rule}
              className="flex items-start gap-3 text-xs leading-relaxed text-textPrimary sm:text-sm"
            >
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-terracotta/25 bg-terracotta/10 text-[11px] font-bold tabular-nums text-terracotta">
                {index + 1}
              </span>
              <span className="pt-0.5">{rule}</span>
            </li>
          ))}
        </ol>
      </section>

      {rules.combinationsUk && rules.combinationsUk.length > 0 && (
        <section>
          <SectionHeading
            icon={<Dices className="h-3.5 w-3.5" />}
            title="Комбінації та очки"
          />
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {rules.combinationsUk.map((combo, index) => {
              const isOddLast =
                rules.combinationsUk!.length % 2 === 1 &&
                index === rules.combinationsUk!.length - 1;
              return <ModeRuleCard key={combo.titleUk} mode={combo} spanFull={isOddLast} />;
            })}
          </div>
        </section>
      )}

      {rules.modesUk.length > 0 && (
        <section>
          <SectionHeading
            icon={<Sparkles className="h-3.5 w-3.5" />}
            title="Режими та варіанти"
          />
          <div
            className={`mt-3 grid grid-cols-1 gap-2.5 ${useTwoColumnModes ? 'sm:grid-cols-2' : ''}`}
          >
            {rules.modesUk.map((mode, index) => {
              const isOddLast =
                useTwoColumnModes &&
                rules.modesUk.length % 2 === 1 &&
                index === rules.modesUk.length - 1;
              return <ModeRuleCard key={mode.titleUk} mode={mode} spanFull={isOddLast} />;
            })}
          </div>
        </section>
      )}

      {rules.tipUk && (
        <div className="flex items-start gap-3 rounded-xl border border-terracotta/25 border-l-[3px] border-l-terracotta bg-terracotta/[0.06] px-3.5 py-3 dark:bg-terracotta/[0.11]">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
          <div className="text-xs leading-relaxed text-textPrimary/90 sm:text-[13px]">
            <span className="font-semibold text-terracotta">Порада: </span>
            <span>{rules.tipUk}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function RulesModalFooter({
  gameId,
  onClose,
  onPlayGame,
}: {
  gameId: GameId;
  onClose: () => void;
  onPlayGame?: (gameId: GameId) => void;
}): JSX.Element {
  return (
    <div className="flex items-center justify-end gap-2.5 border-t border-borderWarm/85 bg-canvas/55 px-5 py-3.5 sm:px-6 dark:bg-canvas/40">
      {onPlayGame ? (
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-borderWarm bg-surface px-4 py-2.5 text-sm font-semibold text-textPrimary transition hover:bg-table"
          >
            Закрити
          </button>
          <button
            type="button"
            onClick={() => onPlayGame(gameId)}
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
      className="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-borderWarm bg-surface shadow-[0_24px_60px_-15px_rgba(58,44,32,0.32)] dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.72)]"
    >
      <div
        className="h-1 w-full shrink-0 bg-gradient-to-r from-terracotta/80 via-olive/70 to-terracotta/80"
        aria-hidden="true"
      />
      <RulesModalHeader game={game} rules={rules} onClose={onClose} />
      <RulesModalBody rules={rules} />
      <RulesModalFooter gameId={game.id} onClose={onClose} onPlayGame={onPlayGame} />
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
