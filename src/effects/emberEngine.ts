import { prefersReducedMotion } from './routeTransition';

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  swayPhase: number;
  swaySpeed: number;
}

/**
 * Lightweight, GPU-friendly monochromatic crimson ember particle layer.
 * Caps DPR at 1.5, caps particle count based on viewport/hardware,
 * throttles pointer drift to rAF, pauses when hidden, and honors reduced motion.
 */
export class EmberEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private particles: EmberParticle[] = [];
  private rafId: number | null = null;
  private resizeRaf: number | null = null;
  private active = false;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private maxParticles = 20;
  private pointerBiasX = 0;
  private pointerBiasY = 0;
  private lastTimestamp = 0;
  private slowFrameStreak = 0;

  private boundResize = () => this.scheduleResize();
  private boundPointer = (e: PointerEvent) => this.onPointerMove(e);
  private boundVisibility = () => this.onVisibilityChange();

  mount(parent: HTMLElement = document.body): void {
    this.unmount();
    if (typeof window === 'undefined' || prefersReducedMotion()) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'ember-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    parent.prepend(canvas);

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      canvas.remove();
      return;
    }

    this.canvas = canvas;
    this.ctx = ctx;
    this.active = true;

    this.configureBudget();
    this.resizeNow();
    this.seedParticles();

    window.addEventListener('resize', this.boundResize, { passive: true });
    window.addEventListener('pointermove', this.boundPointer, { passive: true });
    document.addEventListener('visibilitychange', this.boundVisibility);

    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  unmount(): void {
    this.active = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.resizeRaf !== null) {
      cancelAnimationFrame(this.resizeRaf);
      this.resizeRaf = null;
    }
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('pointermove', this.boundPointer);
    document.removeEventListener('visibilitychange', this.boundVisibility);

    this.canvas?.remove();
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.slowFrameStreak = 0;
  }

  private configureBudget(): void {
    const narrow = window.innerWidth < 780;
    const cores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 8;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.maxParticles = narrow || cores <= 4 ? 12 : 22;
  }

  private scheduleResize(): void {
    if (!this.active || this.resizeRaf !== null) return;
    this.resizeRaf = requestAnimationFrame(() => {
      this.resizeRaf = null;
      this.configureBudget();
      this.resizeNow();
    });
  }

  private resizeNow(): void {
    if (!this.canvas || !this.ctx) return;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    if (this.particles.length > this.maxParticles) {
      this.particles.length = this.maxParticles;
    }
  }

  private spawnParticle(randomY = false): EmberParticle {
    const maxLife = 180 + Math.random() * 220;
    return {
      x: Math.random() * (this.width || 1200),
      y: randomY ? Math.random() * (this.height || 800) : (this.height || 800) + 12,
      vx: (Math.random() - 0.5) * 0.25,
      vy: -(0.28 + Math.random() * 0.45),
      radius: 1.1 + Math.random() * 1.9,
      alpha: 0.22 + Math.random() * 0.42,
      life: randomY ? Math.random() * maxLife : 0,
      maxLife,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 0.015 + Math.random() * 0.02,
    };
  }

  private seedParticles(): void {
    this.particles = [];
    for (let i = 0; i < this.maxParticles; i += 1) {
      this.particles.push(this.spawnParticle(true));
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (e.pointerType === 'touch' || !this.width || !this.height) return;
    this.pointerBiasX = (e.clientX / this.width - 0.5) * 0.28;
    this.pointerBiasY = (e.clientY / this.height - 0.5) * 0.14;
  }

  private onVisibilityChange(): void {
    if (!this.active) return;
    if (document.hidden) {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    } else if (this.rafId === null) {
      this.lastTimestamp = performance.now();
      this.loop(this.lastTimestamp);
    }
  }

  private loop(timestamp: number): void {
    if (!this.active || !this.ctx || document.hidden) return;

    const dtMs = Math.min(timestamp - this.lastTimestamp, 64);
    this.lastTimestamp = timestamp;
    const dtScale = dtMs / 16.6667;

    // Graceful degradation if frame budget dips toward 30fps
    if (dtMs > 34) {
      this.slowFrameStreak += 1;
      if (this.slowFrameStreak >= 8 && this.particles.length > 8) {
        this.maxParticles = Math.max(8, Math.floor(this.particles.length * 0.65));
        this.particles.length = this.maxParticles;
        this.slowFrameStreak = 0;
      }
    } else {
      this.slowFrameStreak = 0;
    }

    const isPaper = document.documentElement.getAttribute('data-theme') === 'paper';
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    for (let i = 0; i < this.particles.length; i += 1) {
      const p = this.particles[i];
      p.life += dtScale;
      p.swayPhase += p.swaySpeed * dtScale;
      p.x += (p.vx + Math.sin(p.swayPhase) * 0.18 + this.pointerBiasX) * dtScale;
      p.y += (p.vy + this.pointerBiasY) * dtScale;

      if (p.y < -16 || p.life >= p.maxLife || p.x < -20 || p.x > this.width + 20) {
        this.particles[i] = this.spawnParticle(false);
        continue;
      }

      const progress = p.life / p.maxLife;
      const fade = Math.sin(progress * Math.PI);
      const opacity = (p.alpha * fade * (isPaper ? 0.52 : 0.9)).toFixed(3);
      const lightness = isPaper ? '42%' : '58%';
      const saturation = isPaper ? '74%' : '82%';

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(355, ${saturation}, ${lightness}, ${opacity})`;
      ctx.fill();
    }

    this.rafId = requestAnimationFrame((ts) => this.loop(ts));
  }
}

export const emberEngine = new EmberEngine();

