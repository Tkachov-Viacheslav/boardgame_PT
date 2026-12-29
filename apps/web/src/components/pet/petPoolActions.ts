import { pickPoolActionSpeech } from './petSpeech';
import {
  BEHAVIOR_FRAME_MS,
  PET_PADDING_BOTTOM,
  SPRITE_COLS,
  type PetEntity,
  type PetParticle,
  type PetPoolState,
  type PetWorldBounds,
} from './petTypes';
import {
  clampX,
  clampY,
  randomRange,
  setBehavior,
  showPetSpeech,
  WALK_SPEED_PX_PER_SEC,
} from './petEngineCore';

export const POOL_APPEAR_MS = 520;
export const POOL_ENTER_MS = 520;
export const POOL_SWIM_MS = 6400;
export const POOL_EXIT_MS = 460;
export const POOL_FADE_MS = 780;

const POOL_SWIM_SPEED_PX_PER_SEC = 42;
const POOL_HAPPY_FLAP_START_MS = 2300;
const POOL_HAPPY_FLAP_END_MS = 3400;

export interface PoolGeometry {
  rx: number;
  ry: number;
  ringH: number;
  waterY: number;
  maxSwimX: number;
  edgeOffsetX: number;
}

export function getPoolGeometry(drawSize: number): PoolGeometry {
  const rx = Math.round(drawSize * 0.94);
  const ry = Math.round(drawSize * 0.25);
  const ringH = Math.round(drawSize * 0.22);
  return {
    rx,
    ry,
    ringH,
    waterY: -ringH,
    maxSwimX: Math.round(rx * 0.42),
    edgeOffsetX: Math.round(rx + drawSize * 0.22),
  };
}

function spawnSplashBurst(
  pet: PetEntity,
  x: number,
  y: number,
  count: number,
  spreadVx = 78,
): void {
  for (let i = 0; i < count; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    pet.particles.push({
      id: pet.nextParticleId++,
      kind: 'splash',
      x: x + randomRange(-14, 14),
      y: y + randomRange(-6, 4),
      vx: dir * randomRange(18, spreadVx),
      vy: randomRange(-135, -55),
      ageMs: 0,
      maxAgeMs: randomRange(520, 860),
    });
  }
}

export function releaseActivePool(pet: PetEntity): void {
  if (!pet.pool) return;
  if (pet.pool.phase !== 'fading') {
    pet.pool.phase = 'fading';
    pet.pool.elapsedMs = 0;
  }
}

export function updateFadingPool(pet: PetEntity, dtMs: number): void {
  const pool = pet.pool;
  if (!pool || pool.phase !== 'fading') return;
  pool.elapsedMs += dtMs;
  if (pool.elapsedMs >= POOL_FADE_MS) {
    pet.pool = null;
  }
}

export function startLoonPool(pet: PetEntity, bounds: PetWorldBounds): void {
  releaseActivePool(pet);
  pet.perchedOn = null;
  pet.targetPerch = null;
  pet.jump = null;

  const geom = getPoolGeometry(bounds.drawSize);
  const marginX = geom.rx + 26;
  const viewLeft = window.scrollX + marginX;
  const viewRight = Math.max(viewLeft, window.scrollX + window.innerWidth - marginX);
  const viewCenter = (viewLeft + viewRight) / 2;
  const dir = pet.x <= viewCenter ? 1 : -1;
  const dist = randomRange(115, 205);
  const poolX = clampX(
    Math.max(viewLeft, Math.min(viewRight, pet.x + dir * dist)),
    bounds,
  );
  const viewMinY = Math.max(bounds.minY, window.scrollY + bounds.drawSize + 30);
  const viewMaxY = Math.min(
    bounds.height - PET_PADDING_BOTTOM,
    window.scrollY + window.innerHeight - PET_PADDING_BOTTOM - 8,
  );
  const baseTargetY =
    pet.y >= viewMinY && pet.y <= viewMaxY
      ? pet.y + randomRange(-22, 28)
      : window.scrollY + window.innerHeight * 0.76;
  const poolY = clampY(
    Math.max(viewMinY, Math.min(Math.max(viewMinY, viewMaxY), baseTargetY)),
    bounds,
  );

  pet.pool = {
    x: poolX,
    y: poolY,
    phase: 'appearing',
    elapsedMs: 0,
    swimX: 0,
    swimDir: dir === 1 ? 1 : -1,
    entryStartX: pet.x,
    entryStartY: pet.y,
    exitTargetX: clampX(poolX + geom.edgeOffsetX, bounds),
    exitTargetY: poolY,
  };
  pet.poolSplashCooldownMs = 400;
  pet.facing = poolX >= pet.x ? 'right' : 'left';
  setBehavior(pet, 'pool', 18_000);
  spawnSplashBurst(pet, poolX, poolY + geom.waterY, 4, 52);
}

