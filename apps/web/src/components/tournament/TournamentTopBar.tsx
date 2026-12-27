'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  Copy,
  GitBranch,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RoomStateView, TournamentStateView } from '@boardgame/shared';
import { AppearancePopover } from '@/components/shared/AppearancePopover';
import { TurnTimerBadge } from '@/components/shared/TurnTimerBadge';
import { AdaptiveImage } from '@/components/ui/AdaptiveImage';
import { copyTextToClipboard } from '@/lib/clipboard';
import {
  CATALOG_GAMES,
  GAME_ICON_SRC,
  formatTournamentBestOfUk,
  getRoomModeBadgesUk,
} from '@/lib/gameCatalog';

export interface TournamentTopBarProps {
  state: TournamentStateView;
  activeMatchRoom?: RoomStateView | null;
  isMuted: boolean;
  showBracketToggle: boolean;
  isBracketOverlayOpen: boolean;
  onToggleBracketOverlay: () => void;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onLeave: () => void;
  onCopied: (messageUk: string) => void;
}

function LeaveConfirmDialog({
  isActivePlayer,
  isLobby,
  onCancel,
  onConfirm,
}: {
  isActivePlayer: boolean;
  isLobby: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}): React.JSX.Element {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="leave-tournament-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1915]/55 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div className="w-full max-w-sm rounded-3xl border border-borderWarm bg-surface p-5 shadow-xl sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-terracotta/12 text-terracotta">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2
              id="leave-tournament-title"
              className="font-serif text-lg font-semibold text-textPrimary"
            >
              {isActivePlayer ? 'Вийти з активного турніру?' : 'Вийти з турніру?'}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-textMuted">
              {isActivePlayer
                ? 'Турнір зараз триває — вихід зарахується як технічна поразка, і ви вибудете з сітки.'
                : isLobby
                  ? 'Ви покинете лобі турніру. За потреби зможете повернутися за кодом.'
                  : 'Ви повернетеся на головну сторінку каталогу.'}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-10 rounded-xl border border-borderWarm bg-canvas px-4 text-sm font-semibold text-textPrimary transition hover:bg-table active:scale-95"
          >
            Залишитися
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-10 rounded-xl bg-terracotta px-4 text-sm font-semibold text-onAccent shadow-sm transition hover:bg-terracottaHover active:scale-95"
          >
            Вийти
          </button>
        </div>
      </div>
    </div>
  );
}

export function TournamentTopBar({
  state,
  activeMatchRoom,
  isMuted,
  showBracketToggle,
  isBracketOverlayOpen,
  onToggleBracketOverlay,
  onToggleMute,
  onOpenRules,
  onLeave,
  onCopied,
}: TournamentTopBarProps): React.JSX.Element {
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
  const gameMeta = CATALOG_GAMES[state.gameId];
  const modeBadges = getRoomModeBadgesUk(state.gameId, state.gameConfig);
  const meParticipant = state.participants.find((p) => p.id === state.me.id);
  const isActivePlayer =
    state.status === 'running' &&
    state.me.role === 'player' &&
    !meParticipant?.eliminated;

  const handleCopyLink = async (): Promise<void> => {
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}/tournament/${state.code}`
        : state.code;
    const copied = await copyTextToClipboard(url);
    onCopied(copied ? 'Посилання на турнір скопійовано' : `Код турніру: ${state.code}`);
  };

  return (
    <>
      <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-borderWarm bg-surface/95 px-2.5 backdrop-blur-sm sm:h-16 sm:px-5">
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            aria-label="На головну"
            title="Вийти з турніру"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-textPrimary transition hover:bg-table active:scale-95"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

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
                {formatTournamentBestOfUk(state.bestOf)}
              </span>
              {modeBadges.slice(0, 2).map((badge) => (
                <span
                  key={badge}
                  className="hidden shrink-0 rounded-lg border border-olive/35 bg-felt px-2 py-0.5 text-[11px] font-semibold text-olive md:inline-flex"
                >
                  {badge}
                </span>
              ))}
            </div>
          </div>
        </div>

        {activeMatchRoom && !isBracketOverlayOpen && (
          <div className="flex shrink-0 items-center">
            <TurnTimerBadge roomState={activeMatchRoom} />
          </div>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2">
          {state.status !== 'lobby' && (
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              title="Скопіювати посилання на турнір"
              className="hidden items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-2.5 py-1.5 text-xs font-semibold tracking-wider text-textPrimary transition hover:bg-table md:inline-flex"
            >
              <span>{state.code}</span>
              <Copy className="h-3.5 w-3.5 text-textMuted" />
            </button>
          )}

          {showBracketToggle && (
            <button
              type="button"
              onClick={onToggleBracketOverlay}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-3 text-xs font-semibold text-textPrimary transition hover:bg-table active:scale-95"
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-borderWarm bg-canvas text-textMuted transition hover:bg-table hover:text-textPrimary active:scale-95"
          >
            <BookOpen className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Увімкнути звук' : 'Вимкнути звук'}
            title={isMuted ? 'Увімкнути звук' : 'Вимкнути звук'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-borderWarm bg-canvas text-textMuted transition hover:bg-table hover:text-textPrimary active:scale-95"
          >
            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <AppearancePopover />
        </div>
      </header>

      {confirmOpen && (
        <LeaveConfirmDialog
          isActivePlayer={isActivePlayer}
          isLobby={state.status === 'lobby'}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            onLeave();
          }}
        />
      )}
    </>
  );
}
