import type { Metadata, Viewport } from 'next';
import {
  Archivo,
  Instrument_Serif,
  JetBrains_Mono,
  Space_Grotesk,
  Manrope,
} from 'next/font/google';
import './globals.css';
import { StoreProvider } from '@/context/StoreContext';
import { Toaster } from 'sonner';
import { WebMCPBridge } from '@/components/WebMCPBridge';
import { MetaPixel } from '@/components/MetaPixel';
import { AuthModal } from '@/components/AuthModal';

const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-archivo',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-instrument-serif',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  variable: '--font-space',
  subsets: ['latin'],
  weight: ['500', '700'],
  display: 'swap',
});

const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
  weight: ['400', '600'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Deal Drip — Gear with drip. Prices without.',
  description:
    'Shop curated tech drops in immersive 3D: audio interfaces, RGB keyboards, phone coolers and everyday carry across Nepal with eSewa, NPS & Cash on Delivery.',
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#0f0f10',
  width: 'device-width',
  initialScale: 1,
  userScalable: true,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable} ${spaceGrotesk.variable} ${manrope.variable}`}
    >
      <body>
        <MetaPixel />
        <StoreProvider>
          {children}
          <AuthModal />
          <WebMCPBridge />
          <Toaster richColors position="top-right" closeButton theme="dark" />
        </StoreProvider>
      </body>
    </html>
  );
}