function stepPoolApproaching(
  pet: PetEntity,
  pool: PetPoolState,
  dtMs: number,
  bounds: PetWorldBounds,
  geom: PoolGeometry,
): void {
  const approachSide = pet.x <= pool.x ? -1 : 1;
  const targetX = clampX(pool.x + approachSide * geom.edgeOffsetX, bounds);
  const targetY = pool.y;
  const dx = targetX - pet.x;
  const dy = targetY - pet.y;
  const dist = Math.hypot(dx, dy);
  const step = (WALK_SPEED_PX_PER_SEC * 1.2 * dtMs) / 1000;

  pet.frameElapsedMs += dtMs;
  if (pet.frameElapsedMs >= BEHAVIOR_FRAME_MS.walk) {
    pet.frameElapsedMs %= BEHAVIOR_FRAME_MS.walk;
    pet.frameIndex = (pet.frameIndex + 1) % SPRITE_COLS;
  }

  if (dist <= step || pool.elapsedMs >= 7500) {
    pet.x = targetX;
    pet.y = targetY;
    pet.facing = pool.x >= pet.x ? 'right' : 'left';
    pool.entryStartX = pet.x;
    pool.entryStartY = pet.y;
    pool.swimDir = pet.facing === 'right' ? 1 : -1;
    pool.phase = 'entering';
    pool.elapsedMs = 0;
    pet.frameIndex = 1;
    return;
  }

  pet.x = clampX(pet.x + (dx / dist) * step, bounds);
  pet.y = clampY(pet.y + (dy / dist) * step, bounds);
  if (Math.abs(dx) > 3) {
    pet.facing = dx >= 0 ? 'right' : 'left';
  }
}

function stepPoolSwimming(
  pet: PetEntity,
  pool: PetPoolState,
  dtMs: number,
  geom: PoolGeometry,
): void {
  const move = (POOL_SWIM_SPEED_PX_PER_SEC * dtMs) / 1000;
  pool.swimX += pool.swimDir * move;
  if (pool.swimX >= geom.maxSwimX) {
    pool.swimX = geom.maxSwimX;
    pool.swimDir = -1;
  } else if (pool.swimX <= -geom.maxSwimX) {
    pool.swimX = -geom.maxSwimX;
    pool.swimDir = 1;
  }
  pet.facing = pool.swimDir === 1 ? 'right' : 'left';

  const bob = Math.sin(pool.elapsedMs * 0.0065) * 2.6;
  pet.x = pool.x + pool.swimX;
  pet.y = pool.y + geom.waterY + 12 + bob;

  const isFlapping = isLoonFlappingInPool(pet);
  const frameStepMs = isFlapping ? BEHAVIOR_FRAME_MS.happy : BEHAVIOR_FRAME_MS.pool;
  pet.frameElapsedMs += dtMs;
  if (pet.frameElapsedMs >= frameStepMs) {
    pet.frameElapsedMs %= frameStepMs;
    pet.frameIndex = (pet.frameIndex + 1) % SPRITE_COLS;
  }

  pet.poolSplashCooldownMs -= dtMs;
  if (pet.poolSplashCooldownMs <= 0) {
    spawnSplashBurst(pet, pet.x, pool.y + geom.waterY + 4, isFlapping ? 4 : 2, isFlapping ? 65 : 38);
    pet.poolSplashCooldownMs = isFlapping ? randomRange(220, 340) : randomRange(680, 1150);
  }
}

