'use client';

import { Heart, Layers, Vote } from 'lucide-react';
import type { SmishnoMove, SmishnoView } from '@boardgame/shared';
import { BlackCardView, WhiteCardView } from './SmishnoCardViews';
import { SmishnoWinnerShowcase } from './SmishnoWinnerShowcase';

function getClassicStatusTitle(view: SmishnoView, hostName: string): string {
  switch (view.phase) {
    case 'draw_black':
      return view.canDrawBlack
        ? 'Ваша черга витягнути чорну картку на стіл!'
        : `Ведучий ${hostName} тягне нову чорну картку…`;
    case 'submitting': {
      const total = view.players.filter((p) => p.needsToSubmit).length;
      const done = view.players.filter((p) => p.needsToSubmit && p.hasSubmitted).length;
      return `Гравці обирають білу картку (${done}/${total})`;
    }
    case 'revealing':
      return view.canRevealEntry
        ? 'Натискайте на закриті білі картки, щоб відкрити їх по черзі'
        : `Ведучий ${hostName} по черзі відкриває відповіді…`;
    case 'voting':
      return view.voteRound > 1
        ? 'Переголосування між лідерами!'
        : 'Голосування: оберіть найсмішніший варіант';
    case 'round_result':
    case 'finished':
      return view.lastRoundSummary?.resolutionUk ?? 'Підсумок раунду';
    default:
      return '';
  }
}

