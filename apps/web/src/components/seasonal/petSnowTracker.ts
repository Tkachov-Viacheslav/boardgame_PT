import type { SnowPile } from './snowPile';

const HITBOX_SELECTOR = '[data-pet-hitbox]';
const LANDING_SPEED = 2.5;
const TAKEOFF_SPEED = -2.5;
const WALK_MIN_SPEED = 0.4;

/**
 * Слідкує за улюбленцем через його DOM-хітбокс (код улюбленця не змінюється)
 * і взаємодіє із замітом: стрибок у сніг, слід від ходьби, підкидання снігу.
 */
export class PetSnowTracker {
  private element: Element | null = null;
  private lastX: number | null = null;
  private lastBottom = 0;
  private lastVy = 0;

  private digTick = 0;

  update(pile: SnowPile, canvasHeight: number): void {
    const rect = this.readRect();
    if (!rect) {
      this.lastX = null;
      return;
    }
    const centerX = rect.left + rect.width / 2;
    if (this.lastX === null) {
      this.remember(centerX, rect.bottom, 0);
      return;
    }
    const dx = centerX - this.lastX;
    const vy = rect.bottom - this.lastBottom;
    const feetY = rect.bottom - (window.innerHeight - canvasHeight);
    const inSnow = feetY > canvasHeight - pile.heightAt(centerX) - 6;
    this.react(pile, centerX, dx, vy, inSnow);
    this.remember(centerX, rect.bottom, vy);
  }

  private react(pile: SnowPile, x: number, dx: number, vy: number, inSnow: boolean): void {
    const el = this.element instanceof HTMLElement ? this.element : null;
    const behavior = el?.dataset.petBehavior;
    const petId = el?.dataset.petId;
    const facing = el?.dataset.petFacing;

    if (inSnow && behavior === 'snowPlay') {
      this.digTick = (this.digTick + 1) % 4;
      if (this.digTick === 0) {
        if (petId === 'horse') {
          const backDir = facing === 'left' ? 1 : -1;
          pile.dig(x + backDir * 18, 26, 2.5, backDir * 12, 10);
          return;
        }
        if (petId === 'snowy-owl' || petId === 'royal-owl') {
          const frontDir = facing === 'left' ? -1 : 1;
          pile.dig(x + frontDir * 12, 24, 2.0, (Math.random() - 0.5) * 8, 8);
          return;
        }
      }
    }

    if (inSnow && this.lastVy > LANDING_SPEED && vy < 1) {
      pile.dig(x, 42, Math.min(15, this.lastVy * 3), dx * 3, 28);
    } else if (inSnow && vy < TAKEOFF_SPEED && this.lastVy > TAKEOFF_SPEED) {
      pile.dig(x, 30, 6, dx * 2, 16);
    } else if (inSnow && Math.abs(dx) > WALK_MIN_SPEED) {
      pile.dig(x - Math.sign(dx) * 10, 20, Math.min(2.2, Math.abs(dx) * 0.55), dx * 2);
    }
  }

  private remember(x: number, bottom: number, vy: number): void {
    this.lastX = x;
    this.lastBottom = bottom;
    this.lastVy = vy;
  }

  private readRect(): DOMRect | null {
    if (!this.element || !this.element.isConnected) {
      this.element = document.querySelector(HITBOX_SELECTOR);
    }
    if (!(this.element instanceof HTMLElement)) {
      return null;
    }
    if (this.element.style.visibility === 'hidden') {
      return null;
    }
    return this.element.getBoundingClientRect();
  }
}
