// Pure helpers for the split hero. The value is the share of the viewport
// given to the Italian side, in percent, measured from the left edge.

export const SPLIT_MIN = 8;
export const SPLIT_MAX = 92;
export const SPLIT_DEFAULT = 50;
export const SPLIT_FOCUS = 75; // where a tap on one side sends the divider

export function clampSplit(value, min = SPLIT_MIN, max = SPLIT_MAX) {
  if (!Number.isFinite(value)) return SPLIT_DEFAULT;
  return Math.min(max, Math.max(min, value));
}

export function pointerToSplit(clientX, rectLeft, rectWidth) {
  if (!(rectWidth > 0)) return SPLIT_DEFAULT;
  return clampSplit(((clientX - rectLeft) / rectWidth) * 100);
}

/**
 * Maps a keyboard key to a new split value.
 * Returns null when the key is not handled, so the caller can let it through.
 */
export function keyToSplit(key, current, { shift = false } = {}) {
  const step = shift ? 10 : 5;
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowDown':
      return clampSplit(current - step);
    case 'ArrowRight':
    case 'ArrowUp':
      return clampSplit(current + step);
    case 'PageDown':
      return clampSplit(current - 20);
    case 'PageUp':
      return clampSplit(current + 20);
    case 'Home':
      return SPLIT_MIN;
    case 'End':
      return SPLIT_MAX;
    case 'Enter':
      return SPLIT_DEFAULT;
    default:
      return null;
  }
}

export function describeSplit(value) {
  const italian = Math.round(clampSplit(value));
  return `Italian ${italian}%, Japanese ${100 - italian}%`;
}

/** Which side currently dominates: 'it', 'jp' or 'even'. */
export function dominantSide(value) {
  if (value >= 65) return 'it';
  if (value <= 35) return 'jp';
  return 'even';
}

/** Target for a tap on one side: open it up, or return to centre if it is already open. */
export function tapTarget(side, current) {
  if (side === 'it') return current >= SPLIT_FOCUS - 1 ? SPLIT_DEFAULT : SPLIT_FOCUS;
  return current <= 100 - SPLIT_FOCUS + 1 ? SPLIT_DEFAULT : 100 - SPLIT_FOCUS;
}