export function stepLoonPool(
  pet: PetEntity,
  dtMs: number,
  bounds: PetWorldBounds,
  speechEnabled = false,
): void {
  const pool = pet.pool;
  if (!pool || pool.phase === 'fading') {
    setBehavior(pet, 'idle', 1200);
    return;
  }

  const geom = getPoolGeometry(bounds.drawSize);
  pool.elapsedMs += dtMs;

  if (pool.phase === 'appearing') {
    pet.frameIndex = 0;
    if (pool.elapsedMs >= POOL_APPEAR_MS) {
      pool.phase = 'approaching';
      pool.elapsedMs = 0;
    }
    return;
  }

  if (pool.phase === 'approaching') {
    stepPoolApproaching(pet, pool, dtMs, bounds, geom);
    return;
  }

  if (pool.phase === 'entering') {
    const t = Math.min(1, pool.elapsedMs / POOL_ENTER_MS);
    const targetY = pool.y + geom.waterY + 12;
    const arc = Math.sin(t * Math.PI) * 44;
    pet.x = pool.entryStartX + (pool.x - pool.entryStartX) * t;
    pet.y = pool.entryStartY + (targetY - pool.entryStartY) * t - arc;
    pet.frameIndex = t < 0.5 ? 1 : 2;
    if (pool.elapsedMs >= POOL_ENTER_MS) {
      pool.phase = 'swimming';
      pool.elapsedMs = 0;
      pool.swimX = 0;
      pet.poolSplashCooldownMs = 600;
      spawnSplashBurst(pet, pool.x, pool.y + geom.waterY + 2, 7, 88);
      if (speechEnabled) {
        showPetSpeech(pet, pickPoolActionSpeech(), 3200);
      }
    }
    return;
  }

  if (pool.phase === 'swimming') {
    stepPoolSwimming(pet, pool, dtMs, geom);
    if (pool.elapsedMs >= POOL_SWIM_MS) {
      const exitDir = pool.swimX >= 0 ? 1 : -1;
      pool.entryStartX = pet.x;
      pool.entryStartY = pet.y;
      pool.exitTargetX = clampX(pool.x + exitDir * geom.edgeOffsetX, bounds);
      pool.exitTargetY = pool.y;
      pet.facing = pool.exitTargetX >= pet.x ? 'right' : 'left';
      pool.phase = 'exiting';
      pool.elapsedMs = 0;
      pet.frameIndex = 1;
      spawnSplashBurst(pet, pet.x, pool.y + geom.waterY + 2, 4, 62);
    }
    return;
  }

  if (pool.phase === 'exiting') {
    const t = Math.min(1, pool.elapsedMs / POOL_EXIT_MS);
    const arc = Math.sin(t * Math.PI) * 42;
    pet.x = pool.entryStartX + (pool.exitTargetX - pool.entryStartX) * t;
    pet.y = pool.entryStartY + (pool.exitTargetY - pool.entryStartY) * t - arc;
    pet.frameIndex = t < 0.55 ? 2 : 3;
    if (pool.elapsedMs >= POOL_EXIT_MS) {
      pet.x = pool.exitTargetX;
      pet.y = pool.exitTargetY;
      pool.phase = 'fading';
      pool.elapsedMs = 0;
      pet.poolCooldownMs = randomRange(22_000, 36_000);
      setBehavior(pet, 'idle', randomRange(1800, 3200));
    }
  }
}

export function isLoonSwimmingInPool(pet: PetEntity): boolean {
  return (
    pet.behavior === 'pool' &&
    pet.pool !== null &&
    pet.pool.phase === 'swimming'
  );
}

export function isLoonFlappingInPool(pet: PetEntity): boolean {
  if (!isLoonSwimmingInPool(pet) || !pet.pool) return false;
  return (
    pet.pool.elapsedMs >= POOL_HAPPY_FLAP_START_MS &&
    pet.pool.elapsedMs <= POOL_HAPPY_FLAP_END_MS
  );
}

function getPoolTransform(pool: PetPoolState): { alpha: number; scaleX: number; scaleY: number } {
  if (pool.phase === 'appearing') {
    const t = Math.min(1, pool.elapsedMs / POOL_APPEAR_MS);
    const ease = 1 - Math.pow(1 - t, 3);
    const bounce = Math.sin(t * Math.PI) * 0.1;
    return {
      alpha: Math.min(1, t * 1.6),
      scaleX: 0.35 + 0.65 * ease + bounce,
      scaleY: 0.35 + 0.65 * ease - bounce * 0.6,
    };
  }
  if (pool.phase === 'fading') {
    const t = Math.min(1, pool.elapsedMs / POOL_FADE_MS);
    return {
      alpha: Math.max(0, 1 - t),
      scaleX: 1 - 0.12 * t,
      scaleY: 1 - 0.28 * t,
    };
  }
  return { alpha: 1, scaleX: 1, scaleY: 1 };
}

