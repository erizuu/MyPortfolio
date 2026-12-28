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
    this.loop();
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
  }

  refreshInteractiveTargets(): void {
    if (!this.active) return;
    this.bindInteractiveTargets();
  }

  private bindInteractiveTargets(): void {
    document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
      if (el.dataset.magneticBound === '1') return;
      el.dataset.magneticBound = '1';

      el.addEventListener('pointermove', (e) => {
        if (!this.active || e.pointerType === 'touch') return;
        const rect = el.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.16;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.16;
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });

      el.addEventListener('pointerleave', () => {
        el.style.transform = '';
      });
    });

    document.querySelectorAll<HTMLElement>('[data-tilt-card]').forEach((card) => {
      if (card.dataset.tiltBound === '1') return;
      card.dataset.tiltBound = '1';

      card.addEventListener('pointermove', (e) => {
        if (!this.active || e.pointerType === 'touch') return;
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        card.style.setProperty('--mx', `${((e.clientX - rect.left) / rect.width) * 100}%`);
        card.style.setProperty('--my', `${((e.clientY - rect.top) / rect.height) * 100}%`);
        card.style.transform = `perspective(1000px) rotateY(${(x * 4.5).toFixed(2)}deg) rotateX(${(-y * 4.5).toFixed(2)}deg)`;
      });

      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });
  }

  private onPointerMove(e: PointerEvent): void {
    if (e.pointerType === 'touch') return;
    this.targetX = e.clientX;
    this.targetY = e.clientY;

    if (!this.hasMoved) {
      this.currentX = e.clientX;
      this.currentY = e.clientY;
      this.hasMoved = true;
      this.reticle?.classList.add('is-visible');
      this.dot?.classList.add('is-visible');
      this.spotlight?.classList.add('is-visible');
    }

    if (this.dot) {
      this.dot.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    }
    if (this.spotlight) {
      this.spotlight.style.setProperty('--sx', `${e.clientX}px`);
      this.spotlight.style.setProperty('--sy', `${e.clientY}px`);
    }

    const target = e.target as HTMLElement | null;
    const cursorZone = target?.closest<HTMLElement>('[data-cursor-label]');
    const interactive = target?.closest<HTMLElement>('a, button, [role="button"], input, textarea, select');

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

  private onPointerLeave(): void {
    this.reticle?.classList.remove('is-visible');
    this.dot?.classList.remove('is-visible');
    this.spotlight?.classList.remove('is-visible');
    this.hasMoved = false;
  }

  private onPointerDown(): void {
    this.reticle?.classList.add('is-pressed');
  }

  private onPointerUp(): void {
    this.reticle?.classList.remove('is-pressed');
  }

  private loop(): void {
    if (!this.active) return;
    const ease = 0.2;
    this.currentX += (this.targetX - this.currentX) * ease;
    this.currentY += (this.targetY - this.currentY) * ease;

    if (this.reticle) {
      this.reticle.style.transform = `translate3d(${this.currentX}px, ${this.currentY}px, 0)`;
    }

    this.rafId = requestAnimationFrame(() => this.loop());
  }
}

export const cursorEffects = new CursorEffectsController();
