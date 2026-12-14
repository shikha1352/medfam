// Small reusable pieces used on many pages.
// Tailwind tip: class names must be written out in full (not built with `bg-${color}`),
// otherwise Tailwind can't find them. That's why we use lookup objects.
import { t } from '@/lib/i18n';

const AVATAR = {
  teal: 'bg-teal-100 text-teal-900',
  purple: 'bg-violet-100 text-violet-900',
  coral: 'bg-orange-100 text-orange-900',
  blue: 'bg-sky-100 text-sky-900',
  pink: 'bg-pink-100 text-pink-900',
  amber: 'bg-amber-100 text-amber-900',
};

export function Avatar({ name, color = 'teal', size = 'md' }) {
  const sizes = { sm: 'h-10 w-10 text-sm', md: 'h-12 w-12 text-base', lg: 'h-14 w-14 text-lg' };
  return (
    <div
      aria-hidden="true"
      className={`${sizes[size]} ${AVATAR[color] || AVATAR.teal} flex shrink-0 items-center justify-center rounded-full font-bold`}
    >
      {name.slice(0, 2).toUpperCase()}
    </div>
  );
}

// Status is shown with colour + icon + word (never colour alone: accessibility)
const STATUS = {
  taken: { cls: 'bg-emerald-100 text-emerald-800', icon: '✓' },
  done: { cls: 'bg-emerald-100 text-emerald-800', icon: '✓' },
  skipped: { cls: 'bg-stone-200 text-stone-700', icon: '–' },
  missed: { cls: 'bg-red-100 text-red-800', icon: '!' },
  due: { cls: 'bg-amber-100 text-amber-900', icon: '●' },
  upcoming: { cls: 'bg-stone-100 text-stone-700', icon: '○' },
  none: { cls: 'bg-stone-100 text-stone-600', icon: '○' },
};

export function StatusPill({ status, text, lang = 'en' }) {
  const s = STATUS[status] || STATUS.upcoming;
  return (
    <span className={`${s.cls} inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold`}>
      <span aria-hidden="true">{s.icon}</span>
      {text || t(lang, status)}
    </span>
  );
}

export function Card({ children, className = '' }) {
  return <div className={`rounded-2xl border border-stone-200 bg-white p-4 ${className}`}>{children}</div>;
}
