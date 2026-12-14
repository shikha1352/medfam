'use client';
// Turn reminders on/off for THIS browser or phone, send a test, and install the app.
import { useEffect, useState } from 'react';
import { saveSubscription, removeSubscription, sendTestReminder } from '@/app/pushActions';
import { t as tx } from '@/lib/i18n';

// The browser wants the public key as bytes, not text
function keyToBytes(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export default function ReminderSetup({ lang = 'en' }) {
  const L = (key, vars) => tx(lang, key, vars); // translate
  const [support, setSupport] = useState('checking'); // checking | ok | insecure | unsupported | ios-install
  const [on, setOn] = useState(false);
  const [permission, setPermission] = useState('default');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [installEvent, setInstallEvent] = useState(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    setInstalled(Boolean(standalone));
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);

    if (!window.isSecureContext) return setSupport('insecure');
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      return setSupport(isIOS && !standalone ? 'ios-install' : 'unsupported');
    }
    setSupport('ok');
    setPermission(Notification.permission);
    navigator.serviceWorker.register('/sw.js').then(async (reg) => {
      const sub = await reg.pushManager.getSubscription();
      setOn(Boolean(sub));
    });

    // Chrome/Edge/Android: catch the "install app" offer so we can show our own button
    const onPrompt = (e) => {
      e.preventDefault();
      setInstallEvent(e);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', () => setInstalled(true));
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const turnOn = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) throw new Error('NEXT_PUBLIC_VAPID_PUBLIC_KEY is missing in .env.local');
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== 'granted') {
        setMessage({ tone: 'error', text: L('remBlockedMsg') });
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(key) });
      const res = await saveSubscription(sub.toJSON());
      if (res.error) throw new Error(res.error);
      setOn(true);
      setMessage({ tone: 'ok', text: L('remOnMsg') });
    } catch (e) {
      console.error(e);
      setMessage({ tone: 'error', text: L('remFail', { msg: e.message }) });
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await removeSubscription(sub.endpoint);
      await sub.unsubscribe();
    }
    setOn(false);
    setBusy(false);
    setMessage({ tone: 'ok', text: L('remOffMsg') });
  };

  const test = async () => {
    setBusy(true);
    const res = await sendTestReminder();
    setBusy(false);
    setMessage(res.error ? { tone: 'error', text: res.error } : { tone: 'ok', text: L('remTestSent') });
  };

  const install = async () => {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  };

  if (support === 'checking') return <div className="h-40 animate-pulse rounded-2xl bg-stone-200" />;

  return (
    <div className="space-y-6">
      {/* ---------- REMINDERS ---------- */}
      <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{L('remOnDevice')}</h2>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${on ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'}`}>
            {on ? L('remOn') : L('remOff')}
          </span>
        </div>

        {support === 'insecure' && (
          <p className="rounded-xl bg-amber-100 p-3 text-amber-900">
            {L('remInsecure')}
          </p>
        )}
        {support === 'ios-install' && (
          <p className="rounded-xl bg-sky-50 p-3 text-sky-900">
            {L('remIos')}
          </p>
        )}
        {support === 'unsupported' && (
          <p className="rounded-xl bg-amber-100 p-3 text-amber-900">{L('remUnsupported')}</p>
        )}

        {support === 'ok' && (
          <>
            <p className="text-stone-600">
              {L('remExplain')}
            </p>
            {permission === 'denied' && (
              <p className="rounded-xl bg-red-100 p-3 text-red-800">
                {L('remBlocked')}
              </p>
            )}
            {on ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <button type="button" onClick={test} disabled={busy} className="min-h-14 rounded-2xl bg-sky-700 px-4 text-lg font-semibold text-white hover:bg-sky-800 disabled:opacity-60">
                  {L('remTest')}
                </button>
                <button type="button" onClick={turnOff} disabled={busy} className="min-h-14 rounded-2xl border border-stone-300 bg-white px-4 text-lg font-semibold hover:bg-stone-50 disabled:opacity-60">
                  {L('remTurnOff')}
                </button>
              </div>
            ) : (
              <button type="button" onClick={turnOn} disabled={busy} className="flex min-h-16 w-full items-center justify-center rounded-2xl bg-sky-700 text-xl font-semibold text-white hover:bg-sky-800 disabled:opacity-60">
                {busy ? L('remTurningOn') : L('remTurnOn')}
              </button>
            )}
          </>
        )}

        <div aria-live="polite">
          {message && (
            <p className={`rounded-xl p-3 font-medium ${message.tone === 'ok' ? 'bg-emerald-100 text-emerald-900' : 'bg-red-100 text-red-800'}`}>{message.text}</p>
          )}
        </div>
      </section>

      {/* ---------- INSTALL ---------- */}
      <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
        <h2 className="text-xl font-semibold">{L('installTitle')}</h2>
        {installed ? (
          <p className="rounded-xl bg-emerald-100 p-3 text-emerald-900">{L('installed')}</p>
        ) : installEvent ? (
          <button type="button" onClick={install} className="min-h-14 w-full rounded-2xl border border-stone-300 bg-white text-lg font-semibold hover:bg-stone-50">
            {L('installBtn')}
          </button>
        ) : (
          <p className="text-stone-600">
            {L('installHow')}
          </p>
        )}
      </section>

      <p className="text-center text-sm text-stone-500">
        {L('remServerNote')}
      </p>
    </div>
  );
}
