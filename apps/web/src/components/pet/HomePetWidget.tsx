'use client';

import { useAuth, useFeatureFlag } from '@/components/auth/AuthProvider';
import { PetAdminPanel } from './PetAdminPanel';
import { PET_CATALOG, type PetId } from './petCatalog';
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

  const {
    canvasRef,
    hitboxRef,
    snapshot,
    isDragging,
    handlePetClick,
    handlePetPointerDown,
    handlePetPointerMove,
    handlePetPointerUp,
    handlePetPointerCancel,
    triggerAdminCommand,
    toggleAutoBehavior,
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
          onCommand={triggerAdminCommand}
          onToggleAuto={toggleAutoBehavior}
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
