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

export function AuthHeaderButton() {
  const { isLoading, profile, guestNickname, avatarFrame } = useAuth();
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

  const displayName = profile?.displayName ?? (guestNickname || 'Гість');
  const avatarSeed = profile?.id ?? (guestNickname || 'guest');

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
          title={profile ? 'Профіль і статистика' : 'Профіль'}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-borderWarm bg-surface p-1 text-sm font-semibold text-textPrimary transition hover:bg-table active:scale-95 sm:w-auto sm:justify-start sm:gap-2 sm:pl-1.5 sm:pr-3"
        >
          <AvatarBadge
            nickname={displayName}
            avatarSeed={avatarSeed}
            avatarUrl={profile?.avatarUrl ?? null}
            frameId={avatarFrame}
            size="sm"
          />
          <span className="hidden max-w-[110px] truncate sm:inline">
            {displayName}
          </span>
        </button>
      </div>

      {profileOpen && (
        <ProfileModal isOpen onClose={() => setProfileOpen(false)} />
      )}
    </>
  );
}
