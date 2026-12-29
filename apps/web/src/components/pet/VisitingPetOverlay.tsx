'use client';

import { useCallback, useEffect, useState } from 'react';
import { Cookie, Handshake, Heart, Sparkles, X } from 'lucide-react';
import type { PetVisitEvent } from '@boardgame/shared';
import { PET_CATALOG, type PetId } from './petCatalog';
import {
  getGreetingProfile,
  getPairGreetingSprite,
  type GreetingPhase,
} from './petGreeting';

const VISIT_AUTO_DISMISS_MS = 5 * 60 * 1000;

interface VisitingPetOverlayProps {
  visit: PetVisitEvent;
  hostPetId: PetId;
  hostPetName: string;
  onInteract: (kind: 'pet' | 'play' | 'treat' | 'greet') => void;
  onDismiss: () => void;
}

type InteractionFeedback = {
  text: string;
  emoji: string;
};

const INTERACTION_MESSAGES = {
  pet: (guest: string, host: string): InteractionFeedback => ({
    emoji: '💖',
    text: `${guest} і ${host} муркочуть разом!`,
  }),
  play: (guest: string, host: string): InteractionFeedback => ({
    emoji: '🎉',
    text: `${guest} ганяється за ${host} по всьому екрану!`,
  }),
  treat: (guest: string, host: string): InteractionFeedback => ({
    emoji: '🍪',
    text: `${host} пригостив ${guest} смаколиком!`,
  }),
} as const;

