'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { NEW_YEAR_THEME_ENABLED } from '@/lib/seasonalTheme';
import { clearAllShreddedCards, updateShreddedCards } from './petCardShredder';
import { PET_CATALOG, type PetId } from './petCatalog';
import {
  clampPetToBounds,
  createInitialPet,
  resumePetAutoBehavior,
  runPetAdminCommand,
  stepPet,
  triggerPetHappy,
} from './petEngine';
import { drawPetScene, type PetPropSprites } from './petRenderer';
import {
  getPetDrawSize,
  type PetAdminCommand,
  type PetEntity,
  type PetPointerState,
  type PetSnapshot,
  type PetWorldBounds,
} from './petTypes';

function measureWorldBounds(): PetWorldBounds {
  const docEl = document.documentElement;
  const header = document.querySelector('header');
  const headerBottom = header
    ? Math.ceil(header.getBoundingClientRect().bottom + window.scrollY)
    : 80;
  const width = Math.max(window.innerWidth, docEl.clientWidth);
  const height = Math.max(window.innerHeight, docEl.scrollHeight);
  const drawSize = getPetDrawSize(window.innerWidth);

  return {
    width,
    height,
    headerBottom,
    minY: headerBottom + drawSize + 8,
    drawSize,
  };
}

export function usePetCanvas(enableSnapshot: boolean, petId: PetId) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitboxRef = useRef<HTMLButtonElement | null>(null);
  const petRef = useRef<PetEntity | null>(null);
  const spriteRef = useRef<HTMLImageElement | null>(null);
  const propsRef = useRef<PetPropSprites>({
    guitar: null,
    snow: null,
  });
  const pointerRef = useRef<PetPointerState | null>(null);
  const isDarkRef = useRef<boolean>(false);
  const autoBehaviorRef = useRef<boolean>(true);
  const canReadRef = useRef<boolean>(PET_CATALOG[petId].canRead);
  const canShootRef = useRef<boolean>(PET_CATALOG[petId].canShoot);
  const canBowRef = useRef<boolean>(PET_CATALOG[petId].canBow);
  const canPlayGuitarRef = useRef<boolean>(PET_CATALOG[petId].canPlayGuitar);
  const canShredRef = useRef<boolean>(PET_CATALOG[petId].canShred);
  const hasJumpRowRef = useRef<boolean>(PET_CATALOG[petId].hasJumpRow);
  const sitDangleRatioRef = useRef<number>(PET_CATALOG[petId].sitDangleRatio);
  const [snapshot, setSnapshot] = useState<PetSnapshot>({
    behavior: 'idle',
    x: 0,
    y: 0,
    isPerched: false,
    autoBehavior: true,
  });

  useEffect(() => {
    const config = PET_CATALOG[petId];
    canReadRef.current = config.canRead;
    canShootRef.current = config.canShoot;
    canBowRef.current = config.canBow;
    canPlayGuitarRef.current = config.canPlayGuitar;
    canShredRef.current = config.canShred;
    hasJumpRowRef.current = config.hasJumpRow;
    sitDangleRatioRef.current = config.sitDangleRatio;
    const img = new Image();
    img.src = config.spriteSrc;
    spriteRef.current = img;

    const loadProp = (src: string): HTMLImageElement => {
      const p = new Image();
      p.src = src;
      return p;
    };
    propsRef.current = {
      guitar: config.guitarSpriteSrc ? loadProp(config.guitarSpriteSrc) : null,
      snow:
        NEW_YEAR_THEME_ENABLED && config.snowSpriteSrc
          ? loadProp(config.snowSpriteSrc)
          : null,
    };
  }, [petId]);

  useEffect(() => {
    const syncTheme = (): void => {
      isDarkRef.current = document.documentElement.classList.contains('dark');
    };
    syncTheme();

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onPointer = (e: PointerEvent): void => {
      pointerRef.current = {
        x: e.clientX + window.scrollX,
        y: e.clientY + window.scrollY,
        lastMoveMs: performance.now(),
      };
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    let viewportWidth = window.innerWidth;
    let viewportHeight = window.innerHeight;
    let bounds = measureWorldBounds();

    if (!petRef.current) {
      petRef.current = createInitialPet(bounds);
    }

    const syncSize = (): void => {
      viewportWidth = window.innerWidth;
      viewportHeight = window.innerHeight;
      bounds = measureWorldBounds();

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = viewportWidth * dpr;
      canvas.height = viewportHeight * dpr;
      canvas.style.width = `${viewportWidth}px`;
      canvas.style.height = `${viewportHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (petRef.current) {
        clampPetToBounds(petRef.current, bounds);
      }
    };
    syncSize();
    window.addEventListener('resize', syncSize);

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = mediaQuery.matches;
    const onMotionChange = (e: MediaQueryListEvent): void => {
      reducedMotion = e.matches;
    };
    mediaQuery.addEventListener('change', onMotionChange);

    let rafId = 0;
    let lastTime = performance.now();
    let boundsRefreshTimer = 0;

    const loop = (now: number): void => {
      const dtMs = Math.min(now - lastTime, 100);
      lastTime = now;
      boundsRefreshTimer += dtMs;
      if (boundsRefreshTimer >= 500) {
        boundsRefreshTimer = 0;
        bounds = measureWorldBounds();
      }

      const pet = petRef.current;
      if (pet) {
        const scrollX = window.scrollX;
        const scrollY = window.scrollY;
        const clipTop = Math.max(0, bounds.headerBottom - scrollY);

        stepPet(
          pet,
          dtMs,
          bounds,
          pointerRef.current,
          now,
          reducedMotion,
          autoBehaviorRef.current,
          canReadRef.current,
          canShootRef.current,
          canBowRef.current,
          canPlayGuitarRef.current,
          canShredRef.current,
        );
        updateShreddedCards(dtMs);
        drawPetScene(
          ctx,
          {
            viewportWidth,
            viewportHeight,
            scrollX,
            scrollY,
            clipTop,
            drawSize: bounds.drawSize,
          },
          pet,
          spriteRef.current,
          propsRef.current,
          isDarkRef.current,
          hasJumpRowRef.current,
          sitDangleRatioRef.current,
        );

        if (hitboxRef.current) {
          const size = bounds.drawSize;
          const viewX = Math.round(pet.x - scrollX - size / 2);
          const viewY = Math.round(pet.y - scrollY - size);
          const visible =
            viewX + size > 0 &&
            viewX < viewportWidth &&
            viewY + size > clipTop &&
            viewY < viewportHeight;
          hitboxRef.current.style.width = `${size}px`;
          hitboxRef.current.style.height = `${size}px`;
          hitboxRef.current.style.visibility = visible ? 'visible' : 'hidden';
          hitboxRef.current.style.transform = `translate3d(${viewX}px, ${viewY}px, 0)`;
        }
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncSize);
      mediaQuery.removeEventListener('change', onMotionChange);
      clearAllShreddedCards();
    };
  }, []);

  useEffect(() => {
    if (!enableSnapshot) return;
    const interval = window.setInterval(() => {
      const pet = petRef.current;
      if (!pet) return;
      setSnapshot({
        behavior: pet.behavior,
        x: Math.round(pet.x),
        y: Math.round(pet.y),
        isPerched: Boolean(pet.perchedOn),
        autoBehavior: autoBehaviorRef.current,
      });
    }, 220);
    return () => window.clearInterval(interval);
  }, [enableSnapshot]);

  const handlePetClick = useCallback(() => {
    if (petRef.current) {
      triggerPetHappy(petRef.current);
    }
  }, []);

  const triggerAdminCommand = useCallback((command: PetAdminCommand) => {
    const pet = petRef.current;
    if (!pet) return;
    runPetAdminCommand(
      pet,
      command,
      measureWorldBounds(),
      pointerRef.current,
      canReadRef.current,
      canShootRef.current,
      canBowRef.current,
      canPlayGuitarRef.current,
      canShredRef.current,
    );
  }, []);

  const toggleAutoBehavior = useCallback(() => {
    const next = !autoBehaviorRef.current;
    autoBehaviorRef.current = next;
    if (next && petRef.current) {
      resumePetAutoBehavior(petRef.current);
    }
    setSnapshot((prev) => ({ ...prev, autoBehavior: next }));
  }, []);

  return {
    canvasRef,
    hitboxRef,
    snapshot,
    handlePetClick,
    triggerAdminCommand,
    toggleAutoBehavior,
  };
}
