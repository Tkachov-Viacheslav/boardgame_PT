interface ShredStrip {
  el: HTMLElement;
  baseRotateDeg: number;
  baseShiftX: number;
  baseDropY: number;
  baseSkewDeg: number;
  swayFreq: number;
  swayAmpDeg: number;
  swayPhase: number;
  delayRatio: number;
}

interface ActiveCardShred {
  card: HTMLElement;
  prevOpacity: string;
  overlay: HTMLDivElement;
  strips: ShredStrip[];
  phase: 'tearing' | 'hanging' | 'healing';
  tearProgress: number;
  ageMs: number;
  hangElapsedMs: number;
  hangDurationMs: number;
  healElapsedMs: number;
  onUserInteract: () => void;
}

const HANG_DURATION_MS = 5600;
const HEAL_DURATION_MS = 850;
const STRIP_COUNT = 4;

const activeShreds = new Map<HTMLElement, ActiveCardShred>();

function buildRaggedStripPolygon(
  leftPct: number,
  rightPct: number,
  seed: number,
): string {
  const steps = 6;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const y = (i / steps) * 100;
    const jitter = i === 0 || i === steps ? 0 : Math.sin(seed * 7.3 + i * 2.1) * 0.7;
    pts.push(`${(leftPct + jitter).toFixed(2)}% ${y.toFixed(1)}%`);
  }
  for (let i = steps; i >= 0; i--) {
    const y = (i / steps) * 100;
    const jitter = i === 0 || i === steps ? 0 : Math.cos(seed * 5.1 + i * 2.4) * 0.7;
    pts.push(`${(rightPct + jitter).toFixed(2)}% ${y.toFixed(1)}%`);
  }
  return `polygon(${pts.join(', ')})`;
}

function createCloneLayer(card: HTMLElement, clipPath: string): HTMLElement {
  const clone = card.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  clone.style.position = 'absolute';
  clone.style.inset = '0';
  clone.style.width = '100%';
  clone.style.height = '100%';
  clone.style.margin = '0';
  clone.style.pointerEvents = 'none';
  clone.style.clipPath = clipPath;
  clone.style.willChange = 'transform';
  return clone;
}

function syncOverlayRect(shred: ActiveCardShred): boolean {
  if (!shred.card.isConnected) return false;
  const rect = shred.card.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return false;

  shred.overlay.style.left = `${rect.left}px`;
  shred.overlay.style.top = `${rect.top}px`;
  shred.overlay.style.width = `${rect.width}px`;
  shred.overlay.style.height = `${rect.height}px`;
  return true;
}

function applyStripTransforms(shred: ActiveCardShred, intensity: number): void {
  const tSec = shred.ageMs / 1000;
  for (const strip of shred.strips) {
    const localP = Math.max(
      0,
      Math.min(1, (intensity - strip.delayRatio) / (1 - strip.delayRatio)),
    );
    const eased = localP * (2 - localP);
    const sway =
      Math.sin(tSec * strip.swayFreq + strip.swayPhase) * strip.swayAmpDeg * eased;
    const rot = strip.baseRotateDeg * eased + sway;
    const tx = strip.baseShiftX * eased;
    const ty = strip.baseDropY * eased;
    const skew = strip.baseSkewDeg * eased;

    strip.el.style.transform =
      `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) ` +
      `rotate(${rot.toFixed(2)}deg) skewX(${skew.toFixed(2)}deg)`;
    strip.el.style.filter =
      eased > 0.05
        ? `drop-shadow(0 ${(4 * eased).toFixed(1)}px ${(6 * eased).toFixed(1)}px rgba(0,0,0,${(0.22 * eased).toFixed(2)}))`
        : 'none';
  }
}

function cleanupShred(shred: ActiveCardShred): void {
  shred.card.removeEventListener('pointerenter', shred.onUserInteract);
  shred.card.removeEventListener('pointerdown', shred.onUserInteract);
  shred.card.style.opacity = shred.prevOpacity;
  shred.overlay.remove();
  activeShreds.delete(shred.card);
}

export function isCardCurrentlyShredded(card: Element): boolean {
  return card instanceof HTMLElement && activeShreds.has(card);
}

