export class CursorEffectsController {
  private reticle: HTMLDivElement | null = null;
  private dot: HTMLDivElement | null = null;
  private labelEl: HTMLSpanElement | null = null;
  private spotlight: HTMLDivElement | null = null;
  private rafId: number | null = null;
  private active = false;

  private targetX = -200;
  private targetY = -200;
  private currentX = -200;
  private currentY = -200;
  private hasMoved = false;
  private pointerDirty = false;
  private lastEventTarget: HTMLElement | null = null;

  private activeMagnetic: HTMLElement | null = null;
  private activeMagneticRect: DOMRect | null = null;
  private activeTilt: HTMLElement | null = null;
  private activeTiltRect: DOMRect | null = null;

  private boundMove = (e: PointerEvent) => this.onPointerMove(e);
  private boundLeave = () => this.onPointerLeave();
  private boundDown = () => this.onPointerDown();
  private boundUp = () => this.onPointerUp();

  private isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return !coarse && !reduced;
  }

  mount(enabled: boolean): void {
    this.unmount();
    if (!enabled || !this.isSupported()) return;

    this.active = true;
    document.body.classList.add('has-custom-cursor');

    this.spotlight = document.createElement('div');
    this.spotlight.className = 'cursor-spotlight';
    this.spotlight.setAttribute('aria-hidden', 'true');

    this.reticle = document.createElement('div');
    this.reticle.className = 'cursor-reticle';
    this.reticle.setAttribute('aria-hidden', 'true');

    const reticleBox = document.createElement('span');
    reticleBox.className = 'cursor-reticle-box';
    this.reticle.appendChild(reticleBox);

    this.labelEl = document.createElement('span');
    this.labelEl.className = 'cursor-reticle-label';
    this.reticle.appendChild(this.labelEl);

    this.dot = document.createElement('div');
    this.dot.className = 'cursor-dot';
    this.dot.setAttribute('aria-hidden', 'true');

    document.body.append(this.spotlight, this.reticle, this.dot);

    window.addEventListener('pointermove', this.boundMove, { passive: true });
    document.addEventListener('mouseleave', this.boundLeave);
    window.addEventListener('pointerdown', this.boundDown, { passive: true });
    window.addEventListener('pointerup', this.boundUp, { passive: true });

    this.bindInteractiveTargets();
  }

  unmount(): void {
    this.active = false;
    document.body.classList.remove('has-custom-cursor');
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('pointermove', this.boundMove);
    document.removeEventListener('mouseleave', this.boundLeave);
    window.removeEventListener('pointerdown', this.boundDown);
    window.removeEventListener('pointerup', this.boundUp);

    this.spotlight?.remove();
    this.reticle?.remove();
    this.dot?.remove();
    this.spotlight = null;
    this.reticle = null;
    this.labelEl = null;
    this.dot = null;
    this.hasMoved = false;
    this.pointerDirty = false;
    this.lastEventTarget = null;
    this.activeMagnetic = null;
    this.activeMagneticRect = null;
    this.activeTilt = null;
    this.activeTiltRect = null;
  }

  refreshInteractiveTargets(): void {
    if (!this.active) return;
    this.bindInteractiveTargets();
  }

  private bindInteractiveTargets(): void {
    document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
      if (el.dataset.magneticBound === '1') return;
      el.dataset.magneticBound = '1';

      el.addEventListener('pointerenter', () => {
        if (!this.active) return;
        this.activeMagnetic = el;
        this.activeMagneticRect = el.getBoundingClientRect();
      });

      el.addEventListener('pointerleave', () => {
        if (this.activeMagnetic === el) {
          this.activeMagnetic = null;
          this.activeMagneticRect = null;
        }
        el.style.transform = '';
      });
    });

    document.querySelectorAll<HTMLElement>('[data-tilt-card]').forEach((card) => {
      if (card.dataset.tiltBound === '1') return;
      card.dataset.tiltBound = '1';

      card.addEventListener('pointerenter', () => {
        if (!this.active) return;
        this.activeTilt = card;
        this.activeTiltRect = card.getBoundingClientRect();
      });

      card.addEventListener('pointerleave', () => {
        if (this.activeTilt === card) {
          this.activeTilt = null;
          this.activeTiltRect = null;
        }
        card.style.transform = '';
      });
    });
  }

  private onPointerMove(e: PointerEvent): void {
    if (e.pointerType === 'touch') return;
    this.targetX = e.clientX;
    this.targetY = e.clientY;
    this.lastEventTarget = e.target as HTMLElement | null;
    this.pointerDirty = true;

    if (!this.hasMoved) {
      this.currentX = e.clientX;
      this.currentY = e.clientY;
      this.hasMoved = true;
      this.reticle?.classList.add('is-visible');
      this.dot?.classList.add('is-visible');
      this.spotlight?.classList.add('is-visible');
    }

    this.scheduleFrame();
  }

  private scheduleFrame(): void {
    if (!this.active || this.rafId !== null) return;
    this.rafId = requestAnimationFrame(() => this.tick());
  }

  private onPointerLeave(): void {
    this.reticle?.classList.remove('is-visible');
    this.dot?.classList.remove('is-visible');
    this.spotlight?.classList.remove('is-visible');
    this.hasMoved = false;
    this.pointerDirty = false;
    if (this.activeMagnetic) {
      this.activeMagnetic.style.transform = '';
      this.activeMagnetic = null;
      this.activeMagneticRect = null;
    }
    if (this.activeTilt) {
      this.activeTilt.style.transform = '';
      this.activeTilt = null;
      this.activeTiltRect = null;
    }
  }

  private onPointerDown(): void {
    this.reticle?.classList.add('is-pressed');
  }

  private onPointerUp(): void {
    this.reticle?.classList.remove('is-pressed');
  }

  private tick(): void {
    this.rafId = null;
    if (!this.active) return;

    if (this.pointerDirty) {
      this.pointerDirty = false;

      if (this.dot) {
        this.dot.style.transform = `translate3d(${this.targetX}px, ${this.targetY}px, 0)`;
      }
      if (this.spotlight) {
        this.spotlight.style.transform = `translate3d(${this.targetX}px, ${this.targetY}px, 0)`;
      }

      if (this.activeMagnetic) {
        const rect = this.activeMagnetic.getBoundingClientRect();
        const dx = (this.targetX - (rect.left + rect.width / 2)) * 0.14;
        const dy = (this.targetY - (rect.top + rect.height / 2)) * 0.14;
        this.activeMagnetic.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      }

      if (this.activeTilt) {
        const rect = this.activeTilt.getBoundingClientRect();
        const x = (this.targetX - rect.left) / rect.width - 0.5;
        const y = (this.targetY - rect.top) / rect.height - 0.5;
        this.activeTilt.style.transform = `perspective(1000px) rotateY(${(x * 4.2).toFixed(2)}deg) rotateX(${(-y * 4.2).toFixed(2)}deg)`;
      }

      const cursorZone = this.lastEventTarget?.closest<HTMLElement>('[data-cursor-label]');
      const interactive = this.lastEventTarget?.closest<HTMLElement>('a, button, [role="button"], input, textarea, select');

      if (this.reticle && this.labelEl) {
        if (cursorZone?.dataset.cursorLabel) {
          this.reticle.classList.add('is-labeled');
          this.reticle.classList.remove('is-hovering');
          this.labelEl.textContent = cursorZone.dataset.cursorLabel;
        } else if (interactive) {
          this.reticle.classList.add('is-hovering');
          this.reticle.classList.remove('is-labeled');
          this.labelEl.textContent = '';
        } else {
          this.reticle.classList.remove('is-hovering', 'is-labeled');
          this.labelEl.textContent = '';
        }
      }
    }

    const ease = 0.22;
    const dx = this.targetX - this.currentX;
    const dy = this.targetY - this.currentY;
    this.currentX += dx * ease;
    this.currentY += dy * ease;

    if (this.reticle) {
      this.reticle.style.transform = `translate3d(${this.currentX.toFixed(2)}px, ${this.currentY.toFixed(2)}px, 0)`;
    }

    if (this.hasMoved && (Math.abs(dx) > 0.2 || Math.abs(dy) > 0.2)) {
      this.rafId = requestAnimationFrame(() => this.tick());
    }
  }
}

export const cursorEffects = new CursorEffectsController();