export function drawPoolBack(
  ctx: CanvasRenderingContext2D,
  pool: PetPoolState,
  drawSize: number,
  isDark: boolean,
): void {
  const geom = getPoolGeometry(drawSize);
  const { alpha, scaleX, scaleY } = getPoolTransform(pool);
  const outline = isDark ? '#0b3554' : '#124e78';

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(pool.x, pool.y);
  ctx.scale(scaleX, scaleY);

  // Тінь під басейном
  ctx.fillStyle = isDark ? 'rgba(0, 0, 0, 0.42)' : 'rgba(58, 44, 32, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 4, geom.rx + 6, geom.ry * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  // Задня стінка надувного басейну (верхнє кільце)
  ctx.fillStyle = isDark ? '#0284c7' : '#38bdf8';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, geom.waterY, geom.rx, geom.ry, 0, Math.PI, Math.PI * 2);
  ctx.lineTo(geom.rx, 0);
  ctx.ellipse(0, 0, geom.rx, geom.ry, 0, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Внутрішня гладь води
  const waterGrad = ctx.createLinearGradient(0, geom.waterY - geom.ry, 0, geom.waterY + geom.ry);
  if (isDark) {
    waterGrad.addColorStop(0, '#0e7490');
    waterGrad.addColorStop(1, '#22d3ee');
  } else {
    waterGrad.addColorStop(0, '#67e8f9');
    waterGrad.addColorStop(1, '#22d3ee');
  }
  ctx.fillStyle = waterGrad;
  ctx.beginPath();
  ctx.ellipse(0, geom.waterY + 2, geom.rx - 7, geom.ry - 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Анімовані хвильки на воді
  const waveShift = Math.sin(pool.elapsedMs * 0.004) * 5;
  ctx.strokeStyle = isDark ? 'rgba(207, 250, 254, 0.42)' : 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (const [wx, wy, ww] of [
    [-geom.rx * 0.42 + waveShift, geom.waterY - 4, 20],
    [geom.rx * 0.34 - waveShift, geom.waterY + 3, 24],
    [waveShift * 0.6, geom.waterY + 9, 18],
  ]) {
    ctx.beginPath();
    ctx.moveTo(wx - ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy);
    ctx.stroke();
  }

  // Кола на воді навколо Гагари під час плавання
  if (pool.phase === 'swimming') {
    const pulse = (pool.elapsedMs % 900) / 900;
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.65 * (1 - pulse)).toFixed(2)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(
      pool.swimX,
      geom.waterY + 5,
      18 + pulse * 18,
      5 + pulse * 5,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }

  ctx.restore();
}

export function drawPoolFront(
  ctx: CanvasRenderingContext2D,
  pool: PetPoolState,
  drawSize: number,
  isDark: boolean,
): void {
  const geom = getPoolGeometry(drawSize);
  const { alpha, scaleX, scaleY } = getPoolTransform(pool);
  const outline = isDark ? '#0b3554' : '#124e78';

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(pool.x, pool.y);
  ctx.scale(scaleX, scaleY);

  // Нижня надувна секція (передня дуга)
  const midY = Math.round(geom.waterY * 0.48);
  ctx.fillStyle = isDark ? '#0369a1' : '#0ea5e9';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.ellipse(0, midY, geom.rx, geom.ry, 0, 0, Math.PI);
  ctx.lineTo(-geom.rx, 0);
  ctx.ellipse(0, 0, geom.rx, geom.ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Верхній надувний бортик (передня дуга)
  ctx.fillStyle = isDark ? '#0284c7' : '#38bdf8';
  ctx.beginPath();
  ctx.ellipse(0, geom.waterY, geom.rx, geom.ry, 0, 0, Math.PI);
  ctx.lineTo(-geom.rx, midY);
  ctx.ellipse(0, midY, geom.rx, geom.ry, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Білі декоративні смуги на надувному бортику
  ctx.fillStyle = isDark ? 'rgba(224, 242, 254, 0.85)' : 'rgba(255, 255, 255, 0.92)';
  for (const ratio of [-0.56, 0, 0.56]) {
    const sx = geom.rx * ratio;
    const curveY = Math.sqrt(Math.max(0, 1 - ratio * ratio)) * geom.ry;
    ctx.beginPath();
    ctx.roundRect(sx - 5, geom.waterY + curveY - 2, 10, -geom.waterY - 2, 4);
    ctx.fill();
  }

  // Глянцевий відблиск на передньому бортику
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, geom.waterY + 2, geom.rx - 5, geom.ry - 3, 0, 0.35, Math.PI - 0.35);
  ctx.stroke();

  // Клапан для надування збоку
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(geom.rx - 6, geom.waterY - 4, 8, 6, 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawSplashParticle(
  ctx: CanvasRenderingContext2D,
  p: PetParticle,
  isDark: boolean,
): void {
  const r = 2.3 + (p.id % 3) * 0.9;
  ctx.fillStyle = isDark ? '#7dd3fc' : '#38bdf8';
  ctx.strokeStyle = isDark ? '#e0f2fe' : '#ffffff';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
