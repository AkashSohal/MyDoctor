import type { Metadata } from 'next'
import { Suspense } from 'react'
import { LoginContent } from './LoginContent'

export const metadata: Metadata = {
  title: 'Sign In | MyDoctor',
  description: 'Sign in to your MyDoctor account to manage appointments, saved schedules, and medical reports.',
}

function AuthSplitFallback() {
  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-12" aria-busy="true">
      <div className="flex items-center justify-center bg-white px-5 py-12 sm:px-10 lg:col-span-6 lg:px-14">
        <div className="w-full max-w-md space-y-5">
          <div className="space-y-2.5">
            <div className="h-3 w-24 animate-pulse rounded bg-secondary-200" />
            <div className="h-9 w-56 animate-pulse rounded bg-secondary-200" />
            <div className="h-4 w-72 animate-pulse rounded bg-secondary-100" />
          </div>
          <div className="space-y-4 pt-4">
            <div className="h-11 w-full animate-pulse rounded-lg bg-secondary-100" />
            <div className="h-11 w-full animate-pulse rounded-lg bg-secondary-100" />
            <div className="h-11 w-full animate-pulse rounded-lg bg-secondary-200" />
          </div>
        </div>
      </div>
      <div className="hidden bg-primary-950 lg:col-span-6 lg:block" />
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthSplitFallback />}>
      <LoginContent />
    </Suspense>
  )
}
