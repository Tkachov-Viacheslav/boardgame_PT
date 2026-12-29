import {
  AVATAR_FRAMES,
  type AchievementId,
  type AchievementProgressItem,
  type AvatarFrameDefinition,
} from '@boardgame/shared';

const STORAGE_PREFIX = 'boardgame_claimed_gifts_v1:';

function getStorageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

export function loadClaimedGiftIds(userId: string): Set<AchievementId> {
  if (typeof window === 'undefined' || !userId) {
    return new Set<AchievementId>();
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return new Set<AchievementId>();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set<AchievementId>();
    return new Set<AchievementId>(
      parsed.filter((item): item is AchievementId => typeof item === 'string'),
    );
  } catch {
    return new Set<AchievementId>();
  }
}

export function saveClaimedGiftIds(userId: string, ids: ReadonlySet<AchievementId>): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function markGiftClaimed(userId: string, achievementId: AchievementId): Set<AchievementId> {
  const next = loadClaimedGiftIds(userId);
  next.add(achievementId);
  saveClaimedGiftIds(userId, next);
  return next;
}

export function getUnclaimedAchievements(
  items: readonly AchievementProgressItem[],
  claimedIds: ReadonlySet<AchievementId>,
): AchievementProgressItem[] {
  return items.filter((item) => item.unlocked && !claimedIds.has(item.definition.id));
}

export function getFrameForAchievement(
  achievementId: AchievementId,
): AvatarFrameDefinition | null {
  return AVATAR_FRAMES.find((frame) => frame.unlockAchievementId === achievementId) ?? null;
}