export function SmishnoClassicStage({
  view,
  selectedVoteId,
  isBusy,
  onSelectVote,
  onAction,
}: {
  view: SmishnoView;
  selectedVoteId: string | null;
  isBusy: boolean;
  onSelectVote: (entryId: string) => void;
  onAction: (move: SmishnoMove) => void;
}): JSX.Element {
  const hostName = view.players.find((p) => p.id === view.hostPlayerId)?.nickname ?? 'Ведучий';
  const statusTitle = getClassicStatusTitle(view, hostName);
  const needsBottomPad = view.myHand.length === 0 ? 'pb-16 sm:pb-5' : 'pb-4';

  if (view.phase === 'draw_black') {
    return (
      <div className={`mx-auto flex w-full max-w-2xl flex-col items-center gap-5 ${needsBottomPad}`}>
        {view.diceNoticeUk && (
          <div className="rounded-xl border border-olive/35 bg-felt/60 px-4 py-2 text-center text-xs font-semibold text-olive dark:text-[#A9C79F] sm:text-sm">
            {view.diceNoticeUk}
          </div>
        )}
        <div className="text-center">
          <h3 className="font-serif text-xl font-semibold text-textPrimary sm:text-2xl">
            {statusTitle}
          </h3>
          <p className="mt-1 text-xs text-textMuted sm:text-sm">
            У чорній колоді залишилось {view.blackDeckRemaining} карток
          </p>
        </div>

        <button
          type="button"
          disabled={!view.canDrawBlack || isBusy}
          onClick={() => onAction({ type: 'draw_black' })}
          className="group relative flex h-52 w-44 flex-col items-center justify-center rounded-3xl border-2 border-[#594739] bg-[#1F1A17] p-5 text-center text-[#FFFDF8] shadow-[0_18px_36px_-12px_rgba(24,18,14,0.65)] transition enabled:cursor-pointer enabled:hover:-translate-y-1.5 enabled:border-terracotta disabled:opacity-85 dark:border-[#6B5848] dark:shadow-[0_18px_36px_-10px_rgba(0,0,0,0.75)]"
        >
          <Heart className="h-9 w-9 fill-terracotta text-terracotta transition-transform group-enabled:group-hover:scale-110" />
          <span className="mt-3 font-serif text-base font-semibold">
            {view.canDrawBlack ? 'Витягнути картку' : 'Колода чорних карток'}
          </span>
          <span className="mt-1 inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-bold text-[#EFE3CE]">
            <Layers className="h-3 w-3" />
            {view.blackDeckRemaining}
          </span>
        </button>
      </div>
    );
  }

  if ((view.phase === 'round_result' || view.phase === 'finished') && view.lastRoundSummary) {
    return (
      <div className={`mx-auto flex w-full max-w-5xl flex-col gap-5 ${needsBottomPad}`}>
        <SmishnoWinnerShowcase
          summary={view.lastRoundSummary}
          canNextRound={view.canNextRound}
          isFinished={view.phase === 'finished'}
          isBusy={isBusy}
          onNextRound={() => onAction({ type: 'next_round' })}
        />

        <div className="rounded-3xl border border-borderWarm bg-surface/80 p-3.5 sm:p-5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-textMuted">
            Усі відповіді раунду
          </h4>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {view.tableEntries.map((entry) => (
              <WhiteCardView
                key={entry.entryId}
                card={entry.card}
                revealed={entry.revealed}
                selected={view.myVotedEntryId === entry.entryId}
                isMine={entry.isMine}
                isWinner={entry.isWinner}
                authorNickname={entry.authorNickname}
                voteCount={entry.voteCount}
                disabled
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`mx-auto flex w-full max-w-5xl flex-col gap-3 sm:gap-4 ${needsBottomPad}`}>
      <div className="flex flex-col items-center gap-3 sm:gap-4 lg:flex-row lg:items-stretch">
        {view.currentBlackCard && (
          <div className="w-full max-w-sm shrink-0">
            <BlackCardView
              text={view.currentBlackCard.text}
              roundNumber={view.roundNumber}
              remainingCount={view.blackDeckRemaining}
            />
          </div>
        )}

        <div className="flex flex-1 flex-col justify-between gap-3 rounded-3xl border border-borderWarm bg-surface/80 p-3.5 sm:p-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-lg font-semibold text-textPrimary sm:text-xl">
                {statusTitle}
              </h3>
              {view.voteNoticeUk && view.phase === 'voting' && (
                <span className="rounded-lg bg-terracotta/12 px-2.5 py-1 text-xs font-bold text-terracotta">
                  {view.voteNoticeUk}
                </span>
              )}
            </div>

            {view.phase === 'submitting' ? (
              <p className="mt-3 text-sm text-textMuted">
                {view.canSubmitWhite
                  ? 'Оберіть найсмішнішу білу картку у своїй руці нижче та натисніть «Подати обрану картку».'
                  : view.mySubmittedCardId
                    ? 'Ваша відповідь уже на столі сорочкою догори. Чекаємо інших гравців…'
                    : 'Очікуємо відповіді інших гравців…'}
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {view.tableEntries.map((entry) => {
                  const canRevealThis = view.canRevealEntry && !entry.revealed;
                  const canVoteThis =
                    view.canCastVote && entry.isCandidate && !entry.isMine;
                  const dimmed =
                    view.phase === 'voting' && (!entry.isCandidate || entry.isMine);

                  if ((view.phase === 'round_result' || view.phase === 'finished') && view.lastRoundSummary) {
    return (
      <div className={`mx-auto flex w-full max-w-5xl flex-col gap-5 ${needsBottomPad}`}>
        <SmishnoWinnerShowcase
          summary={view.lastRoundSummary}
          canNextRound={view.canNextRound}
          isFinished={view.phase === 'finished'}
          isBusy={isBusy}
          onNextRound={() => onAction({ type: 'next_round' })}
        />

        <div className="rounded-3xl border border-borderWarm bg-surface/80 p-3.5 sm:p-5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-textMuted">
            Усі відповіді раунду
          </h4>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {view.tableEntries.map((entry) => (
              <WhiteCardView
                key={entry.entryId}
                card={entry.card}
                revealed={entry.revealed}
                selected={view.myVotedEntryId === entry.entryId}
                isMine={entry.isMine}
                isWinner={entry.isWinner}
                authorNickname={entry.authorNickname}
                voteCount={entry.voteCount}
                disabled
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
                    <WhiteCardView
                      key={entry.entryId}
                      card={entry.card}
                      revealed={entry.revealed}
                      focused={view.focusedEntryId === entry.entryId}
                      selected={
                        (view.phase === 'voting' && selectedVoteId === entry.entryId) ||
                        view.myVotedEntryId === entry.entryId
                      }
                      isMine={entry.isMine}
                      isWinner={entry.isWinner}
                      dimmed={dimmed}
                      authorNickname={entry.authorNickname}
                      voteCount={entry.voteCount}
                      disabled={isBusy || (!canRevealThis && !canVoteThis)}
                      actionHintUk={
                        canRevealThis
                          ? 'Натисніть, щоб відкрити'
                          : entry.isMine && view.phase === 'voting'
                            ? 'За свою голосувати не можна'
                            : canVoteThis
                              ? 'Натисніть, щоб обрати'
                              : undefined
                      }
                      onClick={
                        canRevealThis
                          ? () => onAction({ type: 'reveal_entry', entryId: entry.entryId })
                          : canVoteThis
                            ? () => onSelectVote(entry.entryId)
                            : undefined
                      }
                    />
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {view.canCastVote && (
              <button
                type="button"
                disabled={!selectedVoteId || isBusy}
                onClick={() => selectedVoteId && onAction({ type: 'cast_vote', entryId: selectedVoteId })}
                className="inline-flex items-center gap-2 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-bold text-onAccent shadow-sm transition hover:bg-terracottaHover disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Vote className="h-4 w-4" />
                {selectedVoteId ? 'Проголосувати' : 'Оберіть картку вище'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
