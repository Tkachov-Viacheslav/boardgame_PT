import { beforeEach, describe, expect, it } from 'vitest';
import { PET_CATALOG, PET_CATALOG_ORDER } from '@/components/pet/petCatalog';
import { createInitialPet } from '@/components/pet/petEngine';
import { startSnowPlay } from '@/components/pet/petBehaviors';
import {
  MONEY_DURATION_MS,
  releaseActiveThrone,
  startRoyalThrone,
  startThrowMoney,
  stepRoyalThrone,
  stepThrowMoney,
  THRONE_APPEAR_MS,
  THRONE_DISMOUNT_MS,
  THRONE_FADE_MS,
  THRONE_MOUNT_MS,
  THRONE_SIT_MS,
  updateFadingThrone,
} from '@/components/pet/petRoyalActions';
import { pickRoyalActionSpeech } from '@/components/pet/petSpeech';
import { stepSnowPlay } from '@/components/pet/petSteps';
import type { PetWorldBounds } from '@/components/pet/petTypes';

const TEST_BOUNDS: PetWorldBounds = {
  width: 1280,
  height: 900,
  headerBottom: 72,
  minY: 186,
  drawSize: 106,
};

describe('pet new behaviors & snow animations', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'window', {
      value: {
        innerWidth: 1280,
        innerHeight: 900,
        scrollX: 0,
        scrollY: 0,
      },
      configurable: true,
      writable: true,
    });
  });

  it('enables money throwing and royal throne exclusively for royal-owl', () => {
    for (const petId of PET_CATALOG_ORDER) {
      const entry = PET_CATALOG[petId];
      if (petId === 'royal-owl') {
        expect(entry.canThrowMoney).toBe(true);
        expect(entry.canSitThrone).toBe(true);
        expect(entry.moneySpriteSrc).toContain('/pet/royal-owl/money.png');
        expect(entry.throneSpriteSrc).toContain('/pet/royal-owl/throne.png');
      } else {
        expect(entry.canThrowMoney).toBe(false);
        expect(entry.canSitThrone).toBe(false);
      }
    }
    expect(pickRoyalActionSpeech('money').length).toBeGreaterThan(3);
    expect(pickRoyalActionSpeech('throne').length).toBeGreaterThan(3);
  });

  it('makes horse kick snow backward with hind legs without jumping up', () => {
    const pet = createInitialPet(TEST_BOUNDS);
    pet.x = 500;
    pet.y = 700;
    pet.facing = 'right';
    startSnowPlay(pet, TEST_BOUNDS.drawSize);
    pet.particles = [];

    stepSnowPlay(pet, 'horse', 200, TEST_BOUNDS);

    expect(pet.y).toBeGreaterThanOrEqual(697);
    expect(pet.particles.length).toBeGreaterThan(0);
    for (const p of pet.particles) {
      expect(p.kind).toBe('snow');
      expect(p.x).toBeLessThan(pet.x);
      expect(p.vx).toBeLessThan(0);
    }
  });

  it('keeps snowy-owl and royal-owl crouched low while digging snow with wings', () => {
    for (const owlId of ['snowy-owl', 'royal-owl'] as const) {
      const pet = createInitialPet(TEST_BOUNDS);
      pet.x = 520;
      pet.y = 720;
      startSnowPlay(pet, TEST_BOUNDS.drawSize);

      for (let t = 0; t < 6; t++) {
        stepSnowPlay(pet, owlId, 140, TEST_BOUNDS);
        expect(pet.y).toBeGreaterThanOrEqual(718);
      }
    }
  });

  it('cycles 6 money frames and spawns coin and bill particles for royal-owl', () => {
    const pet = createInitialPet(TEST_BOUNDS);
    startThrowMoney(pet, TEST_BOUNDS.drawSize, true);
    expect(pet.behavior).toBe('throwMoney');
    expect(pet.speech?.text.length).toBeGreaterThan(0);

    const seenFrames = new Set<number>([pet.frameIndex]);
    for (let elapsed = 0; elapsed < MONEY_DURATION_MS + 120; elapsed += 180) {
      stepThrowMoney(pet, 180, TEST_BOUNDS);
      if (pet.behavior === 'throwMoney') {
        seenFrames.add(pet.frameIndex);
      }
    }

    expect(seenFrames.size).toBeGreaterThanOrEqual(5);
    expect(pet.particles.some((p) => p.kind === 'coin')).toBe(true);
    expect(pet.particles.some((p) => p.kind === 'bill')).toBe(true);
    expect(pet.behavior).toBe('idle');
  });

  it('runs full 8-frame royal throne lifecycle from appearance to fading', () => {
    const pet = createInitialPet(TEST_BOUNDS);
    pet.x = 420;
    pet.y = 700;

    startRoyalThrone(pet, TEST_BOUNDS);
    expect(pet.behavior).toBe('throne');
    expect(pet.throne?.phase).toBe('appearing');
    expect(pet.throne?.frameIndex).toBe(0);

    stepRoyalThrone(pet, THRONE_APPEAR_MS + 10, TEST_BOUNDS, true);
    expect(pet.throne?.phase).toBe('approaching');

    for (let i = 0; i < 40 && pet.throne?.phase === 'approaching'; i++) {
      stepRoyalThrone(pet, 120, TEST_BOUNDS, true);
    }
    expect(pet.throne?.phase).toBe('mounting');

    const seenThroneFrames = new Set<number>([0]);
    let safety = 0;
    while (pet.throne?.phase === 'mounting' && safety++ < 20) {
      seenThroneFrames.add(pet.throne.frameIndex);
      stepRoyalThrone(pet, 200, TEST_BOUNDS, true);
    }
    expect(pet.throne?.phase).toBe('sitting');

    safety = 0;
    while (pet.throne?.phase === 'sitting' && safety++ < 30) {
      seenThroneFrames.add(pet.throne.frameIndex);
      stepRoyalThrone(pet, 300, TEST_BOUNDS, true);
    }
    expect(pet.throne?.phase).toBe('dismounting');
    seenThroneFrames.add(pet.throne?.frameIndex ?? 0);

    stepRoyalThrone(pet, THRONE_DISMOUNT_MS + 20, TEST_BOUNDS, true);
    expect(pet.behavior).toBe('idle');
    expect(pet.throne?.phase).toBe('fading');

    updateFadingThrone(pet, THRONE_FADE_MS + 20);
    expect(pet.throne).toBeNull();
    expect(seenThroneFrames.has(1)).toBe(true);
    expect(seenThroneFrames.has(4)).toBe(true);
    expect(seenThroneFrames.has(7)).toBe(true);
  });

  it('gracefully fades throne if interrupted mid-sit', () => {
    const pet = createInitialPet(TEST_BOUNDS);
    startRoyalThrone(pet, TEST_BOUNDS);
    releaseActiveThrone(pet);
    expect(pet.throne?.phase).toBe('fading');
    updateFadingThrone(pet, THRONE_FADE_MS + 10);
    expect(pet.throne).toBeNull();
  });
});
