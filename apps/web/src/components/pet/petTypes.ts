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
  | 'gnaw'
  | 'buildDam'
  | 'throwMoney'
  | 'throne'
  | 'pool'
  | 'fetchTreat'
  | 'snowPlay'
  | 'fly'
  | 'wizard'
  | 'drag';

export type PetFacing = 'left' | 'right';

export type PetParticleKind =
  | 'heart'
  | 'zzz'
  | 'sparkle'
  | 'note'
  | 'shred'
  | 'woodchip'
  | 'snow'
  | 'coin'
  | 'bill'
  | 'splash';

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
  | 'gnaw'
  | 'buildDam'
  | 'money'
  | 'throne'
  | 'pool'
  | 'treat'
  | 'summon'
  | 'snow'
  | 'fly'
  | 'wizard';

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

export interface PetGnawTarget {
  element: HTMLElement;
  side: 'left' | 'right';
  biteRatioY: number;
}

export type PetThronePhase =
  | 'appearing'
  | 'approaching'
  | 'mounting'
  | 'sitting'
  | 'dismounting'
  | 'fading';

export interface PetThroneState {
  x: number;
  y: number;
  phase: PetThronePhase;
  elapsedMs: number;
  frameIndex: number;
}

export type PetPoolPhase =
  | 'appearing'
  | 'approaching'
  | 'entering'
  | 'swimming'
  | 'exiting'
  | 'fading';

export interface PetPoolState {
  x: number;
  y: number;
  phase: PetPoolPhase;
  elapsedMs: number;
  swimX: number;
  swimDir: -1 | 1;
  entryStartX: number;
  entryStartY: number;
  exitTargetX: number;
  exitTargetY: number;
}

export interface PetDamState {
  x: number;
  y: number;
  progress: number;
  phase: 'building' | 'standing' | 'fading';
  ageMs: number;
  fadeElapsedMs: number;
}

export interface PetSpeechBubble {
  text: string;
  ageMs: number;
  maxAgeMs: number;
}

export interface PetTreat {
  x: number;
  y: number;
  emoji: string;
  ageMs: number;
}

export interface PetFlyState {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  elapsedMs: number;
  durationMs: number;
  cruiseHeight: number;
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

export interface PetCapabilities {
  canRead: boolean;
  canShoot: boolean;
  canBow: boolean;
  canPlayGuitar: boolean;
  canShred: boolean;
  canGnaw: boolean;
  canBuildDam: boolean;
  canThrowMoney: boolean;
  canSitThrone: boolean;
  canSwimPool: boolean;
  canFly: boolean;
  canCastMagic: boolean;
  speechEnabled?: boolean;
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
  gnawCooldownMs: number;
  gnawElapsedMs: number;
  gnawParticleCooldownMs: number;
  targetGnaw: PetGnawTarget | null;
  activeGnaw: PetGnawTarget | null;
  damCooldownMs: number;
  damElapsedMs: number;
  damParticleCooldownMs: number;
  targetBuildDam: boolean;
  dam: PetDamState | null;
  moneyCooldownMs: number;
  moneyElapsedMs: number;
  moneyParticleCooldownMs: number;
  throneCooldownMs: number;
  throneSparkleCooldownMs: number;
  throne: PetThroneState | null;
  poolCooldownMs: number;
  poolSplashCooldownMs: number;
  pool: PetPoolState | null;
  flyCooldownMs: number;
  flySparkleCooldownMs: number;
  fly: PetFlyState | null;
  wizardCooldownMs: number;
  wizardElapsedMs: number;
  wizardSparkleCooldownMs: number;
  speech: PetSpeechBubble | null;
  treat: PetTreat | null;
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
  gnaw: 2,
  buildDam: 1,
  throwMoney: 2,
  throne: 4,
  pool: 0,
  fetchTreat: 1,
  snowPlay: 0,
  fly: 5,
  wizard: 0,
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
  gnaw: 125,
  buildDam: 130,
  throwMoney: 220,
  throne: 340,
  pool: 260,
  fetchTreat: 95,
  snowPlay: 195,
  fly: 115,
  wizard: 240,
  drag: 340,
};
