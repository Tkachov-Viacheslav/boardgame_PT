'use client';

import { useState, type FormEvent } from 'react';
import { Check, Feather, X } from 'lucide-react';
import type { AckResponse } from '@boardgame/shared';
import { cn } from '@/lib/cn';

export interface LobbyNicknameEditorProps {
  nickname: string;
  compact?: boolean;
  showSelfBadge?: boolean;
  onSave: (nickname: string) => Promise<AckResponse>;
}

export function LobbyNicknameEditor({
  nickname,
  compact = false,
  showSelfBadge = false,
  onSave,
}: LobbyNicknameEditorProps): React.JSX.Element {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [draft, setDraft] = useState<string>(nickname);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const startEditing = (): void => {
    setDraft(nickname);
    setIsEditing(true);
  };

  const cancelEditing = (): void => {
    setDraft(nickname);
    setIsEditing(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (trimmed.length === 0 || isSaving) {
      return;
    }
    if (trimmed === nickname) {
      setIsEditing(false);
      return;
    }
    setIsSaving(true);
    const res = await onSave(trimmed);
    setIsSaving(false);
    if (res.ok) {
      setIsEditing(false);
    }
  };

  if (!isEditing) {
    return (
      <div className="flex min-w-0 items-center gap-1.5">
        <span
          className={cn(
            'truncate text-textPrimary',
            compact ? 'text-xs font-medium' : 'text-sm font-semibold',
          )}
        >
          {nickname}
        </span>
        {showSelfBadge && (
          <span className="shrink-0 rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-bold uppercase text-textMuted">
            Ви
          </span>
        )}
        <button
          type="button"
          onClick={startEditing}
          aria-label="Змінити нікнейм"
          title="Змінити нікнейм"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-textMuted transition hover:bg-table hover:text-terracotta active:scale-95"
        >
          <Feather className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="flex min-w-0 items-center gap-1"
    >
      <input
        type="text"
        value={draft}
        maxLength={24}
        autoFocus
        disabled={isSaving}
        aria-label="Новий нікнейм"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            cancelEditing();
          }
        }}
        className={cn(
          'min-w-0 rounded-lg border border-terracotta/70 bg-canvas px-2 font-medium text-textPrimary focus:border-terracotta focus:outline-none',
          compact ? 'h-6 w-28 text-xs' : 'h-7 w-36 text-sm',
        )}
      />
      <button
        type="submit"
        disabled={isSaving || draft.trim().length === 0}
        aria-label="Зберегти нікнейм"
        title="Зберегти"
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-olive text-onAccent transition hover:bg-oliveHover disabled:opacity-45"
      >
        <Check className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        disabled={isSaving}
        onClick={cancelEditing}
        aria-label="Скасувати"
        title="Скасувати"
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-borderWarm bg-canvas text-textMuted transition hover:bg-table hover:text-textPrimary"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </form>
  );
}
