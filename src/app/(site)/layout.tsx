import type {Metadata} from 'next';
import {PublicNav} from '@/components/public/PublicNav';
import {PublicFooter} from '@/components/public/PublicFooter';
import {SiteIntro} from '@/components/public/SiteIntro';
import {CartProvider} from '@/components/public/CartProvider';
import {CartDrawer} from '@/components/public/CartDrawer';
import {CustomerAuthProvider} from '@/components/public/CustomerAuthProvider';
import {getPublicData} from '@/lib/data';

export const metadata: Metadata = {
  title: 'The Coffee Bean — your everyday coffee destination in Borivali West',
  description:
    'The Coffee Bean is a fully vegetarian café on IC Colony Road, Borivali West, Mumbai. Freshly brewed coffee, comfort food and a seat that feels like yours — open every day from 11 AM to midnight.',
  alternates: {canonical: '/'},
  openGraph: {
    type: 'website',
    siteName: 'The Coffee Bean',
    title: 'The Coffee Bean — your everyday coffee destination in Borivali West',
    description:
      'Freshly brewed coffee, comfort food and a warm welcome on IC Colony Road, Borivali West, Mumbai. Open every day, 11 AM to midnight.',
    images: [{url: '/images/hero-cafe.jpg', width: 1200, height: 630, alt: 'The Coffee Bean café interior in Borivali West'}],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'The Coffee Bean — Borivali West',
    description: 'Freshly brewed coffee and comfort food in Borivali West, Mumbai.',
    images: ['/images/hero-cafe.jpg'],
  },
  robots: {index: true, follow: true},
};

export default async function SiteLayout({children}: {children: React.ReactNode}) {
  const {settings} = await getPublicData();
  return (
    <CustomerAuthProvider>
      <CartProvider>
        <SiteIntro />
        <PublicNav />
        <main id="main">{children}</main>
        <PublicFooter settings={settings} />
        <CartDrawer />
      </CartProvider>
    </CustomerAuthProvider>
  );
}
