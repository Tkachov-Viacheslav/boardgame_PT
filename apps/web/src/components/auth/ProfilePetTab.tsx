'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Check, Loader2, Pencil, RotateCcw } from 'lucide-react';
import {
  PET_CATALOG,
  PET_CATALOG_ORDER,
  type PetCatalogEntry,
  type PetId,
} from '@/components/pet/petCatalog';
import { MAX_PET_CUSTOM_NAME_LENGTH } from '@/components/pet/petPreferences';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { cn } from '@/lib/cn';
import { useAuth, useFeatureFlag } from './AuthProvider';

export interface ProfilePetTabProps {
  selectedPet: PetId;
  onUpdateSelectedPet: (petId: PetId) => Promise<{ ok: boolean; errorUk?: string }>;
}

interface PetAbilityBadge {
  id: string;
  labelUk: string;
  isMischief?: boolean;
}

function getPetAbilityBadges(entry: PetCatalogEntry): PetAbilityBadge[] {
  const badges: PetAbilityBadge[] = [];
  if (entry.canRead) badges.push({ id: 'read', labelUk: '📖 Читає' });
  if (entry.canFly) badges.push({ id: 'fly', labelUk: '🦉 Політ із листом' });
  if (entry.canCastMagic) badges.push({ id: 'wizard', labelUk: '🪄 Чарівник' });
  if (entry.canShoot) badges.push({ id: 'shoot', labelUk: '🏹 Лук' });
  if (entry.canBow) badges.push({ id: 'bow', labelUk: '👑 Реверанс' });
  if (entry.canThrowMoney) badges.push({ id: 'money', labelUk: '💸 Розкидає гроші' });
  if (entry.canSitThrone) badges.push({ id: 'throne', labelUk: '🪑 Золотий трон' });
  if (entry.canSwimPool) badges.push({ id: 'pool', labelUk: '🏊 Басейн' });
  if (entry.canPlayGuitar) badges.push({ id: 'guitar', labelUk: '🎸 Гітара' });
  if (entry.canBuildDam) badges.push({ id: 'dam', labelUk: '🪵 Гребля' });
  if (entry.canGnaw) badges.push({ id: 'gnaw', labelUk: '🦷 Гризе картки', isMischief: true });
  if (entry.canShred) badges.push({ id: 'shred', labelUk: '🐾 Дере картки', isMischief: true });
  if (entry.snowSpriteSrc) badges.push({ id: 'snow', labelUk: '❄️ Сніг' });
  return badges;
}

