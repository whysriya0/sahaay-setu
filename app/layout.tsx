import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sahaay-Setu — Healthcare that answers a missed call',
  description:
    'Offline-first, multi-agent AI health triage for rural India. One free missed call — no app, no internet required.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
