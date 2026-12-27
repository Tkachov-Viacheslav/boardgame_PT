'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { checkAdminAccess } from '@/lib/adminClient';
import { PetAdminPanel } from './PetAdminPanel';
import { PET_CATALOG } from './petCatalog';
import { PET_DRAW_SIZE_DESKTOP } from './petTypes';
import { usePetCanvas } from './usePetCanvas';

export function HomePetWidget() {
  const { profile, selectedPet } = useAuth();
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const petConfig = PET_CATALOG[selectedPet];

  useEffect(() => {
    if (!profile) {
      setIsAdmin(false);
      return;
    }
    let cancelled = false;
    void checkAdminAccess().then((ok) => {
      if (!cancelled) setIsAdmin(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [profile]);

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
  } = usePetCanvas(isAdmin, selectedPet);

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
        aria-label={`Погладити або перетягнути: ${petConfig.nameUk}`}
        title={`Погладити або перетягнути: ${petConfig.nameUk}`}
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
          canShred={petConfig.canShred}
          canGnaw={petConfig.canGnaw}
          canBuildDam={petConfig.canBuildDam}
          onCommand={triggerAdminCommand}
          onToggleAuto={toggleAutoBehavior}
        />
      )}
    </div>
  );
}
