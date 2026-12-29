'use client';

import { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Gift, Lock } from 'lucide-react';
import {
  ACHIEVEMENT_RARITY_LABELS_UK,
  AVATAR_FRAMES,
  evaluateAchievementProgress,
  isAvatarFrameUnlocked,
  type AchievementGameStatInput,
  type AchievementId,
  type AchievementRarity,
  type AvatarFrameId,
} from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import {
  getUnclaimedAchievements,
  loadClaimedGiftIds,
  markGiftClaimed,
} from '@/lib/pendingGifts';
import { PetGiftModal } from './PetGiftModal';

type AchievementFilter = 'all' | 'unlocked' | 'locked';

export interface ProfileAchievementsTabProps {
  stats: readonly AchievementGameStatInput[];
  trophiesCount: number;
  friendsCount?: number;
  hasHandle?: boolean;
  hasPetCustomName?: boolean;
  ownerUserId?: string | null;
  avatarDisplayName?: string;
  avatarUrl?: string | null;
  selectedFrame?: AvatarFrameId;
  onSelectFrame?: (frameId: AvatarFrameId) => Promise<{ ok: boolean; errorUk?: string }>;
}

const RARITY_BADGE_CLASSES: Record<AchievementRarity, string> = {
  common: 'border-borderWarm bg-canvas text-textMuted',
  rare: 'border-olive/35 bg-olive/12 text-olive',
  epic: 'border-terracotta/35 bg-terracotta/12 text-terracotta',
  legendary: 'border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300',
};

const RARITY_CARD_UNLOCKED_CLASSES: Record<AchievementRarity, string> = {
  common: 'border-borderWarm bg-canvas/80',
  rare: 'border-olive/35 bg-olive/5',
  epic: 'border-terracotta/35 bg-terracotta/5',
  legendary: 'border-amber-500/40 bg-amber-500/10 dark:bg-amber-500/5',
};

const FILTER_OPTIONS: readonly { id: AchievementFilter; label: string }[] = [
  { id: 'all', label: 'Усі' },
  { id: 'unlocked', label: 'Отримані' },
  { id: 'locked', label: 'Закриті' },
];

