'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { Button } from '@/components/ui/button'

type Profile = {
  full_name: string | null
  phone: string | null
  role: string
}

export default function DashboardPage() {
  const router = useRouter()

  const [email, setEmail] = useState('')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [signOutError, setSignOutError] = useState<string | null>(null)

  useEffect(() => {
    async function loadProfile() {
      let redirecting = false

      try {
        const { data, error } = await supabase.auth.getUser()

        if (error || !data.user) {
          redirecting = true
          router.replace('/auth/login?redirect=%2Fdashboard')
          return
        }

        setEmail(data.user.email ?? '')

        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('full_name, phone, role')
          .eq('id', data.user.id)
          .maybeSingle()

        if (!profileError && profileData) {
          setProfile(profileData)
          if (profileData.role === 'admin') {
            redirecting = true
            router.replace('/admin')
            return
          }
          if (profileData.role === 'doctor') {
            redirecting = true
            router.replace('/dashboard/doctor')
            return
          }
          if (profileData.role === 'patient') {
            redirecting = true
            router.replace('/dashboard/patient')
            return
          }
        }
      } catch (error) {
        console.error('Error loading dashboard profile:', error)
      } finally {
        if (!redirecting) {
          setLoading(false)
        }
      }
    }

    loadProfile()
  }, [router])

  async function handleSignOut() {
    setSignOutError(null)
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        setSignOutError('We could not sign you out. Please try again.')
        toast.error('We could not sign you out. Please try again.')
        return
      }
      router.replace('/auth/login')
      router.refresh()
    } catch (error) {
      console.error('Error signing out:', error)
      setSignOutError('We could not sign you out. Please try again.')
      toast.error('We could not sign you out. Please try again.')
    }
  }

  if (loading) {
    return (
      <main className="p-10 text-center text-secondary-600">
        Loading your dashboard...
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-secondary-50 p-6">
      <div className="mx-auto max-w-2xl rounded-2xl border border-secondary-200 bg-white p-8 shadow-card">
        <h1 className="font-display text-3xl font-semibold text-primary-800">MyDoctor</h1>

        <h2 className="mt-6 text-2xl font-semibold text-secondary-900">
          Welcome, {profile?.full_name || 'User'}!
        </h2>

        <div className="mt-6 space-y-3 text-secondary-700">
          <p>
            <strong>Email:</strong> {email}
          </p>
          <p>
            <strong>Phone:</strong> {profile?.phone || 'Not provided'}
          </p>
          <p>
            <strong>Account type:</strong> {profile?.role || 'Profile not found'}
          </p>
        </div>

        {signOutError && (
          <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {signOutError}
          </p>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/dashboard/patient">Patient Dashboard</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/doctors">Find Doctors</Link>
          </Button>
          <Button variant="destructive" onClick={handleSignOut}>
            Sign Out
          </Button>
        </div>
      </div>
    </main>
  )
}