export function startCardShred(
  card: HTMLElement,
  clawCenterRatio: number,
): void {
  const existing = activeShreds.get(card);
  if (existing) {
    cleanupShred(existing);
  }

  const clampedCenter = Math.max(24, Math.min(76, clawCenterRatio * 100));
  const totalZonePct = 36;
  const zoneLeft = Math.max(6, clampedCenter - totalZonePct / 2);
  const zoneRight = Math.min(94, zoneLeft + totalZonePct);
  const stripWidth = (zoneRight - zoneLeft) / STRIP_COUNT;

  const overlay = document.createElement('div');
  overlay.setAttribute('data-pet-shred-overlay', 'true');
  overlay.style.position = 'fixed';
  overlay.style.pointerEvents = 'none';
  overlay.style.zIndex = '25';
  overlay.style.overflow = 'visible';

  const leftIntact = createCloneLayer(
    card,
    `polygon(0% 0%, ${zoneLeft.toFixed(2)}% 0%, ${zoneLeft.toFixed(2)}% 100%, 0% 100%)`,
  );
  const rightIntact = createCloneLayer(
    card,
    `polygon(${zoneRight.toFixed(2)}% 0%, 100% 0%, 100% 100%, ${zoneRight.toFixed(2)}% 100%)`,
  );
  overlay.appendChild(leftIntact);
  overlay.appendChild(rightIntact);

  const strips: ShredStrip[] = [];
  for (let i = 0; i < STRIP_COUNT; i++) {
    const sLeft = zoneLeft + i * stripWidth;
    const sRight = sLeft + stripWidth;
    const sCenter = (sLeft + sRight) / 2;
    const relFromCenter = i - (STRIP_COUNT - 1) / 2;

    const stripEl = createCloneLayer(
      card,
      buildRaggedStripPolygon(sLeft, sRight, i + clampedCenter),
    );
    stripEl.style.transformOrigin = `${sCenter.toFixed(2)}% 6%`;
    overlay.appendChild(stripEl);

    strips.push({
      el: stripEl,
      baseRotateDeg: relFromCenter * 5.2 + (i % 2 === 0 ? -2.4 : 2.8),
      baseShiftX: relFromCenter * 4.5,
      baseDropY: 16 + (i % 2 === 0 ? 11 : 4) + Math.abs(relFromCenter) * 3,
      baseSkewDeg: relFromCenter * 2.2,
      swayFreq: 2.3 + i * 0.45,
      swayAmpDeg: 1.9 + (i % 2) * 0.8,
      swayPhase: i * 1.35,
      delayRatio: i * 0.08,
    });
  }

  const prevOpacity = card.style.opacity;
  card.style.opacity = '0';
  document.body.appendChild(overlay);

  const shred: ActiveCardShred = {
    card,
    prevOpacity,
    overlay,
    strips,
    phase: 'tearing',
    tearProgress: 0,
    ageMs: 0,
    hangElapsedMs: 0,
    hangDurationMs: HANG_DURATION_MS,
    healElapsedMs: 0,
    onUserInteract: () => {
      if (shred.phase === 'hanging') {
        shred.phase = 'healing';
        shred.healElapsedMs = 0;
      }
    },
  };

  card.addEventListener('pointerenter', shred.onUserInteract, { passive: true });
  card.addEventListener('pointerdown', shred.onUserInteract, { passive: true });

  syncOverlayRect(shred);
  applyStripTransforms(shred, 0);
  activeShreds.set(card, shred);
}

export function setCardShredProgress(card: HTMLElement, progress: number): void {
  const shred = activeShreds.get(card);
  if (!shred || shred.phase !== 'tearing') return;
  shred.tearProgress = Math.max(shred.tearProgress, Math.min(1, progress));
}

export function finishCardShredTearing(card: HTMLElement): void {
  const shred = activeShreds.get(card);
  if (!shred || shred.phase !== 'tearing') return;
  shred.tearProgress = 1;
  shred.phase = 'hanging';
  shred.hangElapsedMs = 0;
}

export function updateShreddedCards(dtMs: number): void {
  if (activeShreds.size === 0) return;

  for (const shred of Array.from(activeShreds.values())) {
    shred.ageMs += dtMs;
    if (!syncOverlayRect(shred)) {
      cleanupShred(shred);
      continue;
    }

    if (shred.phase === 'tearing') {
      applyStripTransforms(shred, shred.tearProgress);
    } else if (shred.phase === 'hanging') {
      shred.hangElapsedMs += dtMs;
      applyStripTransforms(shred, 1);
      if (shred.hangElapsedMs >= shred.hangDurationMs) {
        shred.phase = 'healing';
        shred.healElapsedMs = 0;
      }
    } else {
      shred.healElapsedMs += dtMs;
      const healRatio = Math.min(1, shred.healElapsedMs / HEAL_DURATION_MS);
      const remaining = 1 - healRatio * healRatio;
      applyStripTransforms(shred, remaining);
      if (healRatio >= 1) {
        cleanupShred(shred);
      }
    }
  }
}

export function clearAllShreddedCards(): void {
  for (const shred of Array.from(activeShreds.values())) {
    cleanupShred(shred);
  }
}
