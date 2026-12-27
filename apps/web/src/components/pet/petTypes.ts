export type PetBehavior =
  | 'idle'
  | 'walk'
  | 'chase'
  | 'happy'
  | 'sleep'
  | 'sit'
  | 'jump'
  | 'shoot'
  | 'bow'
  | 'guitar'
  | 'read'
  | 'shred'
  | 'snowPlay'
  | 'drag';

export type PetFacing = 'left' | 'right';

export type PetParticleKind =
  | 'heart'
  | 'zzz'
  | 'sparkle'
  | 'note'
  | 'shred'
  | 'snow';

export type PetAdminCommand =
  | 'idle'
  | 'walk'
  | 'chase'
  | 'perch'
  | 'perchWalk'
  | 'happy'
  | 'sleep'
  | 'shoot'
  | 'bow'
  | 'guitar'
  | 'read'
  | 'shred'
  | 'summon'
  | 'snow';

export interface PetParticle {
  id: number;
  kind: PetParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ageMs: number;
  maxAgeMs: number;
}

export interface PetArrow {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ageMs: number;
  maxAgeMs: number;
}

export interface PetPerchRef {
  element: Element;
  offsetX: number;
}

export interface PetShredTarget {
  element: HTMLElement;
  clawRatioX: number;
  startY: number;
  endY: number;
}

export interface PetJumpState {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  elapsedMs: number;
  durationMs: number;
  arcHeight: number;
}

export interface PetWorldBounds {
  width: number;
  height: number;
  headerBottom: number;
  minY: number;
  drawSize: number;
}

export interface PetPointerState {
  x: number;
  y: number;
  lastMoveMs: number;
}

export interface PetSnapshot {
  behavior: PetBehavior;
  x: number;
  y: number;
  isPerched: boolean;
  autoBehavior: boolean;
}

export interface PetEntity {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  facing: PetFacing;
  behavior: PetBehavior;
  stateTimerMs: number;
  frameIndex: number;
  frameElapsedMs: number;
  particles: PetParticle[];
  nextParticleId: number;
  arrows: PetArrow[];
  nextArrowId: number;
  sleepParticleCooldownMs: number;
  chaseCooldownMs: number;
  perchCooldownMs: number;
  shootCooldownMs: number;
  shootElapsedMs: number;
  arrowFired: boolean;
  bowCooldownMs: number;
  bowElapsedMs: number;
  guitarCooldownMs: number;
  guitarElapsedMs: number;
  guitarNoteCooldownMs: number;
  readCooldownMs: number;
  readElapsedMs: number;
  shredCooldownMs: number;
  shredElapsedMs: number;
  shredParticleCooldownMs: number;
  targetShred: PetShredTarget | null;
  activeShred: PetShredTarget | null;
  snowPlayCooldownMs: number;
  snowPlayElapsedMs: number;
  snowPlayBaseY: number;
  snowParticleCooldownMs: number;
  targetSnowPlay: boolean;
  targetPerch: PetPerchRef | null;
  perchedOn: PetPerchRef | null;
  jump: PetJumpState | null;
  dragTargetX: number;
  dragTargetY: number;
  dragVx: number;
  dragVy: number;
  dragTilt: number;
  dragTiltVel: number;
  dragLift: number;
}

export const SPRITE_CELL_SIZE = 192;
export const SPRITE_COLS = 4;
export const PET_DRAW_SIZE_MOBILE = 80;
export const PET_DRAW_SIZE_DESKTOP = 106;
export const PET_PADDING_X = 56;
export const PET_PADDING_BOTTOM = 16;

export function getPetDrawSize(viewportWidth: number): number {
  return viewportWidth >= 768 ? PET_DRAW_SIZE_DESKTOP : PET_DRAW_SIZE_MOBILE;
}

export const BEHAVIOR_ROW: Record<PetBehavior, number> = {
  idle: 0,
  walk: 1,
  chase: 1,
  happy: 2,
  sleep: 3,
  sit: 4,
  jump: 5,
  shoot: 6,
  bow: 7,
  guitar: 0,
  read: 6,
  shred: 6,
  snowPlay: 0,
  drag: 5,
};

export const BEHAVIOR_FRAME_MS: Record<PetBehavior, number> = {
  idle: 420,
  walk: 145,
  chase: 92,
  happy: 135,
  sleep: 480,
  sit: 480,
  jump: 120,
  shoot: 320,
  bow: 300,
  guitar: 240,
  read: 520,
  shred: 170,
  snowPlay: 195,
  drag: 340,
};
