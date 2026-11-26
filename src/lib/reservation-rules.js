// Pure booking rules for the reservation demo. Nothing here talks to a server.

export const SEATINGS = {
  sala: {
    label: 'Sala Rossa',
    detail: 'Italian dining room, ground floor',
    minGuests: 1,
    maxGuests: 8,
  },
  kuro: {
    label: 'Kuro counter',
    detail: 'Japanese omakase counter, upstairs',
    minGuests: 1,
    maxGuests: 4,
  },
  onetable: {
    label: 'One Table',
    detail: 'Seven courses from both kitchens',
    minGuests: 2,
    maxGuests: 6,
  },
};

// 0 = Sunday … 6 = Saturday. Monday (1) is closed.
export const HOURS = {
  0: { lunch: ['12:30', '15:30'], dinner: null },
  1: null,
  2: { lunch: null, dinner: ['18:30', '23:00'] },
  3: { lunch: null, dinner: ['18:30', '23:00'] },
  4: { lunch: null, dinner: ['18:30', '23:00'] },
  5: { lunch: ['12:30', '15:00'], dinner: ['18:30', '23:30'] },
  6: { lunch: ['12:30', '15:00'], dinner: ['18:30', '23:30'] },
};

export const MAX_DAYS_AHEAD = 90;
export const MIN_NOTICE_MINUTES = 60;

const pad = (n) => String(n).padStart(2, '0');

export function parseISODate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

export function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function fromMinutes(total) {
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

// Last table is seated 90 minutes before the kitchen closes.
function rangeSlots([open, close], step = 30) {
  const out = [];
  for (let t = toMinutes(open); t <= toMinutes(close) - 90; t += step) out.push(fromMinutes(t));
  return out;
}

/** All bookable times for a date and seating, ignoring how close "now" is. */
export function slotsForDay(date, seating) {
  const day = date.getDay();
  const hours = HOURS[day];
  if (!hours) return [];

  if (seating === 'kuro') {
    // Fixed counter seatings: two at dinner, one at Sunday lunch.
    const out = [];
    if (hours.lunch && day === 0) out.push('13:00');
    if (hours.dinner) out.push('18:30', '21:00');
    return out;
  }

  if (seating === 'onetable') {
    // A single shared seating, Thursday to Saturday.
    return [4, 5, 6].includes(day) ? ['20:00'] : [];
  }

  return [
    ...(hours.lunch ? rangeSlots(hours.lunch) : []),
    ...(hours.dinner ? rangeSlots(hours.dinner) : []),
  ];
}

/** Bookable times, minus anything in the past or inside the notice window. */
export function availableSlots(isoDate, seating, now = new Date()) {
  const date = parseISODate(isoDate);
  if (!date || startOfDay(date) < startOfDay(now)) return [];
  const slots = slotsForDay(date, seating);
  if (toISODate(date) !== toISODate(now)) return slots;
  const earliest = now.getHours() * 60 + now.getMinutes() + MIN_NOTICE_MINUTES;
  return slots.filter((s) => toMinutes(s) >= earliest);
}

export function isClosedDay(isoDate) {
  const date = parseISODate(isoDate);
  return Boolean(date) && HOURS[date.getDay()] === null;
}

export function dateBounds(now = new Date()) {
  const min = startOfDay(now);
  const max = new Date(min);
  max.setDate(max.getDate() + MAX_DAYS_AHEAD);
  return { min: toISODate(min), max: toISODate(max) };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[\d\s().-]{7,20}$/;

function validateDate(values, seating, now) {
  if (!values.date) return 'Choose a date.';
  const date = parseISODate(values.date);
  if (!date) return 'Enter a full date: day, month and year.';
  const today = startOfDay(now);
  const limit = new Date(today);
  limit.setDate(limit.getDate() + MAX_DAYS_AHEAD);
  if (date < today) return 'That date has passed. Choose today or later.';
  if (date > limit) return `We take bookings up to ${MAX_DAYS_AHEAD} days ahead.`;
  if (HOURS[date.getDay()] === null) return 'We are closed on Mondays. Choose another day.';
  if (seating && slotsForDay(date, seating).length === 0) {
    if (seating === 'onetable') return 'One Table runs Thursday to Saturday. Choose one of those days.';
    return `${SEATINGS[seating].label} is closed that day. Choose another day.`;
  }
  return null;
}

/**
 * Validates the reservation form values.
 * Returns { valid, errors } where errors maps field name to a message.
 */
export function validateReservation(values, now = new Date()) {
  const errors = {};
  const seating = SEATINGS[values.seating] ? values.seating : null;
  if (!seating) errors.seating = 'Choose where you would like to sit.';

  const dateError = validateDate(values, seating, now);
  if (dateError) errors.date = dateError;

  if (!values.time) {
    errors.time = 'Choose a time.';
  } else if (!dateError && seating && !availableSlots(values.date, seating, now).includes(values.time)) {
    errors.time = 'That time is not available. Choose another.';
  }

  const guests = Number(values.guests);
  if (!values.guests) {
    errors.guests = 'Choose the number of guests.';
  } else if (!Number.isInteger(guests) || guests < 1) {
    errors.guests = 'Enter a whole number of guests.';
  } else if (seating) {
    const { minGuests, maxGuests, label } = SEATINGS[seating];
    if (guests < minGuests) errors.guests = `${label} is for ${minGuests} guests or more.`;
    else if (guests > maxGuests) errors.guests = `${label} seats up to ${maxGuests}. For larger groups, email us.`;
  }

  const name = (values.name ?? '').trim();
  if (!name) errors.name = 'Enter the name for the booking.';
  else if (name.length < 2) errors.name = 'Enter at least two letters.';

  const email = (values.email ?? '').trim();
  if (!email) errors.email = 'Enter an email address.';
  else if (!EMAIL_RE.test(email)) errors.email = 'Enter an email address like name@example.com.';

  const phone = (values.phone ?? '').trim();
  if (phone && !PHONE_RE.test(phone)) errors.phone = 'Enter digits only, for example +39 02 555 0188.';

  if ((values.notes ?? '').length > 500) errors.notes = 'Keep notes under 500 characters.';

  return { valid: Object.keys(errors).length === 0, errors };
}
