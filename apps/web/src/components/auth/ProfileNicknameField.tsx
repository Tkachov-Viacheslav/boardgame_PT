'use client';

import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import type { UserProfile } from './AuthProvider';

export interface ProfileNicknameFieldProps {
  id: string;
  label: string;
  placeholder: string;
  nickname: string;
  profile: UserProfile | null;
  onChange: (value: string) => void;
}

export function ProfileNicknameField({
  id,
  label,
  placeholder,
  nickname,
  profile,
  onChange,
}: ProfileNicknameFieldProps): React.JSX.Element {
  const [isEditing, setIsEditing] = useState<boolean>(false);

  if (profile && !isEditing) {
    return (
      <div>
        <span className="block text-xs font-semibold uppercase tracking-wide text-textMuted">
          {label}
        </span>
        <div className="mt-1.5 flex items-center justify-between gap-2.5 rounded-2xl border border-borderWarm bg-canvas/70 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <AvatarBadge
              nickname={nickname || profile.displayName}
              avatarSeed={profile.id}
              avatarUrl={profile.avatarUrl}
              size="md"
            />
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-textPrimary">
                {nickname || profile.displayName}
              </div>
              <div className="truncate text-[11px] font-medium text-olive">
                Акаунт Discord
                {profile.discordUsername ? ` · @${profile.discordUsername}` : ''}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            title="Змінити нікнейм для цієї кімнати"
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-xl border border-borderWarm bg-surface px-2.5 text-xs font-semibold text-textMuted transition hover:bg-table hover:text-textPrimary"
          >
            <Pencil className="h-3.5 w-3.5" />
            Змінити
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-semibold uppercase tracking-wide text-textMuted"
      >
        {label}
      </label>
      <input
        id={id}
        type="text"
        autoFocus={!profile || isEditing}
        maxLength={24}
        value={nickname}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1.5 h-11 w-full rounded-xl border border-borderWarm bg-surface px-3.5 text-sm font-medium text-textPrimary placeholder:text-textMuted/70 focus:border-terracotta"
      />
    </div>
  );
}
