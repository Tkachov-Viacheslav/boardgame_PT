'use client';

import {
  BookOpen,
  Copy,
  GitBranch,
  LogOut,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { TournamentStateView } from '@boardgame/shared';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { copyTextToClipboard } from '@/lib/clipboard';
import { CATALOG_GAMES, GAME_ICON_SRC } from '@/lib/gameCatalog';

export interface TournamentTopBarProps {
  state: TournamentStateView;
  isMuted: boolean;
  showBracketToggle: boolean;
  isBracketOverlayOpen: boolean;
  onToggleBracketOverlay: () => void;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onLeave: () => void;
  onCopied: (messageUk: string) => void;
}

export function TournamentTopBar({
  state,
  isMuted,
  showBracketToggle,
  isBracketOverlayOpen,
  onToggleBracketOverlay,
  onToggleMute,
  onOpenRules,
  onLeave,
  onCopied,
}: TournamentTopBarProps): JSX.Element {
  const gameMeta = CATALOG_GAMES[state.gameId];

  const handleCopyLink = async (): Promise<void> => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/tournament/${state.code}`
        : state.code;
    const copied = await copyTextToClipboard(url);
    onCopied(copied ? 'Посилання на турнір скопійовано' : `Код турніру: ${state.code}`);
  };

  return (
    <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-borderWarm bg-surface/95 px-3 backdrop-blur-sm sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <AdaptiveImage
          src={GAME_ICON_SRC[state.gameId]}
          alt={gameMeta.titleUk}
          width={32}
          height={32}
          sizes="32px"
          className="h-8 w-8 shrink-0 rounded-lg object-cover"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Trophy className="h-3.5 w-3.5 shrink-0 text-terracotta" />
            <span className="truncate font-serif text-sm font-semibold text-textPrimary sm:text-base">
              Турнір · {gameMeta.titleUk}
            </span>
            <span className="hidden rounded-lg bg-terracotta/12 px-2 py-0.5 text-[11px] font-bold text-terracotta sm:inline-block">
              Bo{state.bestOf}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => void handleCopyLink()}
          title="Скопіювати посилання на турнір"
          className="hidden items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-2.5 py-1.5 text-xs font-semibold tracking-wider text-textPrimary transition hover:bg-table md:inline-flex"
        >
          <span>{state.code}</span>
          <Copy className="h-3.5 w-3.5 text-textMuted" />
        </button>

        {showBracketToggle && (
          <button
            type="button"
            onClick={onToggleBracketOverlay}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-3 text-xs font-semibold text-textPrimary transition hover:bg-table"
          >
            <GitBranch className="h-4 w-4 text-olive" />
            <span className="hidden sm:inline">
              {isBracketOverlayOpen ? 'До матчу' : 'Сітка'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenRules}
          aria-label="Правила гри"
          title="Правила гри"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-borderWarm bg-canvas text-textMuted transition hover:bg-table hover:text-textPrimary"
        >
          <BookOpen className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Увімкнути звук' : 'Вимкнути звук'}
          title={isMuted ? 'Увімкнути звук' : 'Вимкнути звук'}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-borderWarm bg-canvas text-textMuted transition hover:bg-table hover:text-textPrimary"
        >
          {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={onLeave}
          aria-label="Вийти з турніру"
          title="Вийти з турніру"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-2.5 text-xs font-semibold text-terracotta transition hover:bg-terracotta/10"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Вийти</span>
        </button>
      </div>
    </header>
  );
}
