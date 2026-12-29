'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  BarChart3,
  Check,
  History,
  Loader2,
  Lock,
  LogOut,
  PawPrint,
  Pencil,
  Share2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { copyTextToClipboard } from '@/lib/clipboard';
import { cn } from '@/lib/cn';
import { buildPublicProfilePath } from '@/lib/publicProfile';
import { useAuth } from './AuthProvider';
import { useFriendsPresence } from './FriendsPresenceProvider';
import { ProfileAchievementsTab } from './ProfileAchievementsTab';
import { ProfileHistoryList, ProfileTrophiesList } from './ProfileActivityTabs';
import { ProfileFriendsTab } from './ProfileFriendsTab';
import { ProfilePetTab } from './ProfilePetTab';
import { ProfileStatsTab } from './ProfileStatsTab';

type ProfileTab = 'stats' | 'history' | 'trophies' | 'achievements' | 'friends' | 'pet';

export interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
    </svg>
  );
}

function DiscordOnlyNotice({
  sectionLabel,
  authErrorUk,
  onSignIn,
}: {
  sectionLabel: string;
  authErrorUk: string | null;
  onSignIn: () => Promise<void>;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-borderWarm bg-canvas/60 px-5 py-8 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5865F2]/12 text-[#5865F2] dark:text-[#8E9BFF]">
        <Lock className="h-5 w-5" />
      </div>
      <p className="mt-3 text-sm font-semibold text-textPrimary">
        {sectionLabel} доступні після входу з Discord
      </p>
      <p className="mt-1 max-w-xs text-xs text-textMuted">
        Увійдіть через Discord, щоб зберігати перемоги, історію партій, серії та турнірні кубки на всіх пристроях.
      </p>
      <button
        type="button"
        onClick={() => void onSignIn()}
        className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl border border-[#5865F2]/35 bg-[#5865F2] px-4 text-xs font-semibold text-white transition hover:bg-[#4752C4] active:scale-95"
      >
        <DiscordIcon className="h-4 w-4 shrink-0" />
        Увійти з Discord
      </button>
      {authErrorUk && (
        <p className="mt-2.5 text-xs font-medium text-terracotta">{authErrorUk}</p>
      )}
    </div>
  );
}

export function ProfileModal({ isOpen, onClose }: ProfileModalProps): React.JSX.Element | null {
  const {
    profile,
    guestNickname,
    selectedPet,
    avatarFrame,
    petPreferences,
    stats,
    matchHistory,
    trophies,
    authErrorUk,
    signInWithDiscord,
    signOut,
    updateDisplayName,
    updateSelectedPet,
    updateAvatarFrame,
    refreshStats,
  } = useAuth();
  const { incomingRequests } = useFriendsPresence();
  const [activeTab, setActiveTab] = useState<ProfileTab>(profile ? 'stats' : 'pet');
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [nameInput, setNameInput] = useState<string>(profile?.displayName ?? guestNickname);
  const [savingName, setSavingName] = useState<boolean>(false);
  const [nameMessage, setNameMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [linkCopied, setLinkCopied] = useState<boolean>(false);

  const currentDisplayName = profile?.displayName ?? (guestNickname || 'Гість');
  const wasOpenRef = useRef<boolean>(false);

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    wasOpenRef.current = isOpen;
    if (!justOpened) return;

    setNameInput(profile?.displayName ?? guestNickname);
    setIsEditingName(false);
    setNameMessage(null);
    setLinkCopied(false);
    setActiveTab(profile ? 'stats' : 'pet');
    if (profile) {
      void refreshStats();
    }
  }, [isOpen, profile, guestNickname, refreshStats]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        if (isEditingName) {
          setIsEditingName(false);
          setNameInput(profile?.displayName ?? guestNickname);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isEditingName, onClose, profile?.displayName, guestNickname]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const handleSaveName = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed || trimmed === (profile?.displayName ?? guestNickname)) {
      setIsEditingName(false);
      setNameInput(profile?.displayName ?? guestNickname);
      return;
    }
    setSavingName(true);
    setNameMessage(null);
    const res = await updateDisplayName(trimmed);
    setSavingName(false);
    if (res.ok) {
      setIsEditingName(false);
      setNameMessage({ ok: true, text: 'Імʼя оновлено' });
    } else {
      setNameMessage({ ok: false, text: res.errorUk ?? 'Помилка збереження' });
    }
  };

  const handleCancelEditName = (): void => {
    setIsEditingName(false);
    setNameInput(profile?.displayName ?? guestNickname);
    setNameMessage(null);
  };

  const handleSignOut = async (): Promise<void> => {
    await signOut();
    onClose();
  };

  const handleCopyProfileLink = async (): Promise<void> => {
    if (!profile || typeof window === 'undefined') return;
    const path = buildPublicProfilePath(profile.handle || profile.id);
    const ok = await copyTextToClipboard(`${window.location.origin}${path}`);
    if (ok) {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    }
  };

  const tabs: Array<{
    id: ProfileTab;
    label: string;
    badge?: number;
    icon: React.JSX.Element;
  }> = [
    { id: 'stats', label: 'Статистика', icon: <BarChart3 className="h-3.5 w-3.5" /> },
    {
      id: 'history',
      label: 'Історія',
      badge: profile ? matchHistory.length : undefined,
      icon: <History className="h-3.5 w-3.5" />,
    },
    {
      id: 'trophies',
      label: 'Кубки',
      badge: profile ? trophies.length : undefined,
      icon: <Trophy className="h-3.5 w-3.5 text-terracotta" />,
    },
    {
      id: 'achievements',
      label: 'Ачівки',
      icon: <Award className="h-3.5 w-3.5 text-terracotta" />,
    },
    {
      id: 'friends',
      label: 'Друзі',
      badge: profile && incomingRequests.length > 0 ? incomingRequests.length : undefined,
      icon: <Users className="h-3.5 w-3.5 text-olive" />,
    },
    { id: 'pet', label: 'Улюбленець', icon: <PawPrint className="h-3.5 w-3.5" /> },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#2A2018]/50 p-4 backdrop-blur-xs dark:bg-black/65"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-3xl border border-borderWarm bg-surface p-5 shadow-[0_24px_60px_rgba(42,32,24,0.28)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.65)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <AvatarBadge
              nickname={currentDisplayName}
              avatarSeed={profile?.id ?? (guestNickname || 'guest')}
              avatarUrl={profile?.avatarUrl ?? null}
              frameId={avatarFrame}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              {isEditingName ? (
                <form
                  onSubmit={(e) => void handleSaveName(e)}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    autoFocus
                    maxLength={24}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Ваше імʼя"
                    aria-label="Імʼя в іграх"
                    className="h-8 min-w-0 flex-1 rounded-lg border border-terracotta/60 bg-canvas px-2.5 text-sm font-semibold text-textPrimary focus:border-terracotta"
                  />
                  <button
                    type="submit"
                    disabled={savingName}
                    aria-label="Зберегти імʼя"
                    title="Зберегти"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-olive text-onAccent transition hover:bg-oliveHover disabled:opacity-50"
                  >
                    {savingName ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEditName}
                    aria-label="Скасувати"
                    title="Скасувати"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-borderWarm bg-canvas text-textMuted transition hover:bg-table hover:text-textPrimary"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-1.5">
                  <h2 className="truncate font-serif text-xl font-semibold text-textPrimary">
                    {currentDisplayName}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setNameInput(profile?.displayName ?? guestNickname);
                      setNameMessage(null);
                      setIsEditingName(true);
                    }}
                    aria-label="Змінити імʼя"
                    title="Змінити імʼя"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-textMuted transition hover:bg-table hover:text-textPrimary"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              {nameMessage ? (
                <p
                  className={`mt-0.5 text-[11px] font-medium ${
                    nameMessage.ok ? 'text-olive' : 'text-terracotta'
                  }`}
                >
                  {nameMessage.text}
                </p>
              ) : profile ? (
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-medium text-textMuted">
                  {profile.discordUsername && (
                    <span className="truncate">Discord · @{profile.discordUsername}</span>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleCopyProfileLink()}
                    className="inline-flex items-center gap-1 text-terracotta transition hover:underline"
                  >
                    {linkCopied ? (
                      <>
                        <Check className="h-3 w-3 text-olive" />
                        <span className="text-olive">Скопійовано</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="h-3 w-3" />
                        <span>Поділитися</span>
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <p className="truncate text-xs font-medium text-textMuted">
                  Гість · локальний профіль
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {profile && (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                aria-label="Вийти з акаунта"
                title="Вийти з акаунта"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-terracotta/30 bg-terracotta/10 text-terracotta transition hover:bg-terracotta/15"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрити профіль"
              title="Закрити"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-borderWarm bg-canvas text-textMuted transition hover:bg-table hover:text-textPrimary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Розділи профілю"
          className="mt-4 grid grid-cols-3 gap-1 rounded-2xl border border-borderWarm bg-canvas p-1"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'inline-flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold transition',
                  isActive
                    ? 'bg-surface text-textPrimary shadow-xs'
                    : 'text-textMuted hover:text-textPrimary',
                )}
              >
                {tab.icon}
                <span className="truncate">{tab.label}</span>
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span className="hidden rounded-full bg-table px-1.5 py-0.5 text-[10px] font-bold text-textMuted sm:inline">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
          {activeTab === 'stats' &&
            (profile ? (
              <ProfileStatsTab stats={stats} trophiesCount={trophies.length} />
            ) : (
              <DiscordOnlyNotice
                sectionLabel="Статистика"
                authErrorUk={authErrorUk}
                onSignIn={signInWithDiscord}
              />
            ))}
          {activeTab === 'history' &&
            (profile ? (
              <ProfileHistoryList items={matchHistory} />
            ) : (
              <DiscordOnlyNotice
                sectionLabel="Історія партій"
                authErrorUk={authErrorUk}
                onSignIn={signInWithDiscord}
              />
            ))}
          {activeTab === 'trophies' &&
            (profile ? (
              <ProfileTrophiesList trophies={trophies} />
            ) : (
              <DiscordOnlyNotice
                sectionLabel="Турнірні кубки"
                authErrorUk={authErrorUk}
                onSignIn={signInWithDiscord}
              />
            ))}
          {activeTab === 'achievements' &&
            (profile ? (
              <ProfileAchievementsTab
                stats={stats}
                trophiesCount={trophies.length}
                hasHandle={Boolean(profile.handle)}
                hasPetCustomName={Boolean(petPreferences.customNames[selectedPet]?.trim())}
                ownerUserId={profile.id}
                avatarDisplayName={currentDisplayName}
                avatarUrl={profile.avatarUrl}
                selectedFrame={avatarFrame}
                onSelectFrame={updateAvatarFrame}
              />
            ) : (
              <DiscordOnlyNotice
                sectionLabel="Досягнення"
                authErrorUk={authErrorUk}
                onSignIn={signInWithDiscord}
              />
            ))}
          {activeTab === 'friends' &&
            (profile ? (
              <ProfileFriendsTab />
            ) : (
              <DiscordOnlyNotice
                sectionLabel="Друзі та запрошення"
                authErrorUk={authErrorUk}
                onSignIn={signInWithDiscord}
              />
            ))}
          {activeTab === 'pet' && (
            <ProfilePetTab
              selectedPet={selectedPet}
              onUpdateSelectedPet={updateSelectedPet}
            />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
