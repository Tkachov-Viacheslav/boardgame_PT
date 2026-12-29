import type { AchievementId, AchievementRarity } from './achievements';

export type AvatarFrameId = 'none' | 'olive' | 'terracotta' | 'gold' | 'legendary';

export interface AvatarFrameDefinition {
  id: AvatarFrameId;
  titleUk: string;
  descriptionUk: string;
  rarity: AchievementRarity;
  unlockAchievementId: AchievementId | null;
}

export const AVATAR_FRAMES: readonly AvatarFrameDefinition[] = [
  {
    id: 'none',
    titleUk: 'Без рамки',
    descriptionUk: 'Класичний вигляд аватара.',
    rarity: 'common',
    unlockAchievementId: null,
  },
  {
    id: 'olive',
    titleUk: 'Оливкова',
    descriptionUk: 'За першу перемогу.',
    rarity: 'rare',
    unlockAchievementId: 'first_win',
  },
  {
    id: 'terracotta',
    titleUk: 'Теракотова',
    descriptionUk: 'За серію з 5 перемог поспіль.',
    rarity: 'epic',
    unlockAchievementId: 'streak_5',
  },
  {
    id: 'gold',
    titleUk: 'Чемпіонська',
    descriptionUk: 'За перший турнірний кубок.',
    rarity: 'epic',
    unlockAchievementId: 'tournament_champion',
  },
  {
    id: 'legendary',
    titleUk: 'Легенда столу',
    descriptionUk: 'За серію з 10 перемог поспіль.',
    rarity: 'legendary',
    unlockAchievementId: 'streak_10',
  },
] as const;

export function getAvatarFrameById(id: string | null | undefined): AvatarFrameDefinition {
  return AVATAR_FRAMES.find((f) => f.id === id) ?? AVATAR_FRAMES[0];
}

export function isAvatarFrameUnlocked(
  frameId: AvatarFrameId,
  unlockedAchievementIds: readonly AchievementId[],
): boolean {
  const frame = getAvatarFrameById(frameId);
  if (!frame.unlockAchievementId) return true;
  return unlockedAchievementIds.includes(frame.unlockAchievementId);
}
