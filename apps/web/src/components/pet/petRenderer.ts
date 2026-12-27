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
  snow: HTMLImageElement | null;
  drag: HTMLImageElement | null;
}

function isImgReady(img: HTMLImageElement | null): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

function drawShadow(
  ctx: CanvasRenderingContext2D,
  pet: PetEntity,
  isDark: boolean,
): void {
  if (pet.behavior === 'shred') return;
  let sx = pet.x;
  let sy = pet.y;
  let rx = pet.behavior === 'sleep' ? 23 : 18;
  let ry = 4.5;
  let alpha = isDark ? 0.34 : 0.16;

  if (pet.behavior === 'drag') {
    sy = pet.y + 18 * pet.dragLift;
    const scale = 1 - 0.36 * pet.dragLift;
    rx *= scale;
    ry *= scale;
    alpha *= 1 - 0.52 * pet.dragLift;
  } else if (pet.behavior === 'sit' || (pet.behavior === 'read' && pet.perchedOn)) {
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
  } else if (p.kind === 'shred') {
    ctx.translate(p.x, p.y);
    ctx.rotate((p.ageMs / 150) * (p.id % 2 === 0 ? 1 : -1) + p.id);
    ctx.fillStyle = isDark ? '#3a332d' : '#f4ece1';
    ctx.strokeStyle = isDark ? '#665b50' : '#c9baa5';
    ctx.lineWidth = 1;
    const w = 5 + (p.id % 3) * 2;
    const h = 8 + (p.id % 2) * 4;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeRect(-w / 2, -h / 2, w, h);
  } else if (p.kind === 'snow') {
    if (p.id % 3 === 0) {
      ctx.fillStyle = isDark ? '#e6f4ff' : '#7cb8e8';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('❄', p.x, p.y);
    } else {
      const r = 2.6 + (p.id % 3) * 1.1;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = isDark ? 'rgba(155, 208, 250, 0.7)' : 'rgba(120, 175, 220, 0.75)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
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
    const isChasePausedAtCursor =
      pet.behavior === 'chase' &&
      Math.hypot(pet.targetX - pet.x, pet.targetY - pet.y) <= 32;
    let row = isChasePausedAtCursor ? BEHAVIOR_ROW.idle : BEHAVIOR_ROW[pet.behavior];
    if (!hasJumpRow && pet.behavior === 'jump') {
      row = BEHAVIOR_ROW.happy;
    } else if (!hasJumpRow && pet.behavior === 'drag') {
      row = BEHAVIOR_ROW.walk;
    }
    const hasDragSprite = pet.behavior === 'drag' && isImgReady(props.drag);
    let frameCol = isChasePausedAtCursor ? 0 : pet.frameIndex;
    if (pet.behavior === 'drag') {
      if (hasDragSprite) {
        frameCol = pet.frameIndex % 2 === 0 ? 0 : 3;
      } else if (hasJumpRow) {
        frameCol = pet.frameIndex % 2 === 0 ? 1 : 2;
      }
    }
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

    if (pet.behavior === 'drag') {
      const liftY = -10 * pet.dragLift;
      const pivotY = -drawSize * 0.78;
      const stretchX = hasDragSprite ? 1 : 1 - 0.06 * pet.dragLift;
      const stretchY = hasDragSprite ? 1 : 1 + 0.08 * pet.dragLift;
      ctx.translate(0, liftY + pivotY);
      ctx.rotate(pet.dragTilt);
      ctx.scale(stretchX, stretchY);
      ctx.translate(0, -pivotY);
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

    if (hasDragSprite && props.drag) {
      ctx.drawImage(
        props.drag,
        sx,
        0,
        SPRITE_CELL_SIZE,
        SPRITE_CELL_SIZE,
        -drawSize / 2,
        drawY - pet.y,
        drawSize,
        drawSize,
      );
    } else if (pet.behavior === 'snowPlay' && isImgReady(props.snow)) {
      ctx.drawImage(
        props.snow,
        sx,
        0,
        SPRITE_CELL_SIZE,
        SPRITE_CELL_SIZE,
        -drawSize / 2,
        drawY - pet.y,
        drawSize,
        drawSize,
      );
    } else if (isGuitarJamming && isImgReady(props.guitar)) {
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
      const fallbackSy =
        pet.behavior === 'snowPlay' ? BEHAVIOR_ROW.happy * SPRITE_CELL_SIZE : sy;
      ctx.drawImage(
        spriteSheet,
        sx,
        fallbackSy,
        SPRITE_CELL_SIZE,
        SPRITE_CELL_SIZE,
        -drawSize / 2,
        drawY - pet.y,
        drawSize,
        drawSize,
      );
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
