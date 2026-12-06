import type { ReactionEmoji } from '@boardgame/shared';

export interface ReactionStickerInfo {
  emoji: ReactionEmoji;
  src: string;
  labelUk: string;
}

export const REACTION_STICKERS: Record<ReactionEmoji, ReactionStickerInfo> = {
  '👏': {
    emoji: '👏',
    src: '/owls/stickers/clap.png',
    labelUk: 'Оплески',
  },
  '🔥': {
    emoji: '🔥',
    src: '/owls/stickers/fire.png',
    labelUk: 'Вогонь',
  },
  '😄': {
    emoji: '😄',
    src: '/owls/stickers/laugh.png',
    labelUk: 'Сміх',
  },
  '😮': {
    emoji: '😮',
    src: '/owls/stickers/shock.png',
    labelUk: 'Здивування',
  },
  '😢': {
    emoji: '😢',
    src: '/owls/stickers/sleep.png',
    labelUk: 'Сонна сова',
  },
  '👍': {
    emoji: '👍',
    src: '/owls/stickers/thumbsup.png',
    labelUk: 'Клас',
  },
};

export function getReactionSticker(emoji: ReactionEmoji): ReactionStickerInfo {
  return REACTION_STICKERS[emoji];
}
