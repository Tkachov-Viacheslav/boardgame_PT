'use client';

import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import {
  PET_CATALOG,
  PET_CATALOG_ORDER,
  type PetId,
} from '@/components/pet/petCatalog';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { cn } from '@/lib/cn';

export interface ProfilePetTabProps {
  selectedPet: PetId;
  onUpdateSelectedPet: (petId: PetId) => Promise<{ ok: boolean; errorUk?: string }>;
}

export function ProfilePetTab({
  selectedPet,
  onUpdateSelectedPet,
}: ProfilePetTabProps): React.JSX.Element {
  const [savingPet, setSavingPet] = useState<PetId | null>(null);
  const [petMessage, setPetMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSelectPet = async (petId: PetId): Promise<void> => {
    if (savingPet || selectedPet === petId) return;
    setSavingPet(petId);
    setPetMessage(null);
    const res = await onUpdateSelectedPet(petId);
    setSavingPet(null);
    setPetMessage(
      res.ok
        ? { ok: true, text: 'Улюбленця оновлено' }
        : { ok: false, text: res.errorUk ?? 'Помилка збереження' },
    );
  };

  return (
    <div>
      <p className="text-xs font-medium text-textMuted">
        Оберіть улюбленця, який супроводжуватиме вас на головній сторінці.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {PET_CATALOG_ORDER.map((petId) => {
          const entry = PET_CATALOG[petId];
          const isSelected = selectedPet === petId;
          const isSavingThis = savingPet === petId;
          return (
            <button
              key={petId}
              type="button"
              disabled={Boolean(savingPet)}
              onClick={() => void handleSelectPet(petId)}
              className={cn(
                'flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition',
                isSelected
                  ? 'border-terracotta bg-terracotta/10 shadow-sm'
                  : 'border-borderWarm bg-canvas/75 hover:border-terracotta/40 hover:bg-table/60',
              )}
            >
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-table/70">
                <AdaptiveImage
                  src={entry.previewSrc}
                  alt={entry.nameUk}
                  width={48}
                  height={48}
                  sizes="48px"
                  className="h-12 w-12 object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="truncate text-xs font-semibold text-textPrimary">
                    {entry.nameUk}
                  </span>
                  {isSavingThis ? (
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin text-terracotta" />
                  ) : isSelected ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                  ) : null}
                </div>
                <p className="mt-0.5 line-clamp-2 text-[10px] leading-tight text-textMuted">
                  {entry.descriptionUk}
                </p>
              </div>
            </button>
          );
        })}
      </div>
      {petMessage && (
        <p
          className={`mt-2 text-xs font-medium ${
            petMessage.ok ? 'text-olive' : 'text-terracotta'
          }`}
        >
          {petMessage.text}
        </p>
      )}
    </div>
  );
}
