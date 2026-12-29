import {
  BEAVER_REACTION_IDS,
  CAPYBARA_REACTION_IDS,
  CAT_REACTION_IDS,
  HORSE_REACTION_IDS,
  LOON_REACTION_IDS,
  OWL_REACTION_IDS,
  ROYAL_OWL_REACTION_IDS,
  STICKER_PACK_IDS,
  type ReactionEmoji,
  type StickerPackId,
} from '@boardgame/shared';

export interface ReactionStickerInfo {
  emoji: ReactionEmoji;
  src: string;
  labelUk: string;
}

export interface StickerPackMeta {
  id: StickerPackId;
  labelUk: string;
  iconSrc: string;
  emojis: readonly ReactionEmoji[];
  columns: 3 | 4;
}

const STICKER_PACK_STORAGE_KEY = 'boardgame_sticker_pack';

export const STICKER_PACKS: readonly StickerPackMeta[] = [
  {
    id: 'owls',
    labelUk: 'Сови',
    iconSrc: '/stickers/owls/clap.png',
    emojis: OWL_REACTION_IDS,
    columns: 4,
  },
  {
    id: 'beaver',
    labelUk: 'Бобер',
    iconSrc: '/stickers/beaver/stop.png',
    emojis: BEAVER_REACTION_IDS,
    columns: 3,
  },
  {
    id: 'horse',
    labelUk: 'Кінь',
    iconSrc: '/stickers/horse/chill.png',
    emojis: HORSE_REACTION_IDS,
    columns: 3,
  },
  {
    id: 'royal-owl',
    labelUk: 'Королева-Сова',
    iconSrc: '/stickers/royal-owl/throne.png',
    emojis: ROYAL_OWL_REACTION_IDS,
    columns: 4,
  },
  {
    id: 'cat',
    labelUk: 'Рудий кіт',
    iconSrc: '/stickers/cat/gg.png',
    emojis: CAT_REACTION_IDS,
    columns: 3,
  },
  {
    id: 'capybara',
    labelUk: 'Капібара',
    iconSrc: '/stickers/capybara/chill.png',
    emojis: CAPYBARA_REACTION_IDS,
    columns: 3,
  },
  {
    id: 'loon',
    labelUk: 'Гагара',
    iconSrc: '/stickers/loon/focus.png',
    emojis: LOON_REACTION_IDS,
    columns: 3,
  },
];

