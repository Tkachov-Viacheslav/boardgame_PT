'use client';

import { useState } from 'react';
import { Check, Copy, Link2, Share2 } from 'lucide-react';
import { copyTextToClipboard, shareRoomInvite } from '@/lib/clipboard';

export interface InviteCodeStripProps {
  code: string;
  gameTitle: string;
  sharePrefix?: string;
  onCopied: (messageUk: string) => void;
}

export function InviteCodeStrip({
  code,
  gameTitle,
  sharePrefix = 'Приєднуйся до гри',
  onCopied,
}: InviteCodeStripProps): React.JSX.Element {
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const copyValue = async (type: 'code' | 'link'): Promise<void> => {
    const text =
      type === 'code'
        ? code
        : typeof window !== 'undefined'
          ? window.location.href
          : code;
    const copiedOk = await copyTextToClipboard(text);
    if (copiedOk) {
      setCopiedType(type);
      onCopied(type === 'code' ? 'Код скопійовано' : 'Посилання скопійовано');
      setTimeout(() => setCopiedType(null), 1_800);
    }
  };

  const handleShare = async (): Promise<void> => {
    const url = typeof window !== 'undefined' ? window.location.href : code;
    const outcome = await shareRoomInvite({
      title: `PIXEL TABLE SPACE · ${gameTitle}`,
      text: `${sharePrefix} «${gameTitle}»! Код: ${code}`,
      url,
    });
    if (outcome === 'shared') {
      onCopied('Запрошення надіслано');
    } else if (outcome === 'copied') {
      onCopied('Посилання скопійовано');
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-borderWarm bg-canvas/75 px-4 py-3.5">
      <div>
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-textMuted">
          Код запрошення
        </span>
        <span className="font-mono text-2xl font-bold tracking-[0.2em] text-textPrimary">
          {code}
        </span>
      </div>
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => void copyValue('link')}
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-olive px-3.5 text-xs font-semibold text-onAccent transition hover:bg-oliveHover active:scale-[0.98]"
        >
          {copiedType === 'link' ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Link2 className="h-3.5 w-3.5" />
          )}
          Скопіювати посилання
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void copyValue('code')}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 text-xs font-semibold text-textPrimary transition hover:bg-table active:scale-[0.98]"
          >
            {copiedType === 'code' ? (
              <Check className="h-3.5 w-3.5 text-olive" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-textMuted" />
            )}
            Копіювати код
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-terracotta/40 bg-terracotta/10 px-3 text-xs font-semibold text-terracotta transition hover:bg-terracotta/15 active:scale-[0.98]"
          >
            <Share2 className="h-3.5 w-3.5" />
            Поділитися
          </button>
        </div>
      </div>
    </div>
  );
}
