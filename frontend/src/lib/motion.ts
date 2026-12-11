export const MOTION_DURATION = {
  micro: 0.15,
  standard: 0.22,
  enter: 0.34,
  sequence: 0.78
} as const;

export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const pageTransitionVariants = {
  initial: { opacity: 0, y: 10 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: MOTION_DURATION.enter, ease: MOTION_EASE }
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: MOTION_DURATION.micro, ease: MOTION_EASE }
  }
};
