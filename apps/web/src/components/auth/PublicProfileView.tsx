'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Award,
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
import { ProfileAchievementsTab } from './ProfileAchievementsTab';
import { ProfileHistoryList, ProfileTrophiesList } from './ProfileActivityTabs';
import { ProfileStatsTab } from './ProfileStatsTab';

type PublicProfileTab = 'stats' | 'history' | 'trophies' | 'achievements';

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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 py-2 text-xs font-semibold text-textPrimary transition hover:bg-felt"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            На головну
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <FriendActionButton targetUserId={profile.id} />
            <button
              type="button"
              onClick={() => void handleShare()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 py-2 text-xs font-semibold text-textPrimary transition hover:bg-felt"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 shrink-0 text-olive" />
                  <span>Скопійовано</span>
                </>
              ) : (
                <>
                  <Share2 className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                  <span>Поділитися</span>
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

          <div className="mt-5 grid grid-cols-4 gap-1 rounded-2xl border border-borderWarm bg-canvas/70 p-1">
            <button
              type="button"
              onClick={() => setActiveTab('stats')}
              className={cn(
                'inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition',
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
                'inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition',
                activeTab === 'history'
                  ? 'bg-surface text-textPrimary shadow-xs'
                  : 'text-textMuted hover:text-textPrimary',
              )}
            >
              <History className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Історія</span>
              {matchHistory.length > 0 && (
                <span className="hidden shrink-0 rounded-full bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-textMuted sm:inline">
                  {matchHistory.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('trophies')}
              className={cn(
                'inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition',
                activeTab === 'trophies'
                  ? 'bg-surface text-textPrimary shadow-xs'
                  : 'text-textMuted hover:text-textPrimary',
              )}
            >
              <Trophy className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Кубки</span>
              {trophies.length > 0 && (
                <span className="shrink-0 rounded-full bg-terracotta/15 px-1.5 py-0.5 text-[10px] font-bold text-terracotta">
                  {trophies.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('achievements')}
              className={cn(
                'inline-flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition',
                activeTab === 'achievements'
                  ? 'bg-surface text-textPrimary shadow-xs'
                  : 'text-textMuted hover:text-textPrimary',
              )}
            >
              <Award className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Ачівки</span>
            </button>
          </div>

          <div className="mt-5">
            {activeTab === 'stats' && (
              <ProfileStatsTab stats={stats} trophiesCount={trophies.length} fullHeight />
            )}
            {activeTab === 'history' && (
              <ProfileHistoryList items={matchHistory} fullHeight />
            )}
            {activeTab === 'trophies' && (
              <ProfileTrophiesList trophies={trophies} fullHeight />
            )}
            {activeTab === 'achievements' && (
              <ProfileAchievementsTab
                stats={stats}
                trophiesCount={trophies.length}
                hasHandle={Boolean(profile.discordUsername)}
              />
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