export function VisitingPetOverlay({
  visit,
  hostPetId,
  hostPetName,
  onInteract,
  onDismiss,
}: VisitingPetOverlayProps) {
  const [feedback, setFeedback] = useState<InteractionFeedback | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [phase, setPhase] = useState<GreetingPhase>('approaching');

  const guestConfig = PET_CATALOG[visit.petId as PetId] ?? PET_CATALOG.loon;
  const guestName = visit.petName || guestConfig.nameUk;
  const hostGreeting = getGreetingProfile(hostPetId);
  const greeting = getGreetingProfile(visit.petId);
  const pairSprite = getPairGreetingSprite(hostPetId, visit.petId);
  const [frameIndex, setFrameIndex] = useState<number>(0);

  const playGreetingSequence = useCallback((): void => {
    setPhase('approaching');
    setFrameIndex(0);
    setFeedback({
      emoji: greeting.gestureEmoji,
      text: `${hostPetName} і ${guestName} підходять один до одного...`,
    });
    window.setTimeout(() => {
      setPhase('shake');
      setFrameIndex(1);
      setFeedback({ emoji: greeting.gestureEmoji, text: greeting.lineUk });
      onInteract('greet');
    }, 550);
    window.setTimeout(() => {
      setFrameIndex(2);
    }, 1_000);
    window.setTimeout(() => {
      setPhase('jump');
      setFrameIndex(3);
    }, 1_450);
    window.setTimeout(() => {
      setPhase('idle');
      setFrameIndex(0);
    }, 2_050);
    window.setTimeout(() => {
      setFeedback(null);
    }, 3_400);
  }, [greeting.gestureEmoji, greeting.lineUk, guestName, hostPetName, onInteract]);

  useEffect(() => {
    playGreetingSequence();
    const timer = window.setTimeout(() => {
      setIsLeaving(true);
      window.setTimeout(onDismiss, 320);
    }, VISIT_AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visit.visitId, onDismiss]);

  const handleAction = (kind: 'pet' | 'play' | 'treat'): void => {
    setFeedback(INTERACTION_MESSAGES[kind](guestName, hostPetName));
    setPhase(kind === 'play' ? 'jump' : 'shake');
    setFrameIndex(kind === 'play' ? 3 : 2);
    onInteract(kind);
    window.setTimeout(() => {
      setPhase('idle');
      setFrameIndex(0);
    }, 750);
    window.setTimeout(() => setFeedback(null), 3_200);
  };

  const handleClose = (): void => {
    setIsLeaving(true);
    window.setTimeout(onDismiss, 260);
  };

  const spritePosX = `${(frameIndex / 3) * 100}%`;

  const hostTransform =
    phase === 'approaching'
      ? '-translate-x-4'
      : phase === 'shake'
        ? 'translate-x-1'
        : phase === 'jump'
          ? '-translate-y-1.5'
          : 'translate-x-0';

  const guestTransform =
    phase === 'approaching'
      ? 'translate-x-4 scale-x-[-1]'
      : phase === 'shake'
        ? '-translate-x-1 scale-x-[-1]'
        : phase === 'jump'
          ? '-translate-y-1.5 scale-x-[-1]'
          : 'translate-x-0 scale-x-[-1]';

  return (
    <div
      data-pet-ui="true"
      aria-live="polite"
      className={`pointer-events-auto fixed bottom-4 left-4 z-50 flex w-[min(20rem,calc(100vw-2rem))] flex-col gap-2 rounded-2xl border border-terracotta/35 bg-surface/95 p-3 shadow-xl backdrop-blur-xs transition-all duration-300 ${
        isLeaving ? '-translate-x-10 opacity-0' : 'translate-x-0 opacity-100'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-textPrimary">
            В гостях: {guestName}
          </p>
          <p className="truncate text-[11px] text-textMuted">
            від {visit.fromNickname} · {greeting.gestureLabelUk}
          </p>
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Провести гостя"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-textMuted transition hover:bg-canvas hover:text-textPrimary"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Сцена зустрічі двох петів: спільний парний спрайт або 2 окремі greet.png */}
      <div className="relative flex h-24 items-end justify-center gap-1 overflow-hidden rounded-xl border border-borderWarm bg-canvas/80 px-2 pb-1">
        {pairSprite ? (
          <div
            role="img"
            aria-label={`${hostPetName} і ${guestName}`}
            style={{
              backgroundImage: `url(${pairSprite.src})`,
              backgroundSize: '400% 100%',
              backgroundPosition: `${spritePosX} 0%`,
              backgroundRepeat: 'no-repeat',
            }}
            className={`h-22 w-36 shrink-0 transition-transform duration-300 [image-rendering:pixelated] ${
              pairSprite.flip ? 'scale-x-[-1]' : ''
            }`}
          />
        ) : (
          <>
            <div
              role="img"
              aria-label={hostPetName}
              style={{
                backgroundImage: `url(${hostGreeting.greetSpriteSrc})`,
                backgroundSize: '400% 100%',
                backgroundPosition: `${spritePosX} 0%`,
                backgroundRepeat: 'no-repeat',
              }}
              className={`h-20 w-20 shrink-0 transition-transform duration-500 ease-out [image-rendering:pixelated] ${hostTransform}`}
            />
            {(phase === 'shake' || phase === 'jump') && (
              <span
                className="pointer-events-none absolute top-1.5 text-base transition-all duration-300"
                aria-hidden="true"
              >
                {feedback?.emoji ?? greeting.gestureEmoji}
              </span>
            )}
            <div
              role="img"
              aria-label={guestName}
              style={{
                backgroundImage: `url(${greeting.greetSpriteSrc})`,
                backgroundSize: '400% 100%',
                backgroundPosition: `${spritePosX} 0%`,
                backgroundRepeat: 'no-repeat',
              }}
              className={`h-20 w-20 shrink-0 transition-transform duration-500 ease-out [image-rendering:pixelated] ${guestTransform}`}
            />
          </>
        )}
      </div>

      <p className="rounded-xl border border-borderWarm/70 bg-canvas/70 px-2.5 py-1.5 text-[11px] text-textPrimary">
        {feedback ? feedback.text : `Привіт! ${guestName} забіг у гості до ${hostPetName}.`}
      </p>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={playGreetingSequence}
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-borderWarm bg-canvas px-2 py-1.5 text-[11px] font-semibold text-textPrimary transition hover:border-terracotta/50 hover:text-terracotta"
        >
          <Handshake className="h-3 w-3 text-terracotta" />
          Привітатись
        </button>
        <button
          type="button"
          onClick={() => handleAction('pet')}
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-borderWarm bg-canvas px-2 py-1.5 text-[11px] font-semibold text-textPrimary transition hover:border-terracotta/50 hover:text-terracotta"
        >
          <Heart className="h-3 w-3 text-terracotta" />
          Погладити
        </button>
        <button
          type="button"
          onClick={() => handleAction('play')}
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-borderWarm bg-canvas px-2 py-1.5 text-[11px] font-semibold text-textPrimary transition hover:border-olive/50 hover:text-olive"
        >
          <Sparkles className="h-3 w-3 text-olive" />
          Погратися
        </button>
        <button
          type="button"
          onClick={() => handleAction('treat')}
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-borderWarm bg-canvas px-2 py-1.5 text-[11px] font-semibold text-textPrimary transition hover:border-terracotta/50 hover:text-terracotta"
        >
          <Cookie className="h-3 w-3 text-amber-600 dark:text-amber-400" />
          Пригостити
        </button>
      </div>
    </div>
  );
}
