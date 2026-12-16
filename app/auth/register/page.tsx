import type { Metadata } from 'next'
import { Suspense } from 'react'
import { RegisterContent } from './RegisterContent'

export const metadata: Metadata = {
  title: 'Create Account | MyDoctor',
  description: 'Create a free MyDoctor patient account or register as a physician for profile verification.',
}

function RegisterSplitFallback() {
  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-12" aria-busy="true">
      <div className="flex items-center justify-center bg-white px-5 py-10 sm:px-10 lg:col-span-6 lg:px-14">
        <div className="w-full max-w-md space-y-5">
          <div className="space-y-2.5">
            <div className="h-3 w-28 animate-pulse rounded bg-secondary-200" />
            <div className="h-9 w-60 animate-pulse rounded bg-secondary-200" />
            <div className="h-4 w-72 animate-pulse rounded bg-secondary-100" />
          </div>
          <div className="space-y-4 pt-3">
            <div className="h-11 w-full animate-pulse rounded-lg bg-secondary-100" />
            <div className="h-11 w-full animate-pulse rounded-lg bg-secondary-100" />
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="h-11 w-full animate-pulse rounded-lg bg-secondary-100" />
              <div className="h-11 w-full animate-pulse rounded-lg bg-secondary-100" />
            </div>
            <div className="h-11 w-full animate-pulse rounded-lg bg-secondary-200" />
          </div>
        </div>
      </div>
      <div className="hidden bg-primary-950 lg:col-span-6 lg:block" />
    </div>
  )
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<RegisterSplitFallback />}>
      <RegisterContent />
    </Suspense>
  )
}