'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Compass,
  Flag,
  Globe2,
  Heart,
  Infinity as InfinityIcon,
  MapPin,
  Send,
  Sparkles,
} from 'lucide-react';
import type { CitiesView } from '@boardgame/shared';
import type { GameTableSlotProps } from '@/components/games/GameTableSlot';
import { playGameEndFanfare, playWoodMove } from '@/lib/sound';

function highlightCityEdges(nameUk: string, nextLetter: string): {
  first: string;
  middle: string;
  highlighted: string;
  tail: string;
} {
  const chars = Array.from(nameUk);
  if (chars.length <= 1) {
    return { first: nameUk, middle: '', highlighted: '', tail: '' };
  }
  const first = chars[0] ?? '';
  let targetIdx = -1;
  const upperNext = nextLetter.toUpperCase();
  for (let i = chars.length - 1; i >= 1; i -= 1) {
    const ch = (chars[i] ?? '').toUpperCase().replace('Ґ', 'Г');
    if (ch === upperNext) {
      targetIdx = i;
      break;
    }
  }
  if (targetIdx < 1) {
    return { first, middle: chars.slice(1).join(''), highlighted: '', tail: '' };
  }
  return {
    first,
    middle: chars.slice(1, targetIdx).join(''),
    highlighted: chars[targetIdx] ?? '',
    tail: chars.slice(targetIdx + 1).join(''),
  };
}

