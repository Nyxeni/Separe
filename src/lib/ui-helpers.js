// Small pure helpers used by main.js. Kept DOM-free so they can be unit tested.

export const NOTES_LIMIT = 500;

/** Wraps an index into [0, length). Works for negative steps too. */
export function wrapIndex(index, length) {
  if (!length) return 0;
  return ((index % length) + length) % length;
}

/** Inclusive list of guest counts for a seating. */
export function guestRange(min, max) {
  const out = [];
  for (let n = min; n <= max; n += 1) out.push(n);
  return out;
}

/** Keeps a previous guest choice if it still fits, otherwise clears it. */
export function keepGuestChoice(previous, min, max) {
  const n = Number(previous);
  return Number.isInteger(n) && n >= min && n <= max ? String(n) : '';
}

export function notesCountText(length, limit = NOTES_LIMIT) {
  return `${length} of ${limit} characters`;
}

/** "Saturday 6 December 2026" — written out so it reads the same everywhere. */
export function formatLongDate(date, locale = 'en-GB') {
  // Built from parts: ICU versions disagree on the comma after the weekday.
  const parts = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).formatToParts(date);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('weekday')} ${get('day')} ${get('month')} ${get('year')}`;
}

export function guestsLabel(n) {
  const count = Number(n);
  return `${count} ${count === 1 ? 'guest' : 'guests'}`;
}

/** Distance in px a pointer must travel before a press counts as a drag. */
export const DRAG_THRESHOLD = 6;

export function isDrag(startX, startY, x, y, threshold = DRAG_THRESHOLD) {
  return Math.hypot(x - startX, y - startY) >= threshold;
}
