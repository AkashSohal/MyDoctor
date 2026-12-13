'use client'

import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  hasInternalNavigationHistory,
  useNavigationHistory,
} from '@/lib/hooks/useNavigationHistory'

const STATIC_FALLBACKS: Record<string, string> = {
  '/doctors': '/',
  '/hospitals': '/',
  '/specialties': '/',
  '/compare': '/doctors',
  '/account': '/',
  '/dashboard': '/',
  '/dashboard/patient': '/dashboard',
  '/dashboard/doctor': '/dashboard',
  '/emergency': '/',
  '/appointments/new': '/doctors',
  '/doctor/onboarding': '/dashboard/doctor',
  '/admin': '/',
}

export function getBackFallback(pathname: string): string {
  if (!pathname) return '/'
  if (STATIC_FALLBACKS[pathname]) return STATIC_FALLBACKS[pathname]

  const segments = pathname.split('/').filter(Boolean)
  if (segments.length === 0) return '/'

  switch (segments[0]) {
    case 'doctors':
      return '/doctors'
    case 'hospitals':
      return '/hospitals'
    case 'emergency':
      return '/emergency'
    case 'dashboard':
      return '/dashboard'
    case 'appointments':
      return '/doctors'
    case 'doctor':
      return '/dashboard/doctor'
    case 'admin':
      // Top-level admin pages fall back to the admin dashboard; detail
      // pages fall back to their parent list.
      if (segments.length === 1) return '/'
      if (segments.length === 2) return '/admin'
      return `/admin/${segments[1]}`
    default:
      return '/'
  }
}

interface BackButtonProps {
  fallbackHref?: string
  className?: string
  label?: string
}

export function BackButton({
  fallbackHref,
  className,
  label = 'Go back',
}: BackButtonProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { canGoBack } = useNavigationHistory()

  const handleBack = React.useCallback(() => {
    const fallback = fallbackHref || getBackFallback(pathname)
    const hasBrowserHistory = typeof window !== 'undefined' && window.history.length > 1
    const hasHistory = (canGoBack || hasInternalNavigationHistory()) && hasBrowserHistory

    if (hasHistory) {
      window.history.back()
      return
    }

    router.push(fallback)
  }, [canGoBack, fallbackHref, pathname, router])

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label={label}
      title={label}
      className={cn(
        'group inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-secondary-600 transition-all duration-200 hover:bg-secondary-100 hover:text-secondary-900 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
        className
      )}
    >
      <ArrowLeft
        className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-0.5"
        aria-hidden="true"
      />
    </button>
  )
}