export const REACTION_STICKERS: Record<ReactionEmoji, ReactionStickerInfo> = {
  '👏': { emoji: '👏', src: '/stickers/owls/clap.png', labelUk: 'Оплески' },
  '🔥': { emoji: '🔥', src: '/stickers/owls/fire.png', labelUk: 'Вогонь!' },
  '😄': { emoji: '😄', src: '/stickers/owls/laugh.png', labelUk: 'Сміх' },
  '😮': { emoji: '😮', src: '/stickers/owls/shock.png', labelUk: 'Шок!' },
  '😢': { emoji: '😢', src: '/stickers/owls/sleep.png', labelUk: 'Сплю' },
  '👍': { emoji: '👍', src: '/stickers/owls/thumbsup.png', labelUk: 'Клас!' },
  '🧙': { emoji: '🧙', src: '/owls/memory/owl-0.png', labelUk: 'Магія!' },
  '☕': { emoji: '☕', src: '/owls/memory/owl-1.png', labelUk: 'Кава-брейк' },
  '🍳': { emoji: '🍳', src: '/owls/memory/owl-2.png', labelUk: 'Готую хід!' },
  '🔍': { emoji: '🔍', src: '/owls/memory/owl-3.png', labelUk: 'Підозріло…' },
  '🎧': { emoji: '🎧', src: '/owls/memory/owl-4.png', labelUk: 'Вайб!' },
  '👑': { emoji: '👑', src: '/owls/memory/owl-6.png', labelUk: 'Королівський хід!' },
  'owls:book': {
    emoji: 'owls:book',
    src: '/stickers/owls/book.png',
    labelUk: 'За правилами!',
  },
  'owls:tablet': {
    emoji: 'owls:tablet',
    src: '/stickers/owls/tablet.png',
    labelUk: 'Прораховую…',
  },
  'owls:crossbow': {
    emoji: 'owls:crossbow',
    src: '/stickers/owls/crossbow.png',
    labelUk: 'Точно в ціль!',
  },
  'owls:cloak-chill': {
    emoji: 'owls:cloak-chill',
    src: '/stickers/owls/cloak-chill.png',
    labelUk: 'Спокійно, граємо',
  },
  'beaver:stop': {
    emoji: 'beaver:stop',
    src: '/stickers/beaver/stop.png',
    labelUk: 'Стоп!',
  },
  'beaver:hype': {
    emoji: 'beaver:hype',
    src: '/stickers/beaver/hype.png',
    labelUk: 'Імба-хід!',
  },
  'beaver:tactics': {
    emoji: 'beaver:tactics',
    src: '/stickers/beaver/tactics.png',
    labelUk: 'Будую тактику',
  },
  'beaver:gg': {
    emoji: 'beaver:gg',
    src: '/stickers/beaver/gg.png',
    labelUk: 'Міцний хід!',
  },
  'beaver:luck': {
    emoji: 'beaver:luck',
    src: '/stickers/beaver/luck.png',
    labelUk: 'Куш!',
  },
  'beaver:oops': {
    emoji: 'beaver:oops',
    src: '/stickers/beaver/oops.png',
    labelUk: 'Прорвало…',
  },
  'horse:chill': {
    emoji: 'horse:chill',
    src: '/stickers/horse/chill.png',
    labelUk: 'Бас-вайб',
  },
  'horse:overheat': {
    emoji: 'horse:overheat',
    src: '/stickers/horse/overheat.png',
    labelUk: 'Мозок кипить!',
  },
  'horse:gg': {
    emoji: 'horse:gg',
    src: '/stickers/horse/gg.png',
    labelUk: 'Норм / GG',
  },
  'horse:pokerface': {
    emoji: 'horse:pokerface',
    src: '/stickers/horse/pokerface.png',
    labelUk: 'Покерфейс',
  },
  'horse:judging': {
    emoji: 'horse:judging',
    src: '/stickers/horse/judging.png',
    labelUk: 'Хм, серйозно?',
  },
  'horse:tea': {
    emoji: 'horse:tea',
    src: '/stickers/horse/tea.png',
    labelUk: 'Мирова / Чай',
  },
  'royal-owl:bullseye': {
    emoji: 'royal-owl:bullseye',
    src: '/stickers/royal-owl/bullseye.png',
    labelUk: 'В яблучко!',
  },
  'royal-owl:aim': {
    emoji: 'royal-owl:aim',
    src: '/stickers/royal-owl/aim.png',
    labelUk: 'Прицілююсь…',
  },
  'royal-owl:throne': {
    emoji: 'royal-owl:throne',
    src: '/stickers/royal-owl/throne.png',
    labelUk: 'Королівський хід',
  },
  'royal-owl:decree': {
    emoji: 'royal-owl:decree',
    src: '/stickers/royal-owl/decree.png',
    labelUk: 'Хід схвалено',
  },
  'royal-owl:laugh': {
    emoji: 'royal-owl:laugh',
    src: '/stickers/royal-owl/laugh.png',
    labelUk: 'Ха-ха!',
  },
  'royal-owl:shock': {
    emoji: 'royal-owl:shock',
    src: '/stickers/royal-owl/shock.png',
    labelUk: 'Що це було?!',
  },
  'royal-owl:freeze': {
    emoji: 'royal-owl:freeze',
    src: '/stickers/royal-owl/freeze.png',
    labelUk: 'Морозний стоп!',
  },
  'royal-owl:frost-calm': {
    emoji: 'royal-owl:frost-calm',
    src: '/stickers/royal-owl/frost-calm.png',
    labelUk: 'Крижаний спокій',
  },
  'cat:gg': {
    emoji: 'cat:gg',
    src: '/stickers/cat/gg.png',
    labelUk: 'Мур-GG!',
  },
  'cat:focus': {
    emoji: 'cat:focus',
    src: '/stickers/cat/focus.png',
    labelUk: 'Думаю хід…',
  },
  'cat:shock': {
    emoji: 'cat:shock',
    src: '/stickers/cat/shock.png',
    labelUk: 'Мяу?!',
  },
  'cat:smug': {
    emoji: 'cat:smug',
    src: '/stickers/cat/smug.png',
    labelUk: 'Хитрий план',
  },
  'cat:nap': {
    emoji: 'cat:nap',
    src: '/stickers/cat/nap.png',
    labelUk: 'Чекаю хід…',
  },
  'cat:hiss': {
    emoji: 'cat:hiss',
    src: '/stickers/cat/hiss.png',
    labelUk: 'Шиплю!',
  },
  'capybara:chill': {
    emoji: 'capybara:chill',
    src: '/stickers/capybara/chill.png',
    labelUk: 'Повний чіл',
  },
  'capybara:gg': {
    emoji: 'capybara:gg',
    src: '/stickers/capybara/gg.png?v=4',
    labelUk: 'Клас / GG!',
  },
  'capybara:think': {
    emoji: 'capybara:think',
    src: '/stickers/capybara/think.png',
    labelUk: 'Думаю хід…',
  },
  'capybara:shock': {
    emoji: 'capybara:shock',
    src: '/stickers/capybara/shock.png',
    labelUk: 'Ого?!',
  },
  'capybara:tea': {
    emoji: 'capybara:tea',
    src: '/stickers/capybara/tea.png',
    labelUk: 'Чайочок',
  },
  'capybara:sleep': {
    emoji: 'capybara:sleep',
    src: '/stickers/capybara/sleep.png',
    labelUk: 'Чекаю хід…',
  },
  'loon:focus': {
    emoji: 'loon:focus',
    src: '/stickers/loon/focus.png',
    labelUk: 'Слідкую!',
  },
  'loon:gg': {
    emoji: 'loon:gg',
    src: '/stickers/loon/gg.png',
    labelUk: 'Гарна гра / GG!',
  },
  'loon:bluff': {
    emoji: 'loon:bluff',
    src: '/stickers/loon/bluff.png?v=2',
    labelUk: 'Підозріло…',
  },
  'loon:shock': {
    emoji: 'loon:shock',
    src: '/stickers/loon/shock.png?v=2',
    labelUk: 'Що за хід?!',
  },
  'loon:laugh': {
    emoji: 'loon:laugh',
    src: '/stickers/loon/laugh.png',
    labelUk: 'Ха-ха!',
  },
  'loon:chill': {
    emoji: 'loon:chill',
    src: '/stickers/loon/chill.png',
    labelUk: 'Спокійно пливу',
  },
};

export function getReactionSticker(emoji: ReactionEmoji): ReactionStickerInfo {
  return REACTION_STICKERS[emoji] ?? REACTION_STICKERS['👏'];
}

export function getStickerPackMeta(packId: StickerPackId): StickerPackMeta {
  return STICKER_PACKS.find((pack) => pack.id === packId) ?? STICKER_PACKS[0];
}

export function getStoredStickerPack(): StickerPackId {
  if (typeof window === 'undefined') {
    return 'owls';
  }
  try {
    const raw = window.localStorage.getItem(STICKER_PACK_STORAGE_KEY);
    if (raw && (STICKER_PACK_IDS as readonly string[]).includes(raw)) {
      return raw as StickerPackId;
    }
  } catch {
    // Ігноруємо обмеження сховища
  }
  return 'owls';
}

export function setStoredStickerPack(pack: StickerPackId): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STICKER_PACK_STORAGE_KEY, pack);
  } catch {
    // Ігноруємо обмеження сховища
  }
}
