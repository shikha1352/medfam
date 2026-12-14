'use client';
// Two-step delete. Deleting can't be undone, so here we DO ask first,
// and we say exactly what will be lost. (Compare: marking a dose uses Undo instead.)
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { t } from '@/lib/i18n';

export default function DeleteButton({ action, id, label, warning, lang = 'en' }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState(null);
  const [pending, startTransition] = useTransition();

  const confirmDelete = () =>
    startTransition(async () => {
      const res = await action(id);
      if (res?.error) return setError(res.error);
      router.refresh();
    });

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="min-h-11 rounded-xl border border-red-300 px-4 font-semibold text-red-700 hover:bg-red-50"
      >
        {label}
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-label={label} className="w-full space-y-3 rounded-xl border-2 border-red-300 bg-red-50 p-3 text-red-900">
      <p>{warning}</p>
      {error && <p className="font-medium">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={confirmDelete}
          disabled={pending}
          className="min-h-11 flex-1 rounded-xl bg-red-700 px-4 font-semibold text-white hover:bg-red-800 disabled:opacity-60"
        >
          {pending ? t(lang, 'deleting') : t(lang, 'yesDelete')}
        </button>
        <button
          type="button"
          onClick={() => setAsking(false)}
          autoFocus
          className="min-h-11 flex-1 rounded-xl border border-stone-300 bg-white px-4 font-semibold text-stone-800"
        >
          {t(lang, 'cancel')}
        </button>
      </div>
    </div>
  );
}
