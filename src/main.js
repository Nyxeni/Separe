import './styles/base.css';
import './styles/nav.css';
import './styles/hero.css';
import './styles/sections.css';
import './styles/menu.css';
import './styles/gallery.css';
import './styles/reserve.css';
import './styles/visit.css';

import {
  SPLIT_DEFAULT,
  pointerToSplit,
  keyToSplit,
  describeSplit,
  dominantSide,
  tapTarget,
} from './lib/split-math.js';
import {
  SEATINGS,
  availableSlots,
  isClosedDay,
  dateBounds,
  validateReservation,
  parseISODate,
} from './lib/reservation-rules.js';
import {
  wrapIndex,
  guestRange,
  keepGuestChoice,
  notesCountText,
  formatLongDate,
  guestsLabel,
  isDrag,
} from './lib/ui-helpers.js';

/* ─────────────────────────── Split hero ─────────────────────────── */
function initHero() {
  const stage = document.querySelector('.hero__stage');
  const divider = stage?.querySelector('.divider');
  if (!stage || !divider) return;

  let current = SPLIT_DEFAULT;
  let press = null; // { id, x, y, dragging }

  function apply(value, { initial = false } = {}) {
    current = value;
    stage.style.setProperty('--split', `${value}%`);
    stage.dataset.dominant = dominantSide(value);
    divider.setAttribute('aria-valuenow', String(Math.round(value)));
    divider.setAttribute('aria-valuetext', describeSplit(value));
    if (!initial) stage.dataset.touched = 'true';
  }

  function splitFromEvent(e) {
    const rect = stage.getBoundingClientRect();
    return pointerToSplit(e.clientX, rect.left, rect.width);
  }

  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('a, button')) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
    // Grabbing the line itself starts a drag immediately.
    if (divider.contains(e.target)) {
      press.dragging = true;
      stage.classList.add('is-dragging');
      e.preventDefault();
    }
    try {
      stage.setPointerCapture(e.pointerId);
    } catch {
      /* capture can fail for synthetic events; tracking still works */
    }
  });

  stage.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (!press.dragging) {
      if (!isDrag(press.x, press.y, e.clientX, e.clientY)) return;
      // On touch, a mostly vertical move is a page scroll, not a drag.
      if (e.pointerType !== 'mouse' && Math.abs(e.clientY - press.y) > Math.abs(e.clientX - press.x)) {
        release(e);
        return;
      }
      press.dragging = true;
      stage.classList.add('is-dragging');
    }
    apply(splitFromEvent(e));
  });

  function release(e) {
    if (!press || e.pointerId !== press.id) return;
    try {
      stage.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    press = null;
    stage.classList.remove('is-dragging');
  }

  stage.addEventListener('pointerup', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const wasDrag = press.dragging;
    release(e);
    if (wasDrag) {
      divider.focus({ preventScroll: true });
      return;
    }
    // A tap opens up the side that was tapped (or returns to even).
    const rect = stage.getBoundingClientRect();
    const linePx = rect.left + (rect.width * current) / 100;
    const side = e.clientX < linePx ? 'it' : 'jp';
    apply(tapTarget(side, current));
  });

  stage.addEventListener('pointercancel', release);
  stage.addEventListener('lostpointercapture', (e) => {
    if (press && e.pointerId === press.id) {
      press = null;
      stage.classList.remove('is-dragging');
    }
  });

  divider.addEventListener('keydown', (e) => {
    const next = keyToSplit(e.key, current, { shift: e.shiftKey });
    if (next === null || next === undefined) return;
    e.preventDefault();
    apply(next);
  });

  const start = parseFloat(stage.style.getPropertyValue('--split')) || SPLIT_DEFAULT;
  apply(start, { initial: true });

  // Two frames so the first paint happens with data-ready="false", then the load-in runs.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      stage.dataset.ready = 'true';
    }),
  );
}

/* ─────────────────────────── Navigation ─────────────────────────── */
function initNav() {
  const header = document.querySelector('.nav');
  if (!header) return;

  const onScroll = () => {
    header.dataset.solid = window.scrollY > 40 ? 'true' : 'false';
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const toggle = header.querySelector('.nav__toggle');
  const sheet = document.getElementById(toggle?.getAttribute('aria-controls') || 'nav-sheet');
  if (!toggle || !sheet) return;
  const label = toggle.querySelector('.nav__toggle-label');

  function setOpen(open, { returnFocus = false } = {}) {
    sheet.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (label) label.textContent = open ? 'Close' : 'Menu';
    header.classList.toggle('nav--open', open);
    document.documentElement.classList.toggle('has-sheet', open);
    if (open) {
      sheet.querySelector('a')?.focus();
    } else if (returnFocus) {
      toggle.focus();
    }
  }

  toggle.addEventListener('click', () => setOpen(sheet.hidden));

  sheet.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !sheet.hidden) setOpen(false, { returnFocus: true });
  });

  const wide = window.matchMedia('(min-width: 48rem)');
  wide.addEventListener('change', (e) => {
    if (e.matches && !sheet.hidden) setOpen(false);
  });
}

