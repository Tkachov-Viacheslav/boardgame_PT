import type { ReactionEmoji } from '@boardgame/shared';

export interface ReactionStickerInfo {
  emoji: ReactionEmoji;
  src: string;
  labelUk: string;
}

export const REACTION_STICKERS: Record<ReactionEmoji, ReactionStickerInfo> = {
  '👏': { emoji: '👏', src: '/owls/stickers/clap.png', labelUk: 'Оплески' },
  '🔥': { emoji: '🔥', src: '/owls/stickers/fire.png', labelUk: 'Вогонь!' },
  '😄': { emoji: '😄', src: '/owls/stickers/laugh.png', labelUk: 'Сміх' },
  '😮': { emoji: '😮', src: '/owls/stickers/shock.png', labelUk: 'Шок!' },
  '😢': { emoji: '😢', src: '/owls/stickers/sleep.png', labelUk: 'Сплю' },
  '👍': { emoji: '👍', src: '/owls/stickers/thumbsup.png', labelUk: 'Клас!' },
  '🧙': { emoji: '🧙', src: '/owls/memory/owl-0.png', labelUk: 'Магія!' },
  '☕': { emoji: '☕', src: '/owls/memory/owl-1.png', labelUk: 'Кава-брейк' },
  '🍳': { emoji: '🍳', src: '/owls/memory/owl-2.png', labelUk: 'Готую хід!' },
  '🔍': { emoji: '🔍', src: '/owls/memory/owl-3.png', labelUk: 'Підозріло…' },
  '🎧': { emoji: '🎧', src: '/owls/memory/owl-4.png', labelUk: 'Вайб!' },
  '👑': { emoji: '👑', src: '/owls/memory/owl-6.png', labelUk: 'Королівський хід!' },
};

export function getReactionSticker(emoji: ReactionEmoji): ReactionStickerInfo {
  return REACTION_STICKERS[emoji];
}
