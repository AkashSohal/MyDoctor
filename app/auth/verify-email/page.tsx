'use client'

import { useState, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { Button } from '@/components/ui/button'
import { EditorialImage } from '@/components/common/EditorialImage'
import { Mail, Check, Loader2, ArrowLeft, AlertCircle } from 'lucide-react'

const verificationNotes = [
  'Confirms your email address before sensitive visit records are shared',
  'Enables appointment status updates and password recovery',
  'Takes a single click from the message sent to your inbox',
]

function VerifyEmailContent() {
  const searchParams = useSearchParams()
  const email = searchParams.get('email') || ''
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)
  const [resendError, setResendError] = useState('')

  const handleResend = async () => {
    if (!email || resending) return
    setResending(true)
    setResendError('')
    try {
      const supabase = createClient()
      const { error } = await supabase.auth.resend({ type: 'signup', email })
      if (error) {
        setResendError('Could not resend the verification link. Please try again shortly.')
      } else {
        setResent(true)
      }
    } catch {
      setResendError('Could not resend the verification link. Please try again shortly.')
    } finally {
      setResending(false)
    }
  }

  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-12">
      <div className="flex items-center justify-center bg-white px-5 py-12 sm:px-10 lg:col-span-6 lg:px-14">
        <div className="w-full max-w-md">
          <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-xl border border-primary-200 bg-primary-50 text-primary-700">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="eyebrow">Email confirmation</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900 sm:text-4xl">
            Check your inbox
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-secondary-600">
            We sent a verification link to{' '}
            <span className="font-semibold text-secondary-900">
              {email || 'your email address'}
            </span>
            . Open that link to activate your account before signing in.
          </p>

          {resendError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{resendError}</span>
            </div>
          )}

          <div className="mt-8 space-y-4">
            <Button asChild size="lg" className="h-11 w-full">
              <Link href="/auth/login">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Return to sign in
              </Link>
            </Button>

            <p className="border-t border-secondary-200 pt-5 text-sm text-secondary-600">
              Didn&apos;t receive the message? Check your spam folder or{' '}
              {resent ? (
                <span className="font-medium text-primary-700">verification email resent.</span>
              ) : email ? (
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="font-semibold text-primary-700 underline-offset-2 transition-colors duration-150 hover:text-primary-800 hover:underline disabled:opacity-50"
                >
                  {resending ? (
                    <span className="inline-flex items-center gap-1">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      sending...
                    </span>
                  ) : (
                    'send a new link'
                  )}
                </button>
              ) : (
                <Link
                  href="/auth/login"
                  className="font-semibold text-primary-700 underline-offset-2 hover:text-primary-800 hover:underline"
                >
                  sign in again
                </Link>
              )}
              {!resent && '.'}
            </p>
          </div>
        </div>
      </div>

      <div className="relative hidden bg-primary-950 lg:col-span-6 lg:block">
        <EditorialImage
          src="/images/step_search_clinic_1797450686351.jpg"
          alt="Serene modern medical clinic reception lit by natural daylight"
          priority
          fallbackLabel="MyDoctor"
          className="absolute inset-0 h-full w-full"
          imgClassName="object-cover object-center"
        >
          <div className="absolute inset-0 bg-gradient-to-t from-primary-950/95 via-primary-950/65 to-primary-950/35" />
          <div className="absolute inset-0 z-10 flex flex-col justify-end p-12 xl:p-16">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-200">
              One quick step
            </p>
            <p className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight text-white xl:text-4xl">
              Protecting your account and private records from day one.
            </p>
            <ul className="mt-6 space-y-2.5 border-t border-white/15 pt-6">
              {verificationNotes.map((text) => (
                <li key={text} className="flex items-start gap-2.5 text-sm text-primary-100">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-300" aria-hidden="true" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </EditorialImage>
      </div>
    </div>
  )
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-white">
          <Loader2 className="h-6 w-6 animate-spin text-primary-600" aria-hidden="true" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  )
}
