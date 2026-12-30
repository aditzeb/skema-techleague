import type { Transition } from "framer-motion";

export const EASE_FAST_OUT = [0.2, 0, 0, 1] as const;
export const EASE_SMOOTH_SETTLE = [0.22, 1, 0.36, 1] as const;

export const DURATION_FAST = 0.2;
export const DURATION_SETTLE = 0.36;
export const DURATION_STROKE = 0.52;

export const TRANSITION_FAST_OUT: Transition = {
  duration: DURATION_FAST,
  ease: EASE_FAST_OUT,
};

export const TRANSITION_SMOOTH_SETTLE: Transition = {
  duration: DURATION_SETTLE,
  ease: EASE_SMOOTH_SETTLE,
};

export function resolveTransition(
  reducedMotion: boolean | null,
  transition: Transition
): Transition {
  if (reducedMotion) {
    return { duration: 0 };
  }
  return transition;
}
