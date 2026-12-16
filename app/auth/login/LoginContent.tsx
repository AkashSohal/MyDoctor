'use client'

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EditorialImage } from '@/components/common/EditorialImage'
import { useAuth } from '@/lib/hooks/useAuth'
import { describeAuthError } from '@/lib/auth-errors'
import { createClient } from '@/utils/supabase/client'
import { Mail, Lock, Eye, EyeOff, AlertCircle, Check } from 'lucide-react'

type LoginForm = {
  email: string
  password: string
  remember: boolean
}

const highlights = [
  'Verified medical registration checked before profiles carry a badge',
  'Reviews submitted strictly after completed patient appointments',
  'Consultation fees, qualifications, and schedules shown upfront',
  'Private doctor-to-patient medical reports stored securely',
]

function sanitizeRedirect(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/'
  return raw
}

export function LoginContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { signIn } = useAuth()
  const [error, setError] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [showPassword, setShowPassword] = React.useState(false)

  const redirectParam = searchParams.get('redirect')
  const redirectTo = sanitizeRedirect(redirectParam)
  const role = searchParams.get('role') === 'doctor' ? 'doctor' : 'patient'

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    defaultValues: { remember: true },
  })

  const onSubmit = async (data: LoginForm) => {
    if (loading) return
    setLoading(true)
    setError('')

    try {
      const { error, session } = await signIn(data.email, data.password)

      if (error) {
        setError(describeAuthError(error, 'Unable to sign in. Please try again.'))
        setLoading(false)
        return
      }

      let nextPath = redirectTo
      if (!redirectParam && session?.user) {
        const supabase = createClient()
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', session.user.id)
          .maybeSingle()

        nextPath =
          profile?.role === 'admin'
            ? '/admin'
            : profile?.role === 'doctor'
              ? '/dashboard/doctor'
              : '/dashboard/patient'
      }

      router.push(nextPath)
      router.refresh()
    } catch (err) {
      setError(describeAuthError(err, 'Unable to sign in. Please try again.'))
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-12">
      {/* Left: Form */}
      <div className="flex items-center justify-center bg-white px-5 py-12 sm:px-10 lg:col-span-6 lg:px-14">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <p className="eyebrow">Account access</p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900 sm:text-4xl">
              Welcome back
            </h1>
            <p className="mt-2 text-sm text-secondary-600">
              Sign in to manage appointments, saved schedules, and medical reports.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <Label htmlFor="password" className="text-sm font-medium text-secondary-700">
                  Password
                </Label>
                <Link
                  href={`/auth/forgot-password?role=${role}`}
                  className="text-xs font-medium text-primary-700 transition-colors duration-150 hover:text-primary-800 hover:underline underline-offset-2"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                autoComplete="current-password"
                leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
                rightIcon={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-secondary-400 transition-colors duration-150 hover:text-secondary-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                }
                error={errors.password?.message}
                className="h-11"
                {...register('password', {
                  required: 'Password is required',
                  minLength: { value: 6, message: 'Password must be at least 6 characters' },
                })}
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-sm text-secondary-600">
              <input
                type="checkbox"
                {...register('remember')}
                className="h-4 w-4 rounded border-secondary-300 text-primary-600 focus:ring-primary-600"
              />
              <span>Remember me on this device</span>
            </label>

            <Button type="submit" size="lg" className="mt-2 h-11 w-full" loading={loading}>
              Sign in
            </Button>
          </form>

          <p className="mt-7 border-t border-secondary-200 pt-6 text-center text-sm text-secondary-600">
            New to MyDoctor?{' '}
            <Link
              href={`/auth/register?role=${role}`}
              className="font-semibold text-primary-700 transition-colors duration-150 hover:text-primary-800 hover:underline underline-offset-2"
            >
              Create an account
            </Link>
          </p>

          <p className="mt-4 text-center text-xs text-secondary-500">
            By signing in, you agree to our{' '}
            <Link href="/about" className="underline underline-offset-2 hover:text-secondary-800">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link href="/about" className="underline underline-offset-2 hover:text-secondary-800">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>

      {/* Right: Editorial photography panel */}
      <div className="relative hidden bg-primary-950 lg:col-span-6 lg:block">
        <EditorialImage
          src="/images/step_compare_review_1797450687003.jpg"
          alt="Physician and patient reviewing printed clinical notes calmly together"
          priority
          fallbackLabel="MyDoctor"
          className="absolute inset-0 h-full w-full"
          imgClassName="object-cover object-center"
        >
          <div className="absolute inset-0 bg-gradient-to-t from-primary-950/95 via-primary-950/65 to-primary-950/35" />
          <div className="absolute inset-0 z-10 flex flex-col justify-end p-12 xl:p-16">
            <p className="font-display text-3xl font-semibold leading-tight tracking-tight text-white xl:text-4xl">
              Clearer care, from first search to follow-up report.
            </p>
            <ul className="mt-6 space-y-2.5 border-t border-white/15 pt-6">
              {highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-primary-100">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-300" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </EditorialImage>
      </div>
    </div>
  )
}
