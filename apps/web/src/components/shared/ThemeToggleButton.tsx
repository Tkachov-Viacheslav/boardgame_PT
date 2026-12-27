'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/cn';

export interface ThemeToggleButtonProps {
  className?: string;
  size?: 'sm' | 'md';
}

const SIZE_CLASSES: Record<NonNullable<ThemeToggleButtonProps['size']>, string> = {
  sm: 'h-9 w-9',
  md: 'h-10 w-10',
};

export function ThemeToggleButton({
  className,
  size = 'md',
}: ThemeToggleButtonProps): React.JSX.Element {
  const { resolvedTheme, mounted, toggleTheme } = useTheme();
  const isDark = mounted && resolvedTheme === 'dark';

  const label = !mounted
    ? 'Перемкнути тему'
    : isDark
      ? 'Увімкнути світлу тему'
      : 'Увімкнути темну тему';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl border border-borderWarm bg-surface text-textPrimary transition hover:bg-table active:scale-95',
        SIZE_CLASSES[size],
        className,
      )}
    >
      {!mounted ? (
        <span className="h-4 w-4" aria-hidden="true" />
      ) : isDark ? (
        <Sun className="h-4 w-4 text-terracotta dark:text-[#E8B85C]" />
      ) : (
        <Moon className="h-4 w-4 text-textMuted" />
      )}
    </button>
  );
}
