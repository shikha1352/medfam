'use client';
// Turn reminders on/off for THIS browser or phone, send a test, and install the app.
import { useEffect, useState } from 'react';
import { saveSubscription, removeSubscription, sendTestReminder } from '@/app/pushActions';

// The browser wants the public key as bytes, not text
function keyToBytes(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

export default function ReminderSetup() {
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
        setMessage({ tone: 'error', text: 'Notifications are blocked. Allow them in your browser settings for this site, then try again.' });
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(key) });
      const res = await saveSubscription(sub.toJSON());
      if (res.error) throw new Error(res.error);
      setOn(true);
      setMessage({ tone: 'ok', text: 'Reminders are on for this device.' });
    } catch (e) {
      console.error(e);
      setMessage({ tone: 'error', text: `Couldn't turn on reminders: ${e.message}` });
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
    setMessage({ tone: 'ok', text: 'Reminders are off for this device.' });
  };

  const test = async () => {
    setBusy(true);
    const res = await sendTestReminder();
    setBusy(false);
    setMessage(res.error ? { tone: 'error', text: res.error } : { tone: 'ok', text: 'Test sent. It should appear in a few seconds.' });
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
          <h2 className="text-xl font-semibold">Reminders on this device</h2>
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${on ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-700'}`}>
            {on ? '✓ On' : '○ Off'}
          </span>
        </div>

        {support === 'insecure' && (
          <p className="rounded-xl bg-amber-100 p-3 text-amber-900">
            Reminders need a secure address. They work at <strong>http://localhost:3000</strong> on this computer, and on phones after the app is online with https (Step 8).
          </p>
        )}
        {support === 'ios-install' && (
          <p className="rounded-xl bg-sky-50 p-3 text-sky-900">
            On iPhone: tap <strong>Share</strong> → <strong>Add to Home Screen</strong>, open MedFam from the home screen, then come back here.
          </p>
        )}
        {support === 'unsupported' && (
          <p className="rounded-xl bg-amber-100 p-3 text-amber-900">This browser can't show reminders. Try Chrome or Edge.</p>
        )}

        {support === 'ok' && (
          <>
            <p className="text-stone-600">
              You'll get a notification at each dose time, and an alert if a dose is missed for over an hour. Turn this on for every family phone that should be reminded.
            </p>
            {permission === 'denied' && (
              <p className="rounded-xl bg-red-100 p-3 text-red-800">
                Notifications are blocked for this site. Click the 🔒 icon next to the address → Notifications → Allow, then reload.
              </p>
            )}
            {on ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <button type="button" onClick={test} disabled={busy} className="min-h-14 rounded-2xl bg-sky-700 px-4 text-lg font-semibold text-white hover:bg-sky-800 disabled:opacity-60">
                  Send a test reminder
                </button>
                <button type="button" onClick={turnOff} disabled={busy} className="min-h-14 rounded-2xl border border-stone-300 bg-white px-4 text-lg font-semibold hover:bg-stone-50 disabled:opacity-60">
                  Turn off
                </button>
              </div>
            ) : (
              <button type="button" onClick={turnOn} disabled={busy} className="flex min-h-16 w-full items-center justify-center rounded-2xl bg-sky-700 text-xl font-semibold text-white hover:bg-sky-800 disabled:opacity-60">
                {busy ? 'Turning on…' : '🔔 Turn on reminders'}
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
        <h2 className="text-xl font-semibold">Install MedFam</h2>
        {installed ? (
          <p className="rounded-xl bg-emerald-100 p-3 text-emerald-900">✓ MedFam is installed on this device.</p>
        ) : installEvent ? (
          <button type="button" onClick={install} className="min-h-14 w-full rounded-2xl border border-stone-300 bg-white text-lg font-semibold hover:bg-stone-50">
            📲 Install MedFam
          </button>
        ) : (
          <p className="text-stone-600">
            Chrome/Edge: open the browser menu (⋮) → <strong>Install app</strong> or <strong>Add to Home screen</strong>. It opens full-screen with its own icon.
          </p>
        )}
      </section>

      <p className="text-center text-sm text-stone-500">
        Reminders come from the MedFam server, so it must be running (npm run dev). The browser can be closed but must not be fully quit.
      </p>
    </div>
  );
}
