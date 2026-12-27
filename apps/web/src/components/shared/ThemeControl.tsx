'use client';

import { SunMoon } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/cn';
import { THEME_OPTIONS, type ResolvedTheme } from '@/lib/theme';

const RESOLVED_THEME_LABELS: Record<ResolvedTheme, string> = {
  light: 'Світла',
  dark: 'Темна',
};

export interface ThemeControlProps {
  className?: string;
}

export function ThemeControl({ className }: ThemeControlProps): React.JSX.Element {
  const { preference, resolvedTheme, mounted, setPreference } = useTheme();
  const activePreference = mounted ? preference : 'system';
  const activeOption =
    THEME_OPTIONS.find((option) => option.id === activePreference) ??
    THEME_OPTIONS[2];

  const hintText =
    mounted && activePreference === 'system'
      ? `${activeOption.descriptionUk} (зараз: ${RESOLVED_THEME_LABELS[resolvedTheme]})`
      : activeOption.descriptionUk;

  return (
    <div
      className={cn(
        'rounded-2xl border border-borderWarm bg-canvas/75 p-3',
        className,
      )}
    >
      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-textMuted">
        <SunMoon className="h-3.5 w-3.5 text-terracotta" />
        <span>Тема оформлення</span>
      </div>

      <div
        role="group"
        aria-label="Вибір теми оформлення"
        className="mt-2 grid grid-cols-3 gap-1 rounded-xl border border-borderWarm/80 bg-surface p-1"
      >
        {THEME_OPTIONS.map((option) => {
          const isActive = mounted && option.id === activePreference;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => setPreference(option.id)}
              className={cn(
                'rounded-lg px-2 py-1.5 text-xs font-semibold transition',
                isActive
                  ? 'bg-terracotta text-onAccent shadow-sm'
                  : 'text-textMuted hover:bg-table/70 hover:text-textPrimary',
              )}
            >
              {option.labelUk}
            </button>
          );
        })}
      </div>

      <p className="mt-2 text-[11px] leading-snug text-textMuted">{hintText}</p>
    </div>
  );
}
