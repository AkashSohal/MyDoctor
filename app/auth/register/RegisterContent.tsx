'use client'

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { EditorialImage } from '@/components/common/EditorialImage'
import { useAuth } from '@/lib/hooks/useAuth'
import { describeAuthError } from '@/lib/auth-errors'
import { Mail, Lock, User, Phone, Eye, EyeOff, AlertCircle, Check } from 'lucide-react'

type RegisterForm = {
  fullName: string
  email: string
  phone: string
  password: string
  confirmPassword: string
  role: 'patient' | 'doctor'
  terms: boolean
}

const patientNotes = [
  'Book appointments from live, published clinic schedules',
  'Read and download private medical reports shared by your doctor',
  'Save emergency contacts and generate a scannable Medical ID',
]

const doctorNotes = [
  'Submit registration details for transparent profile verification',
  'Manage clinic affiliations, weekly slots, and appointment requests',
  'Issue structured medical reports and attach PDFs or scans directly to patients',
]

export function RegisterContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { signUp } = useAuth()
  const [error, setError] = React.useState('')
  const [warning, setWarning] = React.useState('')
  const [loading, setLoading] = React.useState(false)
  const [showPassword, setShowPassword] = React.useState(false)

  const initialRole: 'patient' | 'doctor' =
    searchParams.get('role') === 'doctor' ? 'doctor' : 'patient'

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<RegisterForm>({
    defaultValues: { role: initialRole, terms: false },
  })

  const password = watch('password')
  const selectedRole = watch('role')

  const onSubmit = async (data: RegisterForm) => {
    if (loading) return
    setLoading(true)
    setError('')
    setWarning('')

    if (data.password !== data.confirmPassword) {
      setError('Passwords do not match')
      setLoading(false)
      return
    }

    let redirectPending = false

    try {
      const { error, session, profileError } = await signUp(
        data.email,
        data.password,
        data.fullName,
        data.role,
        data.phone
      )

      if (error) {
        setError(describeAuthError(error, 'Unable to create your account. Please try again.'))
        return
      }

      if (session) {
        const nextPath = data.role === 'doctor' ? '/doctor/onboarding' : '/'
        if (profileError) {
          setWarning('Your account was created, but your profile details could not be saved.')
          redirectPending = true
          setTimeout(() => {
            router.push(nextPath)
            router.refresh()
          }, 2500)
          return
        }
        redirectPending = true
        router.push(nextPath)
        router.refresh()
        return
      }

      redirectPending = true
      router.push(`/auth/verify-email?email=${encodeURIComponent(data.email)}`)
      router.refresh()
    } catch (err) {
      setError(describeAuthError(err, 'Unable to create your account. Please try again.'))
    } finally {
      if (!redirectPending) setLoading(false)
    }
  }

  const notes = selectedRole === 'doctor' ? doctorNotes : patientNotes

  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-12">
      {/* Left: Registration form */}
      <div className="flex items-center justify-center bg-white px-5 py-10 sm:px-10 lg:col-span-6 lg:px-14">
        <div className="w-full max-w-md">
          <div className="mb-7">
            <p className="eyebrow">
              {selectedRole === 'doctor' ? 'Doctor registration' : 'Patient registration'}
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-secondary-900 sm:text-4xl">
              Create your account
            </h1>
            <p className="mt-2 text-sm text-secondary-600">
              {selectedRole === 'doctor'
                ? 'Set up your physician profile and submit credentials for verification.'
                : 'Free for patients — book visits and view medical reports in one place.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {warning && (
            <div
              role="status"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{warning}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Label htmlFor="role" className="mb-1.5 block text-sm font-medium text-secondary-700">
                Account type
              </Label>
              <Select id="role" className="h-11" {...register('role')}>
                <option value="patient">Patient — book appointments &amp; view reports</option>
                <option value="doctor">Doctor — manage clinic &amp; share reports</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="fullName" className="mb-1.5 block text-sm font-medium text-secondary-700">
                Full name
              </Label>
              <Input
                id="fullName"
                type="text"
                placeholder={selectedRole === 'doctor' ? 'Dr. Priya Sharma' : 'Ananya Kulkarni'}
                autoComplete="name"
                leftIcon={<User className="h-4 w-4" aria-hidden="true" />}
                error={errors.fullName?.message}
                className="h-11"
                {...register('fullName', {
                  required: 'Full name is required',
                  minLength: { value: 2, message: 'Name must be at least 2 characters' },
                })}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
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
                <Label htmlFor="phone" className="mb-1.5 block text-sm font-medium text-secondary-700">
                  Phone number
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="+91 98765 43210"
                  autoComplete="tel"
                  leftIcon={<Phone className="h-4 w-4" aria-hidden="true" />}
                  error={errors.phone?.message}
                  className="h-11"
                  {...register('phone', {
                    required: 'Phone number is required',
                    validate: (value) => {
                      const digits = value.replace(/\D/g, '')
                      if (
                        !/^\+?[\d\s().-]+$/.test(value) ||
                        digits.length < 7 ||
                        digits.length > 15
                      ) {
                        return 'Enter 7–15 digits'
                      }
                      return true
                    },
                  })}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="password" className="mb-1.5 block text-sm font-medium text-secondary-700">
                  Password
                </Label>
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Min. 8 characters"
                  autoComplete="new-password"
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
                    minLength: { value: 8, message: 'At least 8 characters' },
                  })}
                />
              </div>

              <div>
                <Label
                  htmlFor="confirmPassword"
                  className="mb-1.5 block text-sm font-medium text-secondary-700"
                >
                  Confirm password
                </Label>
                <Input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                  leftIcon={<Lock className="h-4 w-4" aria-hidden="true" />}
                  error={errors.confirmPassword?.message}
                  className="h-11"
                  {...register('confirmPassword', {
                    required: 'Please confirm password',
                    validate: (value) => value === password || 'Passwords do not match',
                  })}
                />
              </div>
            </div>

            <div>
              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-secondary-600">
                <input
                  type="checkbox"
                  id="terms"
                  {...register('terms', { required: 'You must accept the terms to continue' })}
                  className="mt-0.5 h-4 w-4 rounded border-secondary-300 text-primary-600 focus:ring-primary-600"
                />
                <span>
                  I agree to the{' '}
                  <Link
                    href="/about"
                    className="font-medium text-primary-700 underline-offset-2 hover:underline"
                  >
                    Terms of Service
                  </Link>{' '}
                  and{' '}
                  <Link
                    href="/about"
                    className="font-medium text-primary-700 underline-offset-2 hover:underline"
                  >
                    Privacy Policy
                  </Link>
                  .
                </span>
              </label>
              {errors.terms?.message && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                  {errors.terms.message}
                </p>
              )}
            </div>

            <Button type="submit" size="lg" className="mt-1 h-11 w-full" loading={loading}>
              Create account
            </Button>
          </form>

          <p className="mt-6 border-t border-secondary-200 pt-5 text-center text-sm text-secondary-600">
            Already have an account?{' '}
            <Link
              href={`/auth/login?role=${selectedRole}`}
              className="font-semibold text-primary-700 transition-colors duration-150 hover:text-primary-800 hover:underline underline-offset-2"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>

      {/* Right: Editorial photography panel */}
      <div className="relative hidden bg-primary-950 lg:col-span-6 lg:block">
        <EditorialImage
          src="/images/step_book_visit_1797450687809.jpg"
          alt="Calm contemporary outpatient clinic corridor bathed in morning daylight"
          priority
          fallbackLabel="MyDoctor"
          className="absolute inset-0 h-full w-full"
          imgClassName="object-cover object-center"
        >
          <div className="absolute inset-0 bg-gradient-to-t from-primary-950/95 via-primary-950/65 to-primary-950/35" />
          <div className="absolute inset-0 z-10 flex flex-col justify-end p-12 xl:p-16">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary-200">
              {selectedRole === 'doctor' ? 'For physicians' : 'For patients'}
            </p>
            <p className="mt-2 font-display text-3xl font-semibold leading-tight tracking-tight text-white xl:text-4xl">
              {selectedRole === 'doctor'
                ? 'A calmer workspace for your practice and patient records.'
                : 'Trusted clinicians, clear schedules, and private visit reports.'}
            </p>
            <ul className="mt-6 space-y-2.5 border-t border-white/15 pt-6">
              {notes.map((item) => (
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