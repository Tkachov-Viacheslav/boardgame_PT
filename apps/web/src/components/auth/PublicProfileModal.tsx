'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  BarChart3,
  Check,
  History,
  Loader2,
  Share2,
  Trophy,
  UserX,
  X,
} from 'lucide-react';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { copyTextToClipboard } from '@/lib/clipboard';
import { cn } from '@/lib/cn';
import {
  buildPublicProfilePath,
  fetchPublicProfileClient,
  type PublicProfileData,
} from '@/lib/publicProfile';
import { FriendActionButton } from './FriendActionButton';
import { ProfileAchievementsTab } from './ProfileAchievementsTab';
import { ProfileHistoryList, ProfileTrophiesList } from './ProfileActivityTabs';
import { ProfileStatsTab } from './ProfileStatsTab';

type ModalTab = 'stats' | 'history' | 'trophies' | 'achievements';

interface ProfileParticipantEntry {
  avatarSeed: string;
  userId?: string | null;
}

interface PublicProfileModalContextValue {
  openPublicProfile: (userIdOrHandle: string) => void;
  closePublicProfile: () => void;
  resolveProfileUserId: (avatarSeed: string) => string | null;
  setParticipantProfiles: (entries: readonly ProfileParticipantEntry[]) => void;
}

const PublicProfileModalContext = createContext<PublicProfileModalContextValue>({
  openPublicProfile: () => {},
  closePublicProfile: () => {},
  resolveProfileUserId: () => null,
  setParticipantProfiles: () => {},
});

export function usePublicProfileModal(): PublicProfileModalContextValue {
  return useContext(PublicProfileModalContext);
}

export function useRegisterProfileParticipants(
  participants: readonly ProfileParticipantEntry[] | null | undefined,
): void {
  const { setParticipantProfiles } = usePublicProfileModal();

  useEffect(() => {
    setParticipantProfiles(participants ?? []);
    return () => {
      setParticipantProfiles([]);
    };
  }, [participants, setParticipantProfiles]);
}

function PublicProfileDialog({
  targetId,
  onClose,
}: {
  targetId: string;
  onClose: () => void;
}) {
  const [data, setData] = useState<PublicProfileData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<ModalTab>('stats');
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setActiveTab('stats');
    void fetchPublicProfileClient(targetId).then((result) => {
      if (cancelled) return;
      setData(result);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [targetId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const profileHandle = data?.profile.handle || data?.profile.id || targetId;
  const profilePath = buildPublicProfilePath(profileHandle);

  const handleCopyLink = async (): Promise<void> => {
    if (typeof window === 'undefined') return;
    const ok = await copyTextToClipboard(`${window.location.origin}${profilePath}`);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Публічний профіль гравця"
    >
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-borderWarm bg-surface shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-borderWarm/80 px-4 py-3.5 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {data ? (
              <>
                <AvatarBadge
                  nickname={data.profile.displayName}
                  avatarSeed={data.profile.id}
                  avatarUrl={data.profile.avatarUrl}
                  profileUserId={null}
                  size="md"
                />
                <div className="min-w-0">
                  <h2 className="truncate font-serif text-base font-bold text-textPrimary sm:text-lg">
                    {data.profile.displayName}
                  </h2>
                  {data.profile.discordUsername && (
                    <p className="truncate text-xs text-textMuted">
                      @{data.profile.discordUsername}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <h2 className="font-serif text-base font-bold text-textPrimary">
                Профіль гравця
              </h2>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {data && (
              <>
                <FriendActionButton targetUserId={data.profile.id} compact />
                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  title="Скопіювати посилання на профіль"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-borderWarm bg-canvas/70 text-textMuted transition hover:text-textPrimary"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-olive" />
                  ) : (
                    <Share2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрити"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-textMuted transition hover:bg-canvas hover:text-textPrimary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5">
          {loading ? (
            <div className="flex items-center justify-center py-10 text-textMuted">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : !data ? (
            <div className="flex flex-col items-center py-8 text-center">
              <UserX className="h-8 w-8 text-textMuted" />
              <p className="mt-2 text-sm font-semibold text-textPrimary">
                Профіль недоступний
              </p>
              <p className="mt-1 text-xs text-textMuted">
                Не вдалося завантажити дані цього гравця.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-1 rounded-2xl border border-borderWarm bg-canvas/70 p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('stats')}
                  className={cn(
                    'inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition',
                    activeTab === 'stats'
                      ? 'bg-surface text-textPrimary shadow-xs'
                      : 'text-textMuted hover:text-textPrimary',
                  )}
                >
                  <BarChart3 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Статистика</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('history')}
                  className={cn(
                    'inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition',
                    activeTab === 'history'
                      ? 'bg-surface text-textPrimary shadow-xs'
                      : 'text-textMuted hover:text-textPrimary',
                  )}
                >
                  <History className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Історія</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('trophies')}
                  className={cn(
                    'inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition',
                    activeTab === 'trophies'
                      ? 'bg-surface text-textPrimary shadow-xs'
                      : 'text-textMuted hover:text-textPrimary',
                  )}
                >
                  <Trophy className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Кубки</span>
                  {data.trophies.length > 0 && (
                    <span className="rounded-full bg-terracotta/15 px-1.5 py-0.5 text-[10px] font-bold text-terracotta">
                      {data.trophies.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('achievements')}
                  className={cn(
                    'inline-flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-semibold transition',
                    activeTab === 'achievements'
                      ? 'bg-surface text-textPrimary shadow-xs'
                      : 'text-textMuted hover:text-textPrimary',
                  )}
                >
                  <Award className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Ачівки</span>
                </button>
              </div>

              {activeTab === 'stats' && (
                <ProfileStatsTab
                  stats={data.stats}
                  trophiesCount={data.trophies.length}
                />
              )}
              {activeTab === 'history' && (
                <ProfileHistoryList items={data.matchHistory} />
              )}
              {activeTab === 'trophies' && (
                <ProfileTrophiesList trophies={data.trophies} />
              )}
              {activeTab === 'achievements' && (
                <ProfileAchievementsTab
                  stats={data.stats}
                  trophiesCount={data.trophies.length}
                  hasHandle={Boolean(data.profile.discordUsername)}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function PublicProfileModalProvider({ children }: { children: ReactNode }) {
  const [targetId, setTargetId] = useState<string | null>(null);
  const [seedToUserId, setSeedToUserId] = useState<ReadonlyMap<string, string>>(
    () => new Map(),
  );

  const openPublicProfile = useCallback((userIdOrHandle: string): void => {
    const trimmed = userIdOrHandle.trim();
    if (trimmed) setTargetId(trimmed);
  }, []);

  const closePublicProfile = useCallback((): void => {
    setTargetId(null);
  }, []);

  const setParticipantProfiles = useCallback(
    (entries: readonly ProfileParticipantEntry[]): void => {
      const next = new Map<string, string>();
      for (const entry of entries) {
        const uid = entry.userId?.trim();
        if (entry.avatarSeed && uid) {
          next.set(entry.avatarSeed, uid);
        }
      }
      setSeedToUserId(next);
    },
    [],
  );

  const resolveProfileUserId = useCallback(
    (avatarSeed: string): string | null => seedToUserId.get(avatarSeed) ?? null,
    [seedToUserId],
  );

  return (
    <PublicProfileModalContext.Provider
      value={{
        openPublicProfile,
        closePublicProfile,
        resolveProfileUserId,
        setParticipantProfiles,
      }}
    >
      {children}
      {targetId && (
        <PublicProfileDialog targetId={targetId} onClose={closePublicProfile} />
      )}
    </PublicProfileModalContext.Provider>
  );
}
