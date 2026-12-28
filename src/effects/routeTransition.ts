const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

let activeCurtain: HTMLDivElement | null = null;
let cleanupTimer: number | null = null;

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

/**
 * Triggers a brief, GPU-accelerated crimson-edged ink curtain wipe
 * across the viewport on route entry. Respects prefers-reduced-motion.
 */
export function triggerInkCurtain(): void {
  if (typeof document === 'undefined' || prefersReducedMotion()) return;

  if (cleanupTimer !== null) {
    window.clearTimeout(cleanupTimer);
    cleanupTimer = null;
  }
  if (activeCurtain) {
    activeCurtain.remove();
    activeCurtain = null;
  }

  const curtain = document.createElement('div');
  curtain.className = 'route-ink-curtain';
  curtain.setAttribute('aria-hidden', 'true');
  document.body.appendChild(curtain);
  activeCurtain = curtain;

  const finish = () => {
    if (cleanupTimer !== null) {
      window.clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }
    if (activeCurtain === curtain) {
      activeCurtain = null;
    }
    curtain.remove();
  };

  curtain.addEventListener('animationend', finish, { once: true });
  cleanupTimer = window.setTimeout(finish, 620);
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
    const onDone = () => {
      el.classList.add('is-entered');
    };
    el.addEventListener('animationend', onDone, { once: true });
  });
}
