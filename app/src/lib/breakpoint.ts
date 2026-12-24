/**
 * Screens narrower than this are phones. One place for the rule, so
 * everything that changes on phones (the bottom comment panel, the smaller
 * fit padding) switches at exactly the same width.
 */
export const PHONE_BREAKPOINT = 640;

export function isPhone(width: number): boolean {
  return width < PHONE_BREAKPOINT;
}

/**
 * Screens at least this wide start with the comments sidebar open; on
 * smaller ones it would squeeze the image, so it starts closed.
 */
export const WIDE_BREAKPOINT = 1024;

export function isWide(width: number): boolean {
  return width >= WIDE_BREAKPOINT;
}
