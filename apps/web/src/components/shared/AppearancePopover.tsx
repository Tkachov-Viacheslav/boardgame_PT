'use client';

import { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { ImageQualityControl } from '@/components/shared/ImageQualityControl';
import { ThemeControl } from '@/components/shared/ThemeControl';
import { cn } from '@/lib/cn';

export interface AppearancePopoverProps {
  buttonClassName?: string;
}

export function AppearancePopover({
  buttonClassName,
}: AppearancePopoverProps): React.JSX.Element {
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
        className={cn(
          'inline-flex h-9 w-9 items-center justify-center rounded-xl border border-borderWarm bg-canvas text-textMuted transition hover:bg-table hover:text-textPrimary active:scale-95',
          buttonClassName,
        )}
      >
        <SlidersHorizontal className="h-4 w-4" />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-11 z-40 w-72 space-y-2 rounded-2xl border border-borderWarm bg-surface p-2 shadow-[0_14px_34px_rgba(58,44,32,0.2)] dark:shadow-[0_14px_34px_rgba(0,0,0,0.5)]">
          <ThemeControl />
          <ImageQualityControl />
        </div>
      )}
    </div>
  );
}
