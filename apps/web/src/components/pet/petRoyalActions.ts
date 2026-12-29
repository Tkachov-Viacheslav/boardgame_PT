import { pickRoyalActionSpeech } from './petSpeech';
import {
  BEHAVIOR_FRAME_MS,
  PET_PADDING_BOTTOM,
  SPRITE_CELL_SIZE,
  SPRITE_COLS,
  type PetEntity,
  type PetParticle,
  type PetThroneState,
  type PetWorldBounds,
} from './petTypes';
import {
  clampX,
  clampY,
  randomRange,
  setBehavior,
  showPetSpeech,
  spawnParticle,
  syncActivePerch,
  WALK_SPEED_PX_PER_SEC,
} from './petEngineCore';

export const MONEY_DURATION_MS = 2900;
export const THRONE_APPEAR_MS = 460;
export const THRONE_MOUNT_MS = 960;
export const THRONE_SIT_MS = 4500;
export const THRONE_DISMOUNT_MS = 380;
export const THRONE_FADE_MS = 780;

const SITTING_FRAME_SEQUENCE = [4, 5, 4, 6, 5, 4] as const;

export function spawnMoneyParticles(pet: PetEntity, drawSize: number): void {
  const dir = Math.random() < 0.5 ? -1 : 1;
  pet.particles.push({
    id: pet.nextParticleId++,
    kind: 'bill',
    x: pet.x + dir * randomRange(10, 30),
    y: pet.y - Math.round(drawSize * randomRange(0.45, 0.78)),
    vx: dir * randomRange(28, 86),
    vy: randomRange(-95, -35),
    ageMs: 0,
    maxAgeMs: randomRange(1250, 1750),
  });
  pet.particles.push({
    id: pet.nextParticleId++,
    kind: 'coin',
    x: pet.x - dir * randomRange(8, 26),
    y: pet.y - Math.round(drawSize * randomRange(0.48, 0.82)),
    vx: -dir * randomRange(34, 105),
    vy: randomRange(-140, -65),
    ageMs: 0,
    maxAgeMs: randomRange(950, 1380),
  });
}

export function startThrowMoney(
  pet: PetEntity,
  drawSize: number,
  speechEnabled = false,
): void {
  pet.jump = null;
  pet.targetPerch = null;
  pet.moneyElapsedMs = 0;
  pet.moneyParticleCooldownMs = 220;
  setBehavior(pet, 'throwMoney', MONEY_DURATION_MS);
  spawnMoneyParticles(pet, drawSize);
  if (speechEnabled) {
    showPetSpeech(pet, pickRoyalActionSpeech('money'));
  }
}

export function stepThrowMoney(
  pet: PetEntity,
  dtMs: number,
  bounds: PetWorldBounds,
): void {
  syncActivePerch(pet, bounds);
  pet.moneyElapsedMs += dtMs;
  const t = pet.moneyElapsedMs;

  if (t < 360) {
    pet.frameIndex = 0;
  } else if (t < 700) {
    pet.frameIndex = 1;
  } else if (t < 2420) {
    pet.frameIndex = 2 + (Math.floor((t - 700) / 215) % 3);
    pet.moneyParticleCooldownMs -= dtMs;
    if (pet.moneyParticleCooldownMs <= 0) {
      spawnMoneyParticles(pet, bounds.drawSize);
      pet.moneyParticleCooldownMs = randomRange(115, 165);
    }
  } else {
    pet.frameIndex = 5;
  }

  if (t >= MONEY_DURATION_MS) {
    pet.moneyCooldownMs = randomRange(16_000, 26_000);
    setBehavior(pet, pet.perchedOn ? 'sit' : 'idle', randomRange(1800, 3200));
  }
}

export function releaseActiveThrone(pet: PetEntity): void {
  if (!pet.throne) return;
  if (pet.throne.phase !== 'fading') {
    pet.throne.phase = 'fading';
    pet.throne.elapsedMs = 0;
    pet.throne.frameIndex = 0;
  }
}

export function updateFadingThrone(pet: PetEntity, dtMs: number): void {
  const throne = pet.throne;
  if (!throne || throne.phase !== 'fading') return;
  throne.elapsedMs += dtMs;
  if (throne.elapsedMs >= THRONE_FADE_MS) {
    pet.throne = null;
  }
}

function spawnSparkleAt(pet: PetEntity, x: number, y: number): void {
  pet.particles.push({
    id: pet.nextParticleId++,
    kind: 'sparkle',
    x: x + randomRange(-18, 18),
    y: y + randomRange(-14, 14),
    vx: randomRange(-12, 12),
    vy: randomRange(-24, -10),
    ageMs: 0,
    maxAgeMs: 950,
  });
}

