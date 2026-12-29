import {
  BEHAVIOR_ROW,
  SPRITE_CELL_SIZE,
  type PetArrow,
  type PetDamState,
  type PetEntity,
  type PetParticle,
  type PetTreat,
} from './petTypes';
import { DAM_FADE_DURATION_MS } from './petEngineCore';
import {
  drawMoneyParticle,
  drawThroneSprite,
  isOwlMergedWithThrone,
} from './petRoyalActions';
import {
  drawPoolBack,
  drawPoolFront,
  drawSplashParticle,
  getPoolGeometry,
  isLoonFlappingInPool,
  isLoonSwimmingInPool,
} from './petPoolActions';
import { getFlyShadowParams } from './petFlyActions';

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
  gnaw: HTMLImageElement | null;
  dam: HTMLImageElement | null;
  money: HTMLImageElement | null;
  throne: HTMLImageElement | null;
  fly?: HTMLImageElement | null;
  wizard?: HTMLImageElement | null;
  gift?: HTMLImageElement | null;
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
  } else if (pet.behavior === 'fly') {
    const flyShadow = getFlyShadowParams(pet);
    if (flyShadow) {
      sx = flyShadow.x;
      sy = flyShadow.y;
      rx *= flyShadow.scale;
      ry *= flyShadow.scale;
      alpha *= flyShadow.alphaScale;
    }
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
  } else if (p.kind === 'woodchip') {
    ctx.translate(p.x, p.y);
    ctx.rotate((p.ageMs / 110) * (p.id % 2 === 0 ? 1 : -1) + p.id);
    ctx.fillStyle = p.id % 2 === 0 ? '#c48a4e' : '#9c6230';
    ctx.strokeStyle = '#5e3819';
    ctx.lineWidth = 0.9;
    const w = 6 + (p.id % 3) * 2;
    const h = 3 + (p.id % 2) * 1.5;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeRect(-w / 2, -h / 2, w, h);
  } else if (p.kind === 'coin' || p.kind === 'bill') {
    drawMoneyParticle(ctx, p);
  } else if (p.kind === 'splash') {
    drawSplashParticle(ctx, p, isDark);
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

interface DamLogSpec {
  dx: number;
  dy: number;
  w: number;
  h: number;
  rot: number;
  tone: 'dark' | 'mid' | 'light';
}

const DAM_STAKES: ReadonlyArray<{ dx: number; h: number; rot: number }> = [
  { dx: -68, h: 34, rot: -0.14 },
  { dx: -26, h: 48, rot: -0.05 },
  { dx: 26, h: 50, rot: 0.06 },
  { dx: 68, h: 36, rot: 0.15 },
];

const DAM_LOGS: ReadonlyArray<DamLogSpec> = [
  // 1-й ярус (широка основа)
  { dx: -56, dy: -7, w: 54, h: 12, rot: -0.05, tone: 'dark' },
  { dx: 0, dy: -7, w: 62, h: 13, rot: 0.02, tone: 'mid' },
  { dx: 56, dy: -7, w: 54, h: 12, rot: 0.06, tone: 'dark' },
  { dx: -28, dy: -11, w: 56, h: 11, rot: 0.04, tone: 'light' },
  { dx: 30, dy: -11, w: 56, h: 11, rot: -0.04, tone: 'mid' },
  // 2-й ярус
  { dx: -46, dy: -19, w: 50, h: 11, rot: 0.08, tone: 'mid' },
  { dx: 4, dy: -20, w: 58, h: 12, rot: -0.03, tone: 'dark' },
  { dx: 48, dy: -19, w: 48, h: 11, rot: -0.09, tone: 'light' },
  { dx: -18, dy: -24, w: 48, h: 10, rot: -0.06, tone: 'light' },
  { dx: 24, dy: -24, w: 46, h: 10, rot: 0.07, tone: 'dark' },
  // 3-й ярус
  { dx: -32, dy: -32, w: 44, h: 10, rot: 0.06, tone: 'dark' },
  { dx: 12, dy: -33, w: 48, h: 10.5, rot: -0.05, tone: 'mid' },
  { dx: 36, dy: -31, w: 38, h: 9.5, rot: -0.11, tone: 'dark' },
  { dx: -6, dy: -38, w: 46, h: 10, rot: 0.03, tone: 'light' },
  // 4-й ярус (вершина)
  { dx: -18, dy: -45, w: 36, h: 9, rot: -0.08, tone: 'mid' },
  { dx: 16, dy: -45, w: 36, h: 9, rot: 0.09, tone: 'dark' },
  { dx: 0, dy: -51, w: 40, h: 9.5, rot: -0.02, tone: 'light' },
];

const DAM_TWIGS: ReadonlyArray<{ dx: number; dy: number; len: number; rot: number; leaf: boolean }> = [
  { dx: -74, dy: -18, len: 22, rot: -0.55, leaf: true },
  { dx: 74, dy: -16, len: 22, rot: 0.52, leaf: true },
  { dx: -44, dy: -36, len: 18, rot: -0.42, leaf: true },
  { dx: 44, dy: -35, len: 18, rot: 0.45, leaf: false },
  { dx: -14, dy: -54, len: 16, rot: -0.35, leaf: true },
];

function drawDamWater(ctx: CanvasRenderingContext2D, progress: number, isDark: boolean): void {
  const waterP = Math.min(1, progress * 1.4);
  ctx.save();
  ctx.globalAlpha *= 0.85 * waterP;

  // Водна гладь біля підніжжя греблі
  ctx.fillStyle = isDark ? 'rgba(56, 132, 184, 0.45)' : 'rgba(72, 158, 214, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 98 * waterP, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Світлі відблиски хвильок
  ctx.strokeStyle = isDark ? 'rgba(170, 224, 255, 0.55)' : 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (const [wx, wy, ww] of [[-58, 2, 22], [-10, 5, 28], [44, 1, 20]]) {
    ctx.beginPath();
    ctx.moveTo(wx - ww / 2, wy);
    ctx.lineTo(wx + ww / 2, wy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDamFlag(ctx: CanvasRenderingContext2D, flagP: number): void {
  if (flagP <= 0) return;
  const s = Math.min(1, flagP);
  ctx.save();
  ctx.translate(4, -54);
  ctx.scale(s, s);
  // Древко
  ctx.strokeStyle = '#5c3618';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -24);
  ctx.stroke();
  // Прапорець бобра
  ctx.fillStyle = '#d96443';
  ctx.strokeStyle = '#6e2a17';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(18, -19);
  ctx.lineTo(0, -13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDam(
  ctx: CanvasRenderingContext2D,
  dam: PetDamState,
  isDark: boolean,
): void {
  const count = Math.ceil(dam.progress * DAM_LOGS.length);
  if (count <= 0) return;

  const alpha =
    dam.phase === 'fading'
      ? Math.max(0, 1 - dam.fadeElapsedMs / DAM_FADE_DURATION_MS)
      : 1;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(dam.x, dam.y);

  drawDamWater(ctx, dam.progress, isDark);

  // Тінь під греблею
  ctx.fillStyle = isDark ? 'rgba(0,0,0,0.4)' : 'rgba(58,44,32,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 86, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Вертикальні палі
  const stakeP = Math.min(1, dam.progress * 2.2);
  for (const st of DAM_STAKES) {
    const sh = st.h * stakeP;
    ctx.save();
    ctx.translate(st.dx, 0);
    ctx.rotate(st.rot);
    ctx.fillStyle = '#683f1e';
    ctx.strokeStyle = '#3d220d';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-3.5, -sh, 7, sh, 2.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Яруси колод
  for (let i = 0; i < count; i++) {
    const log = DAM_LOGS[i];
    const logStart = i / DAM_LOGS.length;
    const localP = Math.min(1, (dam.progress - logStart) * DAM_LOGS.length);
    const dropY = (1 - localP) * -12;
    const scale = 0.72 + 0.28 * localP;

    ctx.save();
    ctx.translate(log.dx, log.dy + dropY);
    ctx.rotate(log.rot);
    ctx.scale(scale, scale);

    ctx.fillStyle =
      log.tone === 'light' ? '#b07642' : log.tone === 'mid' ? '#8f592c' : '#6e421e';
    ctx.strokeStyle = '#3d220d';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.roundRect(-log.w / 2, -log.h / 2, log.w, log.h, log.h / 2);
    ctx.fill();
    ctx.stroke();

    // Кора (текстурні штрихи)
    ctx.strokeStyle = 'rgba(45, 22, 8, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-log.w * 0.28, -log.h * 0.18);
    ctx.lineTo(log.w * 0.14, -log.h * 0.18);
    ctx.moveTo(-log.w * 0.1, log.h * 0.18);
    ctx.lineTo(log.w * 0.24, log.h * 0.18);
    ctx.stroke();

    // Зріз деревини на торці колоди
    ctx.fillStyle = '#e8c79b';
    ctx.strokeStyle = '#3d220d';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(log.w / 2 - 2.8, 0, 2.8, log.h * 0.43, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Гілочки та зелені листочки
  if (dam.progress > 0.45) {
    const twigP = Math.min(1, (dam.progress - 0.45) / 0.35);
    for (const tw of DAM_TWIGS) {
      ctx.save();
      ctx.translate(tw.dx, tw.dy);
      ctx.rotate(tw.rot);
      ctx.scale(twigP, twigP);
      ctx.strokeStyle = '#5c3618';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -tw.len);
      ctx.stroke();
      if (tw.leaf) {
        ctx.fillStyle = '#6c9c45';
        ctx.strokeStyle = '#36541e';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(4, -tw.len + 2, 5, 2.8, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Фінальний прапорець на вершині
  if (dam.progress > 0.85) {
    drawDamFlag(ctx, (dam.progress - 0.85) / 0.15);
  }

  ctx.restore();
}

function drawTreat(
  ctx: CanvasRenderingContext2D,
  treat: PetTreat,
  isDark: boolean,
): void {
  const bob = Math.abs(Math.sin(treat.ageMs * 0.006)) * 6;
  ctx.save();
  // Тінь під ласощами
  ctx.fillStyle = isDark ? 'rgba(0,0,0,0.34)' : 'rgba(58,44,32,0.18)';
  ctx.beginPath();
  ctx.ellipse(treat.x, treat.y + 1, 10 - bob * 0.35, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#000000';
  ctx.globalAlpha = 1;
  ctx.font = '26px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(treat.emoji, treat.x, treat.y - 2 - bob);
  ctx.restore();
}

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  pet: PetEntity,
  drawSize: number,
  isDark: boolean,
): void {
  const speech = pet.speech;
  if (!speech) return;
  const fadeIn = Math.min(1, speech.ageMs / 180);
  const remaining = speech.maxAgeMs - speech.ageMs;
  const fadeOut = remaining < 320 ? Math.max(0, remaining / 320) : 1;
  const alpha = fadeIn * fadeOut;
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '600 12px Manrope, sans-serif';
  const textWidth = ctx.measureText(speech.text).width;
  const padX = 10;
  const bw = Math.max(44, textWidth + padX * 2);
  const bh = 26;
  const bx = pet.x - bw / 2;
  const by = pet.y - drawSize - bh - 8;

  ctx.fillStyle = isDark ? 'rgba(35, 31, 28, 0.94)' : 'rgba(255, 251, 245, 0.96)';
  ctx.strokeStyle = isDark ? 'rgba(214, 188, 158, 0.35)' : 'rgba(138, 111, 86, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 11);
  ctx.fill();
  ctx.stroke();

  // Хвостик бульбашки
  ctx.beginPath();
  ctx.moveTo(pet.x - 5, by + bh);
  ctx.lineTo(pet.x, by + bh + 6);
  ctx.lineTo(pet.x + 5, by + bh);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isDark ? '#f5ece2' : '#2d241e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(speech.text, pet.x, by + bh / 2 + 0.5);
  ctx.restore();
}

export interface PetGiftDrawState {
  x: number;
  y: number;
  carried: boolean;
  count: number;
}

function drawPixelGift(
  ctx: CanvasRenderingContext2D,
  gift: PetGiftDrawState,
  isDark: boolean,
): void {
  const x = Math.round(gift.x);
  const y = Math.round(gift.y);
  ctx.save();
  if (!gift.carried) {
    ctx.fillStyle = isDark ? 'rgba(0,0,0,0.35)' : 'rgba(58,44,32,0.18)';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 13, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#c45d3e';
  ctx.fillRect(x - 12, y - 16, 24, 16);
  ctx.fillStyle = '#d97654';
  ctx.fillRect(x - 10, y - 14, 20, 12);
  ctx.fillStyle = '#a8472b';
  ctx.fillRect(x - 14, y - 22, 28, 7);
  ctx.fillStyle = '#e07a5f';
  ctx.fillRect(x - 12, y - 21, 24, 5);
  ctx.fillStyle = '#f5cf6b';
  ctx.fillRect(x - 3, y - 22, 6, 22);
  ctx.fillRect(x - 12, y - 11, 24, 4);
  ctx.fillRect(x - 7, y - 26, 6, 4);
  ctx.fillRect(x + 1, y - 26, 6, 4);
  ctx.fillStyle = '#d49a1a';
  ctx.fillRect(x - 2, y - 25, 4, 3);
  ctx.strokeStyle = isDark ? '#1e1915' : '#4a3121';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 12, y - 16, 24, 16);
  ctx.strokeRect(x - 14, y - 22, 28, 7);
  if (!gift.carried && gift.count > 0) {
    ctx.fillStyle = '#c45d3e';
    ctx.beginPath();
    ctx.arc(x + 13, y - 22, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isDark ? '#1e1915' : '#fff8f0';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(gift.count), x + 13, y - 21.5);
  }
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
  gift: PetGiftDrawState | null = null,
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

  if (pet.dam) {
    drawDam(ctx, pet.dam, isDark);
  }

  const swimmingInPool = isLoonSwimmingInPool(pet);
  if (pet.pool) {
    drawPoolBack(ctx, pet.pool, camera.drawSize, isDark);
    if (!swimmingInPool) {
      drawPoolFront(ctx, pet.pool, camera.drawSize, isDark);
    }
  }

  const mergedOnThrone = isOwlMergedWithThrone(pet) && isImgReady(props.throne);
  if (pet.throne && !mergedOnThrone) {
    drawThroneSprite(ctx, pet.throne, props.throne, camera.drawSize, isDark);
  }

  if (pet.treat) {
    drawTreat(ctx, pet.treat, isDark);
  }

  if (mergedOnThrone && pet.throne) {
    drawThroneSprite(ctx, pet.throne, props.throne, camera.drawSize, isDark);
  } else if (!swimmingInPool) {
    drawShadow(ctx, pet, isDark);
  }

  if (!mergedOnThrone && isImgReady(spriteSheet)) {
    const drawSize = camera.drawSize;
    const isChasePausedAtCursor =
      pet.behavior === 'chase' &&
      Math.hypot(pet.targetX - pet.x, pet.targetY - pet.y) <= 32;
    let row = isChasePausedAtCursor ? BEHAVIOR_ROW.idle : BEHAVIOR_ROW[pet.behavior];
    if (pet.behavior === 'throne') {
      row =
        pet.throne?.phase === 'approaching'
          ? BEHAVIOR_ROW.walk
          : pet.throne?.phase === 'appearing'
            ? BEHAVIOR_ROW.idle
            : BEHAVIOR_ROW.sit;
    } else if (pet.behavior === 'pool') {
      const phase = pet.pool?.phase;
      row =
        phase === 'approaching'
          ? BEHAVIOR_ROW.walk
          : phase === 'entering' || phase === 'exiting'
            ? BEHAVIOR_ROW.jump
            : isLoonFlappingInPool(pet)
              ? BEHAVIOR_ROW.happy
              : BEHAVIOR_ROW.idle;
    }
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
    if (swimmingInPool && pet.pool) {
      const geom = getPoolGeometry(drawSize);
      const waterClipY = pet.pool.y + geom.waterY + 6;
      ctx.beginPath();
      ctx.rect(
        pet.pool.x - geom.rx - 20,
        pet.pool.y - drawSize * 1.8,
        (geom.rx + 20) * 2,
        waterClipY - (pet.pool.y - drawSize * 1.8),
      );
      ctx.clip();
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(pet.x, pet.y);
    if (swimmingInPool && pet.pool) {
      ctx.rotate(Math.sin(pet.pool.elapsedMs * 0.005) * 0.045);
    }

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

    if (pet.behavior === 'fly' && isImgReady(props.fly ?? null) && props.fly) {
      const flySize = Math.round(drawSize * 1.48);
      const flyOffsetY = drawY - pet.y - Math.round((flySize - drawSize) * 0.62);
      ctx.drawImage(
        props.fly,
        sx,
        0,
        SPRITE_CELL_SIZE,
        SPRITE_CELL_SIZE,
        -flySize / 2,
        flyOffsetY,
        flySize,
        flySize,
      );
    } else if (pet.behavior === 'wizard' && isImgReady(props.wizard ?? null) && props.wizard) {
      const wizardSize = Math.round(drawSize * 1.12);
      ctx.drawImage(
        props.wizard,
        sx,
        0,
        SPRITE_CELL_SIZE,
        SPRITE_CELL_SIZE,
        -wizardSize / 2,
        3 - wizardSize,
        wizardSize,
        wizardSize,
      );
    } else if (gift?.carried && isImgReady(props.gift ?? null) && props.gift) {
      ctx.drawImage(
        props.gift,
        sx,
        0,
        SPRITE_CELL_SIZE,
        SPRITE_CELL_SIZE,
        -drawSize / 2,
        drawY - pet.y,
        drawSize,
        drawSize,
      );
    } else if (hasDragSprite && props.drag) {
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
    } else if (pet.behavior === 'gnaw' && isImgReady(props.gnaw)) {
      ctx.drawImage(
        props.gnaw,
        sx,
        0,
        SPRITE_CELL_SIZE,
        SPRITE_CELL_SIZE,
        -drawSize / 2,
        drawY - pet.y,
        drawSize,
        drawSize,
      );
    } else if (pet.behavior === 'buildDam' && isImgReady(props.dam)) {
      ctx.drawImage(
        props.dam,
        sx,
        0,
        SPRITE_CELL_SIZE,
        SPRITE_CELL_SIZE,
        -drawSize / 2,
        drawY - pet.y,
        drawSize,
        drawSize,
      );
    } else if (pet.behavior === 'throwMoney' && isImgReady(props.money)) {
      ctx.drawImage(
        props.money,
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
    if (swimmingInPool && pet.pool) {
      const geom = getPoolGeometry(drawSize);
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(224, 242, 254, 0.72)' : 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(pet.x, pet.pool.y + geom.waterY + 5, 19, 4.2, 0, 0.15, Math.PI - 0.15);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (pet.pool && swimmingInPool) {
    drawPoolFront(ctx, pet.pool, camera.drawSize, isDark);
  }

  for (const arrow of pet.arrows) {
    drawArrow(ctx, arrow);
  }

  for (const particle of pet.particles) {
    drawParticle(ctx, particle, isDark);
  }

  drawSpeechBubble(ctx, pet, camera.drawSize, isDark);
  if (gift && (!gift.carried || !isImgReady(props.gift ?? null))) {
    drawPixelGift(ctx, gift, isDark);
  }
  ctx.restore();
}
