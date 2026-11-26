import { describe, it, expect } from 'vitest';
import {
  clampSplit,
  pointerToSplit,
  keyToSplit,
  describeSplit,
  dominantSide,
  tapTarget,
  SPLIT_MIN,
  SPLIT_MAX,
  SPLIT_DEFAULT,
} from '../src/lib/split-math.js';

describe('clampSplit', () => {
  it('keeps values inside the range', () => {
    expect(clampSplit(50)).toBe(50);
    expect(clampSplit(-20)).toBe(SPLIT_MIN);
    expect(clampSplit(140)).toBe(SPLIT_MAX);
  });
  it('falls back to the centre for bad input', () => {
    expect(clampSplit(NaN)).toBe(SPLIT_DEFAULT);
    expect(clampSplit(Infinity)).toBe(SPLIT_DEFAULT);
  });
});

describe('pointerToSplit', () => {
  it('converts a pointer x position into a percentage', () => {
    expect(pointerToSplit(500, 0, 1000)).toBe(50);
    expect(pointerToSplit(350, 100, 1000)).toBe(25);
  });
  it('clamps at the edges', () => {
    expect(pointerToSplit(0, 0, 1000)).toBe(SPLIT_MIN);
    expect(pointerToSplit(1000, 0, 1000)).toBe(SPLIT_MAX);
  });
  it('handles a zero-width rect', () => {
    expect(pointerToSplit(10, 0, 0)).toBe(SPLIT_DEFAULT);
  });
});

describe('keyToSplit', () => {
  it('moves by 5 with arrows and 10 with shift', () => {
    expect(keyToSplit('ArrowLeft', 50)).toBe(45);
    expect(keyToSplit('ArrowRight', 50)).toBe(55);
    expect(keyToSplit('ArrowUp', 50, { shift: true })).toBe(60);
    expect(keyToSplit('ArrowDown', 50, { shift: true })).toBe(40);
  });
  it('jumps to the extremes and resets', () => {
    expect(keyToSplit('Home', 50)).toBe(SPLIT_MIN);
    expect(keyToSplit('End', 50)).toBe(SPLIT_MAX);
    expect(keyToSplit('Enter', 80)).toBe(SPLIT_DEFAULT);
    expect(keyToSplit('PageUp', 50)).toBe(70);
  });
  it('never leaves the range', () => {
    expect(keyToSplit('ArrowLeft', SPLIT_MIN)).toBe(SPLIT_MIN);
    expect(keyToSplit('ArrowRight', SPLIT_MAX)).toBe(SPLIT_MAX);
  });
  it('ignores other keys', () => {
    expect(keyToSplit('Tab', 50)).toBeNull();
    expect(keyToSplit('a', 50)).toBeNull();
  });
});

describe('describeSplit / dominantSide / tapTarget', () => {
  it('describes both sides', () => {
    expect(describeSplit(60)).toBe('Italian 60%, Japanese 40%');
    expect(describeSplit(33.4)).toBe('Italian 33%, Japanese 67%');
  });
  it('reports the dominant side', () => {
    expect(dominantSide(50)).toBe('even');
    expect(dominantSide(80)).toBe('it');
    expect(dominantSide(20)).toBe('jp');
  });
  it('opens a side on tap and closes it on a second tap', () => {
    expect(tapTarget('it', 50)).toBe(75);
    expect(tapTarget('it', 75)).toBe(50);
    expect(tapTarget('jp', 50)).toBe(25);
    expect(tapTarget('jp', 25)).toBe(50);
    expect(tapTarget('jp', 75)).toBe(25);
  });
});