export function startRoyalThrone(pet: PetEntity, bounds: PetWorldBounds): void {
  releaseActiveThrone(pet);
  pet.perchedOn = null;
  pet.targetPerch = null;
  pet.jump = null;

  const viewLeft = window.scrollX + 76;
  const viewRight = window.scrollX + window.innerWidth - 76;
  const viewCenter = (viewLeft + viewRight) / 2;
  const dir = pet.x <= viewCenter ? 1 : -1;
  const dist = randomRange(105, 195);
  const throneX = clampX(
    Math.max(viewLeft, Math.min(viewRight, pet.x + dir * dist)),
    bounds,
  );
  const viewMinY = Math.max(bounds.minY, window.scrollY + bounds.drawSize + 24);
  const viewMaxY = Math.min(
    bounds.height - PET_PADDING_BOTTOM,
    window.scrollY + window.innerHeight - PET_PADDING_BOTTOM - 6,
  );
  const baseTargetY =
    pet.y >= viewMinY && pet.y <= viewMaxY
      ? pet.y + randomRange(-24, 30)
      : window.scrollY + window.innerHeight * 0.76;
  const throneY = clampY(
    Math.max(viewMinY, Math.min(Math.max(viewMinY, viewMaxY), baseTargetY)),
    bounds,
  );

  pet.throne = {
    x: throneX,
    y: throneY,
    phase: 'appearing',
    elapsedMs: 0,
    frameIndex: 0,
  };
  pet.throneSparkleCooldownMs = 300;
  pet.facing = throneX >= pet.x ? 'right' : 'left';
  setBehavior(pet, 'throne', 16_000);
  spawnSparkleAt(pet, throneX, throneY - bounds.drawSize * 0.55);
  spawnSparkleAt(pet, throneX, throneY - bounds.drawSize * 0.85);
}

export function stepRoyalThrone(
  pet: PetEntity,
  dtMs: number,
  bounds: PetWorldBounds,
  speechEnabled = false,
): void {
  const throne = pet.throne;
  if (!throne || throne.phase === 'fading') {
    setBehavior(pet, 'idle', 1200);
    return;
  }

  throne.elapsedMs += dtMs;

  if (throne.phase === 'appearing') {
    throne.frameIndex = 0;
    pet.frameIndex = 0;
    if (throne.elapsedMs >= THRONE_APPEAR_MS) {
      throne.phase = 'approaching';
      throne.elapsedMs = 0;
    }
    return;
  }

  if (throne.phase === 'approaching') {
    throne.frameIndex = 0;
    const dx = throne.x - pet.x;
    const dy = throne.y - pet.y;
    const dist = Math.hypot(dx, dy);
    const step = (WALK_SPEED_PX_PER_SEC * 1.15 * dtMs) / 1000;

    pet.frameElapsedMs += dtMs;
    if (pet.frameElapsedMs >= BEHAVIOR_FRAME_MS.walk) {
      pet.frameElapsedMs %= BEHAVIOR_FRAME_MS.walk;
      pet.frameIndex = (pet.frameIndex + 1) % SPRITE_COLS;
    }

    if (dist <= step || throne.elapsedMs >= 7500) {
      pet.x = throne.x;
      pet.y = throne.y;
      pet.facing = 'right';
      throne.phase = 'mounting';
      throne.elapsedMs = 0;
      throne.frameIndex = 1;
      return;
    }

    pet.x = clampX(pet.x + (dx / dist) * step, bounds);
    pet.y = clampY(pet.y + (dy / dist) * step, bounds);
    if (Math.abs(dx) > 3) {
      pet.facing = dx >= 0 ? 'right' : 'left';
    }
    return;
  }

  pet.x = throne.x;
  pet.y = throne.y;

  if (throne.phase === 'mounting') {
    const ratio = throne.elapsedMs / THRONE_MOUNT_MS;
    throne.frameIndex = ratio < 0.34 ? 1 : ratio < 0.68 ? 2 : 3;
    if (throne.elapsedMs >= THRONE_MOUNT_MS) {
      throne.phase = 'sitting';
      throne.elapsedMs = 0;
      throne.frameIndex = 4;
      pet.throneSparkleCooldownMs = 450;
      spawnParticle(pet, 'sparkle', -16, bounds.drawSize);
      spawnParticle(pet, 'sparkle', 16, bounds.drawSize);
      if (speechEnabled) {
        showPetSpeech(pet, pickRoyalActionSpeech('throne'), 3200);
      }
    }
    return;
  }

  if (throne.phase === 'sitting') {
    const seqIdx = Math.min(
      SITTING_FRAME_SEQUENCE.length - 1,
      Math.floor((throne.elapsedMs / THRONE_SIT_MS) * SITTING_FRAME_SEQUENCE.length),
    );
    throne.frameIndex = SITTING_FRAME_SEQUENCE[seqIdx];
    pet.throneSparkleCooldownMs -= dtMs;
    if (pet.throneSparkleCooldownMs <= 0) {
      spawnSparkleAt(pet, throne.x, throne.y - bounds.drawSize * 0.78);
      pet.throneSparkleCooldownMs = randomRange(850, 1250);
    }
    if (throne.elapsedMs >= THRONE_SIT_MS) {
      throne.phase = 'dismounting';
      throne.elapsedMs = 0;
      throne.frameIndex = 7;
    }
    return;
  }

  if (throne.phase === 'dismounting') {
    throne.frameIndex = 7;
    if (throne.elapsedMs >= THRONE_DISMOUNT_MS) {
      const exitX = clampX(throne.x + 22, bounds);
      throne.phase = 'fading';
      throne.elapsedMs = 0;
      throne.frameIndex = 0;
      spawnSparkleAt(pet, throne.x, throne.y - bounds.drawSize * 0.5);
      pet.x = exitX;
      pet.facing = 'right';
      pet.throneCooldownMs = randomRange(24_000, 38_000);
      setBehavior(pet, 'idle', randomRange(1800, 3200));
    }
  }
}

