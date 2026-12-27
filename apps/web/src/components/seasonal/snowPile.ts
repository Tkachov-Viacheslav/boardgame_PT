const COLUMN_WIDTH = 4;
const BASE_HEIGHT = 40;
const MAX_HEIGHT = 78;
const MIN_HEIGHT = 2;
const MAX_PARTICLES = 140;
const GRAVITY = 0.16;
const SMOOTHING = 0.08;
const REGROWTH = 0.0016;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

/** Симуляція замету: карта висот колонок + частинки снігу, що злітають. */
export class SnowPile {
  private heights = new Float32Array(0);
  private targets = new Float32Array(0);
  private particles: Particle[] = [];
  private width = 0;
  private height = 0;

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    const columns = Math.ceil(width / COLUMN_WIDTH) + 1;
    this.targets = new Float32Array(columns);
    for (let i = 0; i < columns; i += 1) {
      this.targets[i] = BASE_HEIGHT + Math.sin(i * 0.07) * 5 + Math.sin(i * 0.19) * 2;
    }
    this.heights = Float32Array.from(this.targets);
    this.particles = [];
  }

  /** Висота снігу (px) у горизонтальній позиції x. */
  heightAt(x: number): number {
    const index = Math.min(this.heights.length - 1, Math.max(0, Math.round(x / COLUMN_WIDTH)));
    return this.heights[index] ?? 0;
  }

  /** Розгрібає сніг навколо точки x і викидає частинки. */
  dig(x: number, radius: number, power: number, pushX: number, maxParticles = 14): void {
    const center = x / COLUMN_WIDTH;
    const span = radius / COLUMN_WIDTH;
    let removed = 0;
    for (let i = Math.max(0, Math.floor(center - span)); i <= Math.min(this.heights.length - 1, Math.ceil(center + span)); i += 1) {
      const falloff = 1 - Math.abs(i - center) / span;
      if (falloff <= 0) continue;
      const current = this.heights[i] ?? 0;
      const next = Math.max(MIN_HEIGHT, current - power * falloff);
      removed += current - next;
      this.heights[i] = next;
    }
    this.emit(x, removed, pushX, maxParticles);
  }

  private emit(x: number, removed: number, pushX: number, maxParticles: number): void {
    const count = Math.min(maxParticles, Math.floor(removed * 0.7));
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i += 1) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 24,
        y: this.height - this.heightAt(x) - 2,
        vx: pushX * 0.25 + (Math.random() - 0.5) * 2.4,
        vy: -(1.2 + Math.random() * 3.2),
        radius: 1.2 + Math.random() * 1.8,
      });
    }
  }

  step(): void {
    this.relax();
    this.moveParticles();
  }

  private relax(): void {
    const last = this.heights.length - 1;
    for (let i = 1; i < last; i += 1) {
      const current = this.heights[i] ?? 0;
      const average = ((this.heights[i - 1] ?? 0) + (this.heights[i + 1] ?? 0)) / 2;
      const target = this.targets[i] ?? 0;
      this.heights[i] = current + (average - current) * SMOOTHING + (target - current) * REGROWTH;
    }
  }

  private moveParticles(): void {
    this.particles = this.particles.filter((p) => {
      p.vy += GRAVITY;
      p.x += p.vx;
      p.y += p.vy;
      const surface = this.height - this.heightAt(p.x);
      if (p.vy > 0 && p.y >= surface) {
        this.settle(p.x);
        return false;
      }
      return p.x >= 0 && p.x <= this.width;
    });
  }

  private settle(x: number): void {
    const index = Math.round(x / COLUMN_WIDTH);
    if (index >= 0 && index < this.heights.length) {
      this.heights[index] = Math.min(MAX_HEIGHT, (this.heights[index] ?? 0) + 0.45);
    }
  }

  draw(ctx: CanvasRenderingContext2D, dark: boolean): void {
    ctx.clearRect(0, 0, this.width, this.height);
    this.drawFrontDrift(ctx, dark);
    this.drawParticles(ctx, dark);
  }

  private drawFrontDrift(ctx: CanvasRenderingContext2D, dark: boolean): void {
    ctx.beginPath();
    ctx.moveTo(0, this.height);
    for (let i = 0; i < this.heights.length; i += 1) {
      ctx.lineTo(i * COLUMN_WIDTH, this.height - (this.heights[i] ?? 0));
    }
    ctx.lineTo(this.width, this.height);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, this.height - MAX_HEIGHT, 0, this.height);
    if (dark) {
      grad.addColorStop(0, '#e9f2fb');
      grad.addColorStop(0.55, '#cadceb');
      grad.addColorStop(1, '#9ab3cc');
    } else {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(1, '#e8f2fc');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < this.heights.length; i += 1) {
      const x = i * COLUMN_WIDTH;
      const y = this.height - (this.heights[i] ?? 0);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = dark ? '#ffffff' : '#b4cde3';
    ctx.lineWidth = dark ? 1.8 : 1.2;
    if (dark) {
      ctx.shadowColor = 'rgba(210, 232, 255, 0.5)';
      ctx.shadowBlur = 6;
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, dark: boolean): void {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = dark ? 'rgba(154, 179, 204, 0.65)' : 'rgba(120, 160, 200, 0.55)';
    ctx.lineWidth = 0.8;
    for (const p of this.particles) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}
