'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BarChart3,
  Check,
  History,
  Share2,
  Trophy,
} from 'lucide-react';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { copyTextToClipboard } from '@/lib/clipboard';
import { cn } from '@/lib/cn';
import type { PublicProfileData } from '@/lib/publicProfile';
import { FriendActionButton } from './FriendActionButton';
import { ProfileHistoryList, ProfileTrophiesList } from './ProfileActivityTabs';
import { ProfileStatsTab } from './ProfileStatsTab';

type PublicProfileTab = 'stats' | 'history' | 'trophies';

export interface PublicProfileViewProps {
  data: PublicProfileData;
}

function formatJoinedDateUk(iso: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function PublicProfileView({ data }: PublicProfileViewProps) {
  const [activeTab, setActiveTab] = useState<PublicProfileTab>('stats');
  const [copied, setCopied] = useState<boolean>(false);
  const { profile, stats, matchHistory, trophies } = data;
  const joinedText = formatJoinedDateUk(profile.createdAt);

  const handleShare = async (): Promise<void> => {
    if (typeof window === 'undefined') return;
    const ok = await copyTextToClipboard(window.location.href);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <main className="min-h-screen bg-canvas px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 py-2 text-xs font-semibold text-textPrimary transition hover:bg-felt"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            На головну
          </Link>
          <div className="flex items-center gap-2">
            <FriendActionButton targetUserId={profile.id} />
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 py-2 text-xs font-semibold text-textPrimary transition hover:bg-felt"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-olive" />
                  Посилання скопійовано
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 text-terracotta" />
                  Поділитися профілем
                </>
              )}
            </button>
          </div>
        </div>

        <section className="rounded-3xl border border-borderWarm bg-surface p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center gap-4">
            <AvatarBadge
              nickname={profile.displayName}
              avatarSeed={profile.id}
              avatarUrl={profile.avatarUrl}
              profileUserId={null}
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-serif text-2xl font-bold text-textPrimary">
                {profile.displayName}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-textMuted">
                {profile.discordUsername && (
                  <span>@{profile.discordUsername}</span>
                )}
                {joinedText && <span>На порталі з {joinedText}</span>}
              </div>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-1.5 rounded-2xl border border-borderWarm bg-canvas/70 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('stats')}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition',
                activeTab === 'stats'
                  ? 'bg-surface text-textPrimary shadow-xs'
                  : 'text-textMuted hover:text-textPrimary',
              )}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Статистика
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition',
                activeTab === 'history'
                  ? 'bg-surface text-textPrimary shadow-xs'
                  : 'text-textMuted hover:text-textPrimary',
              )}
            >
              <History className="h-3.5 w-3.5" />
              Історія
              {matchHistory.length > 0 && (
                <span className="rounded-full bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-textMuted">
                  {matchHistory.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('trophies')}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition',
                activeTab === 'trophies'
                  ? 'bg-surface text-textPrimary shadow-xs'
                  : 'text-textMuted hover:text-textPrimary',
              )}
            >
              <Trophy className="h-3.5 w-3.5" />
              Кубки
              {trophies.length > 0 && (
                <span className="rounded-full bg-terracotta/15 px-1.5 py-0.5 text-[10px] font-bold text-terracotta">
                  {trophies.length}
                </span>
              )}
            </button>
          </div>

          <div className="mt-5">
            {activeTab === 'stats' && (
              <ProfileStatsTab stats={stats} trophiesCount={trophies.length} />
            )}
            {activeTab === 'history' && (
              <ProfileHistoryList items={matchHistory} />
            )}
            {activeTab === 'trophies' && (
              <ProfileTrophiesList trophies={trophies} />
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
