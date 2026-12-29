'use client';

import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { AvatarFrameId } from '@boardgame/shared';
import { usePublicProfileModal } from '@/components/auth/PublicProfileModal';
import { cn } from '@/lib/cn';

interface AvatarPalette {
  bg: string;
  accent: string;
  coat: string;
  skin: string;
  hair: string;
}

const EARTHY_PALETTES: readonly AvatarPalette[] = [
  { bg: '#EFE2CF', accent: '#D8B894', coat: '#C45D3E', skin: '#F2CFAF', hair: '#4A3121' },
  { bg: '#E3EBDD', accent: '#C1D1B8', coat: '#56704F', skin: '#ECC8A7', hair: '#3B2B20' },
  { bg: '#F2E5D5', accent: '#DEC2A2', coat: '#8F6A4A', skin: '#F4D5B8', hair: '#5E3A24' },
  { bg: '#EAE3EC', accent: '#CFC1D4', coat: '#735878', skin: '#EFCBB0', hair: '#2F2421' },
  { bg: '#E2E9EC', accent: '#BDD0D8', coat: '#4A6B78', skin: '#F1CFB3', hair: '#6A442A' },
  { bg: '#F4E6D4', accent: '#E3C59E', coat: '#B57B3E', skin: '#E9C19E', hair: '#3A281E' },
  { bg: '#EFE0DC', accent: '#D9B9B0', coat: '#A34B3E', skin: '#F5D6BC', hair: '#7A4B2B' },
  { bg: '#E8E4D8', accent: '#CEC6AE', coat: '#6A6349', skin: '#EDC7A4', hair: '#33261E' },
];

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function extractInitial(nickname: string): string {
  const trimmed = nickname.trim();
  if (!trimmed) {
    return 'Г';
  }
  return Array.from(trimmed)[0]?.toUpperCase() ?? 'Г';
}

export interface AvatarBadgeProps {
  nickname: string;
  avatarSeed: string;
  avatarUrl?: string | null;
  profileUserId?: string | null;
  frameId?: AvatarFrameId | null;
  isOnline?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const FRAME_CLASSES: Record<AvatarFrameId, string> = {
  none: '',
  olive: 'ring-2 ring-olive ring-offset-2 ring-offset-surface',
  terracotta: 'ring-2 ring-terracotta ring-offset-2 ring-offset-surface',
  gold: 'ring-2 ring-amber-500 ring-offset-2 ring-offset-surface shadow-[0_0_10px_rgba(245,158,11,0.45)]',
  legendary:
    'ring-[2.5px] ring-amber-400 ring-offset-2 ring-offset-surface shadow-[0_0_14px_rgba(245,158,11,0.65)] animate-pulse',
};

const SIZE_CLASSES: Record<NonNullable<AvatarBadgeProps['size']>, string> = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-12 w-12',
};

const DOT_CLASSES: Record<NonNullable<AvatarBadgeProps['size']>, string> = {
  sm: 'h-2 w-2 -bottom-0.5 -right-0.5',
  md: 'h-2.5 w-2.5 bottom-0 right-0',
  lg: 'h-3 w-3 bottom-0 right-0',
};

function sanitizeAvatarUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') ? trimmed : null;
}

