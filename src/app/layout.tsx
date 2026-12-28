import type {Metadata, Viewport} from 'next';
import {DM_Sans, Space_Grotesk} from 'next/font/google';
import './globals.css';
import {Providers} from './providers';
import {SITE_URL} from '@/lib/supabase/config';
import {VERIFIED_BUSINESS} from '@/lib/constants';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'The Coffee Bean | Café in Borivali West, Mumbai',
    template: '%s | The Coffee Bean',
  },
  description:
    'The Coffee Bean is a fully vegetarian neighbourhood café on IC Colony Road, Borivali West, Mumbai. Freshly brewed coffee, comforting plates and good company, open daily 11 AM to 12 AM.',
  keywords: [
    'The Coffee Bean',
    'café in Borivali West',
    'coffee shop IC Colony',
    'café near Rishabh Raj Astral',
    'vegetarian café Mumbai',
    'coffee Borivali',
  ],
  applicationName: 'The Coffee Bean',
  authors: [{name: 'The Coffee Bean'}],
  creator: 'The Coffee Bean',
  alternates: {canonical: '/'},
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: '/',
    siteName: 'The Coffee Bean',
    title: 'The Coffee Bean | Good Coffee. Better Connections.',
    description:
      'Your everyday coffee destination in IC Colony, Borivali West. Open every day, 11 AM to 12 AM.',
    images: [
      {
        url: '/images/hero-cafe.jpg',
        width: 1392,
        height: 752,
        alt: 'The Coffee Bean — contemporary café interior in Borivali West',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'The Coffee Bean | Good Coffee. Better Connections.',
    description: 'Your everyday coffee destination in IC Colony, Borivali West.',
    images: ['/images/hero-cafe.jpg'],
  },
  icons: {
    icon: '/logo-mark.svg',
    apple: '/logo-mark.svg',
  },
  robots: {index: true, follow: true},
  other: {
    'geo.region': 'IN-MH',
    'geo.placename': 'Borivali West, Mumbai',
    'geo.position': `${VERIFIED_BUSINESS.latitude};${VERIFIED_BUSINESS.longitude}`,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#191919',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en-IN" className={`${spaceGrotesk.variable} ${dmSans.variable}`} data-theme="light">
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