/* ─────────────────────────── Gallery lightbox ─────────────────────────── */
function initLightbox() {
  const dialog = document.querySelector('.lightbox');
  const buttons = [...document.querySelectorAll('.mosaic__btn')];
  if (!dialog || !buttons.length || typeof dialog.showModal !== 'function') return;

  const img = dialog.querySelector('.lightbox__img');
  const text = dialog.querySelector('.lightbox__text');
  const count = dialog.querySelector('.lightbox__count');

  const items = buttons.map((btn) => {
    const thumb = btn.querySelector('img');
    const caption = btn.parentElement.querySelector('.mosaic__caption');
    return {
      src: thumb?.getAttribute('src') ?? '',
      alt: thumb?.getAttribute('alt') ?? '',
      caption: caption?.textContent.trim() ?? '',
    };
  });

  let index = 0;
  let opener = null;

  function show(i) {
    index = wrapIndex(i, items.length);
    const item = items[index];
    img.src = item.src;
    img.alt = item.alt;
    text.textContent = item.caption;
    count.textContent = `${index + 1} of ${items.length}`;
  }

  buttons.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      opener = btn;
      show(Number(btn.dataset.index ?? i));
      dialog.showModal();
      dialog.querySelector('.lightbox__close')?.focus();
    });
  });

  dialog.querySelector('.lightbox__prev')?.addEventListener('click', () => show(index - 1));
  dialog.querySelector('.lightbox__next')?.addEventListener('click', () => show(index + 1));
  dialog.querySelector('.lightbox__close')?.addEventListener('click', () => dialog.close());

  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      show(index - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      show(index + 1);
    }
  });

  // Clicking the dimmed area outside the figure closes the viewer.
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  dialog.addEventListener('close', () => {
    opener?.focus();
    opener = null;
  });
}

/* ─────────────────────────── Reservation form ─────────────────────────── */
const THEME_FOR_SEATING = { sala: 'it', kuro: 'jp', onetable: 'both' };
const FIELD_LABELS = {
  seating: 'Room',
  date: 'Date',
  time: 'Time',
  guests: 'Guests',
  name: 'Name',
  email: 'Email',
  phone: 'Phone',
  notes: 'Notes',
};

