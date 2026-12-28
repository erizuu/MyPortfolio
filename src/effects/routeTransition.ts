const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export type RouteTransitionSource = 'navbar' | 'cta' | 'default';

let activeBar: HTMLDivElement | null = null;
let activeCurtain: HTMLDivElement | null = null;
let cleanupTimer: number | null = null;

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/**
 * Source-aware GPU-composited route transitions:
 * - 'navbar': snappy top hairline progress sweep without obstructing rapid nav clicks.
 * - 'cta': dramatic svh-sized diagonal crimson ink curtain (clip-path + transform + opacity) + sweep.
 * - 'default': subtle top progress sweep.
 */
export function triggerRouteTransition(source: RouteTransitionSource = 'default'): void {
  if (typeof document === 'undefined' || prefersReducedMotion()) return;

  if (cleanupTimer !== null) {
    window.clearTimeout(cleanupTimer);
    cleanupTimer = null;
  }
  if (activeBar) {
    activeBar.remove();
    activeBar = null;
  }
  if (activeCurtain) {
    activeCurtain.remove();
    activeCurtain = null;
  }

  const bar = document.createElement('div');
  bar.className = `route-transition-bar is-source-${source}`;
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  activeBar = bar;

  let curtain: HTMLDivElement | null = null;
  if (source === 'cta') {
    curtain = document.createElement('div');
    curtain.className = 'route-transition-curtain';
    curtain.setAttribute('aria-hidden', 'true');
    document.body.appendChild(curtain);
    activeCurtain = curtain;
  }

  const finish = () => {
    if (cleanupTimer !== null) {
      window.clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }
    if (activeBar === bar) {
      activeBar = null;
    }
    if (curtain && activeCurtain === curtain) {
      activeCurtain = null;
    }
    bar.remove();
    curtain?.remove();
  };

  const primaryAnimEl = curtain ?? bar;
  primaryAnimEl.addEventListener('animationend', (e: AnimationEvent) => {
    if (e.target === primaryAnimEl) finish();
  });
  cleanupTimer = window.setTimeout(finish, source === 'cta' ? 860 : 640);
}

/**
 * Marks staggered [data-enter] elements as settled after their entrance animation completes
 * so inline hover transforms (e.g. 3D card tilt) are never blocked by animation fill-mode.
 */
export function bindStaggeredEntry(root: HTMLElement): void {
  const nodes = root.querySelectorAll<HTMLElement>('[data-enter]');
  if (nodes.length === 0) return;

  if (prefersReducedMotion()) {
    nodes.forEach((el) => el.classList.add('is-entered'));
    return;
  }

  nodes.forEach((el) => {
    const settle = () => {
      el.classList.add('is-entered');
      el.removeEventListener('animationend', onDone);
      el.removeEventListener('animationcancel', onCancel);
    };
    const onDone = (e: AnimationEvent) => {
      if (e.target !== el) return;
      settle();
    };
    const onCancel = (e: AnimationEvent) => {
      if (e.target !== el) return;
      settle();
    };
    el.addEventListener('animationend', onDone);
    el.addEventListener('animationcancel', onCancel);

    const rawDelay = el.style.getPropertyValue('--enter-delay').trim();
    const delayMs = rawDelay.endsWith('ms') ? parseFloat(rawDelay) || 0 : 0;
    window.setTimeout(() => {
      if (!el.classList.contains('is-entered')) {
        el.classList.add('is-entered');
      }
    }, delayMs + 900);
  });
}
