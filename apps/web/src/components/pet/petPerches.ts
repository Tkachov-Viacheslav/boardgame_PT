import {
  PET_PADDING_BOTTOM,
  PET_PADDING_X,
  type PetWorldBounds,
} from './petTypes';

export interface PerchSpot {
  element: Element;
  offsetX: number;
  x: number;
  y: number;
}

const PERCH_SELECTOR = [
  'main button',
  'main a',
  'main article',
  '[role="menu"]',
  '[role="dialog"]',
].join(', ');

const MIN_PERCH_WIDTH = 36;
const MIN_PERCH_HEIGHT = 22;
const PERCH_Y_OFFSET = 3;

function isValidPerchRect(
  left: number,
  right: number,
  top: number,
  width: number,
  height: number,
  bounds: PetWorldBounds,
): boolean {
  if (width < MIN_PERCH_WIDTH || height < MIN_PERCH_HEIGHT) {
    return false;
  }
  const topY = top + PERCH_Y_OFFSET;
  if (topY < bounds.minY || topY > bounds.height - PET_PADDING_BOTTOM) {
    return false;
  }
  if (right < PET_PADDING_X || left > bounds.width - PET_PADDING_X) {
    return false;
  }
  return true;
}

export function resolvePerchCoords(
  element: Element,
  offsetX: number,
  bounds: PetWorldBounds,
): { x: number; y: number } | null {
  if (!element.isConnected || element.closest('header')) return null;

  const rect = element.getBoundingClientRect();
  const docLeft = rect.left + window.scrollX;
  const docRight = rect.right + window.scrollX;
  const docTop = rect.top + window.scrollY;

  if (!isValidPerchRect(docLeft, docRight, docTop, rect.width, rect.height, bounds)) {
    return null;
  }

  const minX = Math.max(PET_PADDING_X, docLeft + 16);
  const maxX = Math.min(bounds.width - PET_PADDING_X, docRight - 16);
  const clampedOffset = Math.max(0, Math.min(rect.width, offsetX));
  const rawX = docLeft + clampedOffset;
  const x = minX <= maxX ? Math.max(minX, Math.min(maxX, rawX)) : docLeft + rect.width / 2;

  return { x, y: docTop + PERCH_Y_OFFSET };
}

export function pickRandomPerchSpot(
  fromX: number,
  fromY: number,
  bounds: PetWorldBounds,
  excludeElement: Element | null,
): PerchSpot | null {
  const nodes = document.querySelectorAll(PERCH_SELECTOR);
  const candidates: PerchSpot[] = [];

  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i];
    if (
      el === excludeElement ||
      el.hasAttribute('data-pet-hitbox') ||
      el.closest('[data-pet-ui="true"]') ||
      el.closest('header')
    ) {
      continue;
    }

    const rect = el.getBoundingClientRect();
    const docLeft = rect.left + window.scrollX;
    const docRight = rect.right + window.scrollX;
    const docTop = rect.top + window.scrollY;

    if (!isValidPerchRect(docLeft, docRight, docTop, rect.width, rect.height, bounds)) {
      continue;
    }

    const margin = Math.min(24, rect.width * 0.25);
    const offsetX = margin + Math.random() * Math.max(1, rect.width - margin * 2);
    const coords = resolvePerchCoords(el, offsetX, bounds);
    if (!coords) continue;

    const dist = Math.hypot(coords.x - fromX, coords.y - fromY);
    if (dist < 42 || dist > 620) continue;

    candidates.push({ element: el, offsetX, x: coords.x, y: coords.y });
  }

  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
