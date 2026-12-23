const CONFETTI_COLORS: readonly string[] = [
  '#F3BE4F',
  '#D66847',
  '#639667',
  '#7FB2D9',
  '#FFF0C2',
  '#C94A4A',
];

const PARTICLE_COUNT = 44;

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function spawnParticle(originX: number, originY: number, index: number): void {
  const piece = document.createElement('span');
  const size = 5 + Math.random() * 5;
  piece.style.cssText = [
    'position:fixed',
    'z-index:60',
    'pointer-events:none',
    `left:${originX}px`,
    `top:${originY}px`,
    `width:${size}px`,
    `height:${size * 0.6}px`,
    `background:${CONFETTI_COLORS[index % CONFETTI_COLORS.length]}`,
    'border-radius:1px',
  ].join(';');
  document.body.appendChild(piece);

  const dx = (Math.random() - 0.5) * 320;
  const rise = 120 + Math.random() * 180;
  const fall = 160 + Math.random() * 120;
  const spin = (Math.random() - 0.5) * 900;
  const animation = piece.animate(
    [
      { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
      {
        transform: `translate(${dx * 0.6}px, ${-rise}px) rotate(${spin * 0.5}deg)`,
        opacity: 1,
        offset: 0.4,
      },
      {
        transform: `translate(${dx}px, ${fall}px) rotate(${spin}deg)`,
        opacity: 0,
      },
    ],
    { duration: 1300 + Math.random() * 700, easing: 'cubic-bezier(0.22, 0.8, 0.4, 1)' },
  );
  const cleanup = (): void => piece.remove();
  animation.onfinish = cleanup;
  animation.oncancel = cleanup;
}

/** Салют із конфеті з точки (x, y) у координатах viewport. */
export function burstConfetti(originX: number, originY: number): void {
  if (typeof document === 'undefined' || prefersReducedMotion()) {
    return;
  }
  for (let i = 0; i < PARTICLE_COUNT; i += 1) {
    spawnParticle(originX, originY, i);
  }
}
