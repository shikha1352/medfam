// Wraps EVERY page: <html>, <body>, the top bar and the page width.
import Link from 'next/link';
import LangToggle from '@/components/LangToggle';
import './globals.css';

export const metadata = {
  title: 'MedFam',
  description: 'Family medication reminders',
  appleWebApp: { capable: true, title: 'MedFam', statusBarStyle: 'default' },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#185FA5',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-stone-100 text-stone-900 antialiased">
        {/* Skip link: keyboard and screen-reader users can jump past the top bar.
            Invisible until it gets keyboard focus (press Tab once on any page). */}
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-sky-800 focus:px-4 focus:py-3 focus:font-semibold focus:text-white"
        >
          Skip to main content / মূল অংশে যান
        </a>

        <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/95 backdrop-blur">
          <nav className="mx-auto flex h-14 max-w-xl items-center justify-between gap-2 px-4" aria-label="Main">
            <Link href="/" className="text-xl font-bold text-sky-800">
              💊 MedFam
            </Link>
            <div className="flex items-center gap-1">
              <Link
                href="/family"
                aria-label="Family and account / পরিবার"
                className="flex min-h-11 min-w-11 items-center justify-center rounded-full px-2 text-xl hover:bg-sky-50"
              >
                <span aria-hidden="true">👪</span>
              </Link>
              <Link
                href="/reminders"
                aria-label="Reminders / রিমাইন্ডার"
                className="flex min-h-11 min-w-11 items-center justify-center rounded-full px-2 text-xl hover:bg-sky-50"
              >
                <span aria-hidden="true">🔔</span>
              </Link>
              <LangToggle />
            </div>
          </nav>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto max-w-xl px-4 pb-16 pt-4 outline-none">
          {children}
        </main>
      </body>
    </html>
  );
}
