'use client';
// A tiny CLIENT component: it runs in the browser.
// Every 60 seconds it asks the server for fresh data, so "due" turns into "missed" on time
// without the user pressing reload. (HCI: visibility of system status)
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AutoRefresh({ seconds = 60 }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null; // shows nothing on screen
}
