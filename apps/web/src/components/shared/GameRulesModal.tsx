'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BOT_SUPPORTED_GAME_IDS, type GameId } from '@boardgame/shared';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  Bot,
  Check,
  Clock,
  Dices,
  Lightbulb,
  Sparkles,
  Target,
  User,
  Users,
  X,
} from 'lucide-react';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { CATALOG_GAMES, GAME_ICON_SRC, type CatalogGameItem } from '@/lib/gameCatalog';
import {
  GAME_RULES,
  type GameModeRule,
  type GameRulesEntry,
  type GameRuleVariant,
  type RuleStep,
  type RulesVisualId,
} from '@/lib/gameRules';
import { getActiveRuleModeIds, resolveInitialVariantId } from '@/lib/gameRulesConfig';
import { DiceFaceRow, RulesVisualBlock } from './GameRulesVisuals';

export interface GameRulesModalProps {
  gameId: GameId | null;
  gameConfig?: unknown;
  onClose: () => void;
  onPlayGame?: (gameId: GameId) => void;
}

type RulesTabId = 'basics' | 'combos' | 'modes';

interface ResolvedRulesView {
  goalUk: string;
  basicsUk: readonly RuleStep[];
  combinationsUk?: readonly GameModeRule[];
  modesUk: readonly GameModeRule[];
  tipUk?: string;
  visualId?: RulesVisualId;
}

const COMPACT_CARD_DESCRIPTION_LIMIT = 175;
const BOT_SUPPORTED_SET = new Set<GameId>(BOT_SUPPORTED_GAME_IDS);

