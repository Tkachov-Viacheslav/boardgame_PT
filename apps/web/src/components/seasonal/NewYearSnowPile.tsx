'use client';

import { useEffect, useRef } from 'react';
import { SnowPile } from './snowPile';
import { PetSnowTracker } from './petSnowTracker';

const CANVAS_HEIGHT = 170;
const DIG_RADIUS = 28;
const CLICK_RADIUS = 46;

interface Pointer {
  x: number;
  y: number;
}

function setupCanvas(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(CANVAS_HEIGHT * ratio);
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}

function isNearSurface(pile: SnowPile, local: Pointer): boolean {
  return local.y >= CANVAS_HEIGHT - pile.heightAt(local.x) - 14;
}

/** Інтерактивний замет: курсор розгрібає сніг, клік підриває «сніжку». */
export function NewYearSnowPile(): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let ctx = setupCanvas(canvas);
    const pile = new SnowPile();
    const petTracker = new PetSnowTracker();
    pile.resize(window.innerWidth, CANVAS_HEIGHT);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let last: Pointer | null = null;
    let frame = 0;

    const toLocal = (event: PointerEvent): Pointer => ({
      x: event.clientX,
      y: event.clientY - canvas.getBoundingClientRect().top,
    });

    const onMove = (event: PointerEvent): void => {
      const local = toLocal(event);
      const dx = last ? local.x - last.x : 0;
      const dy = last ? local.y - last.y : 0;
      last = local;
      if (!isNearSurface(pile, local)) return;
      const speed = Math.min(3.2, Math.hypot(dx, dy) * 0.14);
      if (speed > 0.15) pile.dig(local.x, DIG_RADIUS, speed, dx);
    };

    const onClick = (event: MouseEvent): void => {
      const local = toLocal(event as PointerEvent);
      if (local.y >= CANVAS_HEIGHT - pile.heightAt(local.x) - 6) {
        pile.dig(local.x, CLICK_RADIUS, 11, 0);
      }
    };

    const onResize = (): void => {
      ctx = setupCanvas(canvas);
      pile.resize(window.innerWidth, CANVAS_HEIGHT);
    };

    const loop = (): void => {
      if (!document.hidden && ctx) {
        petTracker.update(pile, CANVAS_HEIGHT);
        pile.step();
        pile.draw(ctx, document.documentElement.classList.contains('dark'));
      }
      frame = requestAnimationFrame(loop);
    };

    if (reduced) {
      ctx?.setTransform(1, 0, 0, 1, 0, 0);
      pile.draw(ctx as CanvasRenderingContext2D, document.documentElement.classList.contains('dark'));
      return undefined;
    }

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('click', onClick);
    window.addEventListener('resize', onResize);
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('click', onClick);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[45] select-none"
      style={{ width: '100%', height: CANVAS_HEIGHT }}
    />
  );
}
