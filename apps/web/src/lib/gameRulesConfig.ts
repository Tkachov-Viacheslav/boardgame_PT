import type { GameId } from '@boardgame/shared';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function readBool(cfg: Record<string, unknown>, key: string, fallback = false): boolean {
  const val = cfg[key];
  return typeof val === 'boolean' ? val : fallback;
}

export function resolveInitialVariantId(gameId: GameId, gameConfig?: unknown): string | null {
  const cfg = asRecord(gameConfig);
  if (gameId === 'chess') {
    return cfg?.variant === 'owl' ? 'owl' : 'classic';
  }
  if (gameId === 'yahtzee') {
    return cfg?.gameMode === 'kreg' ? 'kreg' : 'yahtzee';
  }
  return null;
}

export function getActiveRuleModeIds(gameId: GameId, gameConfig?: unknown): ReadonlySet<string> {
  const cfg = asRecord(gameConfig);
  if (!cfg) return new Set();
  const active = new Set<string>();

  switch (gameId) {
    case 'checkers':
      active.add(readBool(cfg, 'giveaway') ? 'giveaway' : 'classic');
      break;
    case 'durak':
      active.add(readBool(cfg, 'transferable') ? 'transferable' : 'throw-in');
      active.add('deck-size');
      if (cfg.deckSize === 52 && readBool(cfg, 'jokers')) active.add('jokers');
      if (readBool(cfg, 'teamMode')) active.add('team');
      if (readBool(cfg, 'neighborsOnly')) active.add('neighbors');
      break;
    case 'uno':
      if (readBool(cfg, 'stacking', true)) active.add('stacking');
      if (readBool(cfg, 'sevenZero')) active.add('seven-zero');
      if (readBool(cfg, 'drawUntilPlayable')) active.add('draw-until');
      if (readBool(cfg, 'jumpIn')) active.add('jump-in');
      break;
    case 'memory':
      active.add('board-size');
      if (readBool(cfg, 'comboBonus', true)) active.add('combo');
      break;
    case 'backgammon':
      active.add(cfg.variant === 'long' ? 'long' : 'short');
      break;
    case 'smishno':
      active.add(cfg.mode === 'fortune' ? 'fortune' : 'classic');
      break;
    case 'investigation':
      if (typeof cfg.caseTimerSec === 'number' && cfg.caseTimerSec > 0) {
        active.add('timer');
      }
      if (
        (typeof cfg.customCardsCount === 'number' && cfg.customCardsCount > 0) ||
        (Array.isArray(cfg.customCards) && cfg.customCards.length > 0)
      ) {
        active.add('custom-deck');
      }
      break;
    case 'tictactoe':
      active.add(cfg.variant === 'gomoku' ? 'gomoku' : 'classic');
      break;
    case 'mathblitz':
      if (cfg.mode === 'sprint') active.add('sprint');
      else if (cfg.mode === 'endless') active.add('endless');
      else active.add('rounds');
      active.add('difficulty');
      break;
    case 'roulette':
      active.add('rounds');
      break;
    case 'yahtzee':
      if (cfg.gameMode !== 'kreg') {
        active.add(cfg.variant === 'ordered' ? 'ordered' : 'classic');
        if (readBool(cfg, 'yahtzeeBonus', true)) active.add('yahtzee-bonus');
      }
      break;
    case 'reversi':
      active.add(readBool(cfg, 'anti') ? 'anti' : 'classic');
      break;
    case 'corners':
      active.add(readBool(cfg, 'diagonal') ? 'diagonal' : 'classic');
      break;
    case 'tetris':
      if (cfg.mode === 'sprint') active.add('sprint');
      else if (cfg.mode === 'ultra') active.add('ultra');
      else active.add('marathon');
      break;
    case 'cities':
      active.add(cfg.scope === 'ukraine' ? 'ukraine' : 'world');
      if (readBool(cfg, 'allowSmallSettlements', true)) active.add('all-settlements');
      break;
    case 'codenames':
      if (Array.isArray(cfg.packs) && cfg.packs.length > 1) active.add('packs');
      break;
    default:
      break;
  }

  return active;
}