function PetHeroCard({
  entry,
  customName,
  limitMischief,
}: {
  entry: PetCatalogEntry;
  customName?: string;
  limitMischief: boolean;
}) {
  const badges = getPetAbilityBadges(entry);
  const displayName = customName || entry.nameUk;

  return (
    <div className="rounded-2xl border border-terracotta/30 bg-terracotta/8 p-3.5 shadow-xs">
      <div className="flex items-start gap-3.5">
        <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl border border-borderWarm/80 bg-table/80">
          <AdaptiveImage
            src={entry.previewSrc}
            alt={displayName}
            width={72}
            height={72}
            sizes="72px"
            className="h-[72px] w-[72px] object-contain"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-sm font-bold text-textPrimary">{displayName}</h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-terracotta/15 px-2 py-0.5 text-[10px] font-semibold text-terracotta">
              <Check className="h-2.5 w-2.5" />
              Активний
            </span>
          </div>
          {customName && (
            <p className="text-[11px] font-medium text-textMuted">{entry.nameUk}</p>
          )}
          <p className="mt-1 text-xs leading-relaxed text-textMuted">{entry.descriptionUk}</p>
          {badges.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {badges.map((badge) => {
                const muted = Boolean(badge.isMischief && limitMischief);
                return (
                  <span
                    key={badge.id}
                    className={cn(
                      'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium',
                      muted
                        ? 'border-borderWarm/60 bg-canvas/50 text-textMuted line-through opacity-65'
                        : 'border-borderWarm bg-canvas/85 text-textPrimary',
                    )}
                  >
                    {badge.labelUk}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PreferenceToggle({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-borderWarm bg-canvas/70 px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-textPrimary">{label}</p>
        <p className="text-[11px] leading-snug text-textMuted">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-60',
          checked ? 'bg-terracotta' : 'bg-borderWarm',
        )}
      >
        <span
          className={cn(
            'inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform',
            checked ? 'translate-x-4.5' : 'translate-x-1',
          )}
        />
      </button>
    </label>
  );
}

function PetCustomNameSection({
  petEntry,
  savedCustomName,
  isSignedIn,
  onSaveCustomName,
}: {
  petEntry: PetCatalogEntry;
  savedCustomName: string;
  isSignedIn: boolean;
  onSaveCustomName: (name: string) => Promise<{ ok: boolean; errorUk?: string }>;
}) {
  const [nameInput, setNameInput] = useState<string>(savedCustomName);
  const [saving, setSaving] = useState<boolean>(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setNameInput(savedCustomName);
    setNotice(null);
  }, [savedCustomName, petEntry.id]);

  const submitName = async (raw: string): Promise<void> => {
    if (saving) return;
    setSaving(true);
    setNotice(null);
    const res = await onSaveCustomName(raw);
    setSaving(false);
    setNotice(
      res.ok
        ? { ok: true, text: 'Імʼя улюбленця збережено' }
        : { ok: false, text: res.errorUk ?? 'Помилка збереження' },
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    void submitName(nameInput);
  };

  const handleReset = (): void => {
    setNameInput('');
    void submitName('');
  };

  const hasChanges = nameInput.trim() !== savedCustomName;

  return (
    <div className="mt-4 rounded-2xl border border-borderWarm bg-canvas/70 p-3">
      <div className="flex items-center gap-1.5">
        <Pencil className="h-3.5 w-3.5 text-terracotta" />
        <span className="text-xs font-semibold text-textPrimary">Власне ім&apos;я улюбленця</span>
      </div>
      <p className="mt-1 text-[11px] text-textMuted">
        Кличка для «{petEntry.nameUk}»{' '}
        {isSignedIn ? '(зберігається у вашому акаунті).' : '(зберігається локально в цьому браузері).'}
      </p>
      <form onSubmit={handleSubmit} className="mt-2 flex items-center gap-2">
        <input
          type="text"
          value={nameInput}
          maxLength={MAX_PET_CUSTOM_NAME_LENGTH}
          disabled={saving}
          onChange={(e) => {
            setNameInput(e.target.value);
            setNotice(null);
          }}
          placeholder={petEntry.nameUk}
          aria-label="Власне ім'я улюбленця"
          className="h-8 min-w-0 flex-1 rounded-xl border border-borderWarm bg-surface px-2.5 text-xs text-textPrimary placeholder:text-textMuted/70 focus:border-terracotta focus:outline-hidden"
        />
        <button
          type="submit"
          disabled={!hasChanges || saving}
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl bg-terracotta px-3 text-xs font-semibold text-white transition hover:bg-terracotta/90 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {saving && <Loader2 className="h-3 w-3 animate-spin" />}
          Зберегти
        </button>
        {savedCustomName && (
          <button
            type="button"
            disabled={saving}
            onClick={handleReset}
            title="Скинути власне ім'я"
            aria-label="Скинути власне ім'я"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-borderWarm bg-surface text-textMuted transition hover:text-textPrimary disabled:opacity-45"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
      </form>
      {notice && (
        <p className={`mt-1.5 text-[11px] font-medium ${notice.ok ? 'text-olive' : 'text-terracotta'}`}>
          {notice.text}
        </p>
      )}
    </div>
  );
}

export function ProfilePetTab({
  selectedPet,
  onUpdateSelectedPet,
}: ProfilePetTabProps) {
  const { profile, petPreferences, updatePetPreferences } = useAuth();
  const petCustomNameEnabled = useFeatureFlag('pet_custom_name');
  const [savingPet, setSavingPet] = useState<PetId | null>(null);
  const [savingPrefs, setSavingPrefs] = useState<boolean>(false);
  const [petMessage, setPetMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const activeEntry = PET_CATALOG[selectedPet];
  const activeCustomName = petCustomNameEnabled ? (petPreferences.customNames[selectedPet] ?? '') : '';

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

  const handleTogglePref = async (patch: Partial<Pick<typeof petPreferences, 'showOnHome' | 'limitMischief'>>): Promise<void> => {
    if (savingPrefs) return;
    setSavingPrefs(true);
    const res = await updatePetPreferences({ ...petPreferences, ...patch });
    setSavingPrefs(false);
    if (!res.ok) {
      setPetMessage({ ok: false, text: res.errorUk ?? 'Помилка збереження налаштувань' });
    }
  };

  const handleSaveCustomName = async (rawName: string): Promise<{ ok: boolean; errorUk?: string }> => {
    const trimmed = rawName.trim().slice(0, MAX_PET_CUSTOM_NAME_LENGTH);
    const nextNames = { ...petPreferences.customNames };
    if (trimmed) {
      nextNames[selectedPet] = trimmed;
    } else {
      delete nextNames[selectedPet];
    }
    return updatePetPreferences({ ...petPreferences, customNames: nextNames });
  };

  return (
    <div>
      <PetHeroCard
        entry={activeEntry}
        customName={activeCustomName}
        limitMischief={petPreferences.limitMischief}
      />

      <p className="mt-4 text-xs font-medium text-textMuted">
        Оберіть улюбленця, який супроводжуватиме вас на головній сторінці.
      </p>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        {PET_CATALOG_ORDER.map((petId) => {
          const entry = PET_CATALOG[petId];
          const isSelected = selectedPet === petId;
          const isSavingThis = savingPet === petId;
          const customName = petCustomNameEnabled ? petPreferences.customNames[petId] : undefined;
          const badges = getPetAbilityBadges(entry).filter((b) => b.id !== 'snow');

          return (
            <button
              key={petId}
              type="button"
              disabled={Boolean(savingPet)}
              onClick={() => void handleSelectPet(petId)}
              className={cn(
                'flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition',
                isSelected
                  ? 'border-terracotta bg-terracotta/10 shadow-xs'
                  : 'border-borderWarm bg-canvas/75 hover:border-terracotta/40 hover:bg-table/60',
              )}
            >
              <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-table/70">
                <AdaptiveImage
                  src={entry.previewSrc}
                  alt={customName || entry.nameUk}
                  width={48}
                  height={48}
                  sizes="48px"
                  className="h-12 w-12 object-contain"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="truncate text-xs font-semibold text-textPrimary">
                    {customName || entry.nameUk}
                  </span>
                  {isSavingThis ? (
                    <Loader2 className="h-3 w-3 shrink-0 animate-spin text-terracotta" />
                  ) : isSelected ? (
                    <Check className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                  ) : null}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {badges.map((badge) => (
                    <span
                      key={badge.id}
                      className="inline-flex items-center rounded-md bg-table/80 px-1.5 py-0.5 text-[10px] leading-none text-textMuted"
                    >
                      {badge.labelUk}
                    </span>
                  ))}
                </div>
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

      <div className="mt-4 space-y-2">
        <PreferenceToggle
          label="Показувати улюбленця на головній"
          description="Вимкніть, якщо хочете чистий інтерфейс без персонажа."
          checked={petPreferences.showOnHome}
          disabled={savingPrefs}
          onChange={(next) => void handleTogglePref({ showOnHome: next })}
        />
        <PreferenceToggle
          label="Обмежити «шкоду»"
          description="Бобер не гризе картки ігор, а Рудий кіт не дере їх."
          checked={petPreferences.limitMischief}
          disabled={savingPrefs}
          onChange={(next) => void handleTogglePref({ limitMischief: next })}
        />
      </div>

      {petCustomNameEnabled && (
        <PetCustomNameSection
          petEntry={activeEntry}
          savedCustomName={activeCustomName}
          isSignedIn={Boolean(profile)}
          onSaveCustomName={handleSaveCustomName}
        />
      )}
    </div>
  );
}
