'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown'
import { Avatar } from '@/components/ui/avatar'
import { BackButton } from '@/components/common/BackButton'
import {
  Menu,
  X,
  User,
  LogOut,
  LayoutDashboard,
  Shield,
  Calendar,
  ChevronDown,
} from 'lucide-react'
import { useAuth } from '@/lib/hooks/useAuth'

const navigation = [
  { name: 'Home', href: '/home' },
  { name: 'Doctors', href: '/doctors' },
  { name: 'Specialties', href: '/specialties' },
  { name: 'Hospitals', href: '/hospitals' },
  { name: 'How It Works', href: '/how-it-works' },
  { name: 'Emergency', href: '/emergency', emergency: true },
]

export function Header() {
  const pathname = usePathname()
  const { user, signOut, loading } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)
  const [scrolled, setScrolled] = React.useState(false)
  const [signOutError, setSignOutError] = React.useState('')

  const handleSignOut = React.useCallback(
    async (onSuccess?: () => void) => {
      setSignOutError('')
      const { error } = await signOut()
      if (error) {
        console.error('Error signing out:', error)
        setSignOutError('We could not sign you out. Please try again.')
        return
      }
      onSuccess?.()
    },
    [signOut]
  )

  React.useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 8)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  React.useEffect(() => {
    setMobileMenuOpen(false)
  }, [pathname])

  React.useEffect(() => {
    if (!mobileMenuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false)
    }
    const mq = window.matchMedia('(min-width: 1024px)')
    const onResize = () => {
      if (mq.matches) setMobileMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    mq.addEventListener('change', onResize)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      mq.removeEventListener('change', onResize)
    }
  }, [mobileMenuOpen])

  const isAuthRoute = pathname === '/auth' || pathname.startsWith('/auth/')
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/')
  const showBackButton = pathname !== '/' && !isAuthRoute && !isAdminRoute

  const isActive = (href: string) =>
    pathname === href || (href !== '/' && pathname.startsWith(`${href}/`))

  const firstName = user?.full_name?.trim().split(/\s+/)[0] || 'Account'

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full border-b bg-white/95 backdrop-blur-md transition-colors duration-150 print:hidden',
        scrolled ? 'border-secondary-200 shadow-card' : 'border-secondary-200/80'
      )}
    >
      <nav
        className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8"
        aria-label="Main navigation"
      >
        {/* Zone 1: Brand wordmark */}
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          {showBackButton && <BackButton />}
          <Link
            href="/"
            aria-label="MyDoctor Home"
            className="shrink-0 whitespace-nowrap font-display text-[1.4rem] font-semibold tracking-tight text-secondary-900 transition-colors duration-150 hover:text-primary-700"
          >
            MyDoctor
          </Link>
        </div>

        {/* Zone 2: Desktop primary navigation (6 concise links, no icons/pills) */}
        <div className="hidden lg:flex lg:items-center lg:gap-6">
          {navigation.map((item) => {
            const active = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative inline-flex h-16 shrink-0 items-center whitespace-nowrap text-sm font-medium transition-colors duration-150',
                  item.emergency
                    ? active
                      ? 'text-red-700'
                      : 'text-red-700/85 hover:text-red-800'
                    : active
                      ? 'text-secondary-900'
                      : 'text-secondary-600 hover:text-secondary-900'
                )}
              >
                {item.name}
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute inset-x-0 bottom-0 h-[2px] transition-opacity duration-150',
                    item.emergency ? 'bg-red-600' : 'bg-primary-600',
                    active ? 'opacity-100' : 'opacity-0'
                  )}
                />
              </Link>
            )
          })}
        </div>

        {/* Zone 3: Single primary action (desktop) */}
        <div className="hidden lg:flex lg:shrink-0 lg:items-center">
          {loading ? (
            <div className="h-9 w-24 animate-pulse rounded-lg bg-secondary-100" aria-hidden="true" />
          ) : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  onClick={() => setSignOutError('')}
                  aria-label="Open account menu"
                  className="inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-secondary-200 bg-white pl-1.5 pr-2.5 text-sm font-medium text-secondary-800 transition-colors duration-150 hover:border-secondary-300 hover:bg-secondary-50"
                >
                  <Avatar
                    src={user.avatar_url}
                    fallback={user.full_name || user.email}
                    size="sm"
                    alt={user.full_name || 'User'}
                    className="h-6 w-6 text-[11px]"
                  />
                  <span className="max-w-[110px] truncate">{firstName}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-secondary-500" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 p-1.5">
                <div className="px-2.5 py-2">
                  <p className="truncate text-sm font-semibold text-secondary-900">
                    {user.full_name || 'User'}
                  </p>
                  <p className="truncate text-xs text-secondary-500">{user.email}</p>
                </div>
                <DropdownMenuSeparator />
                {user.role === 'doctor' && (
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard/doctor" className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm">
                      <LayoutDashboard className="h-4 w-4 text-primary-700" aria-hidden="true" />
                      Doctor Dashboard
                    </Link>
                  </DropdownMenuItem>
                )}
                {user.role === 'patient' && (
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard/patient" className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm">
                      <LayoutDashboard className="h-4 w-4 text-primary-700" aria-hidden="true" />
                      Patient Dashboard
                    </Link>
                  </DropdownMenuItem>
                )}
                {user.role === 'admin' && (
                  <DropdownMenuItem asChild>
                    <Link href="/admin" className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm">
                      <Shield className="h-4 w-4 text-primary-700" aria-hidden="true" />
                      Admin Dashboard
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                  <Link href="/account" className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm">
                    <User className="h-4 w-4 text-secondary-500" aria-hidden="true" />
                    Account Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/doctors" className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm">
                    <Calendar className="h-4 w-4 text-secondary-500" aria-hidden="true" />
                    Book Appointment
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {signOutError && (
                  <p role="alert" className="px-2.5 py-1.5 text-xs font-medium text-red-700">
                    {signOutError}
                  </p>
                )}
                <DropdownMenuItem
                  onSelect={(event) => {
                    event.preventDefault()
                    void handleSignOut()
                  }}
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-red-700 focus:bg-red-50 focus:text-red-700"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign Out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild size="sm" className="h-9 px-4 text-sm font-medium">
              <Link href="/auth/login">Sign in</Link>
            </Button>
          )}
        </div>

        {/* Mobile menu button */}
        <div className="flex shrink-0 lg:hidden">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              setSignOutError('')
              setMobileMenuOpen((prev) => !prev)
            }}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-menu"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="h-10 w-10 rounded-lg text-secondary-800"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </nav>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-menu"
          className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-secondary-200 bg-white lg:hidden"
        >
          <div className="mx-auto max-w-[1200px] space-y-1 px-4 py-4 sm:px-6">
            {navigation.map((item) => {
              const active = isActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center justify-between rounded-lg px-3 py-2.5 text-base font-medium transition-colors duration-150',
                    item.emergency
                      ? active
                        ? 'bg-red-50 text-red-700'
                        : 'text-red-700 hover:bg-red-50'
                      : active
                        ? 'bg-primary-50 text-primary-800'
                        : 'text-secondary-700 hover:bg-secondary-100 hover:text-secondary-900'
                  )}
                >
                  <span>{item.name}</span>
                  {active && (
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full',
                        item.emergency ? 'bg-red-600' : 'bg-primary-600'
                      )}
                      aria-hidden="true"
                    />
                  )}
                </Link>
              )
            })}
            <Separator className="my-3" />
            {loading ? (
              <div className="space-y-2 py-1" aria-hidden="true">
                <div className="h-10 w-full animate-pulse rounded-lg bg-secondary-100" />
                <div className="h-10 w-full animate-pulse rounded-lg bg-secondary-100" />
              </div>
            ) : user ? (
              <div className="space-y-1">
                <div className="px-3 py-2">
                  <p className="truncate text-sm font-semibold text-secondary-900">
                    {user.full_name || 'User'}
                  </p>
                  <p className="truncate text-xs text-secondary-500">{user.email}</p>
                </div>
                {user.role === 'doctor' && (
                  <Link
                    href="/dashboard/doctor"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-secondary-700 hover:bg-secondary-100"
                  >
                    <LayoutDashboard className="h-4 w-4 text-primary-700" aria-hidden="true" />
                    Doctor Dashboard
                  </Link>
                )}
                {user.role === 'patient' && (
                  <Link
                    href="/dashboard/patient"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-secondary-700 hover:bg-secondary-100"
                  >
                    <LayoutDashboard className="h-4 w-4 text-primary-700" aria-hidden="true" />
                    Patient Dashboard
                  </Link>
                )}
                {user.role === 'admin' && (
                  <Link
                    href="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-secondary-700 hover:bg-secondary-100"
                  >
                    <Shield className="h-4 w-4 text-primary-700" aria-hidden="true" />
                    Admin Dashboard
                  </Link>
                )}
                <Link
                  href="/account"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-secondary-700 hover:bg-secondary-100"
                >
                  <User className="h-4 w-4 text-secondary-500" aria-hidden="true" />
                  Account Settings
                </Link>
                <button
                  type="button"
                  onClick={() => void handleSignOut(() => setMobileMenuOpen(false))}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign Out
                </button>
                {signOutError && (
                  <p role="alert" className="px-3 pt-1 text-xs font-medium text-red-700">
                    {signOutError}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2 pt-1">
                <Button asChild className="w-full">
                  <Link href="/auth/login" onClick={() => setMobileMenuOpen(false)}>
                    Sign in
                  </Link>
                </Button>
                <Button asChild variant="outline" className="w-full">
                  <Link href="/auth/register" onClick={() => setMobileMenuOpen(false)}>
                    Create account
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
