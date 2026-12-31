'use client'

import type { ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { Header } from './Header'
import { Footer } from './Footer'

export function SiteChrome({ children, footerYear }: { children: ReactNode; footerYear?: number }) {
  const pathname = usePathname()

  if (pathname === '/') {
    return <main className="flex-1">{children}</main>
  }

  return (
    <>
      <Header />
      <main className="flex-1">{children}</main>
      <Footer year={footerYear} />
    </>
  )
}
