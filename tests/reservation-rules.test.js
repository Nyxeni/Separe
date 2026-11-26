import { describe, it, expect } from 'vitest';
import {
  validateReservation,
  availableSlots,
  slotsForDay,
  isClosedDay,
  parseISODate,
  dateBounds,
} from '../src/lib/reservation-rules.js';

// Wednesday 25 November 2026, 10:00 local time.
const NOW = new Date(2026, 10, 25, 10, 0);

const valid = {
  seating: 'sala',
  date: '2026-11-27', // Friday
  time: '19:30',
  guests: '2',
  name: 'Giulia Tanaka',
  email: 'giulia@example.com',
  phone: '+39 02 555 0188',
  notes: '',
};

describe('parseISODate', () => {
  it('parses real dates and rejects impossible ones', () => {
    expect(parseISODate('2026-11-27')?.getDate()).toBe(27);
    expect(parseISODate('2026-02-30')).toBeNull();
    expect(parseISODate('27/11/2026')).toBeNull();
    expect(parseISODate('')).toBeNull();
  });
});

describe('opening days and slots', () => {
  it('is closed on Mondays', () => {
    expect(isClosedDay('2026-11-30')).toBe(true);
    expect(isClosedDay('2026-11-27')).toBe(false);
    expect(slotsForDay(parseISODate('2026-11-30'), 'sala')).toEqual([]);
  });
  it('offers lunch and dinner on Friday in Sala Rossa', () => {
    const slots = slotsForDay(parseISODate('2026-11-27'), 'sala');
    expect(slots[0]).toBe('12:30');
    expect(slots).toContain('13:30');
    expect(slots).not.toContain('14:00'); // lunch closes 15:00, last seating 13:30
    expect(slots).toContain('18:30');
    expect(slots.at(-1)).toBe('22:00');
  });
  it('offers dinner only on Tuesday', () => {
    const slots = slotsForDay(parseISODate('2026-12-01'), 'sala');
    expect(slots[0]).toBe('18:30');
  });
  it('gives Kuro two fixed seatings and One Table a single seating Thu–Sat', () => {
    expect(slotsForDay(parseISODate('2026-11-27'), 'kuro')).toEqual(['18:30', '21:00']);
    expect(slotsForDay(parseISODate('2026-11-29'), 'kuro')).toEqual(['13:00']);
    expect(slotsForDay(parseISODate('2026-11-27'), 'onetable')).toEqual(['20:00']);
    expect(slotsForDay(parseISODate('2026-11-25'), 'onetable')).toEqual([]);
  });
  it('drops times inside the one-hour notice window today', () => {
    const lateAfternoon = new Date(2026, 10, 25, 18, 10);
    const slots = availableSlots('2026-11-25', 'sala', lateAfternoon);
    expect(slots).not.toContain('18:30');
    expect(slots).not.toContain('19:00');
    expect(slots[0]).toBe('19:30');
  });
  it('returns nothing for past dates', () => {
    expect(availableSlots('2026-11-20', 'sala', NOW)).toEqual([]);
  });
  it('gives date bounds for the picker', () => {
    expect(dateBounds(NOW)).toEqual({ min: '2026-11-25', max: '2027-02-23' });
  });
});

describe('validateReservation', () => {
  it('accepts a complete booking', () => {
    expect(validateReservation(valid, NOW)).toEqual({ valid: true, errors: {} });
  });
  it('accepts a booking without phone', () => {
    expect(validateReservation({ ...valid, phone: '' }, NOW).valid).toBe(true);
  });
  it('requires every mandatory field', () => {
    const { valid: ok, errors } = validateReservation({}, NOW);
    expect(ok).toBe(false);
    expect(Object.keys(errors).sort()).toEqual(['date', 'email', 'guests', 'name', 'seating', 'time']);
  });
  it('rejects Mondays with a clear message', () => {
    const { errors } = validateReservation({ ...valid, date: '2026-11-30' }, NOW);
    expect(errors.date).toMatch(/closed on Mondays/);
  });
  it('rejects past and far-future dates', () => {
    expect(validateReservation({ ...valid, date: '2026-11-20' }, NOW).errors.date).toMatch(/passed/);
    expect(validateReservation({ ...valid, date: '2027-06-01' }, NOW).errors.date).toMatch(/90 days/);
  });
  it('rejects One Table outside Thursday to Saturday', () => {
    const { errors } = validateReservation(
      { ...valid, seating: 'onetable', date: '2026-11-25', time: '20:00' },
      NOW,
    );
    expect(errors.date).toMatch(/Thursday to Saturday/);
  });
  it('rejects a time that is not a slot', () => {
    expect(validateReservation({ ...valid, time: '16:00' }, NOW).errors.time).toMatch(/not available/);
  });
  it('enforces guest limits per seating', () => {
    expect(validateReservation({ ...valid, seating: 'kuro', time: '18:30', guests: '6' }, NOW).errors.guests).toMatch(
      /up to 4/,
    );
    expect(
      validateReservation({ ...valid, seating: 'onetable', time: '20:00', guests: '1' }, NOW).errors.guests,
    ).toMatch(/2 guests or more/);
  });
  it('checks email and phone formats', () => {
    expect(validateReservation({ ...valid, email: 'giulia@' }, NOW).errors.email).toBeDefined();
    expect(validateReservation({ ...valid, phone: 'call me' }, NOW).errors.phone).toBeDefined();
  });
  it('limits notes length', () => {
    expect(validateReservation({ ...valid, notes: 'x'.repeat(501) }, NOW).errors.notes).toBeDefined();
  });
});
