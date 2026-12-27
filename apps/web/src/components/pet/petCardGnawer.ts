interface ActiveCardGnaw {
  card: HTMLElement;
  side: 'left' | 'right';
  biteRatioY: number;
  prevClipPath: string;
  phase: 'gnawing' | 'bitten' | 'healing';
  progress: number;
  bittenElapsedMs: number;
  healElapsedMs: number;
  onUserInteract: () => void;
}

const BITTEN_DURATION_MS = 5400;
const HEAL_DURATION_MS = 800;
const activeGnaws = new Map<HTMLElement, ActiveCardGnaw>();

function buildGnawClipPath(
  side: 'left' | 'right',
  biteRatioY: number,
  depthRatio: number,
): string {
  if (depthRatio <= 0.005) return 'none';
  const centerY = Math.max(24, Math.min(76, biteRatioY * 100));
  const maxDepthPct = 13 * depthRatio;
  const spanHalf = 19;
  const topY = Math.max(4, centerY - spanHalf);
  const botY = Math.min(96, centerY + spanHalf);
  const steps = 12;

  const bitePoints: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const y = topY + (botY - topY) * t;
    // Три напівкруглі укуси зубів бобра
    const toothWave = Math.abs(Math.sin(t * Math.PI * 3));
    const envelope = Math.sin(t * Math.PI);
    const indent = maxDepthPct * envelope * (0.45 + 0.55 * toothWave);
    const x = side === 'left' ? indent : 100 - indent;
    bitePoints.push(`${x.toFixed(2)}% ${y.toFixed(2)}%`);
  }

  if (side === 'left') {
    return `polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% ${botY.toFixed(2)}%, ${bitePoints.reverse().join(', ')}, 0% ${topY.toFixed(2)}%)`;
  }
  return `polygon(0% 0%, 100% 0%, 100% ${topY.toFixed(2)}%, ${bitePoints.join(', ')}, 100% ${botY.toFixed(2)}%, 100% 100%, 0% 100%)`;
}

function cleanupGnaw(gnaw: ActiveCardGnaw): void {
  gnaw.card.removeEventListener('pointerenter', gnaw.onUserInteract);
  gnaw.card.removeEventListener('pointerdown', gnaw.onUserInteract);
  gnaw.card.style.clipPath = gnaw.prevClipPath;
  activeGnaws.delete(gnaw.card);
}

export function isCardCurrentlyGnawed(card: Element): boolean {
  return card instanceof HTMLElement && activeGnaws.has(card);
}

export function startCardGnaw(
  card: HTMLElement,
  side: 'left' | 'right',
  biteRatioY: number,
): void {
  const existing = activeGnaws.get(card);
  if (existing) cleanupGnaw(existing);

  const gnaw: ActiveCardGnaw = {
    card,
    side,
    biteRatioY,
    prevClipPath: card.style.clipPath,
    phase: 'gnawing',
    progress: 0,
    bittenElapsedMs: 0,
    healElapsedMs: 0,
    onUserInteract: () => {
      if (gnaw.phase === 'bitten') {
        gnaw.phase = 'healing';
        gnaw.healElapsedMs = 0;
      }
    },
  };

  card.addEventListener('pointerenter', gnaw.onUserInteract, { passive: true });
  card.addEventListener('pointerdown', gnaw.onUserInteract, { passive: true });
  activeGnaws.set(card, gnaw);
}

export function setCardGnawProgress(card: HTMLElement, progress: number): void {
  const gnaw = activeGnaws.get(card);
  if (!gnaw || gnaw.phase !== 'gnawing') return;
  gnaw.progress = Math.max(gnaw.progress, Math.min(1, progress));
  gnaw.card.style.clipPath = buildGnawClipPath(gnaw.side, gnaw.biteRatioY, gnaw.progress);
}

export function finishCardGnaw(card: HTMLElement): void {
  const gnaw = activeGnaws.get(card);
  if (!gnaw || gnaw.phase !== 'gnawing') return;
  gnaw.progress = 1;
  gnaw.phase = 'bitten';
  gnaw.bittenElapsedMs = 0;
  gnaw.card.style.clipPath = buildGnawClipPath(gnaw.side, gnaw.biteRatioY, 1);
}

export function updateGnawedCards(dtMs: number): void {
  if (activeGnaws.size === 0) return;

  for (const gnaw of Array.from(activeGnaws.values())) {
    if (!gnaw.card.isConnected) {
      cleanupGnaw(gnaw);
      continue;
    }

    if (gnaw.phase === 'bitten') {
      gnaw.bittenElapsedMs += dtMs;
      if (gnaw.bittenElapsedMs >= BITTEN_DURATION_MS) {
        gnaw.phase = 'healing';
        gnaw.healElapsedMs = 0;
      }
    } else if (gnaw.phase === 'healing') {
      gnaw.healElapsedMs += dtMs;
      const ratio = Math.min(1, gnaw.healElapsedMs / HEAL_DURATION_MS);
      const remaining = 1 - ratio * ratio;
      gnaw.card.style.clipPath = buildGnawClipPath(gnaw.side, gnaw.biteRatioY, remaining);
      if (ratio >= 1) {
        cleanupGnaw(gnaw);
      }
    }
  }
}

export function clearAllGnawedCards(): void {
  for (const gnaw of Array.from(activeGnaws.values())) {
    cleanupGnaw(gnaw);
  }
}
