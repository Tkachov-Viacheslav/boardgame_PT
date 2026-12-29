'use client';

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { evaluateAchievementProgress, type AchievementId } from '@boardgame/shared';
import { useAuth } from '@/components/auth/AuthProvider';
import { PetGiftModal } from '@/components/auth/PetGiftModal';
import {
  getUnclaimedAchievements,
  loadClaimedGiftIds,
  markGiftClaimed,
} from '@/lib/pendingGifts';
import type { PetId } from './petCatalog';

export interface PetGiftDeliveryProps {
  selectedPet: PetId;
  giftBoxRef: RefObject<HTMLButtonElement | null>;
  deliverGiftTo: (
    targetX: number,
    targetY: number,
    count: number,
    onDelivered?: () => void,
  ) => void;
  clearGiftDelivery: () => void;
}

export function PetGiftDelivery({
  selectedPet,
  giftBoxRef,
  deliverGiftTo,
  clearGiftDelivery,
}: PetGiftDeliveryProps) {
  const { profile, stats, trophies, petPreferences, updateAvatarFrame } = useAuth();
  const [claimedIds, setClaimedIds] = useState<Set<AchievementId>>(() => new Set());
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [loadedForUser, setLoadedForUser] = useState<string | null>(null);
  const startedRef = useRef<boolean>(false);

  const userId = profile?.id ?? null;

  useEffect(() => {
    if (!userId) {
      setLoadedForUser(null);
      startedRef.current = false;
      clearGiftDelivery();
      return;
    }
    setClaimedIds(loadClaimedGiftIds(userId));
    setLoadedForUser(userId);
  }, [userId, clearGiftDelivery]);

  const items = useMemo(
    () =>
      evaluateAchievementProgress({
        stats,
        trophiesCount: trophies.length,
        hasHandle: Boolean(profile?.handle),
        hasPetCustomName: Boolean(petPreferences.customNames[selectedPet]?.trim()),
      }),
    [stats, trophies.length, profile?.handle, petPreferences.customNames, selectedPet],
  );

  const unclaimed = useMemo(
    () => (userId && loadedForUser === userId ? getUnclaimedAchievements(items, claimedIds) : []),
    [userId, loadedForUser, items, claimedIds],
  );

  const currentGift = unclaimed[0] ?? null;

  useEffect(() => {
    if (!currentGift) {
      startedRef.current = false;
      clearGiftDelivery();
      return;
    }
    if (startedRef.current || typeof window === 'undefined') return;
    startedRef.current = true;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const targetX = Math.round(vw * (0.28 + Math.random() * 0.44));
    const targetY = Math.round(window.scrollY + vh * (0.5 + Math.random() * 0.12));
    deliverGiftTo(targetX, targetY, unclaimed.length);
  }, [currentGift, unclaimed.length, deliverGiftTo, clearGiftDelivery]);

  if (!userId || !currentGift) {
    return null;
  }

  const handleClaim = (): void => {
    const next = markGiftClaimed(userId, currentGift.definition.id);
    setClaimedIds(new Set(next));
    if (unclaimed.length <= 1) {
      setModalOpen(false);
      clearGiftDelivery();
    }
  };

  return (
    <>
      <button
        ref={giftBoxRef}
        type="button"
        onClick={() => setModalOpen(true)}
        aria-label={`Відкрити подарунок від улюбленця (${unclaimed.length})`}
        title={`Відкрити подарунок від улюбленця (${unclaimed.length})`}
        style={{ visibility: 'hidden' }}
        className="pointer-events-auto fixed left-0 top-0 z-40 h-10 w-10 cursor-pointer rounded-xl bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta"
      />

      {modalOpen && (
        <PetGiftModal
          item={currentGift}
          remainingCount={unclaimed.length}
          onEquipFrame={updateAvatarFrame}
          onClaim={handleClaim}
          onClose={() => setModalOpen(false)}
        />
      )}
    </>
  );
}
