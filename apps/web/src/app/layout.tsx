import type { Metadata } from 'next';
import { Onest, Playfair_Display } from 'next/font/google';
import type { ReactNode } from 'react';

import './globals.css';

const sans = Onest({ subsets: ['latin', 'cyrillic'], variable: '--font-sans', display: 'swap' });
const serif = Playfair_Display({
  subsets: ['latin', 'cyrillic'],
  style: ['italic'],
  weight: ['400'],
  variable: '--font-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Taomly', template: '%s · Taomly' },
  description: 'Home cooking from your neighbours in Samarkand.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uz" className={`${sans.variable} ${serif.variable}`}>
      <body>{children}</body>
    </html>
  );
}
