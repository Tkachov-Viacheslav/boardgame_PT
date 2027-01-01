import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAME_IDS, REACTION_EMOJIS, STICKER_PACK_IDS } from '@boardgame/shared';
import {
  TELEGRAM_AVATAR_SRC,
  TELEGRAM_CHANNEL_HANDLE,
  TELEGRAM_CHANNEL_URL,
} from '@/components/portal/TelegramPromoBanner';
import { cn } from '@/lib/cn';
import {
  CATALOG_GAME_ORDER,
  CATALOG_GAMES,
  GAME_ICON_SRC,
  formatTournamentBestOfUk,
  formatTurnTimerLabel,
  getDurakDeckSize,
  getEffectiveMinPlayers,
  getProfileGameModeDetailsUk,
  getRoomModeBadgesUk,
  isTransferableDurakConfig,
  isUnoStackingEnabled,
} from '@/lib/gameCatalog';
import { GAME_RULES } from '@/lib/gameRules';
import { getActiveRuleModeIds, resolveInitialVariantId } from '@/lib/gameRulesConfig';
import {
  STICKER_PACKS,
  getReactionSticker,
  getStickerPackMeta,
  getStoredStickerPack,
  setStoredStickerPack,
} from '@/lib/reactionStickers';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('cn', () => {
  it('merges conditional and conflicting tailwind classes', () => {
    expect(cn('px-2 py-1', false && 'hidden', 'px-4')).toBe('py-1 px-4');
  });
});

