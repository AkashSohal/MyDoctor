'use client'

import * as React from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { useAuth } from '@/lib/hooks/useAuth'
import { describeAuthError } from '@/lib/auth-errors'
import { Mail, ArrowLeft, CheckCircle2, AlertCircle } from 'lucide-react'

type ForgotPasswordForm = {
  email: string
}

export function ForgotPasswordContent() {
  const searchParams = useSearchParams()
  const { resetPassword } = useAuth()
  const [error, setError] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [sent, setSent] = React.useState(false)

  const role = searchParams.get('role') === 'doctor' ? 'doctor' : 'patient'

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordForm>()

  const onSubmit = async (data: ForgotPasswordForm) => {
    if (loading) return
    setLoading(true)
    setError('')

    try {
      const { error } = await resetPassword(data.email)

      if (error) {
        setError(describeAuthError(error, 'We could not send the password reset email. Please try again.'))
      } else {
        setSent(true)
      }
    } catch (err) {
      setError(describeAuthError(err, 'We could not send the password reset email. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-secondary-50 px-5 py-12">
      <div className="w-full max-w-md">
        <Card className="bg-white">
          <CardContent className="p-7 sm:p-8">
            {sent ? (
              <div className="space-y-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-primary-200 bg-primary-50 text-primary-700">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="eyebrow">Reset link sent</p>
                  <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-secondary-900">
                    Check your email
                  </h1>
                </div>
                <p className="text-sm leading-relaxed text-secondary-600">
                  If an account matches that address, we&apos;ve sent a link to reset your password. Check your spam folder if it doesn&apos;t arrive within a few minutes.
                </p>
                <div className="pt-2">
                  <Button asChild variant="outline" className="h-11 w-full">
                    <Link href={`/auth/login?role=${role}`}>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Back to sign in
                    </Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div>
                <p className="eyebrow">Account recovery</p>
                <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-secondary-900 sm:text-3xl">
                  Reset your password
                </h1>
                <p className="mt-2 text-sm text-secondary-600">
                  Enter the email address associated with your account and we&apos;ll send reset instructions.
                </p>

                {error && (
                  <div
                    role="alert"
                    className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
                  <div>
                    <Label htmlFor="email" className="mb-1.5 block text-sm font-medium text-secondary-700">
                      Email address
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="you@example.com"
                      autoComplete="email"
                      leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
                      error={errors.email?.message}
                      className="h-11"
                      {...register('email', {
                        required: 'Email is required',
                        pattern: {
                          value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                          message: 'Enter a valid email address',
                        },
                      })}
                    />
                  </div>

                  <Button type="submit" size="lg" className="h-11 w-full" loading={loading}>
                    Send reset link
                  </Button>
                </form>

                <div className="mt-6 border-t border-secondary-200 pt-5 text-center">
                  <Link
                    href={`/auth/login?role=${role}`}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-secondary-600 transition-colors duration-150 hover:text-secondary-900"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back to sign in
                  </Link>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