export function isOwlMergedWithThrone(pet: PetEntity): boolean {
  return (
    pet.behavior === 'throne' &&
    pet.throne !== null &&
    (pet.throne.phase === 'mounting' ||
      pet.throne.phase === 'sitting' ||
      pet.throne.phase === 'dismounting')
  );
}

export function drawMoneyParticle(
  ctx: CanvasRenderingContext2D,
  p: PetParticle,
): void {
  if (p.kind === 'coin') {
    const spin = Math.max(0.24, Math.abs(Math.cos(p.ageMs * 0.014 + p.id)));
    ctx.translate(p.x, p.y);
    ctx.scale(spin, 1);
    ctx.fillStyle = '#f5c23b';
    ctx.strokeStyle = '#4a2c11';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff099';
    ctx.beginPath();
    ctx.arc(-1.1, -1.2, 1.7, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.translate(p.x, p.y);
  ctx.rotate(Math.sin(p.ageMs * 0.009 + p.id) * 0.65 + (p.id % 2 === 0 ? 0.3 : -0.3));
  ctx.fillStyle = '#3b9b59';
  ctx.strokeStyle = '#243d29';
  ctx.lineWidth = 1.1;
  ctx.fillRect(-7, -3.8, 14, 7.6);
  ctx.strokeRect(-7, -3.8, 14, 7.6);
  ctx.fillStyle = '#7be092';
  ctx.fillRect(-5.2, -2.3, 10.4, 4.6);
  ctx.fillStyle = '#e8b938';
  ctx.fillRect(-1.4, -3.8, 2.8, 7.6);
}

export function drawThroneSprite(
  ctx: CanvasRenderingContext2D,
  throne: PetThroneState,
  throneImg: HTMLImageElement | null,
  drawSize: number,
  isDark: boolean,
): void {
  if (!throneImg || !throneImg.complete || throneImg.naturalWidth <= 0) return;

  let alpha = 1;
  let scale = 1;
  if (throne.phase === 'appearing') {
    const t = Math.min(1, throne.elapsedMs / THRONE_APPEAR_MS);
    alpha = Math.min(1, t * 1.4);
    scale = 0.35 + 0.65 * (1 - Math.pow(1 - t, 3));
  } else if (throne.phase === 'fading') {
    const t = Math.min(1, throne.elapsedMs / THRONE_FADE_MS);
    alpha = Math.max(0, 1 - t);
    scale = 1 - 0.14 * t;
  }

  const renderSize = Math.round(drawSize * 1.16);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(throne.x, throne.y);

  ctx.fillStyle = isDark ? 'rgba(0, 0, 0, 0.38)' : 'rgba(58, 44, 32, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 34 * scale, 6 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(scale, scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    throneImg,
    throne.frameIndex * SPRITE_CELL_SIZE,
    0,
    SPRITE_CELL_SIZE,
    SPRITE_CELL_SIZE,
    -renderSize / 2,
    4 - renderSize,
    renderSize,
    renderSize,
  );
  ctx.restore();
}
