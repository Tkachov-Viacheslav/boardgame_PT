'use client';

import { useState } from 'react';
import type { PetVisitEvent } from '@boardgame/shared';
import { useAuth, useFeatureFlag } from '@/components/auth/AuthProvider';
import { useFriendsPresence } from '@/components/auth/FriendsPresenceProvider';
import { PetAdminPanel } from './PetAdminPanel';
import { PetGiftDelivery } from './PetGiftDelivery';
import { VisitingPetOverlay } from './VisitingPetOverlay';
import { PET_CATALOG, PET_CATALOG_ORDER, type PetId } from './petCatalog';
import { PET_DRAW_SIZE_DESKTOP } from './petTypes';
import { usePetCanvas } from './usePetCanvas';

interface HomePetStageProps {
  isAdmin: boolean;
  selectedPet: PetId;
  petSpeechEnabled: boolean;
  petTreatsEnabled: boolean;
  limitMischief: boolean;
  customName?: string;
}

function HomePetStage({
  isAdmin,
  selectedPet,
  petSpeechEnabled,
  petTreatsEnabled,
  limitMischief,
  customName,
}: HomePetStageProps) {
  const petConfig = PET_CATALOG[selectedPet];
  const displayName = customName || petConfig.nameUk;
  const { incomingPetVisit, dismissPetVisit } = useFriendsPresence();
  const [testVisit, setTestVisit] = useState<PetVisitEvent | null>(null);
  const activeVisit = incomingPetVisit ?? testVisit;

  const handleTestVisit = (): void => {
    const others = PET_CATALOG_ORDER.filter((id) => id !== selectedPet);
    const guestId = others[Math.floor(Math.random() * others.length)] ?? 'loon';
    const guestConfig = PET_CATALOG[guestId];
    setTestVisit({
      visitId: `test-${Date.now()}`,
      fromUserId: 'test-friend',
      fromNickname: 'Тестовий друг',
      fromAvatarUrl: null,
      petId: guestId,
      petName: guestConfig.nameUk,
      createdAtMs: Date.now(),
    });
  };

  const {
    canvasRef,
    hitboxRef,
    giftBoxRef,
    snapshot,
    isDragging,
    handlePetClick,
    handlePetPointerDown,
    handlePetPointerMove,
    handlePetPointerUp,
    handlePetPointerCancel,
    triggerAdminCommand,
    toggleAutoBehavior,
    deliverGiftTo,
    clearGiftDelivery,
  } = usePetCanvas(isAdmin, selectedPet, {
    petSpeechEnabled,
    petTreatsEnabled,
    limitMischief,
  });

  return (
    <div
      aria-label="Улюбленець порталу"
      className="pointer-events-none fixed inset-0 z-30 select-none overflow-hidden"
    >
      <canvas ref={canvasRef} className="block" />
      <button
        ref={hitboxRef}
        type="button"
        data-pet-hitbox="true"
        onClick={handlePetClick}
        onPointerDown={handlePetPointerDown}
        onPointerMove={handlePetPointerMove}
        onPointerUp={handlePetPointerUp}
        onPointerCancel={handlePetPointerCancel}
        aria-label={`Погладити або перетягнути: ${displayName}`}
        title={`Погладити або перетягнути: ${displayName}`}
        style={{ width: PET_DRAW_SIZE_DESKTOP, height: PET_DRAW_SIZE_DESKTOP }}
        className={`pointer-events-auto absolute left-0 top-0 touch-none rounded-full bg-transparent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-terracotta/60 ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      />
      {activeVisit && (
        <VisitingPetOverlay
          visit={activeVisit}
          hostPetId={selectedPet}
          hostPetName={displayName}
          onInteract={() => {
            handlePetClick();
          }}
          onDismiss={() => {
            if (incomingPetVisit) {
              dismissPetVisit();
            } else {
              setTestVisit(null);
            }
          }}
        />
      )}
      <PetGiftDelivery
        selectedPet={selectedPet}
        giftBoxRef={giftBoxRef}
        deliverGiftTo={deliverGiftTo}
        clearGiftDelivery={clearGiftDelivery}
      />
      {isAdmin && (
        <PetAdminPanel
          snapshot={snapshot}
          canRead={petConfig.canRead}
          canShoot={petConfig.canShoot}
          canBow={petConfig.canBow}
          canPlayGuitar={petConfig.canPlayGuitar}
          canShred={petConfig.canShred && !limitMischief}
          canGnaw={petConfig.canGnaw && !limitMischief}
          canBuildDam={petConfig.canBuildDam}
          canThrowMoney={petConfig.canThrowMoney}
          canSitThrone={petConfig.canSitThrone}
          canSwimPool={petConfig.canSwimPool}
          canFly={petConfig.canFly}
          canCastMagic={petConfig.canCastMagic}
          onCommand={triggerAdminCommand}
          onToggleAuto={toggleAutoBehavior}
          onTestVisit={handleTestVisit}
        />
      )}
    </div>
  );
}

export function HomePetWidget() {
  const { isAdmin, selectedPet, petPreferences } = useAuth();
  const petSpeechEnabled = useFeatureFlag('pet_speech');
  const petTreatsEnabled = useFeatureFlag('pet_treats');
  const petCustomNameEnabled = useFeatureFlag('pet_custom_name');

  if (!petPreferences.showOnHome) {
    return null;
  }

  return (
    <HomePetStage
      isAdmin={isAdmin}
      selectedPet={selectedPet}
      petSpeechEnabled={petSpeechEnabled}
      petTreatsEnabled={petTreatsEnabled}
      limitMischief={petPreferences.limitMischief}
      customName={petCustomNameEnabled ? petPreferences.customNames[selectedPet] : undefined}
    />
  );
}
