'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Loader2, Shield } from 'lucide-react';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { checkAdminAccess } from '@/lib/adminClient';
import { useAuth } from './AuthProvider';

const ProfileModal = dynamic(
  () => import('./ProfileModal').then((m) => m.ProfileModal),
  { ssr: false },
);

function DiscordIcon({ className }: { className?: string }): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
    </svg>
  );
}

export function AuthHeaderButton(): JSX.Element {
  const { isLoading, profile, authErrorUk, signInWithDiscord } = useAuth();
  const [profileOpen, setProfileOpen] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);

  useEffect(() => {
    if (!profile) {
      setIsAdmin(false);
      return;
    }
    let cancelled = false;
    void checkAdminAccess().then((allowed) => {
      if (!cancelled) {
        setIsAdmin(allowed);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [profile]);

  if (isLoading) {
    return (
      <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-borderWarm bg-surface text-textMuted">
        <Loader2 className="h-4 w-4 animate-spin" />
      </div>
    );
  }

  if (profile) {
    return (
      <>
        <div className="inline-flex items-center gap-1.5">
          {isAdmin && (
            <Link
              href="/admin"
              title="Адмін-панель"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-terracotta/40 bg-terracotta/10 text-terracotta transition hover:bg-terracotta/20 active:scale-95"
            >
              <Shield className="h-4 w-4" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            title="Профіль і статистика"
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-borderWarm bg-surface pl-1.5 pr-3 text-sm font-semibold text-textPrimary transition hover:bg-table active:scale-95"
          >
            <AvatarBadge
              nickname={profile.displayName}
              avatarSeed={profile.id}
              avatarUrl={profile.avatarUrl}
              size="sm"
            />
            <span className="hidden max-w-[110px] truncate sm:inline">
              {profile.displayName}
            </span>
          </button>
        </div>

        {profileOpen && (
          <ProfileModal isOpen onClose={() => setProfileOpen(false)} />
        )}
      </>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => void signInWithDiscord()}
        title="Увійти через Discord для збереження профілю і статистики"
        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#5865F2]/35 bg-[#5865F2]/10 px-3 text-sm font-semibold text-[#4752C4] transition hover:bg-[#5865F2]/18 active:scale-95 dark:border-[#7280FF]/45 dark:bg-[#5865F2]/20 dark:text-[#8E9BFF] dark:hover:bg-[#5865F2]/30"
      >
        <DiscordIcon className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">Увійти з Discord</span>
      </button>
      {authErrorUk && (
        <div className="absolute right-0 top-12 z-40 w-64 rounded-xl border border-terracotta/35 bg-surface p-2.5 text-xs font-medium text-terracotta shadow-lg">
          {authErrorUk}
        </div>
      )}
    </div>
  );
}
