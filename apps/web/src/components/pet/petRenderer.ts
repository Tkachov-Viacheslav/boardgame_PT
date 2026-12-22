import {
  BEHAVIOR_ROW,
  SPRITE_CELL_SIZE,
  type PetArrow,
  type PetEntity,
  type PetParticle,
} from './petTypes';

export interface PetRenderCamera {
  viewportWidth: number;
  viewportHeight: number;
  scrollX: number;
  scrollY: number;
  clipTop: number;
  drawSize: number;
}

export interface PetPropSprites {
  guitar: HTMLImageElement | null;
  crown: HTMLImageElement | null;
}

function isImgReady(img: HTMLImageElement | null): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

function drawShadow(
  ctx: CanvasRenderingContext2D,
  pet: PetEntity,
  isDark: boolean,
): void {
  let sx = pet.x;
  let sy = pet.y;
  let rx = pet.behavior === 'sleep' ? 23 : 18;
  let ry = 4.5;
  let alpha = isDark ? 0.34 : 0.16;

  if (pet.behavior === 'sit' || (pet.behavior === 'read' && pet.perchedOn)) {
    rx = 16;
    ry = 3;
    alpha *= 0.85;
  } else if (pet.behavior === 'jump' && pet.jump) {
    const t = Math.min(1, pet.jump.elapsedMs / pet.jump.durationMs);
    const liftRatio = 4 * t * (1 - t);
    sx = pet.jump.startX + (pet.jump.targetX - pet.jump.startX) * t;
    sy = pet.jump.startY + (pet.jump.targetY - pet.jump.startY) * t;
    const scale = 1 - 0.55 * liftRatio;
    rx *= scale;
    ry *= scale;
    alpha *= 1 - 0.45 * liftRatio;
  }

  ctx.save();
  ctx.fillStyle = isDark
    ? `rgba(0, 0, 0, ${alpha.toFixed(2)})`
    : `rgba(58, 44, 32, ${alpha.toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawParticle(
  ctx: CanvasRenderingContext2D,
  p: PetParticle,
  isDark: boolean,
): void {
  const progress = p.ageMs / p.maxAgeMs;
  const alpha = Math.max(0, 1 - progress);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (p.kind === 'heart') {
    ctx.fillStyle = isDark ? '#e07a5f' : '#c45d3e';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('♥', p.x, p.y);
  } else if (p.kind === 'sparkle') {
    ctx.fillStyle = isDark ? '#f5cf6b' : '#d49a1a';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('✦', p.x, p.y);
  } else if (p.kind === 'note') {
    ctx.fillStyle = isDark ? '#f5b856' : '#d07d24';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(p.id % 2 === 0 ? '♫' : '♪', p.x, p.y);
  } else {
    ctx.fillStyle = isDark ? '#c9b9a6' : '#7a6a58';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('z', p.x, p.y);
  }
  ctx.restore();
}

function drawArrow(ctx: CanvasRenderingContext2D, arrow: PetArrow): void {
  const progress = arrow.ageMs / arrow.maxAgeMs;
  const alpha = progress > 0.78 ? Math.max(0, (1 - progress) / 0.22) : 1;
  const angle = Math.atan2(arrow.vy, arrow.vx);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(arrow.x, arrow.y);
  ctx.rotate(angle);

  ctx.fillStyle = '#332015';
  ctx.beginPath();
  ctx.moveTo(-16, -1);
  ctx.lineTo(-22, -6);
  ctx.lineTo(-14, -5.5);
  ctx.lineTo(-10, -1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-16, 1);
  ctx.lineTo(-22, 6);
  ctx.lineTo(-14, 5.5);
  ctx.lineTo(-10, 1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f3ead8';
  ctx.beginPath();
  ctx.moveTo(-15.5, -1);
  ctx.lineTo(-20.5, -5);
  ctx.lineTo(-14.5, -4.5);
  ctx.lineTo(-11, -1);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-15.5, 1);
  ctx.lineTo(-20.5, 5);
  ctx.lineTo(-14.5, 4.5);
  ctx.lineTo(-11, 1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#2d1c12';
  ctx.fillRect(-16, -2, 28, 4);
  ctx.fillStyle = '#9b6234';
  ctx.fillRect(-15, -1, 26, 2);

  ctx.fillStyle = '#2d1c12';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(9, -6);
  ctx.lineTo(11.5, 0);
  ctx.lineTo(9, 6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#dce4ec';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(10.5, -4.2);
  ctx.lineTo(12.2, 0);
  ctx.lineTo(10.5, 4.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSpriteProp(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  rotation = 0,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

export function drawPetScene(
  ctx: CanvasRenderingContext2D,
  camera: PetRenderCamera,
  pet: PetEntity,
  spriteSheet: HTMLImageElement | null,
  props: PetPropSprites,
  isDark: boolean,
  hasJumpRow: boolean,
  sitDangleRatio: number,
): void {
  ctx.clearRect(0, 0, camera.viewportWidth, camera.viewportHeight);

  const clipTop = Math.max(0, camera.clipTop);
  ctx.save();
  if (clipTop > 0) {
    ctx.beginPath();
    ctx.rect(0, clipTop, camera.viewportWidth, camera.viewportHeight - clipTop);
    ctx.clip();
  }
  ctx.translate(-camera.scrollX, -camera.scrollY);

  drawShadow(ctx, pet, isDark);

  if (isImgReady(spriteSheet)) {
    const drawSize = camera.drawSize;
    const scale = drawSize / 84;
    const isChasePausedAtCursor =
      pet.behavior === 'chase' &&
      Math.hypot(pet.targetX - pet.x, pet.targetY - pet.y) <= 32;
    let row = isChasePausedAtCursor ? BEHAVIOR_ROW.idle : BEHAVIOR_ROW[pet.behavior];
    if (!hasJumpRow && pet.behavior === 'jump') {
      row = BEHAVIOR_ROW.happy;
    }
    const frameCol = isChasePausedAtCursor ? 0 : pet.frameIndex;
    const sx = frameCol * SPRITE_CELL_SIZE;
    const sy = row * SPRITE_CELL_SIZE;
    const isSittingPose =
      pet.behavior === 'sit' || (pet.behavior === 'read' && Boolean(pet.perchedOn));
    const extraY = isSittingPose ? Math.round(drawSize * sitDangleRatio) : 0;
    const drawY = pet.y + 3 - drawSize + extraY;

    const isGuitarWindup = pet.behavior === 'guitar' && pet.guitarElapsedMs < 320;
    const isGuitarOutro = pet.behavior === 'guitar' && pet.guitarElapsedMs > 4060;
    const isGuitarJamming =
      pet.behavior === 'guitar' && !isGuitarWindup && !isGuitarOutro;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(pet.x, pet.y);

    let bowCurve = 0;
    if (pet.behavior === 'bow') {
      const t = Math.min(1, pet.bowElapsedMs / 1550);
      bowCurve =
        t < 0.24
          ? t / 0.24
          : t < 0.74
            ? 1
            : Math.max(0, (1 - t) / 0.26);
      const tiltDir = pet.facing === 'left' ? -1 : 1;
      ctx.rotate(tiltDir * 0.28 * bowCurve);
      ctx.scale(1 + 0.05 * bowCurve, 1 - 0.08 * bowCurve);
    } else if (isGuitarWindup) {
      const p = pet.guitarElapsedMs / 320;
      ctx.scale(1 + 0.12 * Math.sin(p * Math.PI), 1 - 0.12 * Math.sin(p * Math.PI));
    } else if (isGuitarOutro) {
      const p = Math.min(1, (pet.guitarElapsedMs - 4060) / 340);
      ctx.scale(1 + 0.1 * Math.sin(p * Math.PI), 1 - 0.1 * Math.sin(p * Math.PI));
    } else if (isGuitarJamming) {
      const beat = (pet.guitarElapsedMs - 320) / 145;
      const rock = Math.sin(beat) * 0.065;
      const bounce = Math.abs(Math.sin(beat)) * 0.05;
      ctx.rotate(rock);
      ctx.scale(1 + bounce * 0.6, 1 - bounce);
    }

    if (pet.facing === 'left') {
      ctx.scale(-1, 1);
    }

    if (isGuitarJamming && isImgReady(props.guitar)) {
      ctx.drawImage(
        props.guitar,
        0,
        0,
        SPRITE_CELL_SIZE,
        SPRITE_CELL_SIZE,
        -drawSize / 2,
        drawY - pet.y,
        drawSize,
        drawSize,
      );
    } else {
      ctx.drawImage(
        spriteSheet,
        sx,
        sy,
        SPRITE_CELL_SIZE,
        SPRITE_CELL_SIZE,
        -drawSize / 2,
        drawY - pet.y,
        drawSize,
        drawSize,
      );
    }

    if (pet.behavior === 'bow' && isImgReady(props.crown)) {
      const headX = 5 * scale;
      const headY = -69 * scale;
      const flourishX = 31 * scale;
      const flourishY = -33 * scale;
      const arcLift = Math.sin(bowCurve * Math.PI) * 10 * scale;
      const cx = headX + (flourishX - headX) * bowCurve;
      const cy = headY + (flourishY - headY) * bowCurve - arcLift;
      drawSpriteProp(ctx, props.crown, cx, cy, 22 * scale, 16 * scale, 0.52 * bowCurve);
    }
    ctx.restore();
  }

  for (const arrow of pet.arrows) {
    drawArrow(ctx, arrow);
  }

  for (const particle of pet.particles) {
    drawParticle(ctx, particle, isDark);
  }
  ctx.restore();
}
