import { isCardCurrentlyGnawed } from './petCardGnawer';
import { isCardCurrentlyShredded } from './petCardShredder';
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

export interface ShredTargetCard {
  element: HTMLElement;
  clawRatioX: number;
  startX: number;
  startY: number;
  endY: number;
}

export interface GnawTargetCard {
  element: HTMLElement;
  side: 'left' | 'right';
  biteRatioY: number;
  standX: number;
  standY: number;
}

const PERCH_SELECTOR = [
  'main button',
  'main a',
  'main article',
  '[data-game-card="true"]',
  '[role="menu"]',
  '[role="dialog"]',
].join(', ');

const MIN_PERCH_WIDTH = 36;
const MIN_PERCH_HEIGHT = 22;
const PERCH_Y_OFFSET = 3;
const MAX_PERCH_DISTANCE = 620;

interface PerchCandidateElement {
  element: Element;
  docLeft: number;
  rectWidth: number;
}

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

function collectValidPerchElements(
  bounds: PetWorldBounds,
  excludeElement: Element | null,
): PerchCandidateElement[] {
  const nodes = document.querySelectorAll(PERCH_SELECTOR);
  const result: PerchCandidateElement[] = [];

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
    result.push({ element: el, docLeft, rectWidth: rect.width });
  }
  return result;
}

export function pickRandomPerchSpot(
  fromX: number,
  fromY: number,
  bounds: PetWorldBounds,
  excludeElement: Element | null,
): PerchSpot | null {
  const elements = collectValidPerchElements(bounds, excludeElement);
  const candidates: PerchSpot[] = [];

  for (const item of elements) {
    const margin = Math.min(24, item.rectWidth * 0.25);
    const offsetX = margin + Math.random() * Math.max(1, item.rectWidth - margin * 2);
    const coords = resolvePerchCoords(item.element, offsetX, bounds);
    if (!coords) continue;

    const dist = Math.hypot(coords.x - fromX, coords.y - fromY);
    if (dist < 42 || dist > MAX_PERCH_DISTANCE) continue;

    candidates.push({ element: item.element, offsetX, x: coords.x, y: coords.y });
  }

  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function pickNearestPerchSpot(
  fromX: number,
  fromY: number,
  bounds: PetWorldBounds,
  excludeElement: Element | null,
): PerchSpot | null {
  const elements = collectValidPerchElements(bounds, excludeElement);
  let bestSpot: PerchSpot | null = null;
  let bestDist = MAX_PERCH_DISTANCE;

  for (const item of elements) {
    const margin = Math.min(24, item.rectWidth * 0.25);
    const minX = Math.max(PET_PADDING_X, item.docLeft + margin);
    const maxX = Math.min(bounds.width - PET_PADDING_X, item.docLeft + item.rectWidth - margin);
    const clampedX =
      minX <= maxX ? Math.max(minX, Math.min(maxX, fromX)) : item.docLeft + item.rectWidth / 2;
    const offsetX = Math.max(0, Math.min(item.rectWidth, clampedX - item.docLeft));
    const coords = resolvePerchCoords(item.element, offsetX, bounds);
    if (!coords) continue;

    const dist = Math.hypot(coords.x - fromX, coords.y - fromY);
    if (dist < 14 || dist >= bestDist) continue;

    bestDist = dist;
    bestSpot = { element: item.element, offsetX, x: coords.x, y: coords.y };
  }

  return bestSpot;
}

export function pickGameCardToShred(
  fromX: number,
  fromY: number,
  bounds: PetWorldBounds,
  preferViewport: boolean,
  ignoreDistance = false,
): ShredTargetCard | null {
  const cards = document.querySelectorAll('[data-game-card="true"], main article');
  const candidates: ShredTargetCard[] = [];
  const viewTop = window.scrollY + Math.max(0, bounds.headerBottom - window.scrollY);
  const viewBottom = window.scrollY + window.innerHeight;

  for (let i = 0; i < cards.length; i++) {
    const el = cards[i];
    if (!(el instanceof HTMLElement) || isCardCurrentlyShredded(el)) continue;

    const rect = el.getBoundingClientRect();
    if (rect.width < 140 || rect.height < 100) continue;

    const docLeft = rect.left + window.scrollX;
    const docTop = rect.top + window.scrollY;
    const docBottom = docTop + rect.height;

    if (docTop + 36 < bounds.headerBottom + 16) continue;
    if (preferViewport && (docBottom < viewTop + 20 || docTop > viewBottom - 20)) {
      continue;
    }

    const clawRatioX = 0.28 + Math.random() * 0.44;
    const startX = Math.max(
      PET_PADDING_X,
      Math.min(bounds.width - PET_PADDING_X, docLeft + rect.width * clawRatioX),
    );
    const startY = Math.max(bounds.minY, docTop + Math.min(68, rect.height * 0.32));
    const endY = Math.min(
      bounds.height - PET_PADDING_BOTTOM,
      docTop + rect.height - 6,
    );
    if (endY - startY < 28) continue;

    if (!preferViewport && !ignoreDistance && Math.hypot(startX - fromX, startY - fromY) > 680) {
      continue;
    }

    candidates.push({ element: el, clawRatioX, startX, startY, endY });
  }

  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function pickGameCardToGnaw(
  fromX: number,
  fromY: number,
  bounds: PetWorldBounds,
  preferViewport: boolean,
  ignoreDistance = false,
): GnawTargetCard | null {
  const cards = document.querySelectorAll('[data-game-card="true"], main article');
  const candidates: GnawTargetCard[] = [];
  const viewTop = window.scrollY + Math.max(0, bounds.headerBottom - window.scrollY);
  const viewBottom = window.scrollY + window.innerHeight;
  const edgeOffset = Math.round(bounds.drawSize * 0.34);

  for (let i = 0; i < cards.length; i++) {
    const el = cards[i];
    if (!(el instanceof HTMLElement) || isCardCurrentlyGnawed(el) || isCardCurrentlyShredded(el)) {
      continue;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width < 120 || rect.height < 90) continue;

    const docLeft = rect.left + window.scrollX;
    const docRight = docLeft + rect.width;
    const docTop = rect.top + window.scrollY;
    const docBottom = docTop + rect.height;

    if (docTop + 36 < bounds.headerBottom + 16) continue;
    if (preferViewport && (docBottom < viewTop + 20 || docTop > viewBottom - 20)) continue;

    const biteRatioY = 0.35 + Math.random() * 0.35;
    const preferRight = docLeft - edgeOffset < PET_PADDING_X;
    const preferLeft = docRight + edgeOffset > bounds.width - PET_PADDING_X;
    const side: 'left' | 'right' = preferRight
      ? 'right'
      : preferLeft
        ? 'left'
        : Math.random() < 0.5
          ? 'left'
          : 'right';

    const rawX = side === 'left' ? docLeft - edgeOffset : docRight + edgeOffset;
    const standX = Math.max(PET_PADDING_X, Math.min(bounds.width - PET_PADDING_X, rawX));
    const standY = Math.max(
      bounds.minY,
      Math.min(bounds.height - PET_PADDING_BOTTOM, docTop + rect.height * biteRatioY + bounds.drawSize * 0.36),
    );

    if (!preferViewport && !ignoreDistance && Math.hypot(standX - fromX, standY - fromY) > 680) {
      continue;
    }
    candidates.push({ element: el, side, biteRatioY, standX, standY });
  }

  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}
