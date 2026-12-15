'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { SlidersHorizontal } from 'lucide-react';
import { RoomCodeSchema } from '@boardgame/shared';
import { AuthHeaderButton } from '@/components/auth/AuthHeaderButton';
import { ImageQualityControl } from '@/components/shared/ImageQualityControl';
import { ThemeControl } from '@/components/shared/ThemeControl';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { resolveCodeRoute } from '@/lib/serverUrl';

function HeaderQualityPopover(): JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handlePointerDown = (event: PointerEvent): void => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label="Вигляд і графіка"
        title="Вигляд і графіка"
        className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-borderWarm bg-surface text-textPrimary transition hover:bg-table active:scale-95"
      >
        <SlidersHorizontal className="h-4 w-4 text-textMuted" />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-12 z-40 w-72 space-y-2 rounded-2xl border border-borderWarm bg-surface p-2 shadow-[0_14px_34px_rgba(58,44,32,0.2)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)]">
          <ThemeControl />
          <ImageQualityControl />
        </div>
      )}
    </div>
  );
}

export function PortalHeader(): JSX.Element {
  const router = useRouter();
  const [rawCode, setRawCode] = useState<string>('');
  const [codeError, setCodeError] = useState<string | null>(null);

  const handleJoinSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const parsed = RoomCodeSchema.safeParse(rawCode);
    if (!parsed.success) {
      setCodeError('Введіть 6-значний код кімнати або турніру');
      return;
    }
    setCodeError(null);
    const dest = await resolveCodeRoute(parsed.data);
    router.push(dest === 'tournament' ? `/tournament/${parsed.data}` : `/room/${parsed.data}`);
  };

  return (
    <header className="relative z-40 border-b border-borderWarm bg-[#FAF6EE]/90 backdrop-blur-sm dark:bg-[#1E1915]/95">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
        <div className="flex items-center gap-3">
          <AdaptiveImage
            src="/pixel-table-emblem.png"
            alt="PIXEL TABLE SPACE"
            width={48}
            height={48}
            sizes="48px"
            priority
            className="h-12 w-12 shrink-0 object-contain"
          />
          <span className="font-serif text-xl font-semibold tracking-wide text-textPrimary sm:text-2xl">
            PIXEL TABLE SPACE
          </span>
        </div>

        <div className="flex items-center gap-2">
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
              className="h-10 rounded-xl bg-terracotta px-5 text-sm font-semibold text-onAccent shadow-[0_3px_10px_rgba(196,93,62,0.24)] transition hover:bg-terracottaHover active:translate-y-px"
            >
              Увійти
            </button>
          </form>

          <AuthHeaderButton />
          <HeaderQualityPopover />
        </div>
      </div>
    </header>
  );
}
