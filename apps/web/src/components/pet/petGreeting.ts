import type { PetId } from './petCatalog';

export type GreetingPhase = 'approaching' | 'shake' | 'jump' | 'idle';

export interface PetGreetingProfile {
  gestureLabelUk: string;
  gestureEmoji: string;
  lineUk: string;
  /** Шлях до опційного спрайтшита привітання (якщо буде додано). */
  greetSpriteSrc: string;
}

export const PET_GREETING_PROFILES: Record<PetId, PetGreetingProfile> = {
  'snowy-owl': {
    gestureLabelUk: 'Крила вгору',
    gestureEmoji: '🪽',
    lineUk: 'Легкий помах крилами й стрибок!',
    greetSpriteSrc: '/pet/snowy-owl/greet.png',
  },
  'royal-owl': {
    gestureLabelUk: 'Королівський салют',
    gestureEmoji: '👑',
    lineUk: 'Величний помах крилом!',
    greetSpriteSrc: '/pet/royal-owl/greet.png',
  },
  beaver: {
    gestureLabelUk: 'Дай лапу',
    gestureEmoji: '🪵',
    lineUk: 'Міцний бобрячий ляпас лапою!',
    greetSpriteSrc: '/pet/beaver/greet.png',
  },
  horse: {
    gestureLabelUk: 'Копито до копита',
    gestureEmoji: '🐴',
    lineUk: 'Дзвінке «тук-тук» копитами!',
    greetSpriteSrc: '/pet/horse/greet.png',
  },
  cat: {
    gestureLabelUk: 'Пʼять лапою',
    gestureEmoji: '🐾',
    lineUk: 'Мʼякий «пʼять» і радісне «мяу»!',
    greetSpriteSrc: '/pet/cat/greet.png',
  },
  capybara: {
    gestureLabelUk: 'Чіл-привіт',
    gestureEmoji: '🍊',
    lineUk: 'Спокійний буп носиком і лапою.',
    greetSpriteSrc: '/pet/capybara/greet.png',
  },
  loon: {
    gestureLabelUk: 'Крило до крила',
    gestureEmoji: '🌊',
    lineUk: 'Бризковий помах крилами!',
    greetSpriteSrc: '/pet/loon/greet.png',
  },
};

export function getGreetingProfile(petId: string): PetGreetingProfile {
  return PET_GREETING_PROFILES[petId as PetId] ?? PET_GREETING_PROFILES.loon;
}

/** Список уже готових спільних парних спрайтів (ключ `petA__petB`, де petA <= petB). */
const AVAILABLE_PAIR_SPRITES = new Set<string>([
  'beaver__cat',
  'royal-owl__snowy-owl',
]);

export interface PairGreetingSprite {
  src: string;
  flip: boolean;
}

export function getPairGreetingSprite(
  hostPetId: string,
  guestPetId: string,
): PairGreetingSprite | null {
  const [first, second] =
    hostPetId <= guestPetId ? [hostPetId, guestPetId] : [guestPetId, hostPetId];
  const key = `${first}__${second}`;
  if (!AVAILABLE_PAIR_SPRITES.has(key)) return null;
  return {
    src: `/pet/pairs/${key}.png`,
    flip: hostPetId !== first,
  };
}
