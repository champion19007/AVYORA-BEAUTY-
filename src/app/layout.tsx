import type { Metadata, Viewport } from 'next';
import { Instrument_Serif, Inter, Manrope } from 'next/font/google';
import { REDESIGN } from '@/lib/redesign';
import { SiteFooter } from '@/components/nv/shell/site-footer';
import { SITE_URL } from '@/data/business-info';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { ClientLayoutWrapper } from '@/components/layout/client-layout-wrapper';
import { DeliverTo } from '@/components/layout/deliver-to';
import { isCustomerAuthConfigured } from '@/auth';

/**
 * Clean clinical-botanical typography: Manrope (600-800) for headings,
 * Inter for body text, and Instrument Serif (400) reserved solely for the
 * Avyora wordmark. Loaded via next/font/google.
 */
const manrope = Manrope({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-manrope',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
  display: 'swap',
});

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-wordmark',
  display: 'swap',
  fallback: ['Georgia', 'Times New Roman', 'serif'],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Avyora | Skincare built around a simple routine',
    template: '%s | Avyora Skincare',
  },
  // No "clinical", "science-backed" or "maximum efficacy": nothing on file
  // substantiates them (audit #09). No author or publisher entity either:
  // the registered business name is not yet confirmed (audit #10).
  description: 'Cleansers, serums, moisturisers and sunscreen, with a routine finder that starts from the essentials.',
  keywords: ['skincare', 'skincare routine', 'serums', 'sunscreen', 'face wash', 'body care', 'Avyora'],
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  // No canonical here: each public page declares its own (a root '/' made every page point at the home page; re-audit A20).
  openGraph: {
    title: 'Avyora | Skincare built around a simple routine',
    description:
      'Cleansers, serums, moisturisers and sunscreen, with a routine finder that starts from the essentials.',
    url: SITE_URL,
    siteName: 'Avyora Skincare',
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: '/og-image.jpg',
        width: 1200,
        height: 630,
        alt: 'Avyora Skincare',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Avyora | Skincare built around a simple routine',
    description:
      'Cleansers, serums, moisturisers and sunscreen, with a routine finder that starts from the essentials.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF8F3' },
    { media: '(prefers-color-scheme: dark)', color: '#0A1330' },
  ],
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${manrope.variable} ${inter.variable} ${instrumentSerif.variable}`}
    >
      <body
        className={
          REDESIGN ? 'nv-theme antialiased bg-nv-page font-nv text-nv-ink' : 'antialiased font-body bg-background'
        }
      >
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <ClientLayoutWrapper
            authEnabled={isCustomerAuthConfigured()}
            deliverTo={<DeliverTo />}
            footer={REDESIGN ? <SiteFooter /> : undefined}
          >
            {children}
          </ClientLayoutWrapper>
        </ThemeProvider>
      </body>
    </html>
  );
}
