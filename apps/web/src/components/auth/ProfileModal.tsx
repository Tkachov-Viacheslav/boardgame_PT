'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check, Flame, History, Loader2, LogOut, RefreshCw, Trophy, X } from 'lucide-react';
import {
  PET_CATALOG,
  PET_CATALOG_ORDER,
  type PetId,
} from '@/components/pet/petCatalog';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { CATALOG_GAMES } from '@/lib/gameCatalog';
import { useAuth } from './AuthProvider';
import { ProfileHistoryList, ProfileTrophiesList } from './ProfileActivityTabs';

type ProfileTab = 'stats' | 'history' | 'trophies';

export interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ProfileModal({ isOpen, onClose }: ProfileModalProps): JSX.Element | null {
  const {
    profile,
    stats,
    matchHistory,
    trophies,
    statsLoading,
    signOut,
    updateDisplayName,
    updateSelectedPet,
    refreshStats,
  } = useAuth();
  const [nameInput, setNameInput] = useState<string>(profile?.displayName ?? '');
  const [activeTab, setActiveTab] = useState<ProfileTab>('stats');
  const [saving, setSaving] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingPet, setSavingPet] = useState<PetId | null>(null);
  const [petMessage, setPetMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (isOpen && profile) {
      setNameInput(profile.displayName);
      setSaveMessage(null);
      setPetMessage(null);
      void refreshStats();
    }
  }, [isOpen, profile, refreshStats]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !profile || typeof document === 'undefined') {
    return null;
  }

  const totalGames = stats.reduce((acc, s) => acc + s.gamesPlayed, 0);
  const totalWins = stats.reduce((acc, s) => acc + s.wins, 0);
  const bestStreak = stats.reduce((max, s) => Math.max(max, s.bestStreak), 0);
  const winRate = totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0;

  const handleSaveName = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setSaving(true);
    setSaveMessage(null);
    const res = await updateDisplayName(nameInput);
    setSaving(false);
    setSaveMessage(
      res.ok
        ? { ok: true, text: 'Імʼя оновлено' }
        : { ok: false, text: res.errorUk ?? 'Помилка збереження' },
    );
  };

  const handleSelectPet = async (petId: PetId): Promise<void> => {
    if (savingPet || profile.selectedPet === petId) return;
    setSavingPet(petId);
    setPetMessage(null);
    const res = await updateSelectedPet(petId);
    setSavingPet(null);
    setPetMessage(
      res.ok
        ? { ok: true, text: 'Улюбленця оновлено' }
        : { ok: false, text: res.errorUk ?? 'Помилка збереження' },
    );
  };

  const handleSignOut = async (): Promise<void> => {
    await signOut();
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2A2018]/50 p-4 backdrop-blur-sm dark:bg-black/65"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-borderWarm bg-surface p-5 shadow-[0_24px_60px_rgba(42,32,24,0.28)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.65)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <AvatarBadge
              nickname={profile.displayName}
              avatarSeed={profile.id}
              avatarUrl={profile.avatarUrl}
              size="lg"
            />
            <div className="min-w-0">
              <h2 className="truncate font-serif text-xl font-semibold text-textPrimary">
                {profile.displayName}
              </h2>
              {profile.discordUsername && (
                <p className="truncate text-xs font-medium text-textMuted">
                  Discord · @{profile.discordUsername}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити профіль"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-borderWarm bg-canvas text-textMuted transition hover:bg-table hover:text-textPrimary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSaveName(e)} className="mt-5">
          <label
            htmlFor="profile-display-name"
            className="block text-xs font-bold uppercase tracking-wider text-textMuted"
          >
            Імʼя в іграх
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id="profile-display-name"
              type="text"
              maxLength={24}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              className="h-10 flex-1 rounded-xl border border-borderWarm bg-canvas px-3.5 text-sm font-medium text-textPrimary focus:border-terracotta"
            />
            <button
              type="submit"
              disabled={saving || nameInput.trim() === profile.displayName}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-olive px-4 text-xs font-semibold text-onAccent transition hover:bg-oliveHover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              Зберегти
            </button>
          </div>
          {saveMessage && (
            <p
              className={`mt-1.5 text-xs font-medium ${
                saveMessage.ok ? 'text-olive' : 'text-terracotta'
              }`}
            >
              {saveMessage.text}
            </p>
          )}
        </form>

        <div className="mt-5">
          <span className="block text-xs font-bold uppercase tracking-wider text-textMuted">
            Улюбленець на головній
          </span>
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            {PET_CATALOG_ORDER.map((petId) => {
              const entry = PET_CATALOG[petId];
              const isSelected = profile.selectedPet === petId;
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
              className={`mt-1.5 text-xs font-medium ${
                petMessage.ok ? 'text-olive' : 'text-terracotta'
              }`}
            >
              {petMessage.text}
            </p>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-borderWarm bg-canvas/75 p-3 text-center">
            <div className="text-xl font-bold text-textPrimary">{totalGames}</div>
            <div className="text-[11px] font-medium text-textMuted">Партій</div>
          </div>
          <div className="rounded-2xl border border-olive/30 bg-felt/60 p-3 text-center">
            <div className="text-xl font-bold text-olive">{totalWins}</div>
            <div className="text-[11px] font-medium text-olive">Перемог ({winRate}%)</div>
          </div>
          <div className="rounded-2xl border border-borderWarm bg-canvas/75 p-3 text-center">
            <div className="flex items-center justify-center gap-1 text-xl font-bold text-terracotta">
              <Flame className="h-4 w-4" />
              {bestStreak}
            </div>
            <div className="text-[11px] font-medium text-textMuted">Макс. серія</div>
          </div>
          <div className="rounded-2xl border border-terracotta/30 bg-terracotta/10 p-3 text-center">
            <div className="flex items-center justify-center gap-1 text-xl font-bold text-terracotta">
              <Trophy className="h-4 w-4" />
              {trophies.length}
            </div>
            <div className="text-[11px] font-medium text-terracotta">Кубків</div>
          </div>
        </div>

        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-borderWarm bg-canvas p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('stats')}
                className={cn(
                  'rounded-lg px-2.5 py-1 transition',
                  activeTab === 'stats'
                    ? 'bg-surface text-textPrimary shadow-sm'
                    : 'text-textMuted hover:text-textPrimary',
                )}
              >
                Ігри
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition',
                  activeTab === 'history'
                    ? 'bg-surface text-textPrimary shadow-sm'
                    : 'text-textMuted hover:text-textPrimary',
                )}
              >
                <History className="h-3 w-3" />
                Історія ({matchHistory.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('trophies')}
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition',
                  activeTab === 'trophies'
                    ? 'bg-surface text-textPrimary shadow-sm'
                    : 'text-textMuted hover:text-textPrimary',
                )}
              >
                <Trophy className="h-3 w-3 text-terracotta" />
                Кубки ({trophies.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => void refreshStats()}
              disabled={statsLoading}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-textMuted transition hover:bg-table hover:text-textPrimary"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${statsLoading ? 'animate-spin' : ''}`} />
              Оновити
            </button>
          </div>

          {activeTab === 'stats' ? (
            stats.length === 0 ? (
              <p className="mt-2.5 rounded-2xl border border-dashed border-borderWarm bg-canvas/50 p-4 text-center text-xs text-textMuted">
                Поки немає завершених партій. Зіграйте першу гру — перемоги збережуться автоматично!
              </p>
            ) : (
              <div className="mt-2.5 max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {stats.map((row) => {
                  const title = CATALOG_GAMES[row.gameId]?.titleUk ?? row.gameId;
                  return (
                    <div
                      key={row.gameId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-borderWarm bg-canvas/60 px-3.5 py-2 text-sm"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-semibold text-textPrimary">{title}</span>
                        {row.currentStreak >= 2 && (
                          <span
                            title={`Поточна серія: ${row.currentStreak} (рекорд: ${row.bestStreak})`}
                            className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-terracotta/12 px-1.5 py-0.5 text-[11px] font-bold text-terracotta"
                          >
                            <Flame className="h-3 w-3" />
                            {row.currentStreak}
                          </span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5 text-xs font-medium text-textMuted">
                        <span className="font-bold text-olive">{row.wins} П</span>
                        <span>{row.losses} Пр</span>
                        {row.draws > 0 && <span>{row.draws} Н</span>}
                        <span className="text-textPrimary/70">({row.gamesPlayed})</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : activeTab === 'history' ? (
            <ProfileHistoryList items={matchHistory} />
          ) : (
            <ProfileTrophiesList trophies={trophies} />
          )}
        </div>

        <div className="mt-6 flex justify-end border-t border-borderWarm pt-4">
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-terracotta/35 bg-terracotta/10 px-4 py-2 text-xs font-semibold text-terracotta transition hover:bg-terracotta/15"
          >
            <LogOut className="h-3.5 w-3.5" />
            Вийти з акаунта
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