export function ProfileAchievementsTab({
  stats,
  trophiesCount,
  friendsCount = 0,
  hasHandle = false,
  hasPetCustomName = false,
  ownerUserId = null,
  avatarDisplayName = 'Гравець',
  avatarUrl = null,
  selectedFrame = 'none',
  onSelectFrame,
}: ProfileAchievementsTabProps) {
  const [filter, setFilter] = useState<AchievementFilter>('all');
  const [claimedIds, setClaimedIds] = useState<Set<AchievementId>>(() => new Set());
  const [giftOpen, setGiftOpen] = useState<boolean>(false);
  const [savingFrame, setSavingFrame] = useState<AvatarFrameId | null>(null);

  useEffect(() => {
    if (!ownerUserId) return;
    setClaimedIds(loadClaimedGiftIds(ownerUserId));
  }, [ownerUserId]);

  const items = useMemo(
    () =>
      evaluateAchievementProgress({
        stats,
        trophiesCount,
        friendsCount,
        hasHandle,
        hasPetCustomName,
      }),
    [stats, trophiesCount, friendsCount, hasHandle, hasPetCustomName],
  );

  const unclaimed = useMemo(
    () => (ownerUserId ? getUnclaimedAchievements(items, claimedIds) : []),
    [ownerUserId, items, claimedIds],
  );
  const currentGift = unclaimed[0] ?? null;

  const handleClaimCurrent = (): void => {
    if (!ownerUserId || !currentGift) {
      setGiftOpen(false);
      return;
    }
    const next = markGiftClaimed(ownerUserId, currentGift.definition.id);
    setClaimedIds(new Set(next));
    if (unclaimed.length <= 1) {
      setGiftOpen(false);
    }
  };

  const unlockedCount = useMemo(() => items.filter((i) => i.unlocked).length, [items]);
  const unlockedIds = useMemo(
    () => items.filter((i) => i.unlocked).map((i) => i.definition.id),
    [items],
  );

  const handleEquipFrame = async (frameId: AvatarFrameId): Promise<void> => {
    if (!onSelectFrame || savingFrame) return;
    setSavingFrame(frameId);
    await onSelectFrame(frameId);
    setSavingFrame(null);
  };

  const filtered = useMemo(() => {
    if (filter === 'unlocked') return items.filter((i) => i.unlocked);
    if (filter === 'locked') return items.filter((i) => !i.unlocked);
    return items;
  }, [items, filter]);

  return (
    <div className="space-y-4">
      {currentGift && (
        <button
          type="button"
          onClick={() => setGiftOpen(true)}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-terracotta/35 bg-terracotta/10 px-3.5 py-2.5 text-left transition hover:bg-terracotta/15"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-terracotta text-onAccent">
              <Gift className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-textPrimary">
                {unclaimed.length === 1
                  ? 'Є 1 невідкритий подарунок!'
                  : `Є ${unclaimed.length} невідкритих подарунків!`}
              </p>
              <p className="truncate text-[11px] text-textMuted">
                Натисни, щоб відкрити нагороду від улюбленця
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-xl bg-surface px-2.5 py-1 text-[11px] font-semibold text-terracotta shadow-xs">
            Відкрити
          </span>
        </button>
      )}
      {giftOpen && currentGift && (
        <PetGiftModal
          item={currentGift}
          remainingCount={unclaimed.length}
          onEquipFrame={onSelectFrame}
          onClaim={handleClaimCurrent}
          onClose={() => setGiftOpen(false)}
        />
      )}
      {ownerUserId && onSelectFrame && (
        <div className="space-y-2 rounded-2xl border border-borderWarm bg-canvas/60 p-3">
          <p className="text-xs font-bold text-textPrimary">Рамки аватара</p>
          <div className="grid grid-cols-5 gap-2">
            {AVATAR_FRAMES.map((frame) => {
              const unlocked = isAvatarFrameUnlocked(frame.id, unlockedIds);
              const active = selectedFrame === frame.id;
              return (
                <button
                  key={frame.id}
                  type="button"
                  disabled={!unlocked || savingFrame !== null}
                  onClick={() => void handleEquipFrame(frame.id)}
                  title={unlocked ? frame.titleUk : `${frame.titleUk}: ${frame.descriptionUk}`}
                  className={cn(
                    'flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition',
                    active
                      ? 'border-terracotta bg-surface shadow-xs'
                      : unlocked
                        ? 'border-borderWarm bg-surface/60 hover:bg-surface'
                        : 'cursor-not-allowed border-borderWarm/50 bg-canvas/40 opacity-55',
                  )}
                >
                  <AvatarBadge
                    nickname={avatarDisplayName}
                    avatarSeed={ownerUserId}
                    avatarUrl={avatarUrl}
                    profileUserId={null}
                    frameId={frame.id}
                    size="sm"
                  />
                  <span className="line-clamp-1 text-[10px] font-semibold text-textPrimary">
                    {frame.titleUk}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-textPrimary">
          <Award className="h-4 w-4 text-terracotta" />
          <span>
            Отримано {unlockedCount} із {items.length}
          </span>
        </div>
        <div className="inline-flex rounded-xl border border-borderWarm bg-canvas/70 p-0.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition',
                filter === opt.id
                  ? 'bg-surface text-textPrimary shadow-xs'
                  : 'text-textMuted hover:text-textPrimary',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-borderWarm bg-canvas/50 px-4 py-8 text-center text-xs text-textMuted">
          {filter === 'unlocked'
            ? 'Поки що немає отриманих досягнень.'
            : 'Усі досягнення вже відкрито!'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {filtered.map(({ definition, current, target, unlocked }) => {
            const pct = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
            return (
              <article
                key={definition.id}
                className={cn(
                  'rounded-2xl border p-3.5 transition',
                  unlocked
                    ? RARITY_CARD_UNLOCKED_CLASSES[definition.rarity]
                    : 'border-borderWarm/70 bg-canvas/40 opacity-80',
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {unlocked ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-olive" />
                    ) : (
                      <Lock className="h-4 w-4 shrink-0 text-textMuted" />
                    )}
                    <h3 className="truncate text-xs font-bold text-textPrimary">
                      {definition.titleUk}
                    </h3>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold',
                      RARITY_BADGE_CLASSES[definition.rarity],
                    )}
                  >
                    {ACHIEVEMENT_RARITY_LABELS_UK[definition.rarity]}
                  </span>
                </div>

                <p className="mt-1.5 text-[11px] leading-relaxed text-textMuted">
                  {definition.descriptionUk}
                </p>

                <div className="mt-2.5">
                  <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-textMuted">
                    <span>{unlocked ? 'Виконано' : 'Прогрес'}</span>
                    <span>
                      {current} / {target}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-borderWarm/60">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        unlocked ? 'bg-olive' : 'bg-terracotta/70',
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
