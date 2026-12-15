'use client';

export { ReactionBar as StickerPlugin, type ReactionBarProps as StickerPluginProps } from '@/components/room/ReactionBar';
export { useRoomReactions as useStickerChannel } from '@/hooks/useRoomFeedback';
export {
  STICKER_PACKS,
  getReactionSticker,
  getStickerPackMeta,
  getStoredStickerPack,
  setStoredStickerPack,
  type ReactionStickerInfo,
  type StickerPackMeta,
} from '@/lib/reactionStickers';