describe('gameCatalog & gameRules', () => {
  it('includes all registered GAME_IDS in catalog, icons, order, and rules', () => {
    expect(CATALOG_GAME_ORDER).toHaveLength(GAME_IDS.length);
    for (const id of GAME_IDS) {
      expect(CATALOG_GAMES[id]).toBeDefined();
      expect(GAME_ICON_SRC[id]).toBeTruthy();
      expect(GAME_RULES[id]).toBeDefined();
      expect(GAME_RULES[id].categoryUk.length).toBeGreaterThan(0);
      expect(GAME_RULES[id].durationUk.length).toBeGreaterThan(0);
      expect(GAME_RULES[id].goalUk.length).toBeGreaterThan(0);
      expect(GAME_RULES[id].basicsUk.length).toBeGreaterThan(0);
      for (const step of GAME_RULES[id].basicsUk) {
        expect(step.leadUk.length).toBeGreaterThan(0);
        expect(step.textUk.length).toBeGreaterThan(0);
      }
      expect(GAME_RULES[id].tipUk?.length ?? 0).toBeGreaterThan(0);
    }
  });

  it('resolves hybrid game variants and active mode ids from gameConfig', () => {
    expect(resolveInitialVariantId('chess', { variant: 'owl' })).toBe('owl');
    expect(resolveInitialVariantId('chess', { variant: 'classic' })).toBe('classic');
    expect(resolveInitialVariantId('yahtzee', { gameMode: 'kreg' })).toBe('kreg');
    expect(resolveInitialVariantId('yahtzee', {})).toBe('yahtzee');
    expect(resolveInitialVariantId('checkers', {})).toBeNull();

    expect(
      Array.from(
        getActiveRuleModeIds('durak', {
          deckSize: 52,
          transferable: true,
          jokers: true,
          teamMode: true,
          neighborsOnly: false,
        }),
      ),
    ).toEqual(['transferable', 'deck-size', 'jokers', 'team']);
    expect(Array.from(getActiveRuleModeIds('durak', { deckSize: 36, jokers: true }))).toEqual([
      'throw-in',
      'deck-size',
    ]);

    expect(Array.from(getActiveRuleModeIds('uno', { stacking: false, jumpIn: true }))).toEqual([
      'jump-in',
    ]);
    expect(
      Array.from(
        getActiveRuleModeIds('investigation', { caseTimerSec: 180, customCardsCount: 3 }),
      ),
    ).toEqual(['timer', 'custom-deck']);
    expect(Array.from(getActiveRuleModeIds('yahtzee', { variant: 'ordered' }))).toEqual([
      'ordered',
      'yahtzee-bonus',
    ]);
    expect(Array.from(getActiveRuleModeIds('yahtzee', { gameMode: 'kreg' }))).toEqual([]);
  });

  it('formats timers, tournament bestOf, and effective min players', () => {
    expect(formatTurnTimerLabel(0)).toBe('Без ліміту');
    expect(formatTurnTimerLabel(60)).toBe('60 с');
    expect(formatTournamentBestOfUk(1)).toBe('До 1 перемоги');
    expect(formatTournamentBestOfUk(3)).toBe('До 2 перемог');
    expect(formatTournamentBestOfUk(5)).toBe('До 3 перемог');

    expect(getEffectiveMinPlayers('smishno', { mode: 'fortune' })).toBe(1);
    expect(getEffectiveMinPlayers('smishno', { mode: 'classic' })).toBe(3);
    expect(getEffectiveMinPlayers('chess', {})).toBe(2);

    expect(isTransferableDurakConfig('durak', { transferable: true })).toBe(true);
    expect(isTransferableDurakConfig('chess', { transferable: true })).toBe(false);
    expect(getDurakDeckSize('durak', { deckSize: 52 })).toBe(52);
    expect(getDurakDeckSize('durak', null)).toBe(36);
    expect(getDurakDeckSize('uno', { deckSize: 52 })).toBe(36);
    expect(isUnoStackingEnabled('uno', {})).toBe(true);
    expect(isUnoStackingEnabled('uno', { stacking: false })).toBe(false);
  });

  it('generates Ukrainian mode badges for every configurable game', () => {
    expect(getRoomModeBadgesUk('checkers', { giveaway: true })).toEqual(['Піддавки']);
    expect(getRoomModeBadgesUk('checkers', { giveaway: false })).toEqual([]);
    expect(
      getRoomModeBadgesUk('durak', {
        transferable: true,
        deckSize: 52,
        teamMode: true,
        neighborsOnly: true,
        jokers: true,
      }),
    ).toEqual(['Перевідний', '52 карти', '2 на 2', 'Тільки сусіди', '2 Джокери']);
    expect(
      getRoomModeBadgesUk('uno', {
        stacking: true,
        sevenZero: true,
        drawUntilPlayable: true,
        jumpIn: true,
      }),
    ).toEqual(['+2/+4 стек', '7–0', 'До придатної', 'Jump-In']);
    expect(getRoomModeBadgesUk('chess', { variant: 'owl' })).toEqual(['Совині 16×16']);
    expect(getRoomModeBadgesUk('chess', { variant: 'classic' })).toEqual([]);
    expect(getRoomModeBadgesUk('backgammon', { variant: 'long' })).toEqual(['Довгі']);
    expect(getRoomModeBadgesUk('backgammon', {})).toEqual(['Короткі']);
    expect(getRoomModeBadgesUk('smishno', { mode: 'fortune' })).toEqual(['Гадання']);
    expect(
      getRoomModeBadgesUk('smishno', { mode: 'classic', endMode: 'target_score', targetScore: 21 }),
    ).toEqual(['Класична', 'До 21 перемоги']);
    expect(
      getRoomModeBadgesUk('smishno', { mode: 'classic', endMode: 'target_score', targetScore: 11 }),
    ).toEqual(['Класична', 'До 11 перемог']);
    expect(
      getRoomModeBadgesUk('smishno', { mode: 'classic', endMode: 'black_limit', blackCardLimit: 10 }),
    ).toEqual(['Класична', '10 чорних']);
    expect(getRoomModeBadgesUk('memory', { boardSize: '6x6', comboBonus: true })).toEqual([
      '6×6',
      'Комбо',
    ]);
    expect(getRoomModeBadgesUk('memory', { boardSize: '4x5', comboBonus: false })).toEqual(['4×5']);
    expect(getRoomModeBadgesUk('memory', null)).toEqual(['4×4', 'Комбо']);
    expect(
      getRoomModeBadgesUk('investigation', {
        targetScore: 15,
        caseTimerSec: 300,
        customCardsCount: 4,
        deckMode: 'mixed',
      }),
    ).toEqual(['До 15 б.', '5 хв/справа', 'Базова + 4 своїх']);
    expect(
      getRoomModeBadgesUk('investigation', {
        targetScore: 0,
        customCardsCount: 2,
        deckMode: 'custom',
      }),
    ).toEqual(['Вільна гра', 'Свої (2)']);
    expect(getRoomModeBadgesUk('tictactoe', { variant: 'gomoku' })).toEqual(['5 в ряд (15×15)']);
    expect(getRoomModeBadgesUk('tictactoe', {})).toEqual(['Класичні 3×3']);
    expect(getRoomModeBadgesUk('yahtzee', {})).toEqual(['Класичний', 'Бонус +100']);
    expect(getRoomModeBadgesUk('yahtzee', { variant: 'ordered', yahtzeeBonus: false })).toEqual([
      'По порядку',
    ]);
    expect(getRoomModeBadgesUk('reversi', { anti: true })).toEqual(['Антиреверсі']);
    expect(getRoomModeBadgesUk('reversi', { anti: false })).toEqual([]);
    expect(getRoomModeBadgesUk('cities', { scope: 'ukraine', allowSmallSettlements: true, lives: 3 })).toEqual([
      'Тільки Україна',
      'Міста і села',
      '3 життя',
    ]);
    expect(getRoomModeBadgesUk('cities', { scope: 'world', allowSmallSettlements: false, lives: 0 })).toEqual([
      'Увесь світ',
      'Великі міста',
      'Безкінечний',
    ]);
  });

  it('formats detailed profile game mode descriptions for history and tournaments', () => {
    expect(getProfileGameModeDetailsUk('battleship', null)).toEqual(['Класичний 10×10']);
    expect(getProfileGameModeDetailsUk('domino', null)).toEqual(['Класичне 0–6']);
    expect(getProfileGameModeDetailsUk('chess', null)).toEqual([]);
    expect(getProfileGameModeDetailsUk('chess', { variant: 'classic' })).toEqual(['Класичні 8×8']);
    expect(getProfileGameModeDetailsUk('chess', { variant: 'owl' })).toEqual(['Совині 16×16']);
    expect(getProfileGameModeDetailsUk('checkers', { giveaway: false })).toEqual(['Класичні']);
    expect(getProfileGameModeDetailsUk('checkers', { giveaway: true })).toEqual(['Піддавки']);
    expect(getProfileGameModeDetailsUk('reversi', { anti: false })).toEqual(['Класичне Отелло']);
    expect(getProfileGameModeDetailsUk('corners', { diagonal: false })).toEqual(['Класичні']);
    expect(getProfileGameModeDetailsUk('durak', { transferable: false, deckSize: 36 })).toEqual([
      'Підкидний',
      '36 карт',
    ]);
    expect(
      getProfileGameModeDetailsUk('durak', {
        transferable: true,
        deckSize: 52,
        teamMode: true,
        jokers: true,
      }),
    ).toEqual(['Перевідний', '52 карти', '2 на 2', '2 Джокери']);
    expect(getProfileGameModeDetailsUk('uno', { stacking: false })).toEqual(['Базові правила']);
    expect(getProfileGameModeDetailsUk('memory', { boardSize: '6x6', comboBonus: false })).toEqual([
      '6×6',
      'Без комбо',
    ]);
    expect(getProfileGameModeDetailsUk('codenames', { packs: ['base', 'it'] })).toEqual([
      'Паки: Базовий, IT та Гік',
    ]);
    expect(getProfileGameModeDetailsUk('tetris', { mode: 'sprint', startLevel: 4 })).toEqual([
      'Спринт 40 ліній',
      'Рівень 4',
    ]);
  });
});

