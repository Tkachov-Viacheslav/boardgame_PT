'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Eye, Gamepad2 } from 'lucide-react';
import { NicknameSchema, type ParticipantRole } from '@boardgame/shared';
import { useAuth } from '@/components/auth/AuthProvider';
import { ProfileNicknameField } from '@/components/auth/ProfileNicknameField';
import { cn } from '@/lib/cn';
import { getStoredNickname } from '@/lib/session';

export interface JoinRoomModalProps {
  code: string;
  isSubmitting: boolean;
  serverErrorUk: string | null;
  onSubmit: (nickname: string, role: ParticipantRole) => Promise<boolean>;
}

export function JoinRoomModal({
  code,
  isSubmitting,
  serverErrorUk,
  onSubmit,
}: JoinRoomModalProps): React.JSX.Element {
  const { profile } = useAuth();
  const [nickname, setNickname] = useState<string>(
    () => profile?.displayName ?? getStoredNickname(),
  );
  const [role, setRole] = useState<ParticipantRole>('player');
  const [localErrorUk, setLocalErrorUk] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.displayName) {
      setNickname(profile.displayName);
    }
  }, [profile?.displayName]);

  const handleFormSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    const parsed = NicknameSchema.safeParse(nickname);
    if (!parsed.success) {
      setLocalErrorUk(parsed.error.issues[0]?.message ?? 'Введіть нікнейм');
      return;
    }
    setLocalErrorUk(null);
    await onSubmit(parsed.data, role);
  };

  const errorMessage = localErrorUk ?? serverErrorUk;

  return (
    <div className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-borderWarm bg-surface p-6 shadow-[0_20px_50px_-15px_rgba(58,44,32,0.2)] dark:shadow-[0_20px_50px_-15px_rgba(0,0,0,0.6)] sm:p-8">
        <div className="flex items-center justify-between">
          <span className="rounded-xl border border-borderWarm bg-canvas px-3 py-1 text-xs font-bold tracking-wider text-textPrimary">
            Кімната {code}
          </span>
          <Link
            href="/"
            className="text-xs font-medium text-textMuted underline-offset-4 hover:text-textPrimary hover:underline"
          >
            На головну
          </Link>
        </div>

        <h1 className="mt-4 font-serif text-2xl font-semibold text-textPrimary sm:text-3xl">
          Вхід до кімнати
        </h1>
        <p className="mt-1.5 text-sm text-textMuted">
          Представтеся друзям та оберіть свою роль за столом.
        </p>

        <form onSubmit={(e) => void handleFormSubmit(e)} className="mt-5 space-y-4">
          <ProfileNicknameField
            id="join-nickname"
            label="Ваш нікнейм"
            placeholder="Наприклад, Тарас"
            nickname={nickname}
            profile={profile}
            onChange={setNickname}
          />

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-textMuted">
              Роль у кімнаті
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRole('player')}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition',
                  role === 'player'
                    ? 'border-terracotta bg-terracotta text-onAccent shadow-sm'
                    : 'border-borderWarm bg-canvas/70 text-textPrimary hover:bg-table',
                )}
              >
                <Gamepad2 className="h-4 w-4" />
                Гравець
              </button>
              <button
                type="button"
                onClick={() => setRole('spectator')}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-semibold transition',
                  role === 'spectator'
                    ? 'border-olive bg-olive text-onAccent shadow-sm'
                    : 'border-borderWarm bg-canvas/70 text-textPrimary hover:bg-table',
                )}
              >
                <Eye className="h-4 w-4" />
                Глядач
              </button>
            </div>
          </div>

          {errorMessage && (
            <p className="rounded-xl border border-terracotta/35 bg-terracotta/10 px-3.5 py-2 text-xs font-medium text-terracotta">
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-terracotta py-3.5 text-sm font-semibold text-onAccent shadow-[0_4px_14px_rgba(196,93,62,0.28)] transition hover:bg-terracottaHover disabled:opacity-65 sm:text-base"
          >
            {isSubmitting ? 'Підключення…' : 'Увійти до кімнати'}
          </button>
        </form>
      </div>
    </div>
  );
}
