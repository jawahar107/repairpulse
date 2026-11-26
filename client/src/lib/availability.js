// Job availability calendar: working hours minus booked slots.

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const dateKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

export const formatHour = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h >= 12 ? 'PM' : 'AM'}`;

export function formatDay(date, now = new Date()) {
  const d = new Date(date);
  if (dateKey(d) === dateKey(now)) return 'Today';
  if (dateKey(d) === dateKey(new Date(now.getTime() + 864e5))) return 'Tomorrow';
  return `${DAY_NAMES[d.getDay()]}, ${d.getDate()} ${d.toLocaleString('en', { month: 'short' })}`;
}

export const formatDateTime = (iso) => {
  const d = new Date(iso);
  return `${formatDay(d)}, ${d.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}`;
};

export function scheduleText(s) {
  const key = s.days.join();
  const days = s.days.length === 7 ? 'Every day' : key === '1,2,3,4,5,6' ? 'Mon–Sat' : key === '1,2,3,4,5' ? 'Mon–Fri' : s.days.map((d) => DAY_NAMES[d]).join(', ');
  return `${days}, ${formatHour(s.start)} – ${formatHour(s.end % 24 || 24)}`;
}

export const isWorkingNow = (s, now = new Date()) => s.days.includes(now.getDay()) && now.getHours() >= s.start && now.getHours() < s.end;

/** Free 1-hour slots for a date. `booked` = array of ISO date-times already taken. */
export function slotsForDate(schedule, date, booked = [], now = new Date()) {
  const d = new Date(date);
  if (!schedule.days.includes(d.getDay())) return [];
  const taken = new Set(booked.filter((b) => dateKey(b) === dateKey(d)).map((b) => new Date(b).getHours()));
  const isToday = dateKey(d) === dateKey(now);
  const earliest = isToday ? now.getHours() + 1 : 0; // at least ~1 hour notice
  const out = [];
  for (let h = schedule.start; h < schedule.end; h++) if (h >= earliest && !taken.has(h)) out.push(h);
  return out;
}

export function nextDays(n, now = new Date()) {
  return Array.from({ length: n }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
}

export function nextFreeSlot(schedule, booked, now = new Date()) {
  for (const d of nextDays(14, now)) {
    const slots = slotsForDate(schedule, d, booked, now);
    if (slots.length) return new Date(d.getFullYear(), d.getMonth(), d.getDate(), slots[0]);
  }
  return null;
}

export const atHour = (date, hour) => {
  const d = new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour);
};