export function CitiesTable({ roomState, onMove, isMuted }: GameTableSlotProps) {
  const view = roomState.gameView as CitiesView | null;
  const [cityInput, setCityInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const prevHistoryLenRef = useRef<number>(view?.history.length ?? 0);
  const prevFinishedRef = useRef<boolean>(Boolean(view?.result));

  useEffect(() => {
    if (!view) return;
    if (view.history.length > prevHistoryLenRef.current) {
      if (!isMuted) {
        playWoodMove();
      }
      setFeedbackError(null);
    }
    prevHistoryLenRef.current = view.history.length;

    const isFinished = Boolean(view.result);
    if (isFinished && !prevFinishedRef.current && !isMuted) {
      playGameEndFanfare();
    }
    prevFinishedRef.current = isFinished;
  }, [view, isMuted]);

  useEffect(() => {
    if (view?.isMyTurn && !view.result) {
      inputRef.current?.focus();
    }
  }, [view?.isMyTurn, view?.requiredLetter, view?.result]);

  const reversedHistory = useMemo(
    () => (view ? [...view.history].reverse() : []),
    [view],
  );

  if (!view) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-sm text-textMuted">
        Завантаження гри «Міста»…
      </div>
    );
  }

  const lastCity = view.history[view.history.length - 1] ?? null;
  const activePlayer = view.players.find((p) => p.id === view.activePlayerId) ?? null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = cityInput.trim();
    if (!trimmed || submitting || !view.isMyTurn || view.result) {
      return;
    }
    setSubmitting(true);
    setFeedbackError(null);
    const ack = await onMove({ type: 'submit_city', name: trimmed });
    setSubmitting(false);
    if (ack.ok) {
      setCityInput('');
      inputRef.current?.focus();
    } else {
      setFeedbackError(ack.errorUk ?? 'Не вдалося зарахувати місто');
    }
  };

  const handlePass = async () => {
    if (submitting || !view.isMyTurn || view.result) {
      return;
    }
    setSubmitting(true);
    setFeedbackError(null);
    const ack = await onMove({ type: 'pass' });
    setSubmitting(false);
    if (!ack.ok) {
      setFeedbackError(ack.errorUk ?? 'Не вдалося пропустити хід');
    }
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-1 flex-col gap-3 px-2 py-2 sm:gap-4 sm:px-4 sm:py-3">
      {/* Панель учасників і статусу бази */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-borderWarm bg-surface/90 px-3 py-2.5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          {view.players.map((player) => {
            const isActive = player.id === view.activePlayerId && !view.result;
            const isMe = player.id === view.myPlayerId;
            return (
              <div
                key={player.id}
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs transition sm:text-sm ${
                  player.eliminated
                    ? 'border-borderWarm/60 bg-canvas/50 text-textMuted opacity-55 line-through'
                    : isActive
                      ? 'border-terracotta bg-terracotta/12 font-semibold text-textPrimary shadow-xs'
                      : 'border-borderWarm bg-canvas/80 text-textPrimary'
                }`}
              >
                <span className="max-w-[110px] truncate">
                  {player.nickname}
                  {isMe ? ' (ви)' : ''}
                </span>
                <span className="rounded-md bg-table px-1.5 py-0.5 text-[11px] font-bold text-textPrimary">
                  {player.score}
                </span>
                {view.config.lives > 0 && (
                  <span
                    className="inline-flex items-center gap-0.5 text-terracotta"
                    aria-label={`Життів: ${player.livesLeft}`}
                  >
                    {Array.from({ length: view.config.lives }).map((_, idx) => (
                      <Heart
                        key={idx}
                        className={`h-3.5 w-3.5 ${
                          idx < player.livesLeft
                            ? 'fill-terracotta text-terracotta'
                            : 'text-borderWarm'
                        }`}
                      />
                    ))}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-textMuted">
          {view.config.lives === 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-borderWarm bg-canvas px-2 py-1 font-medium">
              <InfinityIcon className="h-3.5 w-3.5 text-terracotta" />
              Безкінечний
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-lg border border-borderWarm bg-canvas px-2 py-1 font-medium">
            <Globe2 className="h-3.5 w-3.5 text-olive" />
            {view.config.scope === 'ukraine' ? 'Тільки Україна' : 'Увесь світ'}
          </span>
          <span className="hidden items-center gap-1 rounded-lg border border-borderWarm bg-canvas px-2 py-1 sm:inline-flex">
            <MapPin className="h-3.5 w-3.5 text-terracotta" />
            У базі: {view.dictionarySize.toLocaleString('uk-UA')}
          </span>
        </div>
      </div>

      {/* Центральна картка активної літери + останнього міста */}
      <div className="grid gap-3 rounded-2xl border border-borderWarm bg-surface p-4 shadow-sm sm:grid-cols-[auto_1fr] sm:items-center sm:gap-5 sm:p-5">
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-terracotta/40 bg-canvas px-6 py-4 text-center">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-textMuted">
            {view.requiredLetter ? 'Наступна літера' : 'Початкова літера'}
          </span>
          <span className="mt-1 font-serif text-5xl font-bold leading-none text-terracotta sm:text-6xl">
            {view.requiredLetter ?? '★'}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {lastCity ? (
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-xs font-medium text-textMuted">Останнє місто:</span>
              <span className="font-serif text-xl font-bold text-textPrimary sm:text-2xl">
                {(() => {
                  const parts = highlightCityEdges(lastCity.nameUk, lastCity.nextLetter);
                  return (
                    <>
                      <span className="text-olive">{parts.first}</span>
                      {parts.middle}
                      <span className="rounded bg-terracotta/15 px-0.5 text-terracotta">
                        {parts.highlighted}
                      </span>
                      <span className="text-textMuted/70">{parts.tail}</span>
                    </>
                  );
                })()}
              </span>
              <span className="rounded-md border border-borderWarm bg-canvas px-1.5 py-0.5 text-[11px] font-semibold text-textMuted">
                {lastCity.countryCode}
              </span>
              <span className="text-xs text-textMuted">· {lastCity.playerNickname}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-textMuted">
              <Compass className="h-4 w-4 shrink-0 text-olive" />
              <span>Назвіть будь-яке місто, щоб розпочати географічний ланцюжок!</span>
            </div>
          )}

          {!view.result && activePlayer && (
            <p className="text-sm text-textPrimary">
              {view.isMyTurn ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-terracotta">
                  <Sparkles className="h-4 w-4" />
                  Ваш хід!{' '}
                  {view.requiredLetter
                    ? `Введіть місто на літеру «${view.requiredLetter}».`
                    : 'Введіть будь-яке місто.'}
                </span>
              ) : (
                <span className="text-textMuted">
                  Зараз думає <strong className="text-textPrimary">{activePlayer.nickname}</strong>…
                </span>
              )}
            </p>
          )}
        </div>
      </div>

      {/* Ланцюжок історії міст */}
      <div className="flex min-h-[160px] flex-1 flex-col overflow-hidden rounded-2xl border border-borderWarm bg-table/60">
        <div className="flex items-center justify-between border-b border-borderWarm/70 px-3.5 py-2 text-xs font-semibold text-textMuted">
          <span>Ланцюжок міст</span>
          <span>Усього: {view.totalCitiesNamed}</span>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {reversedHistory.length === 0 ? (
            <div className="flex h-full min-h-[110px] items-center justify-center text-center text-sm text-textMuted">
              Тут з’являтимуться всі названі міста цієї партії.
            </div>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {reversedHistory.map((item) => {
                const parts = highlightCityEdges(item.nameUk, item.nextLetter);
                return (
                  <li
                    key={`${item.turnNumber}-${item.id}`}
                    className="flex items-center gap-1.5 rounded-xl border border-borderWarm bg-surface px-3 py-1.5 text-sm shadow-2xs"
                  >
                    <span className="text-[11px] font-semibold text-textMuted">
                      #{item.turnNumber}
                    </span>
                    <span className="font-medium text-textPrimary">
                      <span className="font-bold text-olive">{parts.first}</span>
                      {parts.middle}
                      <span className="font-bold text-terracotta">{parts.highlighted}</span>
                      <span className="text-textMuted">{parts.tail}</span>
                    </span>
                    <span className="rounded bg-canvas px-1 text-[10px] font-semibold text-textMuted">
                      {item.countryCode}
                    </span>
                    <span className="text-[11px] text-textMuted">· {item.playerNickname}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Нижня панель вводу (з урахуванням ReactionBar на мобільних) */}
      <div className="rounded-2xl border border-borderWarm bg-surface p-3 pl-14 shadow-sm sm:p-3.5 sm:pl-3.5">
        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            {view.requiredLetter && (
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 rounded-md bg-terracotta/15 px-2 py-0.5 font-serif text-sm font-bold text-terracotta">
                {view.requiredLetter}
              </span>
            )}
            <input
              ref={inputRef}
              type="text"
              value={cityInput}
              onChange={(e) => {
                setCityInput(e.target.value);
                if (feedbackError) setFeedbackError(null);
              }}
              disabled={!view.isMyTurn || Boolean(view.result) || submitting}
              placeholder={
                view.result
                  ? 'Партію завершено'
                  : view.isMyTurn
                    ? view.requiredLetter
                      ? `Введіть місто на «${view.requiredLetter}»…`
                      : 'Введіть будь-яке місто…'
                    : 'Очікуйте свого ходу…'
              }
              autoComplete="off"
              className={`w-full rounded-xl border border-borderWarm bg-canvas py-2.5 pr-3 text-sm text-textPrimary placeholder:text-textMuted focus:border-terracotta focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
                view.requiredLetter ? 'pl-12' : 'pl-3.5'
              }`}
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!view.isMyTurn || Boolean(view.result) || submitting || !cityInput.trim()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-terracotta px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial"
            >
              <Send className="h-4 w-4" />
              Назвати
            </button>

            <button
              type="button"
              onClick={() => void handlePass()}
              disabled={!view.isMyTurn || Boolean(view.result) || submitting}
              title={view.config.lives === 0 ? 'Пропустити хід' : 'Пропустити хід (згорить 1 життя)'}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-borderWarm bg-canvas px-3.5 py-2.5 text-sm font-medium text-textMuted transition hover:border-terracotta/50 hover:text-terracotta disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Flag className="h-4 w-4" />
              <span className="hidden sm:inline">
                {view.config.lives === 0 ? 'Пас' : 'Пас (−1 життя)'}
              </span>
              <span className="sm:hidden">Пас</span>
            </button>
          </div>
        </form>

        {feedbackError && (
          <div
            role="alert"
            className="mt-2 flex items-start gap-1.5 rounded-xl border border-terracotta/30 bg-terracotta/10 px-3 py-2 text-xs font-medium text-terracotta"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{feedbackError}</span>
          </div>
        )}
      </div>
    </div>
  );
}
