// Web App Manifest: tells the phone how to install MedFam like an app
// (name, icon, colour, opens full-screen without the browser bar).
// Next.js serves this automatically at /manifest.webmanifest
export default function manifest() {
  return {
    name: 'MedFam: Family Medicines',
    short_name: 'MedFam',
    description: 'Medicine reminders for the whole family',
    start_url: '/',
    display: 'standalone',
    background_color: '#f5f5f4',
    theme_color: '#185FA5',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
