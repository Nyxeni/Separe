import { describe, it, expect } from 'vitest';
import {
  wrapIndex,
  guestRange,
  keepGuestChoice,
  notesCountText,
  formatLongDate,
  guestsLabel,
  isDrag,
} from '../src/lib/ui-helpers.js';

describe('wrapIndex', () => {
  it('wraps forward past the end', () => {
    expect(wrapIndex(8, 8)).toBe(0);
  });
  it('wraps backward past the start', () => {
    expect(wrapIndex(-1, 8)).toBe(7);
  });
  it('returns 0 for an empty list', () => {
    expect(wrapIndex(3, 0)).toBe(0);
  });
});

describe('guest helpers', () => {
  it('builds an inclusive range', () => {
    expect(guestRange(2, 6)).toEqual([2, 3, 4, 5, 6]);
  });
  it('keeps a choice that still fits', () => {
    expect(keepGuestChoice('4', 1, 4)).toBe('4');
  });
  it('drops a choice outside the new range', () => {
    expect(keepGuestChoice('8', 1, 4)).toBe('');
    expect(keepGuestChoice('1', 2, 6)).toBe('');
    expect(keepGuestChoice('', 1, 8)).toBe('');
  });
  it('pluralises guests', () => {
    expect(guestsLabel(1)).toBe('1 guest');
    expect(guestsLabel('3')).toBe('3 guests');
  });
});

describe('text helpers', () => {
  it('counts notes characters', () => {
    expect(notesCountText(12)).toBe('12 of 500 characters');
  });
  it('writes a long date', () => {
    expect(formatLongDate(new Date(2026, 11, 5))).toBe('Saturday 5 December 2026');
  });
});

describe('isDrag', () => {
  it('ignores small jitter', () => {
    expect(isDrag(100, 100, 103, 102)).toBe(false);
  });
  it('detects a real drag', () => {
    expect(isDrag(100, 100, 110, 100)).toBe(true);
  });
});