export function AvatarBadge({
  nickname,
  avatarSeed,
  avatarUrl,
  profileUserId,
  frameId = 'none',
  isOnline,
  size = 'md',
  className,
}: AvatarBadgeProps) {
  const [imgFailed, setImgFailed] = useState<boolean>(false);
  const { openPublicProfile, resolveProfileUserId } = usePublicProfileModal();
  const hash = hashSeed(`${avatarSeed}:${nickname}`);
  const palette = EARTHY_PALETTES[hash % EARTHY_PALETTES.length] ?? EARTHY_PALETTES[0];
  const hairVariant = (hash >>> 3) % 3;
  const initial = extractInitial(nickname);
  const safeAvatarUrl = sanitizeAvatarUrl(avatarUrl);
  const showExternalAvatar = Boolean(safeAvatarUrl && !imgFailed);
  const cleanProfileId =
    profileUserId === null
      ? null
      : profileUserId?.trim() || resolveProfileUserId(avatarSeed);

  const handleOpenProfile = (event: MouseEvent<HTMLDivElement>): void => {
    if (!cleanProfileId) return;
    event.stopPropagation();
    event.preventDefault();
    openPublicProfile(cleanProfileId);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!cleanProfileId) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.stopPropagation();
      event.preventDefault();
      openPublicProfile(cleanProfileId);
    }
  };

  return (
    <div
      role={cleanProfileId ? 'button' : undefined}
      tabIndex={cleanProfileId ? 0 : undefined}
      title={cleanProfileId ? `Переглянути профіль ${nickname}` : undefined}
      aria-label={cleanProfileId ? `Переглянути профіль ${nickname}` : undefined}
      onClick={cleanProfileId ? handleOpenProfile : undefined}
      onKeyDown={cleanProfileId ? handleKeyDown : undefined}
      className={cn(
        'relative inline-flex shrink-0 select-none rounded-full',
        frameId && FRAME_CLASSES[frameId],
        cleanProfileId &&
          'cursor-pointer transition hover:ring-2 hover:ring-terracotta/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta',
        SIZE_CLASSES[size],
        className,
      )}
    >
      {showExternalAvatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={safeAvatarUrl ?? undefined}
          alt={`Аватар ${nickname}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full rounded-full border border-borderWarm object-cover shadow-xs"
        />
      ) : (
        <svg
          viewBox="0 0 48 48"
          className="h-full w-full rounded-full border border-borderWarm shadow-xs"
          role="img"
          aria-label={`Аватар ${nickname}`}
        >
          <rect width="48" height="48" rx="24" fill={palette.bg} />
          <circle cx="38" cy="10" r="12" fill={palette.accent} opacity="0.45" />
          <path d="M10 46C12 35 18 31 24 31C30 31 36 35 38 46" fill={palette.coat} />
          <circle cx="24" cy="20" r="8.5" fill={palette.skin} />
          {hairVariant === 0 && (
            <path
              d="M15.5 19C15.5 13 19.5 10 24 10C28.5 10 32.5 13 32.5 19C30 16 27 15 24 15C21 15 18 16 15.5 19Z"
              fill={palette.hair}
            />
          )}
          {hairVariant === 1 && (
            <path
              d="M15 21C15 13.5 19 9.5 24 9.5C29 9.5 33 13.5 33 21C33 23 32 25 31 25C31 19 28 15.5 24 15.5C20 15.5 17 19 17 25C16 25 15 23 15 21Z"
              fill={palette.hair}
            />
          )}
          {hairVariant === 2 && (
            <path
              d="M16 18C16.5 12.5 20 10 24.5 10.5C29 11 32 14 32 18.5C29.5 16.5 26 15.5 22 16C19.5 16.3 17.5 17 16 18Z"
              fill={palette.hair}
            />
          )}
          <circle cx="21.2" cy="20.5" r="1" fill="#3A2C20" />
          <circle cx="26.8" cy="20.5" r="1" fill="#3A2C20" />
          <path
            d="M21.8 24.2Q24 25.8 26.2 24.2"
            stroke="#8F5A45"
            strokeWidth="1.2"
            strokeLinecap="round"
            fill="none"
          />
          <text
            x="24"
            y="42.5"
            textAnchor="middle"
            fill="#FFFDF8"
            fontSize="8.5"
            fontWeight="700"
            fontFamily="var(--font-manrope), sans-serif"
          >
            {initial}
          </text>
        </svg>
      )}
      {typeof isOnline === 'boolean' && (
        <span
          title={isOnline ? 'В мережі' : 'Офлайн'}
          className={cn(
            'absolute rounded-full ring-2 ring-surface',
            DOT_CLASSES[size],
            isOnline ? 'bg-olive' : 'bg-[#B9AC9A] dark:bg-[#6E6052]',
          )}
        />
      )}
    </div>
  );
}