function initReservation() {
  const section = document.querySelector('.reserve');
  const form = section?.querySelector('.rform');
  if (!form) return;

  const summary = form.querySelector('.rform__summary');
  const summaryList = form.querySelector('.rform__summary-list');
  const confirm = section.querySelector('.rconfirm');
  const details = confirm?.querySelector('.rconfirm__details');
  const radios = [...form.querySelectorAll('input[name="seating"]')];
  const dateInput = form.querySelector('#r-date');
  const timeSelect = form.querySelector('#r-time');
  const guestsSelect = form.querySelector('#r-guests');
  const notes = form.querySelector('#r-notes');
  const notesCount = form.querySelector('#notes-count');
  const timeHint = form.querySelector('#time-hint');
  const defaultTimeHint = timeHint?.textContent ?? '';

  // Give the first radio an id so the error summary can link to the group.
  if (radios[0] && !radios[0].id) radios[0].id = 'r-seating';

  const { min, max } = dateBounds(new Date());
  dateInput.min = min;
  dateInput.max = max;

  const seating = () => radios.find((r) => r.checked)?.value ?? '';

  function option(value, label) {
    const o = document.createElement('option');
    o.value = value;
    o.textContent = label;
    return o;
  }

  function refreshGuests() {
    const s = SEATINGS[seating()];
    const previous = guestsSelect.value;
    const lo = s ? s.minGuests : 1;
    const hi = s ? s.maxGuests : 8;
    guestsSelect.replaceChildren(
      option('', 'Number of guests'),
      ...guestRange(lo, hi).map((n) => option(String(n), guestsLabel(n))),
    );
    guestsSelect.value = keepGuestChoice(previous, lo, hi);
  }

  function refreshTimes() {
    const s = seating();
    const date = dateInput.value;
    const previous = timeSelect.value;

    if (!s || !date || !parseISODate(date)) {
      timeSelect.replaceChildren(option('', 'Choose a room and date first'));
      timeSelect.disabled = true;
      if (timeHint) timeHint.textContent = defaultTimeHint;
      return;
    }

    const slots = availableSlots(date, s, new Date());
    if (!slots.length) {
      timeSelect.replaceChildren(option('', 'No times available'));
      timeSelect.disabled = true;
      if (timeHint) {
        timeHint.textContent = isClosedDay(date)
          ? 'Closed on Mondays. Choose another date.'
          : `${SEATINGS[s].label} has no times left that day. Try another date or room.`;
      }
      return;
    }

    timeSelect.replaceChildren(option('', 'Choose a time'), ...slots.map((t) => option(t, t)));
    timeSelect.disabled = false;
    if (slots.includes(previous)) timeSelect.value = previous;
    if (timeHint) timeHint.textContent = defaultTimeHint;
  }

  function fieldEls(name) {
    return name === 'seating' ? radios : [form.elements[name]].filter(Boolean);
  }

  function setError(name, message) {
    const errorEl = form.querySelector(`#${name}-error`);
    if (errorEl) errorEl.textContent = message || '';
    fieldEls(name).forEach((el) => {
      if (message) el.setAttribute('aria-invalid', 'true');
      else el.removeAttribute('aria-invalid');
    });
    form.querySelector(`[data-field="${name}"]`)?.classList.toggle('has-error', Boolean(message));
  }

  function clearErrors() {
    Object.keys(FIELD_LABELS).forEach((name) => setError(name, ''));
    summary.hidden = true;
    summaryList.replaceChildren();
  }

  function values() {
    const data = new FormData(form);
    const get = (k) => String(data.get(k) ?? '').trim();
    return {
      seating: get('seating'),
      date: get('date'),
      time: get('time'),
      guests: get('guests'),
      name: get('name'),
      email: get('email'),
      phone: get('phone'),
      notes: String(data.get('notes') ?? ''),
    };
  }

  function setTheme() {
    section.dataset.theme = THEME_FOR_SEATING[seating()] ?? 'none';
  }

  function updateNotesCount() {
    if (notes && notesCount) notesCount.textContent = notesCountText(notes.value.length);
  }

  radios.forEach((r) =>
    r.addEventListener('change', () => {
      setTheme();
      refreshGuests();
      refreshTimes();
      setError('seating', '');
    }),
  );

  dateInput.addEventListener('change', refreshTimes);
  dateInput.addEventListener('input', refreshTimes);
  notes?.addEventListener('input', updateNotesCount);

  // Clear a field's message as soon as the guest starts fixing it.
  form.addEventListener('input', (e) => {
    const name = e.target.name;
    if (name && name !== 'seating' && form.querySelector(`[data-field="${name}"].has-error`)) setError(name, '');
  });
  form.addEventListener('change', (e) => {
    const name = e.target.name;
    if (name && name !== 'seating' && form.querySelector(`[data-field="${name}"].has-error`)) setError(name, '');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    clearErrors();
    const v = values();
    const { valid, errors } = validateReservation(v, new Date());

    if (!valid) {
      const order = Object.keys(FIELD_LABELS).filter((k) => errors[k]);
      order.forEach((name) => setError(name, errors[name]));
      summaryList.replaceChildren(
        ...order.map((name) => {
          const li = document.createElement('li');
          const a = document.createElement('a');
          const target = name === 'seating' ? 'r-seating' : `r-${name}`;
          a.href = `#${target}`;
          a.textContent = errors[name];
          a.addEventListener('click', (ev) => {
            ev.preventDefault();
            const el = document.getElementById(target);
            el?.focus();
            el?.scrollIntoView({ block: 'center' });
          });
          li.append(a);
          return li;
        }),
      );
      summary.hidden = false;
      summary.focus();
      return;
    }

    const rows = [
      ['Room', SEATINGS[v.seating].label],
      ['Date', formatLongDate(parseISODate(v.date)).replace(',', '')],
      ['Time', v.time],
      ['Guests', guestsLabel(v.guests)],
      ['Name', v.name],
      ['Email', v.email],
    ];
    if (v.phone) rows.push(['Phone', v.phone]);
    if (v.notes.trim()) rows.push(['Notes', v.notes.trim()]);

    details.replaceChildren(
      ...rows.map(([k, val]) => {
        const div = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = k;
        dd.textContent = val;
        div.append(dt, dd);
        return div;
      }),
    );
    form.hidden = true;
    confirm.hidden = false;
    confirm.focus();
  });

  confirm?.querySelector('.rconfirm__again')?.addEventListener('click', () => {
    form.reset();
    clearErrors();
    setTheme();
    refreshGuests();
    refreshTimes();
    updateNotesCount();
    confirm.hidden = true;
    form.hidden = false;
    radios[0]?.focus();
  });

  setTheme();
  refreshGuests();
  refreshTimes();
  updateNotesCount();
}

/* ─────────────────────────── Opening hours ─────────────────────────── */
function initHours() {
  const row = document.querySelector(`.hours tr[data-day="${new Date().getDay()}"]`);
  if (!row) return;
  row.classList.add('is-today');
  row.setAttribute('aria-current', 'date');
}

function init() {
  initHero();
  initNav();
  initLightbox();
  initReservation();
  initHours();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
