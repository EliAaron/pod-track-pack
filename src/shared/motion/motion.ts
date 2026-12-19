/**
 * How long the app's fades and transitions take, by what they show: one set for every window, so alike
 * changes move alike everywhere. The pages' styles read them as `duration-quick`, `duration-standard`,
 * `duration-slow`, and `duration-automatic` (set when a page starts, see `startPage`).
 */
export const MOTION_MILLISECONDS = {
  /** Direct feedback: hover and press, a switch. */
  quick: 150,
  /** Content and panels appearing, changing, or going as the user acts. */
  standard: 300,
  /** Calm, larger changes. */
  slow: 500,
  /** What happens by itself, e.g. hints. */
  automatic: 1500,
} as const;

/** The one easing curve of fades and transitions, gentle at both ends, as a CSS timing function. */
export const MOTION_EASING_CSS = "cubic-bezier(0.37, 0, 0.63, 1)";
