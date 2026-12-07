'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { RoomCodeSchema } from '@boardgame/shared';

export function PortalHeader(): JSX.Element {
  const router = useRouter();
  const [rawCode, setRawCode] = useState<string>('');
  const [codeError, setCodeError] = useState<string | null>(null);

  const handleJoinSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const parsed = RoomCodeSchema.safeParse(rawCode);
    if (!parsed.success) {
      setCodeError('Введіть 6-значний код кімнати');
      return;
    }
    setCodeError(null);
    router.push(`/room/${parsed.data}`);
  };

  return (
    <header className="border-b border-borderWarm bg-[#FAF6EE]/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/pixel-table-emblem.png"
            alt="PIXEL TABLE SPACE"
            width={48}
            height={48}
            decoding="async"
            className="h-12 w-12 shrink-0 object-contain [image-rendering:pixelated]"
          />
          <span className="font-serif text-xl font-semibold tracking-wide text-textPrimary sm:text-2xl">
            PIXEL TABLE SPACE
          </span>
        </div>

        <form onSubmit={handleJoinSubmit} className="flex items-center gap-2.5">
          <div className="relative">
            <input
              type="text"
              inputMode="text"
              autoComplete="off"
              spellCheck={false}
              maxLength={6}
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
              className="h-10 w-36 rounded-xl border border-borderWarm bg-surface px-3.5 text-sm font-medium uppercase tracking-wider text-textPrimary placeholder:normal-case placeholder:tracking-normal placeholder:text-textMuted/75 focus:border-terracotta sm:w-44"
            />
            {codeError && (
              <span className="absolute -bottom-5 left-0 whitespace-nowrap text-[11px] font-medium text-terracotta">
                {codeError}
              </span>
            )}
          </div>
          <button
            type="submit"
            className="h-10 rounded-xl bg-terracotta px-5 text-sm font-semibold text-surface shadow-[0_3px_10px_rgba(196,93,62,0.24)] transition hover:bg-[#B14F32] active:translate-y-px"
          >
            Увійти
          </button>
        </form>
      </div>
    </header>
  );
}
