'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { RoomCodeSchema } from '@boardgame/shared';
import { AuthHeaderButton } from '@/components/auth/AuthHeaderButton';
import { AppearancePopover } from '@/components/shared/AppearancePopover';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { NewYearSantaHat } from '@/components/seasonal/NewYearSantaHat';
import { resolveCodeRoute } from '@/lib/serverUrl';

export function PortalHeader(): React.JSX.Element {
  const router = useRouter();
  const [rawCode, setRawCode] = useState<string>('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState<boolean>(false);

  const handleJoinSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    if (isJoining) return;
    const parsed = RoomCodeSchema.safeParse(rawCode);
    if (!parsed.success) {
      setCodeError('Введіть 6-значний код кімнати або турніру');
      return;
    }
    setCodeError(null);
    setIsJoining(true);
    try {
      const dest = await resolveCodeRoute(parsed.data);
      router.push(dest === 'tournament' ? `/tournament/${parsed.data}` : `/room/${parsed.data}`);
    } catch {
      setCodeError('Не вдалося перевірити код. Спробуйте ще раз.');
      setIsJoining(false);
    }
  };

  return (
    <header className="relative z-40 border-b border-borderWarm bg-surface/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="relative shrink-0">
            <AdaptiveImage
              src="/pixel-table-emblem.png"
              alt="PIXEL TABLE SPACE"
              width={48}
              height={48}
              sizes="48px"
              priority
              className="h-12 w-12 shrink-0 object-contain"
            />
            <NewYearSantaHat />
          </span>
          <span className="font-serif text-xl font-semibold tracking-wide text-textPrimary sm:text-2xl">
            PIXEL TABLE SPACE
          </span>
        </div>

        <div className="flex items-center gap-2">
          <form onSubmit={handleJoinSubmit} className="relative flex items-center gap-2">
            <input
              type="text"
              inputMode="text"
              autoComplete="off"
              spellCheck={false}
              maxLength={6}
              disabled={isJoining}
              value={rawCode}
              onChange={(e) => {
                const cleaned = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                setRawCode(cleaned);
                if (codeError) {
                  setCodeError(null);
                }
              }}
              placeholder="Код кімнати"
              aria-label="Код кімнати"
              aria-invalid={Boolean(codeError)}
              className="h-10 w-36 rounded-xl border border-borderWarm bg-canvas px-3.5 text-sm font-medium uppercase tracking-wider text-textPrimary placeholder:normal-case placeholder:tracking-normal placeholder:text-textMuted/75 focus:border-terracotta disabled:opacity-60 sm:w-44"
            />
            <button
              type="submit"
              disabled={isJoining}
              aria-busy={isJoining}
              className="inline-flex h-10 min-w-[84px] items-center justify-center gap-1.5 rounded-xl bg-terracotta px-4 text-sm font-semibold text-onAccent shadow-[0_3px_10px_rgba(196,93,62,0.24)] transition hover:bg-terracottaHover active:translate-y-px disabled:cursor-not-allowed disabled:opacity-70 sm:px-5"
            >
              {isJoining ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="hidden sm:inline">Вхід…</span>
                </>
              ) : (
                'Увійти'
              )}
            </button>
            {codeError && (
              <div
                role="alert"
                className="absolute left-0 top-12 z-50 max-w-[260px] rounded-xl border border-terracotta/35 bg-surface px-3 py-1.5 text-xs font-medium text-terracotta shadow-lg"
              >
                {codeError}
              </div>
            )}
          </form>

          <AuthHeaderButton />
          <AppearancePopover buttonClassName="h-10 w-10 bg-surface text-textMuted" />
        </div>
      </div>
    </header>
  );
}