describe('reactionStickers', () => {
  it('maps every REACTION_EMOJI and handles pack storage safely', () => {
    for (const emoji of REACTION_EMOJIS) {
      const info = getReactionSticker(emoji);
      expect(info.emoji).toBe(emoji);
      expect(info.src).toBeTruthy();
    }
    expect(getStickerPackMeta('beaver').id).toBe('beaver');
    expect(STICKER_PACKS.length).toBe(STICKER_PACK_IDS.length);

    // SSR fallback when window is undefined
    expect(getStoredStickerPack()).toBe('owls');
    setStoredStickerPack('horse');

    // Browser localStorage persistence
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
    });
    setStoredStickerPack('royal-owl');
    expect(getStoredStickerPack()).toBe('royal-owl');
  });
});

describe('TelegramPromoBanner constants & avatar asset', () => {
  it('points to the official Pixel Table Space Telegram channel and existing local avatar', () => {
    expect(TELEGRAM_CHANNEL_URL).toBe('https://t.me/pixel_table_space_dnu');
    expect(TELEGRAM_CHANNEL_HANDLE).toBe('@pixel_table_space_dnu');
    expect(TELEGRAM_AVATAR_SRC).toBe('/telegram-pts-avatar.png');

    const avatarPath = path.resolve(
      __dirname,
      '../../../public',
      TELEGRAM_AVATAR_SRC.replace(/^\//, ''),
    );
    expect(fs.existsSync(avatarPath)).toBe(true);
    expect(fs.statSync(avatarPath).size).toBeGreaterThan(1000);
  });
});
