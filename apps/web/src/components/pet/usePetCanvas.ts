'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { NEW_YEAR_THEME_ENABLED } from '@/lib/seasonalTheme';
import { clearAllGnawedCards, updateGnawedCards } from './petCardGnawer';
import { clearAllShreddedCards, updateShreddedCards } from './petCardShredder';
import { PET_CATALOG, type PetId } from './petCatalog';
import {
  clampPetToBounds,
  createInitialPet,
  endPetDrag,
  movePetDrag,
  resumePetAutoBehavior,
  runPetAdminCommand,
  startPetDrag,
  stepPet,
  throwPetTreat,
  triggerPetHappy,
} from './petEngine';
import { drawPetScene, type PetPropSprites } from './petRenderer';
import {
  getPetDrawSize,
  type PetAdminCommand,
  type PetCapabilities,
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

const DRAG_THRESHOLD_PX = 6;

interface DragSession {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  grabOffsetX: number;
  grabOffsetY: number;
  active: boolean;
}

export interface PetCanvasFeatureOptions {
  petSpeechEnabled?: boolean;
  petTreatsEnabled?: boolean;
  limitMischief?: boolean;
}

export function usePetCanvas(
  isAdmin: boolean,
  petId: PetId,
  featureOptions?: PetCanvasFeatureOptions,
) {
  const petSpeechEnabled = featureOptions?.petSpeechEnabled ?? isAdmin;
  const petTreatsEnabled = featureOptions?.petTreatsEnabled ?? isAdmin;
  const limitMischief = featureOptions?.limitMischief ?? false;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitboxRef = useRef<HTMLButtonElement | null>(null);
  const giftBoxRef = useRef<HTMLButtonElement | null>(null);
  const giftDeliveryRef = useRef<{
    targetX: number;
    targetY: number;
    delivered: boolean;
    count: number;
    onDelivered?: () => void;
  } | null>(null);
  const petRef = useRef<PetEntity | null>(null);
  const petSpeechEnabledRef = useRef<boolean>(petSpeechEnabled);
  const petTreatsEnabledRef = useRef<boolean>(petTreatsEnabled);
  const dragSessionRef = useRef<DragSession | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const spriteRef = useRef<HTMLImageElement | null>(null);
  const propsRef = useRef<PetPropSprites>({
    guitar: null,
    snow: null,
    drag: null,
    gnaw: null,
    dam: null,
    money: null,
    throne: null,
    fly: null,
    wizard: null,
    gift: null,
  });
  const pointerRef = useRef<PetPointerState | null>(null);
  const isDarkRef = useRef<boolean>(false);
  const autoBehaviorRef = useRef<boolean>(true);
  const petIdRef = useRef<PetId>(petId);
  const capsRef = useRef<PetCapabilities>({
    canRead: PET_CATALOG[petId].canRead,
    canShoot: PET_CATALOG[petId].canShoot,
    canBow: PET_CATALOG[petId].canBow,
    canPlayGuitar: PET_CATALOG[petId].canPlayGuitar,
    canShred: PET_CATALOG[petId].canShred && !limitMischief,
    canGnaw: PET_CATALOG[petId].canGnaw && !limitMischief,
    canBuildDam: PET_CATALOG[petId].canBuildDam,
    canThrowMoney: PET_CATALOG[petId].canThrowMoney,
    canSitThrone: PET_CATALOG[petId].canSitThrone,
    canSwimPool: PET_CATALOG[petId].canSwimPool,
    canFly: PET_CATALOG[petId].canFly,
    canCastMagic: PET_CATALOG[petId].canCastMagic,
    speechEnabled: petSpeechEnabled,
  });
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
    capsRef.current.canShred = config.canShred && !limitMischief;
    capsRef.current.canGnaw = config.canGnaw && !limitMischief;
    if (limitMischief) {
      clearAllShreddedCards();
      clearAllGnawedCards();
    }
  }, [petId, limitMischief]);

  useEffect(() => {
    petIdRef.current = petId;
    const config = PET_CATALOG[petId];
    capsRef.current = {
      canRead: config.canRead,
      canShoot: config.canShoot,
      canBow: config.canBow,
      canPlayGuitar: config.canPlayGuitar,
      canShred: config.canShred && !limitMischief,
      canGnaw: config.canGnaw && !limitMischief,
      canBuildDam: config.canBuildDam,
      canThrowMoney: config.canThrowMoney,
      canSitThrone: config.canSitThrone,
      canSwimPool: config.canSwimPool,
      canFly: config.canFly,
      canCastMagic: config.canCastMagic,
      speechEnabled: petSpeechEnabledRef.current,
    };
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
      drag: config.dragSpriteSrc ? loadProp(config.dragSpriteSrc) : null,
      gnaw: config.gnawSpriteSrc ? loadProp(config.gnawSpriteSrc) : null,
      dam: config.damSpriteSrc ? loadProp(config.damSpriteSrc) : null,
      money: config.moneySpriteSrc ? loadProp(config.moneySpriteSrc) : null,
      throne: config.throneSpriteSrc ? loadProp(config.throneSpriteSrc) : null,
      fly: config.flySpriteSrc ? loadProp(config.flySpriteSrc) : null,
      wizard: config.wizardSpriteSrc ? loadProp(config.wizardSpriteSrc) : null,
      gift: config.giftSpriteSrc ? loadProp(config.giftSpriteSrc) : null,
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
    const onDblClick = (e: MouseEvent): void => {
      if (!petTreatsEnabledRef.current) return;
      const target = e.target;
      if (
        target instanceof Element &&
        target.closest(
          'button, a, input, textarea, select, [role="button"], [data-pet-ui="true"], [data-pet-hitbox="true"], header',
        )
      ) {
        return;
      }
      const pet = petRef.current;
      if (!pet) return;
      throwPetTreat(
        pet,
        petIdRef.current,
        e.clientX + window.scrollX,
        e.clientY + window.scrollY,
        measureWorldBounds(),
      );
    };
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true });
    window.addEventListener('dblclick', onDblClick);
    return () => {
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('dblclick', onDblClick);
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
      if (document.visibilityState === 'hidden') {
        lastTime = now;
        rafId = window.requestAnimationFrame(loop);
        return;
      }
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
          petIdRef.current,
          dtMs,
          bounds,
          pointerRef.current,
          now,
          reducedMotion,
          autoBehaviorRef.current && !(giftDeliveryRef.current && !giftDeliveryRef.current.delivered),
          capsRef.current,
        );

        const delivery = giftDeliveryRef.current;
        if (delivery) {
          if (!delivery.delivered) {
            const dx = delivery.targetX - pet.x;
            const dy = delivery.targetY - pet.y;
            const dist = Math.hypot(dx, dy);
            const speed = reducedMotion ? 10_000 : 210;
            const step = (speed * dtMs) / 1000;
            pet.perchedOn = null;
            if (dist <= Math.max(8, step)) {
              pet.x = delivery.targetX;
              pet.y = delivery.targetY;
              pet.behavior = 'idle';
              delivery.delivered = true;
              delivery.onDelivered?.();
            } else {
              pet.x += (dx / dist) * step;
              pet.y += (dy / dist) * step;
              pet.facing = dx >= 0 ? 'right' : 'left';
              pet.behavior = 'walk';
            }
          }
          if (giftBoxRef.current) {
            if (delivery.delivered) {
              const gx = Math.round(delivery.targetX - scrollX - 20);
              const gy = Math.round(delivery.targetY - scrollY - 32);
              giftBoxRef.current.style.visibility = 'visible';
              giftBoxRef.current.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
            } else {
              giftBoxRef.current.style.visibility = 'hidden';
            }
          }
        }
        updateShreddedCards(dtMs);
        updateGnawedCards(dtMs);
        const giftDrawState = delivery
          ? {
              x: delivery.delivered
                ? delivery.targetX
                : pet.x + (pet.facing === 'right' ? 18 : -18),
              y: delivery.delivered ? delivery.targetY : pet.y - 6,
              carried: !delivery.delivered,
              count: delivery.count,
            }
          : null;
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
          giftDrawState,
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
          hitboxRef.current.dataset.petId = petIdRef.current;
          hitboxRef.current.dataset.petBehavior = pet.behavior;
          hitboxRef.current.dataset.petFacing = pet.facing;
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
      clearAllGnawedCards();
    };
  }, []);

  useEffect(() => {
    petSpeechEnabledRef.current = petSpeechEnabled;
    petTreatsEnabledRef.current = petTreatsEnabled;
    capsRef.current.speechEnabled = petSpeechEnabled;
    if (!petSpeechEnabled && petRef.current) {
      petRef.current.speech = null;
    }
    if (!petTreatsEnabled && petRef.current) {
      petRef.current.treat = null;
    }
  }, [petSpeechEnabled, petTreatsEnabled]);

  useEffect(() => {
    if (!isAdmin) return;
    const interval = window.setInterval(() => {
      const pet = petRef.current;
      if (!pet) return;
      const nextX = Math.round(pet.x);
      const nextY = Math.round(pet.y);
      const nextPerched = Boolean(pet.perchedOn);
      const nextAuto = autoBehaviorRef.current;
      setSnapshot((prev) =>
        prev.behavior === pet.behavior &&
        prev.x === nextX &&
        prev.y === nextY &&
        prev.isPerched === nextPerched &&
        prev.autoBehavior === nextAuto
          ? prev
          : {
              behavior: pet.behavior,
              x: nextX,
              y: nextY,
              isPerched: nextPerched,
              autoBehavior: nextAuto,
            },
      );
    }, 220);
    return () => window.clearInterval(interval);
  }, [isAdmin]);

  const handlePetClick = useCallback(() => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    if (petRef.current) {
      triggerPetHappy(
        petRef.current,
        petSpeechEnabledRef.current ? petIdRef.current : undefined,
      );
    }
  }, []);

  const handlePetPointerDown = useCallback((e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const pet = petRef.current;
    if (!pet) return;
    const docX = e.clientX + window.scrollX;
    const docY = e.clientY + window.scrollY;
    dragSessionRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      grabOffsetX: pet.x - docX,
      grabOffsetY: pet.y - docY,
      active: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  const handlePetPointerMove = useCallback((e: ReactPointerEvent<HTMLButtonElement>) => {
    const session = dragSessionRef.current;
    const pet = petRef.current;
    if (!session || !pet || session.pointerId !== e.pointerId) return;

    const docX = e.clientX + window.scrollX;
    const docY = e.clientY + window.scrollY;
    const targetX = docX + session.grabOffsetX;
    const targetY = docY + session.grabOffsetY;

    if (!session.active) {
      const moved = Math.hypot(
        e.clientX - session.startClientX,
        e.clientY - session.startClientY,
      );
      if (moved < DRAG_THRESHOLD_PX) return;
      session.active = true;
      setIsDragging(true);
      startPetDrag(
        pet,
        targetX,
        targetY,
        measureWorldBounds(),
        petSpeechEnabledRef.current ? petIdRef.current : undefined,
      );
      return;
    }

    movePetDrag(pet, targetX, targetY, measureWorldBounds());
  }, []);

  const finishDragSession = useCallback((e: ReactPointerEvent<HTMLButtonElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    dragSessionRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (session.active) {
      suppressNextClickRef.current = true;
      setIsDragging(false);
      if (petRef.current) {
        endPetDrag(petRef.current, measureWorldBounds());
      }
    }
  }, []);

  const triggerAdminCommand = useCallback((command: PetAdminCommand) => {
    const pet = petRef.current;
    if (!pet) return;
    runPetAdminCommand(
      pet,
      petIdRef.current,
      command,
      measureWorldBounds(),
      pointerRef.current,
      capsRef.current,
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

  const deliverGiftTo = useCallback(
    (targetX: number, targetY: number, count: number, onDelivered?: () => void) => {
      giftDeliveryRef.current = {
        targetX,
        targetY,
        delivered: false,
        count,
        onDelivered,
      };
    },
    [],
  );

  const clearGiftDelivery = useCallback(() => {
    giftDeliveryRef.current = null;
  }, []);

  return {
    canvasRef,
    hitboxRef,
    giftBoxRef,
    snapshot,
    isDragging,
    handlePetClick,
    handlePetPointerDown,
    handlePetPointerMove,
    handlePetPointerUp: finishDragSession,
    handlePetPointerCancel: finishDragSession,
    triggerAdminCommand,
    toggleAutoBehavior,
    deliverGiftTo,
    clearGiftDelivery,
  };
}
