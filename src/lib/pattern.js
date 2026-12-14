// Shared by the browser (form) AND the server (validation). No database here.

// Default clock times for the three Bangladeshi prescription slots
export const SLOT_TIMES = { morning: '08:00', noon: '14:00', night: '21:00' };

// '1+0+1' -> { times: ['08:00', '21:00'], dose: 1 }
// '0+0+2' -> { times: ['21:00'], dose: 2 }
// 'abc'   -> null
export function parsePattern(pattern) {
  const parts = String(pattern || '')
    .replace(/\s/g, '')
    .split('+')
    .map(Number);
  if (parts.length !== 3 || parts.some((x) => Number.isNaN(x) || x < 0)) return null;
  const [morning, noon, night] = parts;
  const times = [];
  if (morning > 0) times.push(SLOT_TIMES.morning);
  if (noon > 0) times.push(SLOT_TIMES.noon);
  if (night > 0) times.push(SLOT_TIMES.night);
  return { times, dose: Math.max(...parts) || 1 };
}

// '8:5' or '08:05' -> '08:05' ; invalid -> null
export function normaliseTime(value) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(value || '').trim());
  if (!m) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

export const FORMS = ['tablet', 'capsule', 'syrup', 'injection', 'drops'];
export const LABELS = { after_meal: 'After meal', before_meal: 'Before meal', anytime: 'Any time' };
export const COLORS = ['teal', 'purple', 'coral', 'blue', 'pink', 'amber'];
