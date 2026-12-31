import type { Metadata, Viewport } from 'next'
import { Fraunces, Plus_Jakarta_Sans, IBM_Plex_Mono } from 'next/font/google'
import './globals.css'
import { Providers } from './providers'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
})

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
})

const ibmPlexMono = IBM_Plex_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'MyDoctor - Find the Right Doctor Near You',
  description: 'Discover verified MBBS doctors, specialists, ratings, hospitals and availability — all in one place.',
  keywords: ['doctor', 'healthcare', 'medical', 'appointment', 'specialist', 'hospital', 'clinic'],
  authors: [{ name: 'MyDoctor' }],
  creator: 'MyDoctor',
  publisher: 'MyDoctor',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://mydoctor.com',
    title: 'MyDoctor - Find the Right Doctor Near You',
    description: 'Discover verified MBBS doctors, specialists, ratings, hospitals and availability — all in one place.',
    siteName: 'MyDoctor',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MyDoctor - Find the Right Doctor Near You',
    description: 'Discover verified MBBS doctors, specialists, ratings, hospitals and availability.',
  },
  verification: {
    google: 'google-site-verification-code',
  },
}

export const viewport: Viewport = {
  themeColor: '#1f6157',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const currentYear = new Date().getFullYear()

  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${fraunces.variable} ${ibmPlexMono.variable} antialiased`}
    >
      <body className="flex min-h-screen flex-col bg-secondary-50 font-sans text-secondary-900 selection:bg-primary-100 selection:text-primary-900">
        <Providers>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer year={currentYear} />
        </Providers>
      </body>
    </html>
  )
}