function SectionHeading({ icon, title }: { icon: ReactNode; title: string }): React.JSX.Element {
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
  isActive,
}: {
  mode: GameModeRule;
  spanFull: boolean;
  isActive: boolean;
}): React.JSX.Element {
  return (
    <div
      className={`rounded-2xl border px-3.5 py-3 transition-colors ${
        isActive
          ? 'border-olive/60 bg-felt/75 ring-1 ring-olive/20'
          : 'border-borderWarm/90 bg-canvas/75 hover:border-terracotta/35'
      } ${spanFull ? 'sm:col-span-2' : ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="font-serif text-sm font-semibold text-textPrimary">{mode.titleUk}</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {isActive && (
            <span className="inline-flex items-center gap-1 rounded-md border border-olive/40 bg-olive/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-olive">
              <Check className="h-3 w-3" />
              Активно
            </span>
          )}
          {mode.badgeUk && (
            <span className="rounded-md border border-olive/30 bg-felt/85 px-2 py-0.5 text-[11px] font-semibold text-olive">
              {mode.badgeUk}
            </span>
          )}
        </div>
      </div>
      {mode.dicePreview && mode.dicePreview.length > 0 && (
        <DiceFaceRow values={mode.dicePreview} />
      )}
      <p className="mt-1.5 text-xs leading-relaxed text-textMuted sm:text-[13px]">
        {mode.descriptionUk}
      </p>
    </div>
  );
}

function ModeCardsGrid({
  items,
  activeModeIds,
}: {
  items: readonly GameModeRule[];
  activeModeIds: ReadonlySet<string>;
}): React.JSX.Element {
  const spanFlags = computeCardSpans(items);
  return (
    <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {items.map((item, idx) => (
        <ModeRuleCard
          key={item.id ?? item.titleUk}
          mode={item}
          spanFull={spanFlags[idx] ?? false}
          isActive={Boolean(item.id && activeModeIds.has(item.id))}
        />
      ))}
    </div>
  );
}

function computeCardSpans(items: readonly GameModeRule[]): boolean[] {
  const spans = items.map(
    (item) => item.descriptionUk.length > COMPACT_CARD_DESCRIPTION_LIMIT,
  );
  let shortRun = 0;
  for (let i = 0; i < spans.length; i += 1) {
    if (spans[i]) {
      if (shortRun % 2 === 1 && i > 0) spans[i - 1] = true;
      shortRun = 0;
    } else {
      shortRun += 1;
    }
  }
  if (shortRun % 2 === 1 && spans.length > 0) {
    spans[spans.length - 1] = true;
  }
  return spans;
}

function RulesModalHeader({
  game,
  rules,
  onClose,
}: {
  game: CatalogGameItem;
  rules: GameRulesEntry;
  onClose: () => void;
}): React.JSX.Element {
  const supportsBots = BOT_SUPPORTED_SET.has(game.id);
  const supportsSolo = game.minPlayers === 1 || game.id === 'smishno';

  return (
    <div className="relative border-b border-borderWarm/85 bg-gradient-to-br from-table/65 via-canvas/75 to-felt/40 px-4 pb-3.5 pt-3 sm:px-6 sm:pb-4 sm:pt-4 dark:from-table/55 dark:via-surface dark:to-felt/30">
      <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-borderWarm/90 sm:hidden" aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <AdaptiveImage
            src={GAME_ICON_SRC[game.id]}
            alt={game.titleUk}
            width={56}
            height={56}
            sizes="56px"
            className="h-12 w-12 shrink-0 rounded-2xl border border-borderWarm bg-surface object-contain p-1 shadow-sm sm:h-14 sm:w-14"
          />
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-terracotta">
              Правила гри
            </span>
            <h2
              id="game-rules-title"
              className="mt-0.5 font-serif text-lg font-semibold leading-tight text-textPrimary sm:text-2xl"
            >
              {game.titleUk}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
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
              {supportsBots && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-terracotta/25 bg-terracotta/10 px-2 py-0.5 text-[11px] font-semibold text-terracotta">
                  <Bot className="h-3 w-3" />
                  AI-боти
                </span>
              )}
              {supportsSolo && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-borderWarm/90 bg-surface/90 px-2 py-0.5 text-[11px] font-semibold text-textPrimary">
                  <User className="h-3 w-3 text-olive" />
                  Можна соло
                </span>
              )}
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

function VariantSwitcher({
  variants,
  selectedId,
  roomVariantId,
  onSelect,
}: {
  variants: readonly GameRuleVariant[];
  selectedId: string;
  roomVariantId: string | null;
  onSelect: (id: string) => void;
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-borderWarm/75 bg-canvas/55 px-4 py-2.5 sm:px-6">
      <div className="grid w-full grid-cols-2 gap-1.5 rounded-xl border border-borderWarm/85 bg-surface/85 p-1">
        {variants.map((variant) => {
          const isSelected = variant.id === selectedId;
          const isRoomActive = roomVariantId === variant.id;
          return (
            <button
              key={variant.id}
              type="button"
              onClick={() => onSelect(variant.id)}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                isSelected
                  ? 'bg-terracotta text-onAccent shadow-sm'
                  : 'text-textMuted hover:bg-table/70 hover:text-textPrimary'
              }`}
            >
              <span>{variant.labelUk}</span>
              {isRoomActive && (
                <span
                  className={`rounded px-1.5 py-0.2 text-[10px] font-bold ${
                    isSelected ? 'bg-white/20 text-onAccent' : 'bg-olive/15 text-olive'
                  }`}
                >
                  Зараз
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RulesTabBar({
  tabs,
  activeTab,
  onSelect,
}: {
  tabs: readonly { id: RulesTabId; label: string; count?: number; hasActive?: boolean }[];
  activeTab: RulesTabId;
  onSelect: (tab: RulesTabId) => void;
}): React.JSX.Element {
  return (
    <div
      role="tablist"
      className="flex items-center gap-1.5 border-b border-borderWarm/75 bg-surface px-4 py-2 sm:px-6"
    >
      {tabs.map((tab) => {
        const selected = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onSelect(tab.id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              selected
                ? 'bg-terracotta/12 text-terracotta ring-1 ring-terracotta/30'
                : 'text-textMuted hover:bg-canvas hover:text-textPrimary'
            }`}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span className="rounded-md bg-canvas px-1.5 py-0.2 text-[10px] tabular-nums text-textMuted">
                {tab.count}
              </span>
            )}
            {tab.hasActive && (
              <span className="h-1.5 w-1.5 rounded-full bg-olive" aria-label="Є активні опції" />
            )}
          </button>
        );
      })}
    </div>
  );
}

function RulesModalBody({
  view,
  activeModeIds,
  activeTab,
  useTabs,
}: {
  view: ResolvedRulesView;
  activeModeIds: ReadonlySet<string>;
  activeTab: RulesTabId;
  useTabs: boolean;
}): React.JSX.Element {
  const showBasics = !useTabs || activeTab === 'basics';
  const showCombos = !useTabs || activeTab === 'combos';
  const showModes = !useTabs || activeTab === 'modes';
  const isOwlVisual = view.visualId === 'chess-owl-pieces';

  return (
    <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
      {showBasics && (
        <>
          <div className="rounded-2xl border border-olive/30 border-l-[3px] border-l-olive bg-felt/60 px-4 py-3">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-olive">
              <Target className="h-3.5 w-3.5" />
              <span>Мета гри</span>
            </div>
            <p className="mt-1 font-serif text-[15px] font-medium leading-snug text-textPrimary sm:text-base">
              {view.goalUk}
            </p>
          </div>

          <section>
            <SectionHeading icon={<BookOpen className="h-3.5 w-3.5" />} title="Як грати" />
            <ol className="mt-3 space-y-2.5">
              {view.basicsUk.map((step, index) => (
                <li
                  key={step.leadUk}
                  className="flex items-start gap-3 text-xs leading-relaxed text-textPrimary sm:text-sm"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-terracotta/25 bg-terracotta/10 text-[11px] font-bold tabular-nums text-terracotta">
                    {index + 1}
                  </span>
                  <span className="pt-0.5">
                    <strong className="font-semibold text-textPrimary">{step.leadUk}</strong>{' '}
                    <span className="text-textPrimary/90">{step.textUk}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {view.visualId && !isOwlVisual && <RulesVisualBlock visualId={view.visualId} />}
        </>
      )}

      {showCombos && view.combinationsUk && view.combinationsUk.length > 0 && (
        <section>
          <SectionHeading icon={<Dices className="h-3.5 w-3.5" />} title="Комбінації та очки" />
          <ModeCardsGrid items={view.combinationsUk} activeModeIds={activeModeIds} />
        </section>
      )}

      {showCombos && isOwlVisual && view.visualId && (
        <section>
          <SectionHeading icon={<Sparkles className="h-3.5 w-3.5" />} title="Фігури Совиних шахів" />
          <div className="mt-3">
            <RulesVisualBlock visualId={view.visualId} />
          </div>
        </section>
      )}

      {showModes && view.modesUk.length > 0 && (
        <section>
          <SectionHeading icon={<Sparkles className="h-3.5 w-3.5" />} title="Режими та варіанти" />
          <ModeCardsGrid items={view.modesUk} activeModeIds={activeModeIds} />
        </section>
      )}

      {showBasics && view.tipUk && (
        <div className="flex items-start gap-3 rounded-xl border border-terracotta/25 border-l-[3px] border-l-terracotta bg-terracotta/[0.06] px-3.5 py-3 dark:bg-terracotta/[0.11]">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
          <div className="text-xs leading-relaxed text-textPrimary/90 sm:text-[13px]">
            <span className="font-semibold text-terracotta">Порада: </span>
            <span>{view.tipUk}</span>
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
}): React.JSX.Element {
  return (
    <div className="flex items-center justify-end gap-2.5 border-t border-borderWarm/85 bg-canvas/55 px-4 py-3 sm:px-6 sm:py-3.5 dark:bg-canvas/40">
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
  gameConfig,
  onClose,
  onPlayGame,
}: {
  game: CatalogGameItem;
  rules: GameRulesEntry;
  gameConfig?: unknown;
  onClose: () => void;
  onPlayGame?: (gameId: GameId) => void;
}): React.JSX.Element {
  const roomVariantId = useMemo(
    () => (gameConfig ? resolveInitialVariantId(game.id, gameConfig) : null),
    [game.id, gameConfig],
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    () => resolveInitialVariantId(game.id, gameConfig),
  );
  const [activeTab, setActiveTab] = useState<RulesTabId>('basics');

  useEffect(() => {
    setSelectedVariantId(resolveInitialVariantId(game.id, gameConfig));
    setActiveTab('basics');
  }, [game.id, gameConfig]);

  const activeVariant = useMemo(
    () => rules.variants?.find((v) => v.id === selectedVariantId) ?? rules.variants?.[0] ?? null,
    [rules.variants, selectedVariantId],
  );

  const view: ResolvedRulesView = activeVariant ?? rules;
  const activeModeIds = useMemo(
    () => getActiveRuleModeIds(game.id, gameConfig),
    [game.id, gameConfig],
  );

  const tabs = useMemo(() => {
    const hasCombos = Boolean(view.combinationsUk && view.combinationsUk.length > 0);
    const hasOwlPieces = view.visualId === 'chess-owl-pieces';
    const hasManyModes = view.modesUk.length >= 3;
    if (!hasCombos && !hasOwlPieces && !hasManyModes) return [];

    const list: { id: RulesTabId; label: string; count?: number; hasActive?: boolean }[] = [
      { id: 'basics', label: 'Як грати' },
    ];
    if (hasCombos) {
      list.push({ id: 'combos', label: 'Комбінації', count: view.combinationsUk!.length });
    } else if (hasOwlPieces) {
      list.push({ id: 'combos', label: 'Фігури', count: 9 });
    }
    if (view.modesUk.length > 0) {
      const hasActiveMode = view.modesUk.some((m) => m.id && activeModeIds.has(m.id));
      list.push({
        id: 'modes',
        label: 'Режими',
        count: view.modesUk.length,
        hasActive: hasActiveMode,
      });
    }
    return list;
  }, [view, activeModeIds]);

  const effectiveTab: RulesTabId = tabs.some((t) => t.id === activeTab) ? activeTab : 'basics';

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-rules-title"
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.98 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onClick={(e) => e.stopPropagation()}
      className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-borderWarm bg-surface shadow-[0_24px_60px_-15px_rgba(58,44,32,0.32)] sm:max-h-[88dvh] sm:rounded-3xl dark:shadow-[0_24px_60px_-15px_rgba(0,0,0,0.72)]"
    >
      <div
        className="hidden h-1 w-full shrink-0 bg-gradient-to-r from-terracotta/80 via-olive/70 to-terracotta/80 sm:block"
        aria-hidden="true"
      />
      <RulesModalHeader game={game} rules={rules} onClose={onClose} />
      {rules.variants && rules.variants.length > 1 && activeVariant && (
        <VariantSwitcher
          variants={rules.variants}
          selectedId={activeVariant.id}
          roomVariantId={roomVariantId}
          onSelect={(id) => {
            setSelectedVariantId(id);
            setActiveTab('basics');
          }}
        />
      )}
      {tabs.length > 1 && (
        <RulesTabBar tabs={tabs} activeTab={effectiveTab} onSelect={setActiveTab} />
      )}
      <RulesModalBody
        view={view}
        activeModeIds={activeModeIds}
        activeTab={effectiveTab}
        useTabs={tabs.length > 1}
      />
      <RulesModalFooter gameId={game.id} onClose={onClose} onPlayGame={onPlayGame} />
    </motion.div>
  );
}

export function GameRulesModal({
  gameId,
  gameConfig,
  onClose,
  onPlayGame,
}: GameRulesModalProps): React.JSX.Element {
  useEffect(() => {
    if (!gameId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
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
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#2A1E14]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 dark:bg-black/65"
        >
          <RulesModalCard
            game={game}
            rules={rules}
            gameConfig={gameConfig}
            onClose={onClose}
            onPlayGame={onPlayGame}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
